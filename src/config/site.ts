// Все контакты, реквизиты и общие настройки сайта живут здесь.
// Всё с пометкой placeholder: true — заглушки, заменить до публикации.

export const site = {
  name: "Hamburg & Zimt",
  tagline: "Дом немецкой выпечки",
  location: "Винсады, Кавминводы",
  description:
    "Домашняя немецкая выпечка на заказ: гамбургские булочки с корицей, немецкие крендели, ванильные рогалики. Винсады, Кавминводы.",
};

// Русская строка бренда рядом с вордмарком первого экрана.
// Латинский бренд без русского дубля допустим только после регистрации товарного знака,
// поэтому строка по умолчанию включена. Решение за владелицей.
export const brandRu = {
  enabled: true,
  text: "Гамбург и корица",
  // true — русская строка над латинской. Роспотребнадзор (разъяснение от 27.05.2026) считает
  // некорректным, когда русский текст идёт вторым; порядок выбирает владелица.
  first: false,
};

export const contacts = {
  phone: {
    // display — как показывать на сайте, href — номер для ссылки tel: (+7 и 10 цифр без пробелов)
    display: "+7 (000) 000-00-00",
    href: "tel:+70000000000",
    placeholder: true,
  },
  whatsapp: {
    // Номер в международном формате без «+», пробелов и скобок
    number: "70000000000",
    message: "Здравствуйте! Хочу заказать выпечку Hamburg & Zimt.",
    placeholder: true,
  },
  telegram: {
    // Имя пользователя без @, как в ссылке t.me/имя
    username: "username",
    placeholder: true,
  },
  email: {
    // Электронная почта обязательна для любого сайта (ч. 2 ст. 10 149-ФЗ)
    address: "name@example.com",
    placeholder: true,
  },
};

export const links = {
  phone: contacts.phone.href,
  whatsapp: `https://wa.me/${contacts.whatsapp.number}?text=${encodeURIComponent(contacts.whatsapp.message)}`,
  telegram: `https://t.me/${contacts.telegram.username}`,
  email: `mailto:${contacts.email.address}`,
};

export const priceNote = "Стоимость и сроки уточним по телефону.";

// Сведения о продавце (физлицо: самозанятая или ИП). Заполнить, когда решится статус.
// Пустая строка "" скрывает поле. Значения в квадратных скобках показываются как заглушки.
export const seller = {
  name: "[ФИО продавца]",
  // «Самозанятая, плательщик налога на профессиональный доход» или «Индивидуальный предприниматель»
  status: "[Статус: самозанятая или ИП]",
  // Для самозанятой — ИНН, для ИП — ОГРНИП и ИНН
  registration: "[ИНН или ОГРНИП]",
  // Какой адрес достаточен для физлица (ст. 10 149-ФЗ), уточнить у юриста
  address: "[Адрес]",
  hours: "[Режим работы]",
};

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

export const isPlaceholder = (v: string) => v.startsWith("[");

const placeholders = [
  contacts.phone.placeholder && "телефон",
  contacts.whatsapp.placeholder && "WhatsApp",
  contacts.telegram.placeholder && "Telegram",
  contacts.email.placeholder && "e-mail",
  Object.values(seller).some(isPlaceholder) && "реквизиты продавца",
].filter(Boolean);

if (placeholders.length && import.meta.env.PROD) {
  console.warn(`\n[Hamburg & Zimt] Заглушки в src/config/site.ts: ${placeholders.join(", ")}\n`);
}
