// Datenspeicher-Schicht: gleiche Schnittstelle für Demo (lokal) und Firebase (live).
// Sammlungen: dishes (Gerichte), slots (Planfelder), items (Einkaufs-Status + eigene Artikel), meta (Einstellungen)

export class LocalStore {
  constructor() { this.listeners = {}; this.mode = "demo"; this.mem = {}; }
  _read(c) { try { const v = localStorage.getItem("ep_" + c); if (v) return JSON.parse(v); } catch {} return this.mem[c] || {}; }
  _write(c, d) { this.mem[c] = d; try { localStorage.setItem("ep_" + c, JSON.stringify(d)); } catch {} (this.listeners[c] || []).forEach(f => f(d)); }
  subscribe(c, cb) { (this.listeners[c] ||= []).push(cb); cb(this._read(c)); }
  async put(c, id, data) { const d = this._read(c); d[id] = data; this._write(c, d); }
  async del(c, id) { const d = this._read(c); delete d[id]; this._write(c, d); }
  isEmpty() { try { return !localStorage.getItem("ep_dishes") && !this.mem.dishes; } catch { return !this.mem.dishes; } }
}

export async function createFirebaseStore(config, familyKey) {
  const mod = await import("./vendor/firebase-store.js");
  return mod.createStore(config, familyKey);
}
