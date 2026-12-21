import { getImage } from "astro:assets";
import type { ImageMetadata } from "astro";
import type { CollectionEntry } from "astro:content";
import { site } from "../config/site";

const photos = import.meta.glob<{ default: ImageMetadata }>("../assets/photos/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG,WEBP}", {
  eager: true,
});

const plain = (text: string) => text.replace(/\u00a0/g, " ");

export async function productJsonLd(entry: CollectionEntry<"products">, pageUrl: URL, path: string) {
  const src = Object.entries(photos).find(([file]) => file.endsWith(`/${entry.data.photo.file}`))?.[1].default;
  if (!src) throw new Error("Нет фотографии товара: " + entry.data.photo.file);
  const image = await getImage({ src, width: Math.min(src.width, 1200), format: "jpg" });
  const url = new URL(path, pageUrl).href;
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": url + "#product",
    mainEntityOfPage: url,
    sku: entry.id,
    name: plain(entry.data.title),
    alternateName: entry.data.name,
    description: plain([entry.data.lead, ...entry.data.description].join(" ")),
    image: new URL(image.src, pageUrl).href,
    brand: { "@type": "Brand", name: site.name },
    url,
    offers: {
      "@type": "Offer",
      price: entry.data.price,
      priceCurrency: "RUB",
      availability: entry.data.available ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      seller: { "@id": new URL("/#bakery", pageUrl).href },
      url,
      hasMerchantReturnPolicy: {
        "@type": "MerchantReturnPolicy",
        applicableCountry: "RU",
        returnPolicyCategory: "https://schema.org/MerchantReturnNotPermitted",
        merchantReturnLink: new URL("/usloviya-zakaza/", pageUrl).href,
      },
    },
  };
}

export function breadcrumbJsonLd(pageUrl: URL, items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: new URL(item.path, pageUrl).href,
    })),
  };
}
