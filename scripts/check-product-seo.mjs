// Проверяем именно HTML после сборки и файлы, которые уйдут в бакет.
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { rates } from "../functions/order/shipping.mjs";

const catalog = JSON.parse(readFileSync("src/data/products.json","utf8")).filter(p => p.available);
function schema(path, type) {
  const html = readFileSync(join("dist", path, "index.html"), "utf8");
  const blocks = Array.from(html.matchAll(/<script\b[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi), m => JSON.parse(m[1]));
  const found = blocks.filter(b => b["@type"] === type);
  assert.equal(found.length, 1, path + " — " + type);
  return found[0];
}
const items = schema("/", "ItemList").itemListElement;
assert.equal(items.length, catalog.length);
const seen = new Set();
for (const item of items) {
  const url = new URL(item.url);
  const product = schema(url.pathname, "Product");
  const row = catalog.find(p => p.id === product.sku);
  assert(row && !seen.has(row.id), item.url);
  seen.add(row.id);
  assert.equal(product.url, item.url);
  assert.equal(product.name, row.title.replaceAll("\u00a0"," "));
  assert(product.description?.trim() && product.brand?.name);
  assert.equal(product.offers.price, row.price);
  assert.equal(product.offers.priceCurrency, "RUB");
  assert(product.offers.hasMerchantReturnPolicy?.returnPolicyCategory);
  const photo = new URL(product.image);
  assert.equal(photo.origin, url.origin);
  assert(statSync(join("dist",decodeURIComponent(photo.pathname))).size > 0, product.image);
  console.log("Product OK", product.url, product.image);
}
const service = schema("/dostavka/", "Service");
assert.equal(service.offers.length, rates.filter(r => !r.minutes).length * 2);
console.log("SEO OK:",seen.size,"products,",service.offers.length,"delivery offers");
