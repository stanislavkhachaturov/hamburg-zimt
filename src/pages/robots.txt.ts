import type { APIRoute } from "astro";

// Всё открыто для поисковиков. Карта сайта нужна Яндексу и Google для обхода и указана в самом robots.txt.
export const GET: APIRoute = ({ site }) => {
  const lines = ["User-agent: *", "Allow: /", ""];
  if (site) lines.push(`Sitemap: ${new URL("/sitemap-index.xml", site).href}`, "");
  return new Response(lines.join("\n"), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
};
