// Все контакты, реквизиты и общие настройки сайта живут здесь.

// Название на сайте только русское: «Hamburg & Zimt» латиницей без зарегистрированного товарного знака
// и без равнозначного русского дубля использовать нельзя (ст. 10.1 ЗоЗПП, ч. 2 ст. 3 53-ФЗ).
// Латиница остаётся только внутри оригинальных картинок-логотипов, текстом её на сайте нет.
export const site = {
  name: "Дом немецкой выпечки",
  location: "Винсады, Кавминводы",
  description:
    "Домашняя немецкая выпечка на заказ: гамбургские булочки с корицей, немецкие крендели, ванильные рогалики, миндаль в карамели и жасминовый чай с манго и ананасом. Доставка по КМВ: Пятигорск, Ессентуки, Кисловодск, Железноводск, Минеральные Воды, Лермонтов. Цены на сайте.",
};

// Зона доставки (решение владельца 20.12.2026): все города и посёлки КМВ. Самовывоз — из Винсадов.
// Крупные города перечислены для поиска и разметки главной; deliveryAreaText — для условий заказа.
export const serviceCities = ["Пятигорск", "Ессентуки", "Кисловодск", "Железноводск", "Минеральные Воды", "Лермонтов"];
export const serviceCitiesText = `${serviceCities.slice(0, -1).join(", ")} и\u00A0${serviceCities.at(-1)}`;
export const deliveryAreaText = "все города и\u00A0посёлки КМВ";

// Подтверждение прав на сайт в поисковиках. Коды выдают кабинеты Яндекс Вебмастера и Google Search Console
// (метатег «content» из HTML-тега); пока строка пустая, метатег не выводится.
export const searchVerification = { yandex: "", google: "Zbbr2tcCohUuRryCV-kwmNzYC7LNGTDFGJL0YGamdAg" };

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
    message: "Здравствуйте! Хочу заказать немецкую выпечку.",
  },
  email: {
    // Электронная почта обязательна для любого сайта (ч. 2 ст. 10 149-ФЗ)
    address: "lenkhach@yandex.ru",
  },
};

export const links = {
  phone: contacts.phone.href,
  whatsapp: `https://wa.me/${contacts.whatsapp.number}?text=${encodeURIComponent(contacts.whatsapp.message)}`,
  email: `mailto:${contacts.email.address}`,
};

export const deliveryNote = "Выберите населённый пункт при оформлении, чтобы узнать стоимость доставки.";
export const frozenPriceNote = "Готовая выпечка и замороженные заготовки стоят одинаково. Можно добавить оба варианта.";

// Приём заказов из корзины. endpoint — адрес Yandex Cloud Function (functions/order), задаётся при сборке
// переменной PUBLIC_ORDER_ENDPOINT. Пока он пуст, корзина работает, а отправка просит позвонить или написать.
export const orders = {
  endpoint: (import.meta.env.PUBLIC_ORDER_ENDPOINT ?? "").trim(),
  callbackNote: "Владелица свяжется с\u00A0вами в\u00A0течение дня, чтобы подтвердить заказ, доставку и\u00A0сроки.",
  // Защита от спама: форму нельзя отправить быстрее, чем через столько миллисекунд после открытия.
  minFillMs: 3000,
  maxPerItem: 50,
};

export const formatRub = (n: number) => `${new Intl.NumberFormat("ru-RU").format(n)}\u00A0₽`;

// Сведения о продавце: ст. 9 Закона о защите прав потребителей, п. 22 Правил продажи товаров (постановление № 657),
// ч. 2 ст. 10 149-ФЗ. Пустая строка "" скрывает поле. Пока не заполнено ни одно, в подвале одна строка с почтой и телефоном;
// как только появится хотя бы одно поле, подвал показывает блок «Сведения о продавце» со всеми заполненными полями.
export const seller = {
  // ФИО полностью, как в документах
  name: "Хачатурова Елена Владимировна",
  // Самозанятая без статуса ИП: ОГРНИП у неё нет, поле ogrnip не заполняется
  status: "Самозанятая (плательщик налога на профессиональный доход)",
  // ИНН, только цифры
  inn: "615434094910",
  // ОГРНИП, только цифры (15 цифр); только для ИП, у самозанятой пусто
  ogrnip: "",
  // Адрес без улицы и дома по решению владелицы (печёт дома): населённый пункт по адресному реестру
  // (Предгорный муниципальный округ, село Винсады). Остаточный риск описан в docs/rf-law-checklist.md.
  address: "Ставропольский край, Предгорный муниципальный округ, село Винсады",
  // Как получить заказ: точный адрес владелица не публикует
  pickup: "по договорённости по телефону",
  // Режим работы
  hours: "Ежедневно, 10:00–20:00",
};

