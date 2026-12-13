import { FIREBASE_CONFIG, DEFAULT_PERIOD, SHOPS, SPECIAL_DAYS, SHELF } from "./config.js";
import { LocalStore, createFirebaseStore } from "./store.js";
import { SHELF_HINTS } from "./examples.js";
import { START_VERSION, START_DISHES, START_SLOTS, START_ITEMS } from "./startdaten.js";

// ---------- Grundlagen ----------
const MEALS = [
  { id: "fruehstueck", label: "Frühstück" },
  { id: "mittag", label: "Mittag" },
  { id: "kaffee", label: "Kaffee" },
  { id: "abend", label: "Abend" },
];
const MEAL_LABEL = Object.fromEntries(MEALS.map(m => [m.id, m.label]));
const WD = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
const WD_LONG = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];

const params = new URLSearchParams(location.search);
const toD = s => new Date(s + "T00:00:00Z");
const iso = d => d.toISOString().slice(0, 10);
const addDays = (s, n) => { const d = toD(s); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
const diffDays = (a, b) => Math.round((toD(b) - toD(a)) / 864e5);
const localToday = () => { const d = new Date(); return iso(new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))); };
const TODAY = params.get("heute") || localToday();
const fmt = s => { const d = toD(s); return `${WD[d.getUTCDay()]} ${String(d.getUTCDate()).padStart(2, "0")}.${String(d.getUTCMonth() + 1).padStart(2, "0")}.`; };
const fmtLong = s => { const d = toD(s); return `${WD_LONG[d.getUTCDay()]}, ${d.getUTCDate()}.${d.getUTCMonth() + 1}.`; };
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const norm = s => String(s).trim().toLowerCase().replace(/\s+/g, " ");
const newId = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const hm = t => t.replace(":00", "").replace(/^0/, "");

// ---------- Läden ----------
function dayInfo(date) {
  const sp = SPECIAL_DAYS[date] || {};
  const sunday = toD(date).getUTCDay() === 0;
  if (sp.closed || sunday) return { open: false, note: sp.note || "Sonntag", shops: [] };
  const shops = SHOPS.map(s => {
    const x = sp.shops?.[s.id];
    if (x === null) return null;
    return { name: s.name, open: x ? x[0] : s.open, close: x ? x[1] : s.close, est: x?.[2] === "est" };
  }).filter(Boolean);
  const short = shops.some(s => s.close < "18:00");
  return { open: shops.length > 0, short, note: sp.note || "", shops };
}
const shopLine = info => info.shops.map(s => `${s.name} ${hm(s.open)}–${hm(s.close)}${s.est ? "*" : ""}`).join(" · ");

// ---------- Daten ----------
const S = { dishes: {}, slots: {}, items: {}, meta: {}, tab: (() => { try { return localStorage.getItem("ep_tab") || "plan"; } catch { return "plan"; } })(), hideDone: false, ready: false };
let store;
const period = () => ({ ...DEFAULT_PERIOD, ...(S.meta.period || {}) });
const periodDays = () => { const p = period(), out = []; for (let d = p.start; d <= p.end && out.length < 31; d = addDays(d, 1)) out.push(d); return out; };

// ---------- Einkaufslogik ----------
// Wann wird eine Zutat spätestens gebraucht? Frühstück: am Vortag einkaufen.
const needBy = (date, meal) => meal === "fruehstueck" ? addDays(date, -1) : date;

function suggestBuy(shelf, need) {
  const cand = [];
  for (let d = TODAY; d <= need; d = addDays(d, 1)) if (dayInfo(d).open) cand.push(d);
  if (!cand.length) return { bucket: need < TODAY ? need : TODAY, warn: "late" };
  const max = SHELF[shelf]?.maxDays ?? 1;
  if (max === Infinity) return { bucket: "vorrat" };
  if (shelf === "frisch") {
    const d = cand[cand.length - 1];
    return { bucket: d, warn: diffDays(d, need) > max ? "storage" : null };
  }
  const d = cand.find(c => diffDays(c, need) <= max);
  return d ? { bucket: d } : { bucket: cand[cand.length - 1] };
}

