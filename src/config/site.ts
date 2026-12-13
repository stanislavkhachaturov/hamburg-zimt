// Все контакты и общие тексты сайта живут здесь.
// Всё с пометкой placeholder: true — заглушки, заменить до публикации.

export const site = {
  name: "Hamburg & Zimt",
  tagline: "Дом немецкой выпечки",
  location: "Винсады, Кавминводы",
  description:
    "Домашняя немецкая выпечка на заказ: гамбургские Franzbrötchen с корицей, брецели, ванильные полумесяцы. Винсады, Кавминводы.",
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
};

export const links = {
  phone: contacts.phone.href,
  whatsapp: `https://wa.me/${contacts.whatsapp.number}?text=${encodeURIComponent(contacts.whatsapp.message)}`,
  telegram: `https://t.me/${contacts.telegram.username}`,
};

export const priceNote = "Стоимость и сроки уточним по телефону.";

// Сведения о продавце для подвала. Заполнить, когда решится статус (самозанятая или ИП).
export const seller = {
  placeholder: true,
  lines: ["ФИО продавца", "ИНН или ОГРНИП", "Статус: самозанятая или ИП"],
};

export const nav = [
  { href: "#history", label: "История" },
  { href: "#baking", label: "Выпечка" },
  { href: "#delivery", label: "Доставка" },
  { href: "#order", label: "Как заказать" },
  { href: "#faq", label: "Вопросы" },
];

const placeholders = [
  contacts.phone.placeholder && "телефон",
  contacts.whatsapp.placeholder && "WhatsApp",
  contacts.telegram.placeholder && "Telegram",
  seller.placeholder && "реквизиты продавца",
].filter(Boolean);

if (placeholders.length && import.meta.env.PROD) {
  console.warn(`\n[Hamburg & Zimt] Заглушки в src/config/site.ts: ${placeholders.join(", ")}\n`);
}