// Строки блока «Сведения о продавце»: только заполненные.
export const sellerRows: [label: string, value: string][] = (
  [
    ["Продавец", seller.name],
    ["Статус", seller.status],
    ["ИНН", seller.inn],
    ["ОГРНИП", seller.ogrnip],
    ["Адрес", seller.address],
    ["Выдача и доставка", seller.pickup],
    ["Режим работы", seller.hours],
  ] as [string, string][]
).filter(([, value]) => Boolean(value));

// Оператор персональных данных для политики и согласия. Пока ФИО не заполнено, оператор называется по сайту,
// после заполнения seller подставляются ФИО, статус, ИНН, ОГРНИП и адрес.
export const operatorLine = seller.name
  ? [
      seller.name,
      seller.status && seller.status.charAt(0).toLowerCase() + seller.status.slice(1),
      seller.inn && `ИНН ${seller.inn}`,
      seller.ogrnip && `ОГРНИП ${seller.ogrnip}`,
      seller.address,
    ]
      .filter(Boolean)
      .join(", ")
  : `владелец сайта «${site.name}»`;

// Яндекс Метрика. Не включать, пока владелица не подала уведомление в Роскомнадзор
// и не опубликованы политика и согласие. Счётчик грузится только после «Принять» в баннере.
export const analytics = {
  enabled: false,
  yandexMetrikaId: null as number | null,
};

export const legalPages = {
  policy: { href: "/politika-pd/", title: "Политика обработки персональных данных" },
  consent: { href: "/soglasie-pd/", title: "Согласие на обработку персональных данных" },
  terms: { href: "/usloviya-zakaza/", title: "Условия заказа" },
};

export const nav = [
  { href: "/#history", label: "История" },
  { href: "/#baking", label: "Ассортимент" },
  { href: "/#delivery", label: "Доставка" },
  { href: "/#order", label: "Как заказать" },
  { href: "/#faq", label: "Вопросы" },
  { href: "/blog/", label: "Блог" },
];

// Страницы товаров. Цены и фото берутся из products.json, адрес страницы задаётся здесь.
export const productPages: Record<string, { href: string; title: string; description: string }> = {
  franzbroetchen: {
    href: "/bulochki-s-koricey/",
    title: "Гамбургские булочки с корицей",
    description:
      "Гамбургская булочка с корицей Franzbrötchen: слоистое тесто, готовые булочки и замороженные заготовки. Цена на сайте, доставка по КМВ.",
  },
  brezel: {
    href: "/brezel/",
    title: "Немецкий крендель с солью",
    description: "Немецкий крендель, брецель Brezel, на сливочном масле с крупной солью. Цена на сайте, доставка по КМВ.",
  },
  vanillekipferl: {
    href: "/vanilnye-rogaliki/",
    title: "Ванильные рогалики",
    description: "Ванильные рогалики Vanillekipferl: миндальные полумесяцы в сахарной пудре, коробочка 200 г. Доставка по КМВ.",
  },
  "jasmine-tea": {
    href: "/zhasminovyy-chay/",
    title: "Жасминовый чай с манго и ананасом",
    description: "Жасминовый чай с натуральным пюре манго и ананаса. Бутылочка 0,5 л. Доставка по КМВ и самовывоз в Винсадах.",
  },
  "gebrannte-mandeln": {
    href: "/mindal-v-karameli/",
    title: "Миндаль в карамели с корицей",
    description: "Миндаль в карамели с корицей Gebrannte Mandeln, пакет 100 г. Цена на сайте, доставка по КМВ.",
  },
};

// Официальные профили появятся позже. Пустая строка скрывает ссылку.
export const profiles = {
  yandexBusiness: "",
  googleBusiness: "",
};

if (sellerRows.length === 0 && import.meta.env.PROD) {
  console.warn("\n[Дом немецкой выпечки] Сведения о продавце в src/config/site.ts (seller) пока пусты: в подвале только почта и телефон\n");
}
