// ============================================================
//  EINSTELLUNGEN – nur diese Datei muss angepasst werden
// ============================================================

// 1) Firebase-Zugangsdaten (aus der Firebase-Konsole kopieren, siehe ANLEITUNG.md).
//    Solange hier null steht, läuft die App im DEMO-MODUS:
//    Daten bleiben dann nur auf dem jeweiligen Gerät.
export const FIREBASE_CONFIG = {
  apiKey: "AIzaSyBwqiVXe6wgk6ZQ3my2X0jVdzi6w9NA0VA",
  authDomain: "essensplaner-c562d.firebaseapp.com",
  projectId: "essensplaner-c562d",
  storageBucket: "essensplaner-c562d.firebasestorage.app",
  messagingSenderId: "951464190740",
  appId: "1:951464190740:web:94789b716e25d79174d801"
};
/* Beispiel:
export const FIREBASE_CONFIG = {
  apiKey: "AIza...",
  authDomain: "essensplaner-xyz.firebaseapp.com",
  projectId: "essensplaner-xyz",
  storageBucket: "essensplaner-xyz.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123456789:web:abc123"
};
*/

// 2) Planungszeitraum (Standard; lässt sich in der App unter ⚙ ändern)
export const DEFAULT_PERIOD = { start: "2026-12-23", end: "2026-12-27", title: "Weihnachten 2026" };

// 3) Läden und Öffnungszeiten (Fürth im Odenwald, Stand 13.12.2026)
//    Reguläre Zeiten gelten Mo–Sa, Sonntage sind automatisch geschlossen.
export const SHOPS = [
  { id: "rewe",  name: "REWE",  open: "07:00", close: "22:00", address: "Industriestr. 1" },
  { id: "aldi",  name: "ALDI",  open: "08:00", close: "20:00", address: "Industriestr. 1" },
  { id: "edeka", name: "EDEKA", open: "07:00", close: "21:00", address: "Heppenheimer Str. 70" },
];

// Abweichungen an einzelnen Tagen. null = geschlossen.
// "est: true" heißt: Zeit ist geschätzt, nicht offiziell bestätigt.
export const SPECIAL_DAYS = {
  "2026-12-23": { note: "", shops: { aldi: ["07:00", "20:00"] } },
  "2026-12-24": { note: "Heiligabend – nur vormittags!", shops: {
      rewe: ["07:00", "14:00"], aldi: ["07:00", "13:30"], edeka: ["07:00", "14:00", "est"] } },
  "2026-12-25": { note: "1. Weihnachtsfeiertag", closed: true },
  "2026-12-26": { note: "2. Weihnachtsfeiertag", closed: true },
  "2026-12-31": { note: "Silvester – verkürzt (Zeiten noch prüfen)", shops: {
      rewe: ["07:00", "14:00", "est"], aldi: ["07:00", "14:00", "est"], edeka: ["07:00", "14:00", "est"] } },
  "2027-01-01": { note: "Neujahr", closed: true },
};

// 4) Wie viele Tage vor dem Essen darf man einkaufen?
export const SHELF = {
  lang:  { label: "Lange haltbar", short: "Vorrat", maxDays: Infinity },
  tage:  { label: "Ein paar Tage", short: "Tage",   maxDays: 3 },
  frisch:{ label: "Frisch",        short: "Frisch", maxDays: 1 },
};
