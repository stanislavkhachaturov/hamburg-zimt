"use strict";
// Несекретные настройки функции. Любое значение можно переопределить переменной окружения с тем же именем.
// Пароль приложения Яндекс Почты и токены GREEN-API здесь не хранятся: только в Lockbox или переменных функции.

const env = process.env;
const list = (v) => String(v).split(",").map((s) => s.trim()).filter(Boolean);

module.exports = {
  // С каких адресов сайта принимать заказы (CORS)
  ALLOWED_ORIGINS: list(env.ALLOWED_ORIGINS ?? "https://www.hamburg-zimt.ru,https://hamburg-zimt.ru"),
  // Закрытый бакет для заявок в Yandex Object Storage (не бакет сайта!)
  ORDERS_BUCKET: env.ORDERS_BUCKET ?? "",
  // Ящик для заказов: письма уходят с него и на него
  SMTP_HOST: env.SMTP_HOST ?? "smtp.yandex.ru",
  SMTP_PORT: Number(env.SMTP_PORT ?? 465),
  SMTP_USER: env.SMTP_USER ?? "lenkhach@yandex.ru",
  ORDER_EMAIL_TO: env.ORDER_EMAIL_TO ?? "lenkhach@yandex.ru",
  // GREEN-API: адрес API из личного кабинета (apiUrl), получатель уведомлений — телефон владелицы
  GREEN_API_URL: (env.GREEN_API_URL ?? "https://api.green-api.com").replace(/\/+$/, ""),
  WHATSAPP_TO: env.WHATSAPP_TO ?? "79896110019",
  // Защита от спама
  MIN_FILL_MS: Number(env.MIN_FILL_MS ?? 3000),
  RATE_LIMIT_PER_IP: Number(env.RATE_LIMIT_PER_IP ?? 5),
  RATE_LIMIT_WINDOW_MS: Number(env.RATE_LIMIT_WINDOW_MS ?? 60 * 60 * 1000),
  MAX_BODY_BYTES: 8 * 1024,
  MAX_PER_ITEM: 50,
  // DRY_RUN=1 — ничего не сохранять и не отправлять, только печатать в лог (для локальной проверки)
  DRY_RUN: env.DRY_RUN === "1",
};
