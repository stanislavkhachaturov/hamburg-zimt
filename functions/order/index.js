"use strict";
// Приём заказа из корзины сайта. Yandex Cloud Functions, Node.js 22, точка входа index.handler.
// Порядок: проверка → письмо на ящик Яндекс Почты (серверы в России, ч. 5 ст. 18 152-ФЗ).
// Письмо — единственная запись заказа: если оно не ушло, заказ не принят и посетитель видит просьбу позвонить.

const crypto = require("node:crypto");
const nodemailer = require("nodemailer");
const cfg = require("./config");
const catalog = require("./catalog.json");

const products = new Map(catalog.map((p) => [p.id, p]));
const { variants, quote } = require("./shipping.mjs");
for (const id of variants) {
  const p = products.get(id);
  if (p) products.set(id + "-frozen", { ...p, id: id + "-frozen", title: p.title + " — допеку дома (заморожено)" });
}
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
      items.push({ id: p.id, title: variants.includes(p.id) && data.city !== undefined ? p.title + " — готовая выпечка" : p.title, unit: p.unit, price: p.price, qty, sum: p.price * qty });
    }
  }
  const total = items.reduce((s, i) => s + i.sum, 0);
  const city = delivery === "delivery" ? clean(data.city, 100).replace(/[\r\n]/g, " ") : "";
  const shipping = quote(city, total, Number(data.minutes));
  return { errors, order: { name, phone, delivery, city, shipping, address, comment, items, total } };
}

function newOrderId(now) {
  const d = new Date(now + 3 * 60 * 60 * 1000); // МСК
  const mmdd = `${String(d.getUTCMonth() + 1).padStart(2, "0")}${String(d.getUTCDate()).padStart(2, "0")}`;
  return `${mmdd}-${crypto.randomInt(1000, 10000)}`;
}

function mskTime(now) {
  return new Intl.DateTimeFormat("ru-RU", { timeZone: "Europe/Moscow", dateStyle: "long", timeStyle: "short" }).format(new Date(now));
}

function letter(record) {
  const o = record.order;
  const lines = [
    `Заказ № ${record.orderId} с сайта, ${mskTime(record.receivedMs)} (МСК)`,
    "",
    `Имя: ${o.name}`,
    `Телефон: ${o.phone}`,
    `Получение: ${o.delivery === "delivery" ? "доставка" : "самовывоз"}`,
    ...(o.city ? [`Населённый пункт: ${o.city}`] : []),
    ...(o.address ? [`Адрес: ${o.address}`] : []),
    ...(o.comment ? [`Комментарий: ${o.comment}`] : []),
    "",
    "Состав:",
    ...o.items.map((i) => `— ${i.title}, ${i.unit}: ${i.qty} × ${rub(i.price)} = ${rub(i.sum)}`),
    "",
    `Итого без доставки: ${rub(o.total)}`,
    "",
    ...(o.delivery === "delivery" ? (o.shipping ? [
      `Доставка${o.shipping.estimate ? " (ориентировочно, уточнить маршрут)" : ""}: ${rub(o.shipping.fee)}`,
      `Всего${o.shipping.estimate ? " ориентировочно" : ""}: ${rub(o.shipping.total)}`,
    ] : ["Согласовать доставку по телефону"]) : []),
    "Покупатель отметил согласие на обработку персональных данных и ознакомление с условиями заказа.",
    "Перезвоните покупателю в течение дня.",
  ];
  return {
    subject: `Заказ № ${record.orderId} на ${rub(o.total)}`,
    text: lines.join("\n"),
  };
}

function mailOptions(record) {
  return { from: `"Заказы с сайта" <${cfg.SMTP_USER}>`, to: cfg.ORDER_EMAIL_TO, ...letter(record) };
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
  await transport.sendMail(mailOptions(record));
}

module.exports.handler = async function handler(event) {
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
  if (data.action === "address") {
    const source = event.requestContext?.identity?.sourceIp || "unknown";
    const [status, body] = await require("./address").suggest(data, source, now);
    return reply(status, body, origin);
  }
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
    await sendEmail(record);
  } catch (e) {
    console.error("Письмо не отправлено", orderId, e.message);
    return reply(502, { ok: false, error: "Не получилось передать заказ. Позвоните, пожалуйста" }, origin);
  }
  return reply(200, { ok: true, orderId, total: order.total }, origin);
};

module.exports._test = { validate, rateLimited, hits, letter, mailOptions };
