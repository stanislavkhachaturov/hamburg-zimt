"use strict";
// Приём заказа из корзины сайта. Yandex Cloud Functions, Node.js 22, точка входа index.handler.
// Порядок: проверка → запись в закрытый бакет в России → письмо на Яндекс Почту → уведомление в WhatsApp без ПДн.
// Если запись в бакет не удалась, заказ не принимается: посетитель видит просьбу позвонить.

const crypto = require("node:crypto");
const nodemailer = require("nodemailer");
const cfg = require("./config");
const catalog = require("./catalog.json");

const products = new Map(catalog.map((p) => [p.id, p]));
const hits = new Map();
let transport = null;

const rub = (n) => `${new Intl.NumberFormat("ru-RU").format(n)} ₽`;

function headersOf(event) {
  const out = {};
  for (const [k, v] of Object.entries(event.headers ?? {})) out[k.toLowerCase()] = String(v);
  return out;
}

function cors(origin) {
  if (!cfg.ALLOWED_ORIGINS.includes(origin)) return { Vary: "Origin" };
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "600",
    Vary: "Origin",
  };
}

function reply(statusCode, body, origin) {
  return {
    statusCode,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...cors(origin) },
    body: JSON.stringify(body),
  };
}

function rateLimited(ip, now) {
  for (const [key, list] of hits) {
    const fresh = list.filter((t) => now - t < cfg.RATE_LIMIT_WINDOW_MS);
    if (fresh.length) hits.set(key, fresh);
    else hits.delete(key);
  }
  const list = hits.get(ip) ?? [];
  if (list.length >= cfg.RATE_LIMIT_PER_IP) return true;
  list.push(now);
  hits.set(ip, list);
  return false;
}

const clean = (v, max) =>
  String(v ?? "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim()
    .slice(0, max);

function validate(data) {
  const errors = [];
  const name = clean(data.name, 80);
  const digits = String(data.phone ?? "").replace(/\D/g, "");
  const phone = digits.length === 11 && (digits[0] === "7" || digits[0] === "8") ? `+7${digits.slice(1)}` : "";
  const delivery = data.delivery === "delivery" || data.delivery === "pickup" ? data.delivery : "";
  const address = delivery === "delivery" ? clean(data.address, 200) : "";
  const comment = clean(data.comment, 500);

  if (name.length < 2) errors.push("name");
  if (!phone) errors.push("phone");
  if (!delivery) errors.push("delivery");
  if (delivery === "delivery" && address.length < 5) errors.push("address");
  if (data.consent !== true) errors.push("consent");
  if (data.terms !== true) errors.push("terms");

  const items = [];
  const seen = new Set();
  if (!Array.isArray(data.items) || data.items.length === 0 || data.items.length > products.size) errors.push("items");
  else {
    for (const it of data.items) {
      const p = products.get(String(it?.id));
      const qty = Number(it?.qty);
      if (!p || seen.has(p.id) || !Number.isInteger(qty) || qty < 1 || qty > cfg.MAX_PER_ITEM) {
        errors.push("items");
        break;
      }
      seen.add(p.id);
      items.push({ id: p.id, title: p.title, unit: p.unit, price: p.price, qty, sum: p.price * qty });
    }
  }
  const total = items.reduce((s, i) => s + i.sum, 0);
  return { errors, order: { name, phone, delivery, address, comment, items, total } };
}

function newOrderId(now) {
  const d = new Date(now + 3 * 60 * 60 * 1000); // МСК
  const mmdd = `${String(d.getUTCMonth() + 1).padStart(2, "0")}${String(d.getUTCDate()).padStart(2, "0")}`;
  return `${mmdd}-${crypto.randomInt(1000, 10000)}`;
}

function mskTime(now) {
  return new Intl.DateTimeFormat("ru-RU", { timeZone: "Europe/Moscow", dateStyle: "long", timeStyle: "short" }).format(new Date(now));
}

async function saveToBucket(record, token) {
  if (!cfg.ORDERS_BUCKET) throw new Error("ORDERS_BUCKET не задан");
  if (!token) throw new Error("у функции нет сервисного аккаунта: нет IAM-токена");
  const day = record.receivedAt.slice(0, 10);
  const key = `orders/${day}/${record.receivedAt.replace(/[:.]/g, "-")}_${record.orderId}.json`;
  const res = await fetch(`https://storage.yandexcloud.net/${encodeURIComponent(cfg.ORDERS_BUCKET)}/${key}`, {
    method: "PUT",
    headers: { "X-YaCloud-SubjectToken": token, "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify(record, null, 2),
  });
  if (!res.ok) throw new Error(`Object Storage ответил ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return key;
}

function letter(record) {
  const o = record.order;
  const lines = [
    `Заказ № ${record.orderId} с сайта, ${mskTime(record.receivedMs)} (МСК)`,
    "",
    `Имя: ${o.name}`,
    `Телефон: ${o.phone}`,
    `Получение: ${o.delivery === "delivery" ? "доставка" : "самовывоз"}`,
    ...(o.address ? [`Адрес: ${o.address}`] : []),
    ...(o.comment ? [`Комментарий: ${o.comment}`] : []),
    "",
    "Состав:",
    ...o.items.map((i) => `— ${i.title}, ${i.unit}: ${i.qty} × ${rub(i.price)} = ${rub(i.sum)}`),
    "",
    `Итого без доставки: ${rub(o.total)}`,
    "",
    "Покупатель отметил согласие на обработку персональных данных и ознакомление с условиями заказа.",
    "Заказ сохранён в хранилище заявок в Яндекс Облаке. Перезвоните покупателю в течение дня.",
  ];
  return {
    subject: `Заказ № ${record.orderId} на ${rub(o.total)}`,
    text: lines.join("\n"),
  };
}

async function sendEmail(record) {
  const pass = process.env.SMTP_PASSWORD;
  if (!pass) throw new Error("SMTP_PASSWORD не задан");
  transport ??= nodemailer.createTransport({
    host: cfg.SMTP_HOST,
    port: cfg.SMTP_PORT,
    secure: cfg.SMTP_PORT === 465,
    auth: { user: cfg.SMTP_USER, pass },
  });
  const { subject, text } = letter(record);
  await transport.sendMail({ from: `"Заказы с сайта" <${cfg.SMTP_USER}>`, to: cfg.ORDER_EMAIL_TO, subject, text });
}

async function sendWhatsApp(record) {
  const id = process.env.GREEN_API_ID_INSTANCE;
  const token = process.env.GREEN_API_TOKEN;
  if (!id || !token) throw new Error("GREEN_API_ID_INSTANCE или GREEN_API_TOKEN не заданы");
  // Только номер и сумма: персональные данные покупателя в WhatsApp не уходят.
  const message = `Новый заказ № ${record.orderId} с сайта на ${rub(record.order.total)}. Подробности в почте ${cfg.ORDER_EMAIL_TO}.`;
  const res = await fetch(`${cfg.GREEN_API_URL}/waInstance${id}/sendMessage/${token}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chatId: `${cfg.WHATSAPP_TO}@c.us`, message }),
  });
  if (!res.ok) throw new Error(`GREEN-API ответил ${res.status}`);
}