function buildShopping() {
  const groups = {};
  const days = periodDays();
  for (const date of days) for (const m of MEALS) {
    const slot = S.slots[`${date}_${m.id}`];
    for (const entry of slot?.dishes || []) {
      if (entry.type === "note") continue;
      const dish = entry.type === "item" ? { name: MEAL_LABEL[m.id], ingredients: [entry] } : S.dishes[entry.id];
      if (!dish) continue;
      for (const ing of dish.ingredients || []) {
        if (!ing.n?.trim()) continue;
        const need = needBy(date, m.id);
        const sug = suggestBuy(ing.s || "tage", need);
        const id = (norm(ing.n) + "__" + sug.bucket).replace(/[\/.#$\[\]]/g, "_");
        const g = groups[id] ||= { id, name: ing.n.trim(), shelf: ing.s || "tage", bucket: sug.bucket, entries: [], warn: null, need };
        g.entries.push({ amount: ing.m, pp: ing.pp, persons: entry.persons, dish: dish.name, date, meal: m.id });
        if (sug.warn) g.warn = sug.warn;
        if (need < g.need) g.need = need;
      }
    }
  }
  const list = Object.values(groups).map(g => {
    const st = S.items[g.id] || {};
    const bucket = st.buyDate || g.bucket;
    const late = bucket !== "vorrat" && bucket > g.need;
    return { ...g, checked: !!st.checked, bucket, moved: !!st.buyDate, late };
  });
  for (const [id, it] of Object.entries(S.items)) if (it.manual)
    list.push({ id, name: it.name, manual: true, amountText: it.amount, bucket: it.buyDate || "vorrat", checked: !!it.checked, entries: [] });
  return list;
}

function amountInfo(it) {
  if (it.manual) return { amount: it.amountText || "", suggestion: "" };
  const cnt = {};
  for (const e of it.entries) if (e.amount) cnt[e.amount] = (cnt[e.amount] || 0) + 1;
  const amounts = Object.entries(cnt).map(([a, n]) => n > 1 ? `${n} × ${a}` : a);
  const sums = {};
  for (const e of it.entries) if (e.persons && e.pp) {
    const u = e.pp[2] || "";
    sums[u] ||= [0, 0];
    sums[u][0] += e.pp[0] * e.persons; sums[u][1] += e.pp[1] * e.persons;
  }
  const suggestion = Object.entries(sums).map(([u, [a, b]]) => (a === b ? `${fmtNum(a)}` : `${fmtNum(a)}–${fmtNum(b)}`) + ` ${u}`).join(" + ");
  return { amount: amounts.join(" + "), suggestion };
}
const fmtNum = n => (n >= 1000 && n % 100 === 0 && false) ? n : String(Math.round(n * 10) / 10).replace(".", ",");

// ---------- Rendering ----------
const $ = sel => document.querySelector(sel);
const main = () => $("#main");

function render() {
  document.body.dataset.tab = S.tab;
  document.querySelectorAll(".tabbar button").forEach(b => b.classList.toggle("active", b.dataset.tab === S.tab));
  if (!S.ready) { main().innerHTML = `<div class="empty">Lade …</div>`; return; }
  const p = period();
  $("#title").textContent = p.title || "Essensplaner";
  main().innerHTML = S.tab === "plan" ? renderPlan() : S.tab === "einkauf" ? renderShopping() : renderDishes();
}

function renderPlan() {
  return `<div class="hint-line">Tippe auf <b>+</b>, um ein Gericht, ein Lebensmittel oder eine Notiz einzuplanen.</div>` + periodDays().map(date => {
    const info = dayInfo(date);
    const badge = !info.open ? `<span class="shopbadge closed">Läden zu</span>`
      : info.short ? `<span class="shopbadge short">Läden bis ${hm(info.shops.reduce((a, s) => s.close > a ? s.close : a, "00:00"))} Uhr</span>`
      : `<span class="shopbadge open">Läden offen</span>`;
    return `<section class="day">
      <header><h2>${fmtLong(date)}</h2>${badge}</header>
      ${MEALS.map(m => {
        const slot = S.slots[`${date}_${m.id}`];
        const chips = (slot?.dishes || []).map((e, i) => {
          if (e.type === "item") return `<button class="chip item" data-act="planned" data-slot="${date}_${m.id}" data-i="${i}">${esc(e.n)}${e.m ? ` <span class="pers">${esc(e.m)}</span>` : ""}</button>`;
          if (e.type === "note") return `<button class="chip note" data-act="planned" data-slot="${date}_${m.id}" data-i="${i}">${esc(e.text)}</button>`;
          const d = S.dishes[e.id];
          return `<button class="chip" data-act="planned" data-slot="${date}_${m.id}" data-i="${i}">${esc(d ? d.name : "Gelöschtes Gericht")}${e.persons ? `<span class="pers">${e.persons} P.</span>` : ""}</button>`;
        }).join("");
        return `<div class="meal"><div class="meal-label">${m.label}</div><div class="meal-chips">${chips}<button class="add" data-act="pick" data-slot="${date}_${m.id}" aria-label="Hinzufügen">+</button></div></div>`;
      }).join("")}
    </section>`;
  }).join("");
}

function renderShopping() {
  const list = buildShopping();
  if (!list.length) return `<div class="toolbar"><button class="btn primary" data-act="add-item">+ Eigener Artikel</button></div><div class="empty">Noch nichts auf der Liste.<br>Plane zuerst Gerichte ein, dann erscheinen die Zutaten hier automatisch.</div>`;
  const buckets = {};
  for (const it of list) (buckets[it.bucket] ||= []).push(it);
  const keys = Object.keys(buckets).sort((a, b) => a === "vorrat" ? -1 : b === "vorrat" ? 1 : a.localeCompare(b));
  const total = list.length, done = list.filter(i => i.checked).length;
  const toolbar = `<div class="toolbar">
    <span class="progress">${done} von ${total} erledigt</span>
    <label class="toggle"><input type="checkbox" data-act="hide-done" ${S.hideDone ? "checked" : ""}> Erledigte ausblenden</label>
  </div>
  <div class="toolbar"><button class="btn primary" data-act="add-item">+ Eigener Artikel</button></div>`;
  return toolbar + keys.map(k => {
    const items = buckets[k].sort((a, b) => (a.checked - b.checked) || a.name.localeCompare(b.name, "de"));
    const open = items.filter(i => !i.checked).length;
    const visible = S.hideDone ? items.filter(i => !i.checked) : items;
    let head, sub = "";
    if (k === "vorrat") { head = "Ab sofort (lange haltbar)"; sub = "Kann jederzeit vorab gekauft werden."; }
    else {
      const info = dayInfo(k);
      head = (k === TODAY ? "Heute, " : "") + fmtLong(k);
      sub = info.open ? (info.note ? `<b>${esc(info.note)}</b> ` : "") + esc(shopLine(info)) : `<b>Läden geschlossen</b> (${esc(info.note)})`;
      if (k < TODAY) head += " (vorbei)";
    }
    const cls = k !== "vorrat" && dayInfo(k).short ? "bucket short" : "bucket";
    return `<section class="${cls}">
      <header><h2>${head}</h2><span class="count">${open ? open + " offen" : "✓ fertig"}</span></header>
      <div class="bucket-sub">${sub}</div>
      ${visible.map(renderItem).join("") || `<div class="muted small pad">Alles erledigt.</div>`}
    </section>`;
  }).join("") + `<p class="footnote">* Zeit geschätzt. Kaufzeitpunkt wird aus Haltbarkeit und Öffnungstagen vorgeschlagen und lässt sich pro Artikel ändern.</p>`;
}

function renderItem(it) {
  const a = amountInfo(it);
  const src = it.manual ? "Eigener Artikel" : [...new Set(it.entries.map(e => `${e.dish} (${fmt(e.date)})`))].join(", ");
  const warn = it.late ? `<div class="warn red">Achtung: wird schon am ${fmt(it.need)} gebraucht</div>`
    : it.warn === "storage" ? `<div class="warn">Frisch, aber Läden vorher zu: kühl lagern oder einfrieren</div>`
    : it.warn === "late" ? `<div class="warn red">Kein Einkaufstag mehr vor dem Bedarf</div>` : "";
  return `<div class="item ${it.checked ? "done" : ""}">
    <button class="check" data-act="check" data-id="${esc(it.id)}" aria-label="abhaken"></button>
    <div class="item-main" data-act="check" data-id="${esc(it.id)}">
      <div class="item-name">${esc(it.name)}${a.amount ? ` <span class="amt">${esc(a.amount)}</span>` : ""}
        ${!it.manual ? `<span class="shelf s-${it.shelf}">${SHELF[it.shelf]?.short || ""}</span>` : ""}</div>
      ${a.suggestion ? `<div class="sugg">Mengenvorschlag: ca. ${esc(a.suggestion)}</div>` : ""}
      <div class="src">${esc(src)}</div>
      ${warn}
    </div>
    <button class="move ${it.moved ? "moved" : ""}" data-act="move" data-id="${esc(it.id)}" aria-label="Einkaufstag ändern">${icon("cal")}</button>
  </div>`;
}

function renderDishes() {
  const q = norm(S.dishSearch || "");
  const list = Object.entries(S.dishes).filter(([, d]) => !q || norm(d.name).includes(q)).sort((a, b) => a[1].name.localeCompare(b[1].name, "de"));
  return `<div class="toolbar"><input class="search" type="search" placeholder="Gericht suchen" value="${esc(S.dishSearch || "")}" data-act="dish-search"><button class="btn primary" data-act="new-dish">+ Neu</button></div>
  ${list.map(([id, d]) => `<button class="dish-card" data-act="edit-dish" data-id="${id}">
      <div class="dish-name">${esc(d.name)} ${d.example ? `<span class="tag">Beispiel</span>` : ""}</div>
      <div class="dish-meta">${d.meal ? MEAL_LABEL[d.meal] + " · " : ""}${(d.ingredients || []).length} Zutaten</div>
    </button>`).join("") || `<div class="empty">Noch keine Gerichte.</div>`}`;
}

// ---------- Bottom-Sheet ----------
function openSheet(html, cls = "") {
  const keep = $(".sheet-inner")?.scrollTop || 0;
  $("#sheet").innerHTML = `<div class="sheet-inner ${cls}"><div class="grip"></div><button class="sheet-x" data-act="close" aria-label="Schließen">×</button>${html}</div>`;
  if (document.body.classList.contains("sheet-open")) $(".sheet-inner").scrollTop = keep;
  document.body.classList.add("sheet-open");
}
function closeSheet() { document.body.classList.remove("sheet-open"); $("#sheet").innerHTML = ""; S.sheetCtx = null; render(); }

function sheetPick(slotId) {
  const [date, meal] = slotId.split("_");
  const mode = S.pickMode || "dish";
  const tabs = [["dish", "Gericht"], ["item", "Lebensmittel"], ["note", "Notiz"]].map(([k, l]) => `<button class="seg ${mode === k ? "on" : ""}" data-act="pick-mode" data-v="${k}" data-slot="${slotId}">${l}</button>`).join("");
  let body = "";
  if (mode === "dish") {
    const list = Object.entries(S.dishes).sort((a, b) => ((b[1].meal === meal) - (a[1].meal === meal)) || a[1].name.localeCompare(b[1].name, "de"));
    body = `<input class="search" type="search" placeholder="Gericht suchen" data-act="pick-search">
    <div class="pick-list">${list.map(([id, d]) => `<button class="pick-row" data-act="pick-dish" data-slot="${slotId}" data-id="${id}" data-name="${esc(norm(d.name))}">
      <span>${esc(d.name)}</span><span class="muted small">${d.meal ? MEAL_LABEL[d.meal] : ""}</span></button>`).join("") || `<div class="pad muted small">Noch keine Gerichte.</div>`}</div>
    <button class="btn secondary wide" data-act="new-dish" data-slot="${slotId}">+ Neues Gericht anlegen</button>`;
  } else if (mode === "item") {
    const here = (S.slots[slotId]?.dishes || []).filter(e => e.type === "item").map(e => esc(e.n)).join(", ");
    body = `<p class="muted small">Einzelnes Lebensmittel nur für diese Mahlzeit. Es kommt auf die Einkaufsliste, wird aber nicht als Gericht gespeichert.</p>
    <input class="inp" id="pi-n" placeholder="z. B. Lachs" autocomplete="off">
    <input class="inp" id="pi-m" placeholder="Menge (optional)" autocomplete="off">
    <div class="segs small">${shelfSegs(S.pickShelf || "tage", "pick-shelf")}</div>
    <button class="btn primary wide" data-act="pick-item" data-slot="${slotId}">Hinzufügen</button>
    ${here ? `<p class="small added">Schon dabei: ${here}</p>` : ""}`;
  } else {
    body = `<p class="muted small">Zum Beispiel „Auswärts essen“ oder „Reste“. Kommt nicht auf die Einkaufsliste.</p>
    <textarea class="inp" id="pn-t" rows="2" placeholder="Notiz"></textarea>
    <button class="btn primary wide" data-act="pick-note" data-slot="${slotId}">Speichern</button>`;
  }
  openSheet(`<h3>${MEAL_LABEL[meal]} · ${fmt(date)}</h3><div class="segs tabs3">${tabs}</div>${body}`);
  S.sheetCtx = { kind: "pick", slotId };
}
const shelfSegs = (cur, act, i = "") => Object.entries(SHELF).map(([k, v]) => `<button class="seg s-${k} ${cur === k ? "on" : ""}" data-act="${act}" data-i="${i}" data-v="${k}">${v.short}</button>`).join("");

function sheetEntry(slotId, i, e) {
  const [date, meal] = slotId.split("_");
  const head = `<p class="muted">${MEAL_LABEL[meal]} · ${fmtLong(date)}</p>`;
  const btns = `<div class="row-btns"><button class="btn danger-ghost" data-act="unplan" data-slot="${slotId}" data-i="${i}">Aus Plan entfernen</button>
    <button class="btn primary" data-act="entry-save" data-slot="${slotId}" data-i="${i}">Speichern</button></div>`;
  if (e.type === "item") {
    S.entryShelf = S.entryShelf || e.s || "tage";
    openSheet(`<h3>Lebensmittel</h3>${head}
      <input class="inp" id="pe-n" value="${esc(e.n)}"><input class="inp" id="pe-m" value="${esc(e.m)}" placeholder="Menge (optional)">
      <div class="segs small">${shelfSegs(S.entryShelf, "entry-shelf")}</div>${btns}`);
  } else {
    openSheet(`<h3>Notiz</h3>${head}<textarea class="inp" id="pe-t" rows="2">${esc(e.text)}</textarea>${btns}`);
  }
  S.sheetCtx = { kind: "entry", slotId, i };
}

function sheetPlanned(slotId, i) {
  const [date, meal] = slotId.split("_");
  const e = S.slots[slotId]?.dishes?.[i]; if (!e) return;
  if (e.type) return sheetEntry(slotId, i, e);
  const d = S.dishes[e.id] || { name: "Gelöschtes Gericht", ingredients: [] };
  const withPP = (d.ingredients || []).filter(x => x.pp);
  const persons = e.persons || S.tmpPersons || 4;
  const preview = withPP.map(x => `<li>${esc(x.n)}: ca. ${fmtNum(x.pp[0] * persons)}${x.pp[0] !== x.pp[1] ? "–" + fmtNum(x.pp[1] * persons) : ""} ${esc(x.pp[2] || "")}</li>`).join("");
  const mv = e.persons
    ? `<div class="mv active"><div class="mv-head"><b>Mengenvorschlag aktiv</b><span>steht auf der Einkaufsliste</span></div>
        ${stepper(e.persons, "persons-set")}
        <ul class="mv-list">${preview}</ul>
        <button class="btn ghost" data-act="mv-off" data-slot="${slotId}" data-i="${i}">Mengenvorschlag ausschalten</button></div>`
    : S.mvOpen ? `<div class="mv"><div class="mv-head"><b>Für wie viele Personen?</b></div>
        ${stepper(persons, "persons-tmp")}
        ${withPP.length ? `<ul class="mv-list">${preview}</ul>` : `<p class="muted small">Für dieses Gericht sind noch keine Mengen pro Person hinterlegt. Das geht unter „Gericht bearbeiten“.</p>`}
        <button class="btn primary wide" data-act="mv-on" data-slot="${slotId}" data-i="${i}">Auf Einkaufsliste übernehmen</button></div>`
    : `<button class="btn secondary wide" data-act="mv-open" data-slot="${slotId}" data-i="${i}">Mengenvorschlag</button>`;
  openSheet(`<h3>${esc(d.name)}</h3><p class="muted">${MEAL_LABEL[meal]} · ${fmtLong(date)}</p>
    ${mv}
    <div class="row-btns">
      <button class="btn ghost" data-act="edit-dish" data-id="${e.id}">Gericht bearbeiten</button>
      <button class="btn danger-ghost" data-act="unplan" data-slot="${slotId}" data-i="${i}">Aus Plan entfernen</button>
    </div>`);
  S.sheetCtx = { kind: "planned", slotId, i };
}
const stepper = (n, act) => `<div class="stepper"><button data-act="${act}" data-d="-1">−</button><span><b>${n}</b> Personen</span><button data-act="${act}" data-d="1">+</button></div>`;

let draft = null;
function sheetDish(id, slotAfter) {
  const d = id ? S.dishes[id] : null;
  draft = { id: id || newId("d"), isNew: !d, slotAfter, name: d?.name || "", meal: d?.meal || "", example: d?.example,
    ingredients: JSON.parse(JSON.stringify(d?.ingredients || [{ n: "", m: "", s: "tage" }])) };
  renderDishSheet();
}
function renderDishSheet() {
  const shelfBtns = (i, s) => Object.entries(SHELF).map(([k, v]) => `<button class="seg s-${k} ${s === k ? "on" : ""}" data-act="ing-shelf" data-i="${i}" data-v="${k}">${v.short}</button>`).join("");
  openSheet(`<h3>${draft.isNew ? "Neues Gericht" : "Gericht bearbeiten"}</h3>
    <label class="lbl">Name</label>
    <input class="inp" data-f="name" value="${esc(draft.name)}" placeholder="z. B. Rinderroulade">
    <label class="lbl">Passt zu</label>
    <div class="segs">${[{ id: "", label: "egal" }, ...MEALS].map(m => `<button class="seg ${draft.meal === m.id ? "on" : ""}" data-act="dish-meal" data-v="${m.id}">${m.label}</button>`).join("")}</div>
    <label class="lbl">Zutaten</label>
    <p class="muted small">Haltbarkeit: <span class="shelf s-lang">Vorrat</span> = lange haltbar, <span class="shelf s-tage">Tage</span> = ein paar Tage, <span class="shelf s-frisch">Frisch</span> = möglichst am Tag kaufen</p>
    ${draft.ingredients.map((x, i) => `<div class="ing">
      <div class="ing-row"><input class="inp" data-ing="${i}" data-k="n" value="${esc(x.n)}" placeholder="Zutat"><input class="inp amt-inp" data-ing="${i}" data-k="m" value="${esc(x.m)}" placeholder="Menge"><button class="x" data-act="ing-del" data-i="${i}" aria-label="Zutat löschen">×</button></div>
      <div class="ing-row2"><div class="segs small">${shelfBtns(i, x.s)}</div>
        ${x.pp ? `<span class="pp">pro Person <input class="inp tiny" inputmode="decimal" data-ing="${i}" data-k="pp0" value="${x.pp[0]}">–<input class="inp tiny" inputmode="decimal" data-ing="${i}" data-k="pp1" value="${x.pp[1]}"><input class="inp tiny unit" data-ing="${i}" data-k="pp2" value="${esc(x.pp[2])}" placeholder="g"><button class="x small" data-act="pp-del" data-i="${i}">×</button></span>`
               : `<button class="link" data-act="pp-add" data-i="${i}">+ Menge pro Person</button>`}</div>
    </div>`).join("")}
    <button class="btn ghost wide" data-act="ing-add">+ Zutat</button>
    <div class="row-btns sticky">
      ${!draft.isNew ? `<button class="btn danger-ghost" data-act="dish-del">Löschen</button>` : `<button class="btn ghost" data-act="close">Abbrechen</button>`}
      <button class="btn primary" data-act="dish-save">Speichern</button>
    </div>`, "tall");
  S.sheetCtx = { kind: "dish" };
}

function sheetMove(id) {
  const it = buildShopping().find(x => x.id === id); if (!it) return;
  const days = []; const end = addDays(period().end, 0);
  for (let d = TODAY; d <= end; d = addDays(d, 1)) if (dayInfo(d).open) days.push(d);
  const opt = (v, label, sub) => `<button class="pick-row ${it.bucket === v ? "sel" : ""}" data-act="move-to" data-id="${esc(id)}" data-v="${v}"><span>${label}</span><span class="muted small">${sub}</span></button>`;
  openSheet(`<h3>Wann kaufen?</h3><p class="muted">${esc(it.name)}${it.need ? ` · gebraucht ab ${fmt(it.need)}` : ""}</p>
    <div class="pick-list">${opt("vorrat", "Ab sofort (Vorrat)", "")}${days.map(d => opt(d, fmtLong(d), dayInfo(d).short ? "nur vormittags" : "")).join("")}</div>
    ${it.moved ? `<button class="btn ghost wide" data-act="move-reset" data-id="${esc(id)}">Zurück zum Vorschlag</button>` : ""}
    ${it.manual ? `<button class="btn danger-ghost wide" data-act="item-del" data-id="${esc(id)}">Artikel löschen</button>` : ""}`);
}

function sheetAddItem() {
  const days = []; for (let d = TODAY; d <= period().end; d = addDays(d, 1)) if (dayInfo(d).open) days.push(d);
  openSheet(`<h3>Eigener Artikel</h3>
    <input class="inp" id="mi-name" placeholder="z. B. Servietten">
    <input class="inp" id="mi-amt" placeholder="Menge (optional)">
    <label class="lbl">Wann kaufen?</label>
    <select class="inp" id="mi-date"><option value="vorrat">Ab sofort</option>${days.map(d => `<option value="${d}">${fmtLong(d)}</option>`).join("")}</select>
    <button class="btn primary wide" data-act="item-save">Hinzufügen</button>`);
}

function sheetSettings() {
  const p = period();
  const link = store.mode === "live" ? location.origin + location.pathname + "?f=" + encodeURIComponent(S.familyKey) : "";
  const days = []; for (let d = addDays(p.start, -5); d <= p.end; d = addDays(d, 1)) days.push(d);
  openSheet(`<h3>Einstellungen</h3>
    ${store.mode === "live"
      ? `<div class="box green"><b>Live-Modus</b> – alle mit dem Familien-Link sehen dieselben Daten.</div>
         <label class="lbl">Familien-Link (an die Familie schicken)</label>
         <div class="linkbox">${esc(link)}</div><button class="btn secondary wide" data-act="share">Link teilen</button>`
      : `<div class="box amber"><b>Demo-Modus</b> – Daten bleiben nur auf diesem Gerät. Für die gemeinsame Nutzung Firebase einrichten (siehe Anleitung).</div>`}
    <label class="lbl">Zeitraum</label>
    <input class="inp" id="p-title" value="${esc(p.title)}">
    <div class="ing-row"><input class="inp" type="date" id="p-start" value="${p.start}"><input class="inp" type="date" id="p-end" value="${p.end}"></div>
    <button class="btn primary wide" data-act="period-save">Zeitraum speichern</button>
    <label class="lbl">Öffnungszeiten (Fürth i. Odw.)</label>
    <div class="hours">${days.map(d => { const i = dayInfo(d); return `<div class="hrow ${i.open ? (i.short ? "short" : "") : "closed"}"><span>${fmt(d)}</span><span>${i.open ? esc(shopLine(i)) : "geschlossen" + (i.note ? " · " + esc(i.note) : "")}</span></div>`; }).join("")}</div>
    <p class="muted small">* geschätzt. Stand 13.12.2026, Angaben ohne Gewähr.</p>`, "tall");
}

// ---------- Ereignisse ----------
document.addEventListener("click", async ev => {
  const t = ev.target.closest("[data-act]");
  if (ev.target.id === "sheet") return closeSheet();
  if (ev.target.closest(".tabbar button")) {
    S.tab = ev.target.closest(".tabbar button").dataset.tab; try { localStorage.setItem("ep_tab", S.tab); } catch {} window.scrollTo(0, 0); return render();
  }
  if (ev.target.closest("#settings-btn")) return sheetSettings();
  if (!t) return;
  const a = t.dataset.act, slot = t.dataset.slot, i = +t.dataset.i;
  switch (a) {
    case "close": return closeSheet();
    case "pick": S.pickMode = "dish"; S.pickShelf = null; S.pickShelfTouched = false; return sheetPick(slot);
    case "pick-mode": S.pickMode = t.dataset.v; sheetPick(slot); return $(S.pickMode === "item" ? "#pi-n" : "#pn-t")?.focus();
    case "pick-shelf": S.pickShelf = t.dataset.v; S.pickShelfTouched = true; return document.querySelectorAll('[data-act="pick-shelf"]').forEach(b => b.classList.toggle("on", b === t));
    case "entry-shelf": S.entryShelf = t.dataset.v; return document.querySelectorAll('[data-act="entry-shelf"]').forEach(b => b.classList.toggle("on", b === t));
    case "pick-item": {
      const n = $("#pi-n").value.trim(); if (!n) return $("#pi-n").focus();
      const cur = S.slots[slot]?.dishes || [];
      await store.put("slots", slot, { dishes: [...cur, { type: "item", n, m: $("#pi-m").value.trim(), s: S.pickShelf || "tage" }] });
      S.pickShelf = null; S.pickShelfTouched = false; sheetPick(slot); return $("#pi-n").focus();
    }
    case "pick-note": {
      const text = $("#pn-t").value.trim(); if (!text) return $("#pn-t").focus();
      const cur = S.slots[slot]?.dishes || [];
      await store.put("slots", slot, { dishes: [...cur, { type: "note", text }] }); return closeSheet();
    }
    case "entry-save": {
      const ds = [...S.slots[slot].dishes]; const e = { ...ds[i] };
      if (e.type === "item") { e.n = $("#pe-n").value.trim() || e.n; e.m = $("#pe-m").value.trim(); e.s = S.entryShelf || e.s; }
      else e.text = $("#pe-t").value.trim() || e.text;
      ds[i] = e; await store.put("slots", slot, { dishes: ds }); return closeSheet();
    }
    case "pick-dish": {
      const cur = S.slots[slot]?.dishes || [];
      await store.put("slots", slot, { dishes: [...cur, { id: t.dataset.id }] });
      return closeSheet();
    }
    case "planned": S.mvOpen = false; S.tmpPersons = null; S.entryShelf = null; return sheetPlanned(slot, i);
    case "mv-open": S.mvOpen = true; return sheetPlanned(slot, i);
    case "persons-tmp": S.tmpPersons = Math.max(1, (S.tmpPersons || 4) + +t.dataset.d); return sheetPlanned(S.sheetCtx.slotId, S.sheetCtx.i);
    case "persons-set": {
      const { slotId, i: idx } = S.sheetCtx; const ds = [...S.slots[slotId].dishes];
      ds[idx] = { ...ds[idx], persons: Math.max(1, ds[idx].persons + +t.dataset.d) };
      await store.put("slots", slotId, { dishes: ds }); return sheetPlanned(slotId, idx);
    }
    case "mv-on": case "mv-off": {
      const ds = [...S.slots[slot].dishes];
      const e = { ...ds[i] }; if (a === "mv-on") e.persons = S.tmpPersons || 4; else delete e.persons;
      ds[i] = e; S.mvOpen = false; await store.put("slots", slot, { dishes: ds }); return sheetPlanned(slot, i);
    }
    case "unplan": {
      const ds = S.slots[slot].dishes.filter((_, k) => k !== i);
      ds.length ? await store.put("slots", slot, { dishes: ds }) : await store.del("slots", slot);
      return closeSheet();
    }
    case "check": {
      const id = t.dataset.id, cur = S.items[id] || {};
      return store.put("items", id, { ...cur, checked: !cur.checked });
    }
    case "hide-done": S.hideDone = t.checked; return render();
    case "move": return sheetMove(t.dataset.id);
    case "move-to": { const id = t.dataset.id; await store.put("items", id, { ...(S.items[id] || {}), buyDate: t.dataset.v }); return closeSheet(); }
    case "move-reset": { const id = t.dataset.id; const cur = { ...(S.items[id] || {}) }; delete cur.buyDate; await store.put("items", id, cur); return closeSheet(); }
    case "item-del": await store.del("items", t.dataset.id); return closeSheet();
    case "add-item": return sheetAddItem();
    case "item-save": {
      const name = $("#mi-name").value.trim(); if (!name) return $("#mi-name").focus();
      await store.put("items", newId("m"), { manual: true, name, amount: $("#mi-amt").value.trim(), buyDate: $("#mi-date").value, checked: false });
      return closeSheet();
    }
    case "new-dish": return sheetDish(null, slot);
    case "edit-dish": return sheetDish(t.dataset.id);
    case "dish-meal": draft.meal = t.dataset.v; return renderDishSheet();
    case "ing-shelf": draft.ingredients[i].s = t.dataset.v; draft.ingredients[i].sTouched = true; return renderDishSheet();
    case "ing-add": draft.ingredients.push({ n: "", m: "", s: "tage" }); renderDishSheet(); return document.querySelectorAll('[data-k="n"]')[draft.ingredients.length - 1]?.focus();
    case "ing-del": draft.ingredients.splice(i, 1); return renderDishSheet();
    case "pp-add": draft.ingredients[i].pp = [100, 150, "g"]; return renderDishSheet();
    case "pp-del": delete draft.ingredients[i].pp; return renderDishSheet();
    case "dish-save": {
      if (!draft.name.trim()) return document.querySelector('[data-f="name"]').focus();
      const ingredients = draft.ingredients.filter(x => x.n.trim()).map(({ sTouched, ...x }) => x);
      const data = { name: draft.name.trim(), meal: draft.meal, ingredients };
      if (draft.example && !draft.isNew) data.example = true;
      await store.put("dishes", draft.id, data);
      if (draft.slotAfter) { const cur = S.slots[draft.slotAfter]?.dishes || []; await store.put("slots", draft.slotAfter, { dishes: [...cur, { id: draft.id }] }); }
      return closeSheet();
    }
    case "dish-del":
      if (!armed(t, "Wirklich löschen?")) return;
      await removeDishes([draft.id]); return closeSheet();
    case "period-save": {
      const start = $("#p-start").value, end = $("#p-end").value;
      if (!start || !end || end < start || diffDays(start, end) > 30) { t.textContent = "Bitte gültigen Zeitraum wählen (max. 31 Tage)"; return; }
      await store.put("meta", "period", { start, end, title: $("#p-title").value.trim() }); return closeSheet();
    }
    case "share": {
      const url = location.origin + location.pathname + "?f=" + encodeURIComponent(S.familyKey);
      if (navigator.share) navigator.share({ title: "Unser Essensplaner", text: "Öffne den Link in Safari und wähle Teilen → „Zum Home-Bildschirm“.", url }).catch(() => {});
      else { await navigator.clipboard.writeText(url); t.textContent = "Kopiert ✓"; }
      return;
    }
  }
});

document.addEventListener("input", ev => {
  const t = ev.target;
  if (t.dataset.act === "dish-search") { S.dishSearch = t.value; const pos = t.selectionStart; render(); const n = $(".search"); n.focus(); n.setSelectionRange(pos, pos); return; }
  if (t.dataset.act === "pick-search") { const q = norm(t.value); document.querySelectorAll(".pick-row").forEach(r => r.style.display = r.dataset.name.includes(q) ? "" : "none"); return; }
  if (t.id === "pi-n" && !S.pickShelfTouched) {
    const h = SHELF_HINTS.find(([re]) => re.test(t.value));
    if (h) { S.pickShelf = h[1]; document.querySelectorAll('[data-act="pick-shelf"]').forEach(b => b.classList.toggle("on", b.dataset.v === h[1])); }
    return;
  }
  if (t.dataset.f === "name") draft.name = t.value;
  if (t.dataset.ing !== undefined) {
    const x = draft.ingredients[+t.dataset.ing], k = t.dataset.k;
    if (k === "n") {
      x.n = t.value;
      if (!x.sTouched) { const h = SHELF_HINTS.find(([re]) => re.test(t.value)); if (h && x.s !== h[1]) { x.s = h[1]; updateShelfSegs(+t.dataset.ing, h[1]); } }
    } else if (k === "m") x.m = t.value;
    else if (k === "pp2") x.pp[2] = t.value;
    else x.pp[k === "pp0" ? 0 : 1] = parseFloat(t.value.replace(",", ".")) || 0;
  }
});
function updateShelfSegs(i, v) { document.querySelectorAll(`[data-act="ing-shelf"][data-i="${i}"]`).forEach(b => b.classList.toggle("on", b.dataset.v === v)); }

// Gericht endgültig löschen und aus allen Planfeldern entfernen
async function removeDishes(ids) {
  const gone = new Set(ids);
  for (const [sid, s] of Object.entries(S.slots)) {
    const ds = (s.dishes || []).filter(e => !gone.has(e.id));
    if (ds.length !== (s.dishes || []).length) ds.length ? await store.put("slots", sid, { dishes: ds }) : await store.del("slots", sid);
  }
  for (const id of ids) await store.del("dishes", id);
}

// Löschen nur nach zweitem Tippen (statt Bestätigungsdialog)
function armed(btn, text) {
  if (btn.dataset.armed) return true;
  btn.dataset.armed = "1"; btn.textContent = text; btn.classList.add("armed");
  return false;
}

// Fenster nach unten wischen zum Schließen
{
  let y0 = null, dy = 0, el = null;
  document.addEventListener("touchstart", e => {
    el = e.target.closest(".sheet-inner");
    const onGrip = e.target.closest(".grip, h3, .sheet-x");
    y0 = el && (el.scrollTop <= 0 || onGrip) ? e.touches[0].clientY : null; dy = 0;
  }, { passive: true });
  document.addEventListener("touchmove", e => {
    if (y0 === null || !el) return;
    dy = e.touches[0].clientY - y0;
    if (dy > 0) { el.style.transform = `translateY(${dy}px)`; el.style.transition = "none"; }
  }, { passive: true });
  document.addEventListener("touchend", () => {
    if (y0 === null || !el) return;
    el.style.transition = "transform .2s"; 
    if (dy > 90) { el.style.transform = "translateY(100%)"; setTimeout(closeSheet, 180); }
    else el.style.transform = "";
    y0 = null;
  });
}

// ---------- Start ----------
function icon(n) {
  if (n === "cal") return `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>`;
}

// Excel-Startdaten genau einmal einspielen (vorhandene Einträge bleiben erhalten)
async function applyStart() {
  if (S.meta.startdaten?.v === START_VERSION) return;
  await store.put("meta", "startdaten", { v: START_VERSION, at: new Date().toISOString() });
  for (const [id, d] of Object.entries(START_DISHES)) if (!S.dishes[id]) await store.put("dishes", id, d);
  for (const [sid, entries] of Object.entries(START_SLOTS)) {
    const cur = S.slots[sid]?.dishes || [];
    const add = entries.filter(e => !cur.some(c => c.sid && c.sid === e.sid));
    if (add.length) await store.put("slots", sid, { dishes: [...cur, ...add] });
  }
  for (const [id, it] of Object.entries(START_ITEMS)) if (!S.items[id]) await store.put("items", id, it);
}

function startSync() {
  let pending = 4;
  for (const c of ["dishes", "slots", "items", "meta"]) {
    let first = true;
    store.subscribe(c, data => {
      S[c] = data;
      if (first) { first = false; if (--pending === 0) { S.ready = true; applyStart(); } }
      if (S.ready) { if (!document.body.classList.contains("sheet-open") || S.sheetCtx?.kind !== "dish") render(); if (document.body.classList.contains("sheet-open") && S.sheetCtx?.kind === "planned" && c === "slots") sheetPlanned(S.sheetCtx.slotId, S.sheetCtx.i); }
    });
  }
}

function setupScreen() {
  main().innerHTML = `<div class="setup">
    <h2>Willkommen!</h2>
    <p>Diese App braucht einen <b>Familien-Link</b>. Wenn dir jemand den Link geschickt hat, öffne ihn bitte direkt.</p>
    <p>Wenn du die App zum ersten Mal einrichtest:</p>
    <button class="btn primary wide" data-act="create-family" id="create-family">Neue Familie anlegen</button>
  </div>`;
  $("#create-family").onclick = async () => {
    const key = Array.from(crypto.getRandomValues(new Uint8Array(18)), b => "abcdefghijkmnpqrstuvwxyz23456789"[b % 32]).join("");
    // echtes Neuladen mit Schlüssel in der Adresse, damit „Zum Home-Bildschirm“ den Schlüssel mitnimmt
    localStorage.setItem("ep_family", key);
    localStorage.setItem("ep_seed", key);
    location.replace(location.pathname + "?f=" + key);
  };
}

async function boot(seed = false) {
  if (FIREBASE_CONFIG) {
    const key = params.get("f") || new URLSearchParams(location.search).get("f") || localStorage.getItem("ep_family");
    if (!key) return setupScreen();
    localStorage.setItem("ep_family", key);
    if (!params.get("f")) history.replaceState(null, "", location.pathname + "?f=" + key);
    S.familyKey = key;
    store = await createFirebaseStore(FIREBASE_CONFIG, key);
    localStorage.removeItem("ep_seed");
    $("#mode").textContent = "";
  } else {
    store = new LocalStore();
    $("#mode").textContent = "Demo";
  }
  startSync();
  render();
}

window.addEventListener("store-error", e => { $("#mode").textContent = "Offline?"; console.warn(e.detail); });
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
render();
boot();
