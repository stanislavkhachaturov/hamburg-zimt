import { defineCollection } from "astro:content";
import { file } from "astro/loaders";
import { z } from "astro/zod";

// Ассортимент. Один файл src/data/products.json — карточки на сайте, корзина и прайс функции приёма заказов
// (npm run order-function:catalog копирует цены в functions/order/catalog.json).
const photo = z.object({
  file: z.string(),
  ratio: z.enum(["4:5", "5:4", "3:2"]),
  title: z.string(),
  shot: z.string(),
  caption: z.string(),
  alt: z.string(),
  // Какую часть фото держать в рамке, если пропорции снимка и рамки разные (CSS object-position).
  position: z.string().optional(),
});

const products = defineCollection({
  loader: file("src/data/products.json"),
  schema: z.object({
    // title — русское название (по закону идёт первым), name — немецкое, вторым и не крупнее
    title: z.string(),
    name: z.string(),
    pronunciation: z.string(),
    subtitle: z.string(),
    lead: z.string(),
    description: z.array(z.string()),
    composition: z.array(z.string()),
    formats: z.array(z.object({ id: z.string(), title: z.string(), text: z.string() })),
    photo,
    // Обязательные сведения о товаре (п. 2 ст. 10 ЗоЗПП, ТР ТС 022/2011). null — «уточните при заказе».
    // preparation — способ допекания, только у позиций с замороженными заготовками.
    facts: z.object({
      ingredients: z.string().nullable(),
      allergens: z.string().nullable(),
      weight: z.string().nullable(),
      shelfLife: z.string().nullable(),
      nutrition: z.string().nullable(),
      storage: z.string().nullable(),
      preparation: z.string().nullable().optional(),
    }),
    order: z.number(),
    featured: z.boolean().default(false),
    available: z.boolean().default(true),
    // Цена в рублях за единицу продажи. unit.label — в корзине и письме, unit.per — в карточке после цены.
    price: z.number().int().positive(),
    unit: z.object({ label: z.string(), per: z.string() }),
  }),
});

export const collections = { products };
