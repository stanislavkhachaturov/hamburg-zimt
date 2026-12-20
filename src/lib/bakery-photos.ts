export const bakeryPhotos = {
  "franzbroetchen-board": { file: "franzbroetchen-layers.jpg", alt: "Булочки с корицей на деревянной доске у ёлки", position: "50% 100%" },
  "brezel-open": { file: "brezel-open.webp", alt: "Три брецеля с крупной солью в открытой коробке у окна", position: "50% 85%" },
  "vanillekipferl-box": { file: "vanillekipferl-box.webp", alt: "Ванильные рогалики в сахарной пудре в открытой коробке", position: "50% 77%" },
  "franzbroetchen-winter": { file: "franzbroetchen-winter.webp", alt: "Гамбургские булочки с корицей на деревянном подносе у окна", position: "50% 95%" },
  "franzbroetchen-wrap": { file: "franzbroetchen-wrap.webp", alt: "Булочка с корицей в индивидуальной упаковке", position: "50% 60%" },
  "brezel-wrap": { file: "brezel-wrap.webp", alt: "Брецель в прозрачной упаковке с этикеткой пекарни", position: "50% 60%" },
  "mandeln-caramel": { file: "mandeln-caramel.webp", alt: "Миндаль в карамели с корицей крупным планом", position: "50% 50%" },
  "franzbroetchen-curl": { file: "franzbroetchen-curl.webp", alt: "Тонкие слои теста с корицей и кристаллами сахара", position: "55% 50%" },
  "brezel-box": { file: "brezel-box.webp", alt: "Брецели в крафтовой коробке с бечёвкой и этикеткой пекарни", position: "50% 85%" },
  "franzbroetchen-oven": { file: "franzbroetchen-oven.webp", alt: "Булочки с корицей и румяной слоистой корочкой в духовке", position: "40% 50%" },
};

type PhotoKey = keyof typeof bakeryPhotos;
export const productPhotos: Record<string, PhotoKey[]> = {
  franzbroetchen: ["franzbroetchen-board", "franzbroetchen-curl", "franzbroetchen-winter", "franzbroetchen-oven", "franzbroetchen-wrap"],
  brezel: ["brezel-open", "brezel-box", "brezel-wrap"],
  vanillekipferl: ["vanillekipferl-box"],
  "gebrannte-mandeln": ["mandeln-caramel"],
};

export const articlePhotos: Record<string, PhotoKey> = {
  "gotovye-ili-zamorozhennye": "franzbroetchen-oven",
  "franzbroetchen-i-sinnabon": "franzbroetchen-curl",
  "vanillekipferl-i-rogaliki": "vanillekipferl-box",
  "samovyvoz-v-vinsadah": "brezel-box",
  "rozhdestvenskie-sladosti": "mandeln-caramel",
  "zakaz-k-opredelennomu-dnyu": "franzbroetchen-wrap",
  "nemeckiy-zavtrak": "franzbroetchen-winter",
};
