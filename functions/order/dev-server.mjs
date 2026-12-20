// Локальная проверка функции: npm run dev в этой папке (DRY_RUN — ничего не отправляет).
// Сайт для проверки собирается с PUBLIC_ORDER_ENDPOINT=http://127.0.0.1:8787/
import http from "node:http";
import { createRequire } from "node:module";

const { handler } = createRequire(import.meta.url)("./index.js");
const port = Number(process.env.PORT ?? 8787);

http
  .createServer(async (req, res) => {
    let body = "";
    for await (const chunk of req) body += chunk;
    const out = await handler(
      { httpMethod: req.method, headers: req.headers, body, isBase64Encoded: false, requestContext: { identity: { sourceIp: req.socket.remoteAddress } } },
      { token: null },
    );
    res.writeHead(out.statusCode, out.headers);
    res.end(out.body);
  })
  .listen(port, "127.0.0.1", () => console.log(`Функция заказа (DRY_RUN): http://127.0.0.1:${port}/`));
