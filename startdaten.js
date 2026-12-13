// Startdaten aus Mamas Excel-Plan (Weihnachten 2026). Werden genau einmal pro Familie eingespielt.
// Interpretation: verbundene Excel-Zellen = Mahlzeiten zusammengelegt; „bei Ulf“ = auswärts essen.
export const START_VERSION = "excel-weihnachten-2026";

const I = (n, s, m = "") => ({ n, m, s });
export const START_DISHES = {
  "x-schmorbraten": { name: "Schmorbraten mit Rotkohl & Schupfnudeln", meal: "abend", ingredients: [
    I("Schmorbraten (Fleisch)", "frisch"), I("Rotkohl", "lang"), I("Schupfnudeln", "tage") ] },
  "x-ackersalat": { name: "Ackersalat mit Granatapfel", meal: "abend", ingredients: [
    I("Ackersalat", "frisch"), I("Granatapfel", "tage") ] },
  "x-waffeln": { name: "Waffeln mit Eis & Sprühsahne", meal: "kaffee", ingredients: [
    I("Waffeln", "tage"), I("Eis", "lang"), I("Sprühsahne", "tage") ] },
  "x-weisswurst": { name: "Weißwurstfrühstück", meal: "fruehstueck", ingredients: [
    I("Brezeln", "frisch"), I("Obatzder", "tage"), I("Weißwürste", "tage"), I("Frischkäse", "tage"), I("Süßer Senf", "lang") ] },
  "x-english": { name: "Englisches Frühstück", meal: "fruehstueck", ingredients: [
    I("Bacon", "tage"), I("Baked Beans", "lang"), I("Kleine Rostbratwürstchen", "tage"), I("Eier (Spiegeleier)", "tage") ] },
  "x-raclette": { name: "Raclette", meal: "abend", ingredients: [] },
  "x-haehnchen": { name: "Hähnchen mit Parmesan-Knoblauchsoße & Kroketten", meal: "mittag", ingredients: [
    I("Hähnchen", "frisch"), I("Parmesan", "tage"), I("Knoblauch", "lang"), I("Kroketten", "lang") ] },
};

const dish = (id, sid) => ({ id, sid });
const item = (n, s, sid) => ({ type: "item", n, m: "", s, sid });
const note = (text, sid) => ({ type: "note", text, sid });

export const START_SLOTS = {
  "2026-12-24_fruehstueck": [
    item("Eier", "tage", "s1"), item("Lachs", "tage", "s2"), item("Frischkäse", "tage", "s3"), item("Granatapfel", "tage", "s4"),
    item("Forellenfilet", "tage", "s5"), item("Preiselbeeren", "lang", "s6"), item("Sahnemeerrettich", "tage", "s7"),
    item("Schinken", "tage", "s8"), item("Käse", "tage", "s9"), note("Brötchen beim Bäcker bestellen", "s10") ],
  "2026-12-24_mittag": [ note("Mittag und Kaffee zusammen: Waffeln", "s11") ],
  "2026-12-24_kaffee": [ dish("x-waffeln", "s12") ],
  "2026-12-24_abend": [ dish("x-ackersalat", "s13"), dish("x-schmorbraten", "s14"), item("Eis", "lang", "s15"), item("Dessertsaucen", "lang", "s16") ],
  "2026-12-25_fruehstueck": [ dish("x-weisswurst", "s17") ],
  "2026-12-25_mittag": [ note("Auswärts: Gans bei Ulf", "s18") ],
  "2026-12-25_kaffee": [ note("Bei Ulf", "s19") ],
  "2026-12-25_abend": [ note("Noch offen, nur eine Kleinigkeit", "s20"), item("Camembert", "tage", "s21") ],
  "2026-12-26_fruehstueck": [ dish("x-english", "s22"), note("Brötchen beim Bäcker bestellen", "s23") ],
  "2026-12-26_mittag": [ note("Frühstück als Brunch, kein extra Mittag", "s24") ],
  "2026-12-26_kaffee": [ note("Raclette ab Nachmittag", "s25") ],
  "2026-12-26_abend": [ dish("x-raclette", "s26") ],
  "2026-12-27_fruehstueck": [ note("Einfaches Frühstück", "s27"), note("Brötchen beim Bäcker bestellen", "s28") ],
  "2026-12-27_mittag": [ dish("x-haehnchen", "s29") ],
  "2026-12-27_abend": [ note("Reste essen oder etwas bestellen", "s30") ],
};

export const START_ITEMS = {
  "x-broetchen": { manual: true, name: "Brötchen beim Bäcker bestellen (für 24., 26. und 27.12.)", amount: "", buyDate: "2026-12-21", checked: false },
};
