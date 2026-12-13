// Все контакты сайта живут здесь. Номера ниже — заглушки, заменить до публикации.

export const site = {
  name: "Hamburg & Zimt",
  tagline: "Дом немецкой выпечки",
  location: "Винсады, Кавминводы",
};

export const contacts = {
  phone: {
    // ЗАГЛУШКА: заменить на реальный номер. display — как показывать, href — для ссылки tel:
    display: "+7 (000) 000-00-00",
    href: "tel:+70000000000",
    placeholder: true,
  },
  whatsapp: {
    // ЗАГЛУШКА: номер в международном формате без «+», пробелов и скобок
    number: "70000000000",
    message: "Здравствуйте! Хочу заказать выпечку Hamburg & Zimt.",
    placeholder: true,
  },
};

export const whatsappHref = `https://wa.me/${contacts.whatsapp.number}?text=${encodeURIComponent(
  contacts.whatsapp.message,
)}`;

export const priceNote = "Стоимость и сроки уточним по телефону.";
