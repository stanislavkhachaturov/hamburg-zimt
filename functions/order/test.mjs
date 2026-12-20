import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

process.env.DRY_RUN = "1";
process.env.ALLOWED_ORIGINS = "https://www.hamburg-zimt.ru";
const require = createRequire(import.meta.url);
const { handler, _test } = require("./index.js");

const origin = "https://www.hamburg-zimt.ru";
const good = {
  name: "Анна",
  phone: "+7 (900) 123-45-67",
  delivery: "delivery",
  address: "Винсады, ул. Тестовая, 1",
  comment: "",
  website: "",
  consent: true,
  terms: true,
  elapsedMs: 8000,
  items: [
    { id: "franzbroetchen", qty: 4 },
    { id: "vanillekipferl", qty: 1 },
  ],
  total: 1,
};
let ipN = 0;
const call = (body, { o = origin, method = "POST", ip } = {}) =>
  handler(
    { httpMethod: method, headers: { Origin: o }, body: typeof body === "string" ? body : JSON.stringify(body), requestContext: { identity: { sourceIp: ip ?? `10.0.0.${++ipN}` } } },
    {},
  );

test("принимает правильный заказ и сам считает сумму", async () => {
  const r = await call(good);
  const b = JSON.parse(r.body);
  assert.equal(r.statusCode, 200);
  assert.equal(b.ok, true);
  assert.equal(b.total, 4 * 250 + 400);
  assert.match(b.orderId, /^\d{4}-\d{4}$/);
  assert.equal(r.headers["Access-Control-Allow-Origin"], origin);
});

test("чужой сайт получает 403 без CORS-заголовка", async () => {
  const r = await call(good, { o: "https://evil.example" });
  assert.equal(r.statusCode, 403);
  assert.equal(r.headers["Access-Control-Allow-Origin"], undefined);
});

test("OPTIONS отвечает 204", async () => {
  const r = await call("", { method: "OPTIONS" });
  assert.equal(r.statusCode, 204);
});

test("ловушка для ботов: ok, но без суммы", async () => {
  const r = await call({ ...good, website: "http://spam" });
  assert.equal(JSON.parse(r.body).total, 0);
});

test("слишком быстрая отправка отклоняется", async () => {
  const r = await call({ ...good, elapsedMs: 500 });
  assert.equal(r.statusCode, 400);
});

test("без согласия и с плохим телефоном — ошибки полей", async () => {
  const r = await call({ ...good, consent: false, phone: "123" });
  const b = JSON.parse(r.body);
  assert.equal(r.statusCode, 400);
  assert.deepEqual(b.fields.sort(), ["consent", "phone"]);
});

test("неизвестный товар и огромное количество отклоняются", async () => {
  assert.equal((await call({ ...good, items: [{ id: "cake", qty: 1 }] })).statusCode, 400);
  assert.equal((await call({ ...good, items: [{ id: "brezel", qty: 999 }] })).statusCode, 400);
});

test("самовывоз без адреса проходит", async () => {
  const r = await call({ ...good, delivery: "pickup", address: "" });
  assert.equal(r.statusCode, 200);
});

test("лимит заявок с одного IP", async () => {
  _test.hits.clear();
  const codes = [];
  for (let i = 0; i < 7; i++) codes.push((await call(good, { ip: "10.9.9.9" })).statusCode);
  assert.deepEqual(codes, [200, 200, 200, 200, 200, 429, 429]);
});

test("слишком большой запрос", async () => {
  const r = await call(JSON.stringify({ ...good, comment: "x".repeat(10000) }));
  assert.equal(r.statusCode, 413);
});

test("письмо без IP и с составом", () => {
  const { order } = _test.validate(good);
  const { subject, text } = _test.letter({ orderId: "1219-1234", receivedMs: Date.now(), order });
  assert.match(subject, /1219-1234/);
  assert.match(text, /Гамбургская булочка с корицей, шт\.: 4 × 250/);
  assert.doesNotMatch(text, /10\.0\.0/);
});

test("письмо уходит с lenkhach@yandex.ru на оба адреса", () => {
  const { order } = _test.validate(good);
  const m = _test.mailOptions({ orderId: "1219-1234", receivedMs: Date.now(), order });
  assert.equal(m.from, '"Заказы с сайта" <lenkhach@yandex.ru>');
  assert.deepEqual(m.to, ["lenkhach@yandex.ru", "maschuk-stas@yandex.ru"]);
  assert.match(m.subject, /1219-1234/);
});
