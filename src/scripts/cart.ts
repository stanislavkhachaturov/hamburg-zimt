import { quote, rates, directoryParts } from "../../functions/order/shipping.mjs";
// Корзина без библиотек. Состав хранится в localStorage (только id и количество), личные данные — нигде в браузере.

type Product = { id: string; title: string; per: string; price: number; thumb: string | null; position: string };
type Config = { endpoint: string; minFillMs: number; maxPerItem: number };
type Items = Record<string, number>;
type Step = "cart" | "checkout" | "done" | "offline";

const STORAGE_KEY = "dnv-cart-v1";
const MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000;

const rub = (n: number) => `${new Intl.NumberFormat("ru-RU").format(n)}\u00A0₽`;
const reduceMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function plural(n: number, one: string, few: string, many: string) {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}

// A leading 8 or 7 is a trunk prefix only when 11 digits follow: 10-digit numbers
// may legitimately start with 8 (Krasnodar 861, Stavropol 879).
function phoneDigits(raw: string) {
  const t = raw.trim();
  const masked = t.startsWith("+7");
  let d = (masked ? t.slice(2) : t).replace(/\D/g, "");
  if (d.length >= 11 && (d[0] === "8" || d[0] === "7")) d = d.slice(1);
  return d.slice(0, 10);
}

export function formatPhone(raw: string) {
  const d = phoneDigits(raw);
  if (!d) return "";
  let out = "+7 (" + d.slice(0, 3);
  if (d.length >= 3) out += ")";
  if (d.length > 3) out += " " + d.slice(3, 6);
  if (d.length > 6) out += "-" + d.slice(6, 8);
  if (d.length > 8) out += "-" + d.slice(8, 10);
  return out;
}
function load(catalog: Map<string, Product>, max: number): Items {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    if (!raw || typeof raw !== "object" || Date.now() - Number(raw.ts) > MAX_AGE_MS) return {};
    const items: Items = {};
    for (const [id, q] of Object.entries(raw.items ?? {})) {
      const n = Math.floor(Number(q));
      if (catalog.has(id) && n > 0) items[id] = Math.min(n, max);
    }
    return items;
  } catch {
    return {};
  }
}

const places: string[] = rates.flatMap(r => r.places);
const normalize = (s: string) => s.toLowerCase().replace(/ё/g,"е").replace(/\s+/g," ").trim();
const withoutPrefix = (s: string) => s.trim().replace(/^(?:г|город|с|село|пос|п|пос[её]лок|ст-ца|станица|х|хутор)(?:\.\s*|\s+)/i,"");
function parseAddress(raw: string) {
  const full = raw.trim();
  const input = withoutPrefix(full).replace(/\s+/g," ");
  const known = places.find(place => {
    const start = normalize(input.slice(0,place.length));
    return start === normalize(place) && (!input[place.length] || /[\s,;]/.test(input[place.length]));
  });
  const first = input.split(/[,;]/)[0].trim();
  const city = known ?? (first.length < input.length && !/\d/.test(first) && first.length <= 100 ? first : "");
  const rest = input.slice(city.length).replace(/^[\s,;]+/,"");
  // Короткий адрес передаём целиком для совместимости с минимальной длиной на сервере.
  const address = city && rest.length >= 5 ? rest : full;
  return { city, address, valid: full.length >= 5 && !!rest && /\d/.test(rest) && /[а-яёa-z]/i.test(rest) };
}

