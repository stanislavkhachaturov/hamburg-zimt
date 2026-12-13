// Готовит логотипы для сайта из оригиналов в brand/ (растровые JPG от владельца).
// Рисунок не меняется: кремовый фон превращается в прозрачность, цвет линий сохраняется.
// Запуск: npm run logos
import sharp from "sharp";
import fs from "node:fs";

const out = "public/images";
fs.mkdirSync(out, { recursive: true });

// Кремовый фон оригиналов: G от 211 до 238. Линии логотипа: G около 0–50.
const BG = [250, 228, 200];
const G_BG = 208;
const G_INK = 12;

async function knockOut(input, { crop } = {}) {
  let img = sharp(input);
  if (crop) img = img.extract(crop);
  const { data, info } = await img.raw().toBuffer({ resolveWithObject: true });
  const rgba = Buffer.alloc(info.width * info.height * 4);
  for (let p = 0, q = 0; p < data.length; p += 3, q += 4) {
    const g = data[p + 1];
    const a = Math.min(1, Math.max(0, (G_BG - g) / (G_BG - G_INK)));
    for (let c = 0; c < 3; c++) {
      const v = a > 0.02 ? (data[p + c] - (1 - a) * BG[c]) / a : 0;
      rgba[q + c] = Math.min(255, Math.max(0, Math.round(v)));
    }
    rgba[q + 3] = Math.round(a * 255);
  }
  return sharp(rgba, { raw: { width: info.width, height: info.height, channels: 4 } }).trim({ threshold: 1 });
}

// Нижний край горизонтального логотипа обрезан посередине линии в самом файле, его убираем.
const horizontal = await knockOut("brand/logo-horizontal.jpg", { crop: { left: 0, top: 0, width: 700, height: 210 } });
const horizontalPng = await horizontal.png({ compressionLevel: 9 }).toBuffer();
fs.writeFileSync(`${out}/logo-horizontal.png`, horizontalPng);

const round = await knockOut("brand/logo-round.jpg");
const roundPng = await round.resize(720, 720, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png({ compressionLevel: 9 }).toBuffer();
fs.writeFileSync(`${out}/logo-round.png`, roundPng);

// Иконки: круглый логотип как есть, на родном креме.
const roundSrc = sharp("brand/logo-round.jpg").extract({ left: 14, top: 14, width: 1226, height: 1226 });
await roundSrc.clone().resize(180, 180).png().toFile("public/apple-touch-icon.png");
await roundSrc.clone().resize(192, 192).png().toFile("public/icon-192.png");
await roundSrc.clone().resize(512, 512).png().toFile("public/icon-512.png");
await roundSrc.clone().resize(48, 48).png().toFile("public/favicon-48.png");
await roundSrc.clone().resize(32, 32).png().toFile("public/favicon-32.png");

// Картинка для превью ссылки 1200×630: горизонтальный логотип на кремовом фоне сайта.
const ogLogo = await sharp(horizontalPng).resize({ width: 980 }).toBuffer();
await sharp({ create: { width: 1200, height: 630, channels: 3, background: "#f6ecdf" } })
  .composite([{ input: ogLogo, gravity: "center" }])
  .jpeg({ quality: 88, mozjpeg: true })
  .toFile("public/og.jpg");

console.log("Логотипы, иконки и og.jpg готовы");
