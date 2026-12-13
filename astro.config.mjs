import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";

// Адрес сайта нужен для абсолютных ссылок на og.jpg и canonical.
// Задаётся переменной PUBLIC_SITE_URL; на Vercel без неё берётся продакшен-домен проекта.
const site =
  process.env.PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : undefined);

export default defineConfig({
  site,
  output: "static",
  devToolbar: { enabled: false },
  vite: {
    plugins: [tailwindcss()],
  },
});
