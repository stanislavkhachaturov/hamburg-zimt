// Все контакты, реквизиты и общие настройки сайта живут здесь.

export const site = {
  name: "Hamburg & Zimt",
  tagline: "Дом немецкой выпечки",
  location: "Винсады, Кавминводы",
  description:
    "Домашняя немецкая выпечка на заказ: гамбургские булочки с корицей, немецкие крендели, ванильные рогалики. Винсады, Кавминводы.",
};

// Русская строка бренда «Гамбург и корица»: на вывеске первого экрана, рядом с каждым логотипом,
// в title, og:site_name и подвале. «Дом немецкой выпечки» переводом названия не считается:
// иностранный текст должен совпадать с русским по содержанию (ч. 2 ст. 3 53-ФЗ, ст. 10.1 ЗоЗПП),
// поэтому без зарегистрированного товарного знака строка должна быть включена.
export const brandRu = {
  enabled: true,
  text: "Гамбург и корица",
  // true — на вывеске русская строка над латинской. Роспотребнадзор (разъяснение от 27.05.2026)
  // считает некорректным, когда русский текст идёт вторым.
  first: true,
};

// «Гамбург и корица (Hamburg & Zimt)» или просто «Hamburg & Zimt», если русская строка выключена.
export const brandName = brandRu.enabled ? `${brandRu.text} (${site.name})` : site.name;
// «Дом немецкой выпечки «Гамбург и корица» (Hamburg & Zimt)» — для title, og:site_name и подвала.
export const brandFull = brandRu.enabled
  ? `${site.tagline} «${brandRu.text}» (${site.name})`
  : `${site.tagline} ${site.name}`;

// Пометка к каждому упоминанию WhatsApp (ч. 2 ст. 13.15 КоАП): Meta Platforms Inc. в перечне
// запрещённых организаций Минюста. Звёздочка ставится рядом со словом WhatsApp.
export const metaNote =
  "WhatsApp принадлежит компании Meta Platforms Inc., которая признана экстремистской организацией; её деятельность в\u00A0России запрещена.";

// Один номер для звонка и WhatsApp: 11 цифр без «+», пробелов и скобок.
const phoneDigits = "79896110019";

export const contacts = {
  phone: {
    // display — как показывать на сайте, href — ссылка tel: (+7 и 10 цифр без пробелов)
    display: "+7 (989) 611-00-19",
    href: `tel:+${phoneDigits}`,
  },
  whatsapp: {
    // Тот же номер, что у телефона
    number: phoneDigits,
    message: "Здравствуйте! Хочу заказать выпечку «Гамбург и корица».",
  },
  email: {
    // Электронная почта обязательна для любого сайта (ч. 2 ст. 10 149-ФЗ)
    address: "elena.sakladni@gmail.com",
  },
};

export const links = {
  phone: contacts.phone.href,
  whatsapp: `https://wa.me/${contacts.whatsapp.number}?text=${encodeURIComponent(contacts.whatsapp.message)}`,
  email: `mailto:${contacts.email.address}`,
};

export const priceNote = "Стоимость и сроки уточним по телефону.";

// Сведения о продавце (ст. 9 ЗоЗПП, п. 8 Правил продажи, ст. 10 149-ФЗ). Показываются в подвале одной строкой
// вместе с почтой и телефоном. Пустая строка "" скрывает поле: заполнить, когда владелица оформит статус.
export const seller = {
  // ФИО продавца
  name: "",
  // «Самозанятая, плательщик налога на профессиональный доход» или «Индивидуальный предприниматель»
  status: "",
  // Для самозанятой ИНН, для ИП ОГРНИП и ИНН, например «ИНН 000000000000»
  registration: "",
  // Адрес: какой достаточен для физлица (ст. 10 149-ФЗ), уточнить у юриста
  address: "",
  // Режим работы, например «Ежедневно, 9:00–20:00»
  hours: "",
};

// Заполненные сведения о продавце по порядку, пустые пропускаются.
export const sellerDetails = Object.values(seller).filter(Boolean);
// Оператор персональных данных для политики и согласия: продавец без режима работы, плюс почта.
export const operatorDetails = [seller.name, seller.status, seller.registration, seller.address, contacts.email.address].filter(Boolean);

// Яндекс Метрика. Не включать, пока владелица не подала уведомление в Роскомнадзор
// и не опубликованы политика и согласие. Счётчик грузится только после «Принять» в баннере.
export const analytics = {
  enabled: false,
  yandexMetrikaId: null as number | null,
};

export const legalPages = {
  policy: { href: "/politika-pd/", title: "Политика обработки персональных данных" },
  consent: { href: "/soglasie-pd/", title: "Согласие на обработку персональных данных" },
};

export const nav = [
  { href: "/#history", label: "История" },
  { href: "/#baking", label: "Выпечка" },
  { href: "/#delivery", label: "Доставка" },
  { href: "/#order", label: "Как заказать" },
  { href: "/#faq", label: "Вопросы" },
];

if (sellerDetails.length === 0 && import.meta.env.PROD) {
  console.warn("\n[Hamburg & Zimt] Сведения о продавце в src/config/site.ts (seller) пока пусты: в подвале только почта и телефон\n");
}
