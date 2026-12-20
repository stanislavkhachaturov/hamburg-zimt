import type { CollectionEntry } from "astro:content";
import { productPages } from "../config/site";
import products from "../data/products.json";

const covers: Record<string, string> = {
  "gotovye-ili-zamorozhennye": "raw",
  "franzbroetchen-i-sinnabon": "tray",
  "otkuda-franzbroetchen": "tray",
  "nemeckiy-zavtrak": "brezel",
  "rozhdestvenskie-sladosti": "gebrannte-mandeln",
  "sladkoe-ili-solenoe-k-kofe": "vanillekipferl",
  "samovyvoz-v-vinsadah": "tray",
  "zakaz-k-opredelennomu-dnyu": "franzbroetchen",
};
const suggestions: Record<string, string> = {
  "samovyvoz-v-vinsadah": "brezel",
  "zakaz-k-opredelennomu-dnyu": "franzbroetchen",
  "sladkoe-ili-solenoe-k-kofe": "vanillekipferl",
};

export function blogInfo(post: CollectionEntry<"blog">) {
  const product = products.find(p => productPages[p.id]?.href === post.data.productHref)
    ?? products.find(p => p.id === suggestions[post.id]);
  const key = covers[post.id] ?? product?.id;
  const cover = key === "raw"
    ? { file: "brezel-raw-tray.jpg", alt: "Замороженные заготовки на противне", position: "50% 50%" }
    : key === "tray"
      ? { file: "hero-buns-tray.jpg", alt: "Гамбургские булочки с корицей на тёмном подносе", position: "50% 50%" }
      : products.find(p => p.id === key)?.photo ?? products[0].photo;
  const words = (post.body ?? "").replace(/\]\([^)]+\)/g, "]").match(/[\p{L}\p{N}]+/gu)?.length ?? 0;
  return { cover, product, minutes: Math.max(1, Math.ceil(words / 180)) };
}

export const formatDate = (date: Date) =>
  new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(date);
