// Готовит логотипы для сайта из оригиналов в brand/ (растровые JPG от владельца).
// Рисунок не меняется: кремовый фон превращается в прозрачность, цвет линий сохраняется.
// Запуск: npm run logos
import sharp from "sharp";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";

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

// Логотипы двухцветные, поэтому палитра из 256 цветов на глаз неотличима от полноцветного PNG,
// а файл в 3–4 раза легче. Каждый килобайт здесь — плата за трафик при наплыве ботов.
const palette = (quality) => ({ palette: true, quality, effort: 10, compressionLevel: 9 });
await sharp(horizontalPng).png(palette(100)).toFile(`${out}/logo-horizontal.png`);

// Круглый логотип показывается не шире 168 CSS-пикселей: 512 px хватает и для экранов с плотностью 3x.
const round = await knockOut("brand/logo-round.jpg");
await round.resize(512, 512, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png(palette(100)).toFile(`${out}/logo-round.png`);

// Иконки: круглый логотип как есть, на родном креме.
const roundSrc = sharp("brand/logo-round.jpg").extract({ left: 14, top: 14, width: 1226, height: 1226 });
await roundSrc.clone().resize(180, 180).png(palette(100)).toFile("public/apple-touch-icon.png");
await roundSrc.clone().resize(192, 192).png(palette(100)).toFile("public/icon-192.png");
await roundSrc.clone().resize(512, 512).png(palette(90)).toFile("public/icon-512.png");
await roundSrc.clone().resize(48, 48).png(palette(100)).toFile("public/favicon-48.png");
await roundSrc.clone().resize(32, 32).png(palette(100)).toFile("public/favicon-32.png");

// Prata из Fontsource лежит в WOFF, а libvips читает только TTF/OTF: распаковываем таблицы во временный TTF.
function woffToTtf(woffPath) {
  const w = fs.readFileSync(woffPath);
  const n = w.readUInt16BE(12);
  const tables = [];
  for (let i = 0; i < n; i++) {
    const e = 44 + i * 20;
    const [off, comp, orig] = [w.readUInt32BE(e + 4), w.readUInt32BE(e + 8), w.readUInt32BE(e + 12)];
    const raw = w.subarray(off, off + comp);
    tables.push({ tag: w.subarray(e, e + 4), sum: w.readUInt32BE(e + 16), data: comp < orig ? zlib.inflateSync(raw) : raw });
  }
  const pow = 2 ** Math.floor(Math.log2(n));
  const head = Buffer.alloc(12 + n * 16);
  w.copy(head, 0, 4, 8);
  head.writeUInt16BE(n, 4);
  head.writeUInt16BE(pow * 16, 6);
  head.writeUInt16BE(Math.log2(pow), 8);
  head.writeUInt16BE(n * 16 - pow * 16, 10);
  const chunks = [head];
  let offset = head.length;
  tables.forEach((t, i) => {
    const r = 12 + i * 16;
    t.tag.copy(head, r);
    head.writeUInt32BE(t.sum, r + 4);
    head.writeUInt32BE(offset, r + 8);
    head.writeUInt32BE(t.data.length, r + 12);
    const padded = Buffer.alloc(Math.ceil(t.data.length / 4) * 4);
    t.data.copy(padded);
    chunks.push(padded);
    offset += padded.length;
  });
  const file = path.join(os.tmpdir(), "prata-cyrillic.ttf");
  fs.writeFileSync(file, Buffer.concat(chunks));
  return file;
}

// Картинка для превью ссылки 1200×630: горизонтальный логотип на кремовом фоне сайта,
// под ним русская строка бренда, как под логотипом в шапке сайта.
const ogLogo = await sharp(horizontalPng).resize({ width: 980 }).toBuffer();
const ogLogoH = (await sharp(ogLogo).metadata()).height;
const ruLine = await sharp({
  text: {
    text: '<span foreground="#6b1c26">Гамбург и корица</span>',
    font: "Prata 46",
    fontfile: woffToTtf("node_modules/@fontsource/prata/files/prata-cyrillic-400-normal.woff"),
    rgba: true,
    dpi: 72,
  },
})
  .png()
  .toBuffer();
const ruMeta = await sharp(ruLine).metadata();
const ogTop = Math.round((630 - ogLogoH - 18 - ruMeta.height) / 2);
await sharp({ create: { width: 1200, height: 630, channels: 3, background: "#f6ecdf" } })
  .composite([
    { input: ogLogo, top: ogTop, left: 110 },
    { input: ruLine, top: ogTop + ogLogoH + 18, left: 1050 - ruMeta.width },
  ])
  .jpeg({ quality: 88, mozjpeg: true })
  .toFile("public/og.jpg");

console.log("Логотипы, иконки и og.jpg готовы");
