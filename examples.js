// BEISPIEL-Gerichte, damit die App nicht leer ist. Werden durch echte Gerichte ersetzt.
// Zutat: n = Name, m = Menge (frei), s = Haltbarkeit (lang | tage | frisch),
//        pp = optional Menge pro Person [von, bis, Einheit] für den Mengenvorschlag
const ex = (id, name, meal, ings) => [id, { name, meal, example: true, ingredients: ings }];

export const EXAMPLE_DISHES = Object.fromEntries([
  ex("bsp-fruehstueck", "Weihnachtsfrühstück", "fruehstueck", [
    { n: "Brötchen", m: "", s: "frisch", pp: [2, 3, "Stück"] },
    { n: "Butter", m: "1 Stück", s: "tage" },
    { n: "Eier", m: "10 Stück", s: "tage", pp: [1, 2, "Stück"] },
    { n: "Räucherlachs", m: "200 g", s: "tage", pp: [40, 60, "g"] },
    { n: "Marmelade", m: "1 Glas", s: "lang" },
    { n: "Orangensaft", m: "1 l", s: "lang" },
  ]),
  ex("bsp-kartoffelsalat", "Kartoffelsalat mit Würstchen", "abend", [
    { n: "Kartoffeln (festkochend)", m: "", s: "tage", pp: [200, 250, "g"] },
    { n: "Wiener Würstchen", m: "", s: "tage", pp: [2, 3, "Stück"] },
    { n: "Gewürzgurken", m: "1 Glas", s: "lang" },
    { n: "Mayonnaise", m: "1 Glas", s: "lang" },
    { n: "Zwiebeln", m: "2 Stück", s: "lang" },
  ]),
  ex("bsp-gans", "Gänsekeulen mit Rotkohl & Klößen", "mittag", [
    { n: "Gänsekeulen", m: "", s: "frisch", pp: [1, 1, "Stück"] },
    { n: "Rotkohl (Glas)", m: "2 Gläser", s: "lang" },
    { n: "Kloßteig (Kühlregal)", m: "", s: "tage", pp: [150, 200, "g"] },
    { n: "Äpfel", m: "2 Stück", s: "tage" },
    { n: "Zwiebeln", m: "2 Stück", s: "lang" },
  ]),
  ex("bsp-raclette", "Raclette", "abend", [
    { n: "Raclette-Käse", m: "", s: "tage", pp: [200, 250, "g"] },
    { n: "Hähnchenbrust", m: "", s: "frisch", pp: [150, 200, "g"] },
    { n: "Champignons", m: "500 g", s: "frisch" },
    { n: "Paprika", m: "3 Stück", s: "tage" },
    { n: "Kartoffeln (festkochend)", m: "", s: "tage", pp: [200, 250, "g"] },
    { n: "Baguette", m: "2 Stück", s: "frisch" },
  ]),
  ex("bsp-stollen", "Stollen & Plätzchen", "kaffee", [
    { n: "Christstollen", m: "1 Stück", s: "lang" },
    { n: "Plätzchen", m: "", s: "lang" },
    { n: "Kaffee", m: "1 Packung", s: "lang" },
    { n: "Sahne", m: "2 Becher", s: "tage" },
  ]),
  ex("bsp-suppe", "Kürbissuppe", "mittag", [
    { n: "Hokkaido-Kürbis", m: "1 Stück", s: "lang" },
    { n: "Gemüsebrühe", m: "1 Glas", s: "lang" },
    { n: "Sahne", m: "1 Becher", s: "tage" },
    { n: "Baguette", m: "1 Stück", s: "frisch" },
  ]),
]);

// Beispiel-Plan (nur im Demo-Modus)
export const EXAMPLE_SLOTS = {
  "2026-12-23_abend": { dishes: [{ id: "bsp-raclette" }] },
  "2026-12-24_fruehstueck": { dishes: [{ id: "bsp-fruehstueck" }] },
  "2026-12-24_kaffee": { dishes: [{ id: "bsp-stollen" }] },
  "2026-12-24_abend": { dishes: [{ id: "bsp-kartoffelsalat", persons: 6 }] },
  "2026-12-25_fruehstueck": { dishes: [{ id: "bsp-fruehstueck" }] },
  "2026-12-25_mittag": { dishes: [{ id: "bsp-gans", persons: 4 }] },
  "2026-12-26_mittag": { dishes: [{ id: "bsp-suppe" }] },
  "2026-12-26_kaffee": { dishes: [{ id: "bsp-stollen" }] },
};

// Vorschläge für die Haltbarkeit beim Eintippen neuer Zutaten
export const SHELF_HINTS = [
  [/brötchen|brot|baguette|croissant|salat|kräuter|beeren|fisch|hack|hähnchen|huhn|pute|gans|ente|fleisch|filet|steak|pilz|champignon/i, "frisch"],
  [/milch|sahne|joghurt|quark|käse|butter|ei(er)?$|eier|wurst|schinken|lachs|aufschnitt|obst|apfel|äpfel|gemüse|paprika|tomate|gurke$|kartoffel|möhre|karotte|kloß|teig/i, "tage"],
  [/mehl|zucker|salz|pfeffer|gewürz|nudel|reis|öl|essig|konserve|dose|glas|marmelade|honig|kaffee|tee|saft|wein|bier|wasser|stollen|plätzchen|zwiebel|knoblauch|brühe|senf|ketchup|mayo|schokolade|nüsse/i, "lang"],
];
