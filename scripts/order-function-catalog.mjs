// Копирует цены и единицы из src/data/products.json в functions/order/catalog.json:
// функция пересчитывает сумму сама и не верит ценам из браузера.
import { readFile, writeFile } from "node:fs/promises";

const products = JSON.parse(await readFile(new URL("../src/data/products.json", import.meta.url), "utf8"));
const catalog = products
  .filter((p) => p.available !== false)
  .map((p) => ({ id: p.id, title: p.title.replace(/\u00a0/g, " "), unit: p.unit.label.replace(/\u00a0/g, " "), price: p.price }));
const out = new URL("../functions/order/catalog.json", import.meta.url);
await writeFile(out, JSON.stringify(catalog, null, 2) + "\n");
console.log(`functions/order/catalog.json: ${catalog.length} позиции`);
