import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";

// Адрес сайта нужен для абсолютных ссылок на og.jpg и canonical.
// Задаётся переменной PUBLIC_SITE_URL; при деплое из GitHub Actions без неё берётся https://<имя бакета>.
const site = process.env.PUBLIC_SITE_URL || undefined;

export default defineConfig({
  site,
  output: "static",
  // Страницы собираются как папка/index.html: бакет отдаёт их по адресам вида /politika-pd/.
  build: { format: "directory" },
  devToolbar: { enabled: false },
  vite: {
    plugins: [tailwindcss()],
  },
});