function renderReceipt(box: HTMLElement, method: string, city: string, sum: number, done = false) {
  box.replaceChildren();
  function row(label: string, value: string, grand = false) {
    const line = document.createElement("div");
    const title = document.createElement("span");
    const amount = document.createElement("strong");
    title.textContent = label;
    amount.textContent = value;
    if (grand) line.className = "grand-total";
    line.append(title, amount);
    box.append(line);
  }
  function note(text: string) {
    const p = document.createElement("p");
    p.textContent = text;
    box.append(p);
  }
  row("Товары", rub(sum));
  if (method === "pickup") {
    row("Самовывоз", "Бесплатно");
    row("Итого", rub(sum), true);
  } else if (method === "delivery") {
    const result = quote(city, sum);
    if (!result) {
      row("Доставка", "Уточним");
      note(city || done ? "Стоимость доставки согласуем по телефону." : "Начните адрес с города или посёлка для расчёта доставки.");
      return;
    }
    const approx = result.estimate ? "≈ " : "";
    row("Доставка", result.fee ? approx + rub(result.fee) : "Бесплатно");
    row("Итого", approx + rub(result.total), true);
    if (!done && result.gap) note("До бесплатной доставки ещё " + rub(result.gap));
    if (result.estimate) note("Предварительный расчёт. Подтвержу стоимость по телефону.");
  }
}

