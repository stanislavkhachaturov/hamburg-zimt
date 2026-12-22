export const bakeryPhotos = {
  "franzbroetchen-board": { file: "franzbroetchen-layers.jpg", alt: "Булочки с корицей на деревянной доске у ёлки", position: "50% 100%" },
  "brezel-open": { file: "brezel-open.jpg", alt: "Три брецеля с крупной солью в открытой коробке у окна", position: "50% 85%" },
  "vanillekipferl-box": { file: "vanillekipferl-box.jpg", alt: "Ванильные рогалики в сахарной пудре в открытой коробке", position: "50% 77%" },
  "franzbroetchen-winter": { file: "franzbroetchen-winter.jpg", alt: "Гамбургские булочки с корицей на деревянном подносе у окна", position: "50% 95%" },
  "franzbroetchen-wrap": { file: "franzbroetchen-wrap.jpg", alt: "Булочка с корицей в индивидуальной упаковке", position: "50% 60%" },
  "brezel-wrap": { file: "brezel-wrap.jpg", alt: "Брецель в прозрачной упаковке с этикеткой пекарни", position: "50% 60%" },
  "mandeln-pack": { file: "gebrannte-mandeln-pack.jpg", alt: "Прозрачный пакет с карамелизованным миндалём и бумажной этикеткой на красной коробке", position: "50% 42%" },
  "mandeln-caramel": { file: "mandeln-caramel.jpg", alt: "Миндаль в карамели с корицей крупным планом", position: "50% 50%" },
  "franzbroetchen-curl": { file: "franzbroetchen-curl.jpg", alt: "Тонкие слои теста с корицей и кристаллами сахара", position: "55% 50%" },
  "brezel-box": { file: "brezel-box.jpg", alt: "Брецели в крафтовой коробке с бечёвкой и этикеткой пекарни", position: "50% 85%" },
  "franzbroetchen-oven": { file: "franzbroetchen-oven.jpg", alt: "Булочки с корицей и румяной слоистой корочкой в духовке", position: "40% 50%" },
};

type PhotoKey = keyof typeof bakeryPhotos;
export const productPhotos: Record<string, PhotoKey[]> = {
  franzbroetchen: ["franzbroetchen-board", "franzbroetchen-curl", "franzbroetchen-winter", "franzbroetchen-oven", "franzbroetchen-wrap"],
  brezel: ["brezel-open", "brezel-box", "brezel-wrap"],
  vanillekipferl: ["vanillekipferl-box"],
  "gebrannte-mandeln": ["mandeln-pack"],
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
