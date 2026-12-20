"use strict";
// Несекретные настройки функции. Любое значение можно переопределить переменной окружения с тем же именем.
// Пароль приложения Яндекс Почты здесь не хранится: только в переменной окружения функции SMTP_PASSWORD.

const env = process.env;
const list = (v) => String(v).split(",").map((s) => s.trim()).filter(Boolean);

module.exports = {
  // С каких адресов сайта принимать заказы (CORS)
  ALLOWED_ORIGINS: list(env.ALLOWED_ORIGINS ?? "https://www.hamburg-zimt.ru,https://hamburg-zimt.ru"),
  // Письма уходят с ящика SMTP_USER на все адреса ORDER_EMAIL_TO (через запятую)
  SMTP_HOST: env.SMTP_HOST ?? "smtp.yandex.ru",
  SMTP_PORT: Number(env.SMTP_PORT ?? 465),
  SMTP_USER: env.SMTP_USER ?? "lenkhach@yandex.ru",
  ORDER_EMAIL_TO: list(env.ORDER_EMAIL_TO ?? "lenkhach@yandex.ru,maschuk-stas@yandex.ru"),
  // Защита от спама
  MIN_FILL_MS: Number(env.MIN_FILL_MS ?? 3000),
  RATE_LIMIT_PER_IP: Number(env.RATE_LIMIT_PER_IP ?? 5),
  RATE_LIMIT_WINDOW_MS: Number(env.RATE_LIMIT_WINDOW_MS ?? 60 * 60 * 1000),
  MAX_BODY_BYTES: 8 * 1024,
  MAX_PER_ITEM: 50,
  // DRY_RUN=1 — ничего не сохранять и не отправлять, только печатать в лог (для локальной проверки)
  DRY_RUN: env.DRY_RUN === "1",
};