export function initCart() {
  const data = document.getElementById("cart-catalog");
  const fab = document.getElementById("cart-fab") as HTMLButtonElement | null;
  const root = document.getElementById("cart-root");
  const panel = document.getElementById("cart-panel");
  if (!data || !fab || !root || !panel) return;

  const { catalog: list, config } = JSON.parse(data.textContent ?? "{}") as { catalog: Product[]; config: Config };
  const catalog = new Map(list.map((p) => [p.id, p]));
  let items = load(catalog, config.maxPerItem);
  let step: Step = "cart";
  let formOpenedAt = 0;
  let lastFocus: HTMLElement | null = null;
  let sending = false;

  const q = <T extends Element>(sel: string, el: ParentNode = root) => el.querySelector<T>(sel)!;
  const qa = <T extends Element>(sel: string, el: ParentNode = document) => [...el.querySelectorAll<T>(sel)];
  const form = q<HTMLFormElement>('[data-step="checkout"]');
  const listEl = q<HTMLUListElement>("[data-cart-list]");
  const badge = fab.querySelector<HTMLElement>("[data-cart-count]")!;
  const badgeLabel = fab.querySelector<HTMLElement>("[data-cart-count-label]")!;
  const heading = q<HTMLElement>("[data-cart-heading]");

  const count = () => Object.values(items).reduce((a, b) => a + b, 0);
  const total = () => Object.entries(items).reduce((s, [id, n]) => s + (catalog.get(id)?.price ?? 0) * n, 0);

  function save() {
    try {
      if (count() === 0) localStorage.removeItem(STORAGE_KEY);
      else localStorage.setItem(STORAGE_KEY, JSON.stringify({ items, ts: Date.now() }));
    } catch {
      /* приватный режим: корзина живёт до перезагрузки */
    }
  }

  function setQty(id: string, n: number) {
    const next = Math.max(0, Math.min(config.maxPerItem, n));
    if (next === 0) delete items[id];
    else items[id] = next;
    save();
    render();
  }

  function bump() {
    if (reduceMotion()) return;
    badge.classList.remove("is-bump");
    void badge.offsetWidth;
    badge.classList.add("is-bump");
  }

  function pulse(el: Element | null) {
    if (!el || reduceMotion()) return;
    el.classList.remove("cart-pulse");
    void (el as HTMLElement).offsetWidth;
    el.classList.add("cart-pulse");
  }

  function fly(from: Element) {
    if (reduceMotion()) return;
    const img = from.closest("article")?.querySelector<HTMLImageElement>("figure img");
    if (!img || !img.currentSrc) return;
    const a = img.getBoundingClientRect();
    const b = fab!.getBoundingClientRect();
    if (a.bottom < 0 || a.top > innerHeight) {
      // фото ушло за экран — летим от кнопки
      const s = from.getBoundingClientRect();
      a.x = s.x;
      a.y = s.y;
    }
    const ghost = document.createElement("img");
    ghost.src = img.currentSrc;
    ghost.alt = "";
    ghost.className = "cart-fly";
    ghost.style.objectPosition = getComputedStyle(img).objectPosition;
    const startX = Math.max(8, Math.min(innerWidth - 64, a.x + a.width / 2 - 28));
    const startY = Math.max(8, Math.min(innerHeight - 64, a.y + Math.min(a.height, 240) / 2 - 28));
    ghost.style.left = `${startX}px`;
    ghost.style.top = `${startY}px`;
    document.body.appendChild(ghost);
    const dx = b.x + b.width / 2 - 28 - startX;
    const dy = b.y + b.height / 2 - 28 - startY;
    ghost
      .animate(
        [
          { transform: "translate(0,0) scale(1)", opacity: 1 },
          { transform: `translate(${dx * 0.55}px, ${dy * 0.35 - 60}px) scale(0.8)`, opacity: 1, offset: 0.55 },
          { transform: `translate(${dx}px, ${dy}px) scale(0.3)`, opacity: 0.2 },
        ],
        { duration: 620, easing: "cubic-bezier(0.4, 0, 0.2, 1)" },
      )
      .finished.then(() => {
        ghost.remove();
        bump();
        pulse(fab);
      })
      .catch(() => ghost.remove());
  }

  function renderCards() {
    for (const card of qa<HTMLElement>("[data-cart-item]")) {
      const id = card.dataset.cartItem!;
      const n = items[id] ?? 0;
      q<HTMLElement>("[data-cart-controls]", card).hidden = false;
      const add = q<HTMLButtonElement>("[data-cart-add]", card);
      const stepper = q<HTMLElement>("[data-cart-stepper]", card);
      const hadFocus = card.contains(document.activeElement);
      add.hidden = n > 0;
      stepper.hidden = n === 0;
      q<HTMLOutputElement>("[data-cart-qty]", card).textContent = String(n);
      q<HTMLButtonElement>("[data-cart-inc]", card).disabled = n >= config.maxPerItem;
      if (hadFocus && document.activeElement === document.body) {
        (n > 0 ? q<HTMLButtonElement>("[data-cart-inc]", card) : add).focus();
      }
    }
  }

  function renderFab() {
    const n = count();
    badge.textContent = String(n);
    badgeLabel.textContent = `: ${n} ${plural(n, "позиция", "позиции", "позиций")}`;
    if (n > 0 && fab!.hidden) {
      fab!.hidden = false;
      requestAnimationFrame(() => requestAnimationFrame(() => fab!.classList.add("is-visible")));
    } else if (n === 0 && !fab!.hidden) {
      fab!.classList.remove("is-visible");
      window.setTimeout(() => {
        if (count() === 0) fab!.hidden = true;
      }, reduceMotion() ? 0 : 300);
    }
  }

  function rowHtml(p: Product, n: number, controls: boolean) {
    const li = document.createElement("li");
    li.dataset.id = p.id;
    const thumb = p.thumb
      ? `<img class="cart-thumb" src="${p.thumb}" alt="" width="64" height="64" style="object-position:${p.position}" loading="lazy">`
      : `<span class="cart-thumb" aria-hidden="true"></span>`;
    li.innerHTML = `${thumb}
      <span class="cart-name"></span>
      <span class="cart-line-total">${rub(p.price * n)}</span>
      ${
        controls
          ? `<span class="cart-row-controls">
        <span class="qty" role="group">
          <button type="button" class="btn btn-secondary qty-btn" data-row-dec>−</button>
          <output class="qty-value">${n}</output>
          <button type="button" class="btn btn-secondary qty-btn" data-row-inc ${n >= config.maxPerItem ? "disabled" : ""}>+</button>
        </span>
        <button type="button" class="link-nav cart-remove underline decoration-1 underline-offset-4" data-row-remove>Удалить</button>
      </span>`
          : `<span class="cart-unit">${n} × ${rub(p.price)} ${p.per}</span>`
      }`;
    li.querySelector(".cart-name")!.textContent = p.title;
    if (controls) {
      const unit = document.createElement("span");
      unit.className = "cart-unit";
      unit.textContent = `${rub(p.price)} ${p.per}`;
      li.querySelector(".cart-name")!.append(document.createElement("br"), unit);
      li.querySelector(".qty")!.setAttribute("aria-label", `${p.title}: количество`);
      li.querySelector("[data-row-dec]")!.setAttribute("aria-label", `Убрать одну позицию: ${p.title}`);
      li.querySelector("[data-row-inc]")!.setAttribute("aria-label", `Добавить ещё: ${p.title}`);
      li.querySelector("[data-row-remove]")!.setAttribute("aria-label", `Удалить из корзины: ${p.title}`);
    }
    return li;
  }

  function renderList() {
    const focusId = (document.activeElement as HTMLElement | null)?.closest<HTMLElement>("li[data-id]")?.dataset.id;
    const focusKind = (document.activeElement as HTMLElement | null)?.matches("[data-row-inc]") ? "inc" : "dec";
    // Сохраняем строки и уже декодированные фотографии при изменении количества.
    for (const row of Array.from(listEl.querySelectorAll<HTMLLIElement>("li[data-id]"))) {
      if (!items[row.dataset.id!]) row.remove();
    }
    let index = 0;
    for (const p of list) {
      const n = items[p.id];
      if (!n) continue;
      const row = listEl.children.item(index++) as HTMLLIElement | null;
      if (!row || row.dataset.id !== p.id) {
        listEl.insertBefore(rowHtml(p,n,true), row);
        continue;
      }
      const qty = row.querySelector<HTMLOutputElement>(".qty-value")!;
      if (qty.textContent === String(n)) continue;
      qty.textContent = String(n);
      row.querySelector(".cart-line-total")!.textContent = rub(p.price * n);
      row.querySelector<HTMLButtonElement>("[data-row-inc]")!.disabled = n >= config.maxPerItem;
    }
    const empty = count() === 0;
    q<HTMLElement>("[data-cart-empty]").hidden = !empty;
    q<HTMLElement>("[data-cart-summary]").hidden = empty;
    qa<HTMLElement>("[data-cart-total]", root!).forEach((el) => (el.textContent = rub(total())));
    updateQuote();
    if (focusId) {
      const row = listEl.querySelector<HTMLElement>(`li[data-id="${focusId}"]`);
      const target = row?.querySelector<HTMLButtonElement>(focusKind === "inc" ? "[data-row-inc]:not([disabled])" : "[data-row-dec]");
      (target ?? row?.querySelector<HTMLElement>("[data-row-dec]") ?? heading).focus();
    }
  }

  function render() {
    renderCards();
    renderFab();
    if (step === "cart" || step === "checkout") renderList();
    if (step === "checkout" && count() === 0) show("cart");
  }

  function show(next: Step) {
    if (next !== "checkout") closeOptions();
    step = next;
    for (const el of qa<HTMLElement>("[data-step]", root!)) el.hidden = el.dataset.step !== next;
    heading.textContent = next === "checkout" ? "Оформление заказа" : next === "done" ? "Заказ отправлен" : "Корзина";
    if (next === "checkout") formOpenedAt = Date.now();
    if (next === "cart" || next === "checkout") renderList();
    q<HTMLElement>(".cart-scroll").scrollTop = 0;
  }

  // Открытие и закрытие панели
  const focusables = () =>
    qa<HTMLElement>('button:not([disabled]):not([hidden]), a[href], input:not([type="hidden"]):not([tabindex="-1"]), textarea', panel).filter(
      (el) => el.offsetParent !== null,
    );

  const viewport = window.visualViewport;
  const scrollArea = q<HTMLElement>(".cart-scroll");
  function fitCart() {
    if (root!.hidden || window.innerWidth >= 768) return;
    root!.style.setProperty("--cart-y", (viewport?.pageTop ?? window.scrollY) + "px");
    root!.style.setProperty("--cart-h", (viewport?.height ?? window.innerHeight) + "px");
    if (document.activeElement !== addressInput) return;
    const field = addressInput.getBoundingClientRect();
    const area = scrollArea.getBoundingClientRect();
    const space = Math.min(148, Math.max(0, area.height - field.height - 16));
    options.style.maxHeight = Math.max(48,space) + "px";
    if (field.bottom + space + 6 > area.bottom || field.top < area.top)
      scrollArea.scrollTop += field.top - area.top - 8;
  }
  viewport?.addEventListener("resize", fitCart);
  viewport?.addEventListener("scroll", fitCart);
  window.addEventListener("resize", fitCart);
  window.addEventListener("scroll", fitCart, {passive:true});

  function open() {
    if (step === "done" || step === "offline") show(count() ? "cart" : "cart");
    lastFocus = document.activeElement as HTMLElement | null;
    root!.hidden = false;
    document.documentElement.classList.add("cart-open");
    fitCart();
    document.dispatchEvent(new CustomEvent("scroll-lock", { detail: true }));
    requestAnimationFrame(() => requestAnimationFrame(() => root!.classList.add("is-open")));
    renderList();
    panel!.focus({preventScroll:true});
  }

  function close() {
    closeOptions();
    root!.classList.remove("is-open");
    document.documentElement.classList.remove("cart-open");
    document.dispatchEvent(new CustomEvent("scroll-lock", { detail: false }));
    const done = () => {
      root!.hidden = true;
      if (step === "done") show("cart");
    };
    if (reduceMotion() || window.innerWidth < 768) done();
    else window.setTimeout(done, 340);
    (lastFocus && document.contains(lastFocus) && !lastFocus.closest("#cart-root") ? lastFocus : fab!.hidden ? document.body : fab!).focus?.({preventScroll:true});
  }

  fab.addEventListener("click", open);
  root.addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    if (t.closest("[data-cart-close]")) return close();
    const go = t.closest<HTMLElement>("[data-cart-go]");
    if (go) {
      show(go.dataset.cartGo as Step);
      (step === "checkout" ? q<HTMLInputElement>("#order-name") : heading).focus();
      return;
    }
    const row = t.closest<HTMLElement>("li[data-id]");
    if (!row || step !== "cart") return;
    const id = row.dataset.id!;
    if (t.closest("[data-row-inc]")) setQty(id, (items[id] ?? 0) + 1), bump();
    else if (t.closest("[data-row-dec]")) setQty(id, (items[id] ?? 0) - 1);
    else if (t.closest("[data-row-remove]")) {
      if (reduceMotion()) return setQty(id, 0);
      row.classList.add("is-leaving");
      window.setTimeout(() => setQty(id, 0), 200);
    }
  });
  document.addEventListener("keydown", (e) => {
    if (root.hidden) return;
    if (e.key === "Escape") {
      e.preventDefault();
      close();
    } else if (e.key === "Tab") {
      const f = focusables();
      if (!f.length) return;
      const first = f[0];
      const last = f[f.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === panel)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  // Кнопки в карточках
  document.addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    const card = t.closest<HTMLElement>("[data-cart-item]");
    if (!card) return;
    const id = card.dataset.cartItem!;
    if (t.closest("[data-cart-add]")) {
      const btn = t.closest("[data-cart-add]")!;
      setQty(id, 1);
      fly(btn);
      if (reduceMotion()) bump();
      pulse(q("[data-cart-stepper]", card));
      q<HTMLButtonElement>("[data-cart-inc]", card).focus();
    } else if (t.closest("[data-cart-inc]")) {
      setQty(id, (items[id] ?? 0) + 1);
      bump();
      pulse(q("[data-cart-qty]", card));
    } else if (t.closest("[data-cart-dec]")) {
      setQty(id, (items[id] ?? 0) - 1);
      if (items[id]) pulse(q("[data-cart-qty]", card));
    }
  });

  window.addEventListener("storage", (e) => {
    if (e.key !== STORAGE_KEY) return;
    items = load(catalog, config.maxPerItem);
    render();
  });

  // Оформление
  const phone = q<HTMLInputElement>("#order-phone");
  phone.addEventListener("input", () => {
    const atEnd = phone.selectionStart === phone.value.length;
    phone.value = formatPhone(phone.value);
    if (atEnd) phone.setSelectionRange(phone.value.length, phone.value.length);
  });
  phone.addEventListener("focus", () => {
    if (!phone.value) phone.value = "+7 (";
  });
  phone.addEventListener("blur", () => {
    if (phoneDigits(phone.value).length === 0) phone.value = "";
  });

  const addressInput = q<HTMLInputElement>("#order-address");
  const options = q<HTMLElement>("#address-options");
  const summary = q<HTMLElement>("[data-quote]");
  const hint = q<HTMLElement>("[data-address-status]");
  const pickupNote = q<HTMLElement>("[data-pickup-note]");
  let pending: AbortController | undefined;
  let delay: number | undefined;
  let active = -1;
  let matches: string[] = [];
  function closeOptions() {
    window.clearTimeout(delay);
    pending?.abort();
    pending = undefined;
    hint.textContent = "";
    active = -1;
    options.hidden = true;
    addressInput.setAttribute("aria-expanded", "false");
    addressInput.removeAttribute("aria-activedescendant");
  }
  function suggest() {
    closeOptions();
    const raw = addressInput.value.trim();
    const prefix = normalize(withoutPrefix(raw));
    if (!prefix) return;
    const towns = places.filter(p => normalize(p).startsWith(prefix)).slice(0,7);
    matches = towns;
    if (towns.length) return drawOptions();

    const cut = raw.search(/(?:^|[\s,;])(?:кв(?:артира)?|подъезд|под|этаж|эт|домофон|офис|телефон|тел|код|комната|парадная)(?=[.\s\d:№]|$)/i);
    const parts = (cut < 0 ? raw : raw.slice(0,cut)).trim().replace(/[,;]+$/,"");
    const extra = parts.match(/\d[а-яa-z]?\s*([,;]\s*\d+)$/i)?.[1] ?? "";
    const text = (extra ? parts.slice(0,-extra.length) : parts).trim();
    const tail = (extra ? ", кв. " + extra.slice(1).trim() : "") +
      (cut < 0 ? "" : ", " + raw.slice(cut).replace(/^[\s,;]+/,"").replace(/^кв(?:артира)?\.?\s*(?=\d)/i,"кв. "));
    const {city,address} = parseAddress(text);
    if (city && normalize(withoutPrefix(text)) === normalize(city)) return;
    const house = city && address !== text && address.match(/^(.+?)[,\s]+(?:(?:дом|д)\.?\s*)?(\d+[а-яa-z]?(?:\/\d+)?)$/i);
    if (house && !/(?:^|\s)(?:корпус|корп|стр|к)\.?$/i.test(house[1])) {
      const street = house[1].replace(/[,;]+$/,"").trim();
      const formatted = city + ", " + street.charAt(0).toUpperCase() + street.slice(1) + ", д. " + house[2] + tail;
      if (formatted !== raw && formatted.length <= 200) matches = [formatted];
    }
    drawOptions();
    if (!city || !config.endpoint) return;
    const rest = withoutPrefix(text).replace(/\s+/g," ").slice(city.length).replace(/^[\s,;]+/,"");
    const keys = directoryParts(city, rest);
    if (!keys || (tail && !keys.house)) return;
    delay = window.setTimeout(async () => {
      const current = new AbortController();
      pending = current;
      const timeout = window.setTimeout(() => current.abort(), 12000);
      try {
        const response = await fetch(config.endpoint,{
          method:"POST", headers:{"Content-Type":"text/plain;charset=UTF-8"},
          credentials:"omit", referrerPolicy:"no-referrer",
          body:JSON.stringify({action:"address",...keys}),signal:current.signal
        });
        if (!response.ok) return;
        const body = await response.json();
        if (current.signal.aborted || pending !== current || !Array.isArray(body.items) || active >= 0) return;
        const results = (body.items as string[]).filter(v => typeof v === "string" && normalize(v).startsWith(normalize(city) + ", ") &&
          (!keys.house || normalize(v).split(", ").some(part => /^(?:д|дом|влд|зд|стр)\.?\s/.test(part) && part.split(" ").pop() === normalize(keys.house))) &&
          (!(tail || house) || /, (?:д|дом|влд|зд|стр)\.?\s*\d/i.test(v)))
          .map(v => v + tail).filter(v => v.length <= 200 && v !== raw);
        if (results.length) {
          matches = results;
          drawOptions();
        }
      } catch {
        // Keep local formatting available while offline.
      } finally {
        window.clearTimeout(timeout);
        if (pending === current && !matches.length && !house && !tail)
          hint.textContent = "Можно продолжить ввод вручную";
      }
    },320);
  }
  function drawOptions() {
    if (!matches.length) return;
    options.replaceChildren(...matches.map((city, i) => {
      const item = document.createElement("li");
      item.id = "address-option-" + i;
      item.setAttribute("role", "option");
      item.textContent = city;
      item.addEventListener("click", () => selectPlace(city));
      return item;
    }));
    options.hidden = false;
    addressInput.setAttribute("aria-expanded", "true");
  }
  function selectPlace(city: string) {
    addressInput.value = /, (?:д|дом|влд|зд|стр)\.?\s*\d/i.test(city) ? city : city + ", ";
    addressInput.focus({ preventScroll:true });
    const end = addressInput.value.length;
    addressInput.setSelectionRange(end,end);
    closeOptions();
    setError("address", false);
    updateQuote();
  }
  options.addEventListener("mousedown", e => e.preventDefault());
  addressInput.addEventListener("focus", () => { fitCart(); suggest(); });
  addressInput.addEventListener("blur", closeOptions);
  addressInput.addEventListener("keydown", e => {
    if (e.isComposing) return;
    if (options.hidden && e.key === "ArrowDown") suggest();
    if (options.hidden) return;
    if (e.key === "Escape") {
      e.stopPropagation();
      e.preventDefault();
      closeOptions();
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (active >= 0 || matches.length === 1) selectPlace(matches[Math.max(0,active)]);
      else closeOptions();
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      active = e.key === "ArrowDown" ? (active+1)%matches.length : active <= 0 ? matches.length-1 : active-1;
      Array.from(options.children).forEach((el,i) => el.setAttribute("aria-selected",String(i===active)));
      const selected = options.children[active];
      addressInput.setAttribute("aria-activedescendant", selected.id);
      selected.scrollIntoView({block:"nearest"});
    }
  });
  function updateQuote() {
    const method = String(new FormData(form).get("delivery") || "");
    renderReceipt(summary, method, parseAddress(addressInput.value).city, total());
  }
  const addressField = q<HTMLElement>("[data-address-field]");
  form.addEventListener("change", (e) => {
    const t = e.target as HTMLInputElement;
    if (t.name === "delivery") {
      closeOptions();
      updateQuote();
      pickupNote.hidden = t.value !== "pickup";
      addressField.hidden = t.value !== "delivery";
      q<HTMLInputElement>("#order-address").required = t.value === "delivery";
    }
    if (t.type === "radio" || t.type === "checkbox") setError(t.name, false);
  });
  // Text errors clear while typing, not on change: change fires on blur, and the
  // collapsing message would shift the form under the pointer mid-click.
  form.addEventListener("input", (e) => {
    if (e.target === addressInput) {
      if (!(e as InputEvent).isComposing) suggest();
      updateQuote();
    }
    const t = e.target as HTMLInputElement;
    if (t.name && t.type !== "radio" && t.type !== "checkbox") setError(t.name, false);
  });

  function setError(name: string, on: boolean) {
    const msg = form.querySelector<HTMLElement>(`[data-error-for="${name}"]`);
    if (msg) msg.hidden = !on;
    form.querySelectorAll<HTMLInputElement>(`[name="${name}"]`).forEach((el) => {
      if (on) el.setAttribute("aria-invalid", "true");
      else el.removeAttribute("aria-invalid");
      if (msg) {
        msg.id = `err-${name}`;
        if (on) el.setAttribute("aria-describedby", msg.id);
        else el.removeAttribute("aria-describedby");
      }
    });
  }

  function validate() {
    const f = new FormData(form);
    const errors: string[] = [];
    const name = String(f.get("name") ?? "").trim();
    const digits = phoneDigits(String(f.get("phone") ?? ""));
    const delivery = String(f.get("delivery") ?? "");
    const { city, address, valid } = parseAddress(addressInput.value);
    if (name.length < 2) errors.push("name");
    if (digits.length !== 10) errors.push("phone");
    if (delivery !== "delivery" && delivery !== "pickup") errors.push("delivery");
    if (delivery === "delivery" && !valid) errors.push("address");
    if (!f.get("consent")) errors.push("consent");
    if (!f.get("terms")) errors.push("terms");
    for (const n of ["name", "phone", "delivery", "address", "consent", "terms"]) setError(n, errors.includes(n));
    return {
      errors,
      payload: {
        name,
        phone: `+7${digits}`,
        delivery,
        city: delivery === "delivery" ? city : "",
        address: delivery === "delivery" ? address : "",
        comment: String(f.get("comment") ?? "").trim().slice(0, 500),
        website: String(f.get("website") ?? ""),
        consent: Boolean(f.get("consent")),
        terms: Boolean(f.get("terms")),
        elapsedMs: Date.now() - formOpenedAt,
        items: Object.entries(items).map(([id, qty]) => ({ id, qty })),
        total: total(),
      },
    };
  }

  const formError = q<HTMLElement>("[data-form-error]");
  const submit = q<HTMLButtonElement>("[data-submit]");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (sending) return;
    formError.hidden = true;
    const { errors, payload } = validate();
    if (errors.length) {
      const first = form.querySelector<HTMLElement>(`[name="${errors[0]}"]`);
      first?.focus();
      return;
    }
    if (payload.elapsedMs < config.minFillMs) {
      formError.textContent = "Проверьте данные ещё раз и нажмите «Отправить заказ».";
      formError.hidden = false;
      return;
    }
    if (!config.endpoint) {
      show("offline");
      heading.focus();
      return;
    }
    sending = true;
    submit.disabled = true;
    submit.textContent = "Отправляю…";
    try {
      const res = await fetch(config.endpoint, {
        method: "POST",
        // text/plain — «простой» запрос без предварительного OPTIONS
        headers: { "Content-Type": "text/plain;charset=UTF-8" },
        body: JSON.stringify(payload),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body.ok) throw new Error(body.error || `HTTP ${res.status}`);
      showDone(String(body.orderId ?? "").trim(), body.total ?? payload.total, payload.delivery, payload.city);
    } catch (err) {
      formError.textContent =
        err instanceof Error && /Слишком|Проверьте|Корзина/.test(err.message)
          ? err.message
          : "Не получилось отправить заказ. Попробуйте ещё раз или позвоните, корзина сохранится.";
      formError.hidden = false;
    } finally {
      sending = false;
      submit.disabled = false;
      submit.textContent = "Отправить заказ";
    }
  });

  function showDone(orderId: string, sum: number, method: string, city: string) {
    const number = orderId ? `№\u00A0${orderId}` : "";
    const numberLabel = q<HTMLElement>("[data-done-number]");
    numberLabel.textContent = number;
    if (numberLabel.parentElement) numberLabel.parentElement.hidden = !number;
    const chat = q<HTMLAnchorElement>('[data-step="done"] a[data-goal="whatsapp"]');
    if (chat) {
      const url = new URL(chat.href);
      url.searchParams.set("text", `Здравствуйте! У меня вопрос по заказу${number ? " " + number : ""}.`);
      chat.href = url.href.replace(/\+/g, "%20");
    }
    const done = q<HTMLUListElement>("[data-done-list]");
    done.replaceChildren();
    for (const p of list) if (items[p.id]) done.append(rowHtml(p, items[p.id], false));
    renderReceipt(q<HTMLElement>("[data-done-quote]"), method, city, sum, true);
    items = {};
    save();
    form.reset();
    pickupNote.hidden = true;
    closeOptions();
    q<HTMLInputElement>("#order-address").required = false;
    addressField.hidden = true;
    show("done");
    render();
    q<HTMLElement>("[data-done-focus]").focus();
  }

  render();
}