module.exports.handler = async function handler(event, context) {
  const h = headersOf(event);
  const origin = h.origin ?? "";
  const method = String(event.httpMethod ?? "").toUpperCase();

  if (method === "OPTIONS") return { statusCode: 204, headers: cors(origin), body: "" };
  if (method !== "POST") return reply(405, { ok: false, error: "Метод не поддерживается" }, origin);
  if (!cfg.ALLOWED_ORIGINS.includes(origin)) return reply(403, { ok: false, error: "Запрос не с сайта" }, origin);

  let raw = event.body ?? "";
  if (event.isBase64Encoded) raw = Buffer.from(raw, "base64").toString("utf8");
  if (Buffer.byteLength(raw) > cfg.MAX_BODY_BYTES) return reply(413, { ok: false, error: "Слишком большой запрос" }, origin);

  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    return reply(400, { ok: false, error: "Проверьте данные и отправьте ещё раз" }, origin);
  }
  if (!data || typeof data !== "object") return reply(400, { ok: false, error: "Проверьте данные и отправьте ещё раз" }, origin);

  const now = Date.now();
  // Ловушка для ботов: невидимое поле заполнено — делаем вид, что всё хорошо, и ничего не сохраняем.
  if (clean(data.website, 200)) return reply(200, { ok: true, orderId: newOrderId(now), total: 0 }, origin);
  if (!(Number(data.elapsedMs) >= cfg.MIN_FILL_MS)) return reply(400, { ok: false, error: "Слишком быстро. Проверьте данные и отправьте ещё раз" }, origin);

  const ip = event.requestContext?.identity?.sourceIp ?? h["x-forwarded-for"]?.split(",")[0]?.trim() ?? "unknown";
  if (rateLimited(ip, now)) return reply(429, { ok: false, error: "Слишком много заказов подряд. Позвоните, пожалуйста" }, origin);

  const { errors, order } = validate(data);
  if (errors.length) {
    const error = errors.includes("items") ? "Корзина изменилась. Обновите страницу и проверьте заказ" : "Проверьте данные и отправьте ещё раз";
    return reply(400, { ok: false, error, fields: errors }, origin);
  }

  const orderId = newOrderId(now);
  const record = {
    orderId,
    receivedAt: new Date(now).toISOString(),
    receivedMs: now,
    order,
    consent: { personalData: true, terms: true, consentPage: "/soglasie-pd/", policyPage: "/politika-pd/", termsPage: "/usloviya-zakaza/" },
    source: origin,
  };

  if (cfg.DRY_RUN) {
    console.log("DRY_RUN заказ", JSON.stringify({ orderId, total: order.total, items: order.items.length }));
    console.log(letter(record).text);
    return reply(200, { ok: true, orderId, total: order.total }, origin);
  }

  try {
    await saveToBucket(record, context?.token?.access_token);
  } catch (e) {
    console.error("Заказ не сохранён", orderId, e.message);
    return reply(502, { ok: false, error: "Не получилось принять заказ. Позвоните, пожалуйста" }, origin);
  }

  const [mail, wa] = await Promise.allSettled([sendEmail(record), sendWhatsApp(record)]);
  if (mail.status === "rejected") console.error("Письмо не отправлено", orderId, mail.reason?.message);
  if (wa.status === "rejected") console.error("WhatsApp не отправлен", orderId, wa.reason?.message);
  if (mail.status === "rejected" && wa.status === "rejected") {
    // Заказ лежит в бакете, но владелица о нём не узнала: просим покупателя позвонить.
    return reply(502, { ok: false, error: "Не получилось передать заказ. Позвоните, пожалуйста" }, origin);
  }
  return reply(200, { ok: true, orderId, total: order.total }, origin);
};

module.exports._test = { validate, rateLimited, hits, letter };
