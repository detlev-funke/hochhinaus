const test = require('node:test'), assert = require('node:assert');
const Spiel = require('../js/sim.js'), D = require('../js/daten.js');
const laufe = (g, tage) => { for (let i = 0; i < tage * D.TICKS_TAG; i++) g.schritt(); };

function heil(g) {
  const s = g.s, drin = {};
  assert.ok(Number.isFinite(s.geld));
  for (const a of s.voegel) {
    assert.ok(Number.isFinite(a.x) && Number.isFinite(a.y), 'Vogel ohne Ort');
    if (a.st === 'drin') drin[a.ort] = (drin[a.ort] || 0) + 1;
    if (a.st === 'warte') assert.ok(s.lifte.some(l => (l.q[a.f] || []).includes(a.id)), 'wartet in keiner Schlange');
    if (a.st === 'faehrt') assert.ok(s.lifte.some(l => l.kabinen.some(k => k.p.includes(a.id))), 'fährt in keiner Kabine');
  }
  for (const u of s.bauten) if (u.type !== 'garage') assert.equal(u.da, drin[u.id] || 0, `Zählung ${u.type}`);
  for (const l of s.lifte) { for (const k of l.kabinen) assert.ok(k.y >= l.b && k.y <= l.t && k.p.length <= D.LIFT_PLATZ); for (const f in l.q) for (const id of l.q[f]) assert.ok(g.vogel.get(id)); }
}

test('Boden trägt: keine Etage ohne Unterbau, Keller nur unter Keller', () => {
  const g = new Spiel();
  assert.equal(g.pruefe('nest', 2, 40).ok, false);
  assert.equal(g.pruefe('nest', 1, 10).ok, false);
  assert.ok(g.baue('nest', 1, 40).ok);
  assert.equal(g.pruefe('nest', 1, 42).ok, false);
  assert.equal(g.pruefe('nest', 2, 44).ok, false);
  assert.ok(g.baue('nest', 2, 40).ok);
  g.s.rang = 4;
  assert.equal(g.pruefe('garage', -2, 40).ok, false);
  assert.ok(g.baue('garage', -1, 40).ok);
});
test('Rückgängig stellt Geld und Etagen exakt wieder her', () => {
  const g = new Spiel(), vor = JSON.stringify([g.s.geld, g.s.etagen, g.s.bauten, g.s.lifte]);
  g.baue('nest', 1, 32); g.baue('lift', 0, 40, 5); g.baue('lift', 5, 40, 8); g.baue('treppe', 0, 50); g.baue('platte', 1, 28, null, 55);
  for (let i = 0; i < 5; i++) assert.ok(g.rueckgaengig().ok);
  assert.equal(JSON.stringify([g.s.geld, g.s.etagen, g.s.bauten, g.s.lifte]), vor);
  assert.equal(g.rueckgaengig().ok, false);
});
test('Eine gezogene Reihe wird mit einem Schritt zurückgenommen', () => {
  const g = new Spiel(); g.baue('nest', 1, 30); const geld = g.s.geld;
  g.baue('nest', 1, 34); g.baue('nest', 1, 38); g.baue('nest', 1, 42); g.buendle(3);
  assert.deepEqual(g.ruecknahme(), { type: 'nest', n: 3 }); assert.ok(g.nimmZurueck().ok);
  assert.equal(g.s.geld, geld); assert.equal(g.s.bauten.length, 1); assert.deepEqual(g.s.etagen[1], [30, 34]);
  assert.deepEqual(g.ruecknahme(), { type: 'nest', n: 1 }); laufe(g, 0.6); assert.equal(g.ruecknahme(), null);
});
test('Wege führen über Treppe und Aufzug, gesperrte Halte zählen nicht', () => {
  const g = new Spiel(); g.baue('lift', 0, 40, 6);
  for (let f = 1; f <= 6; f++) g.baue('platte', f, 34, null, 42);
  assert.ok(g.baue('treppe', 6, 35).ok);
  assert.ok(g.erreichbar(7)); const l = g.s.lifte[0];
  g.liftHalt(l, 6); assert.equal(g.erreichbar(7), false); assert.ok(g.erreichbar(5));
});
test('Dach bleibt frei', () => {
  const g = new Spiel(); g.s.rang = 4; g.s.geld = 1e6;
  assert.ok(g.baue('deck', 1, 40).ok); assert.equal(g.pruefe('nest', 2, 42).ok, false);
});
test('Beispielturm läuft 20 Tage ohne kaputten Zustand und verdient Geld', () => {
  const g = Spiel.beispiel(); g.meldung = (a, t, d) => { if (a === 'wahl') setImmediate(() => {}); };
  const start = g.s.geld;
  for (let t = 0; t < 40; t++) { laufe(g, 0.5); if (g.s.wahl) g.entscheideWahl(t % 3); heil(g); }
  assert.ok(g.s.geld > start, 'kein Gewinn'); assert.ok(g.leute() > 100); assert.ok(g.laune() > 45);
});
test('Spielstand übersteht Speichern: gleicher Verlauf nach JSON', () => {
  const g = Spiel.beispiel(); laufe(g, 1.4);
  const h = new Spiel(JSON.parse(JSON.stringify(g.s))); g.index();
  laufe(g, 1); laufe(h, 1); assert.equal(JSON.stringify(g.s), JSON.stringify(h.s));
});
test('Abriss mitten im Betrieb hinterlässt nichts Verwaistes', () => {
  const g = Spiel.beispiel(); laufe(g, 1.35);
  for (const id of [g.s.lifte[0].id, ...g.s.bauten.filter((_, i) => i % 3 === 0).map(u => u.id)]) { g.abriss(id); laufe(g, 0.02); heil(g); }
  laufe(g, 2); heil(g);
});
test('Lokal ohne Küche bleibt zu', () => {
  const g = new Spiel(); const plan = { kueche: 'fisch', preis: 2, tapete: 0, module: ['tisch', 'tisch', 'palme', null] };
  assert.equal(g.lokalWerte(plan).offen, false); plan.module[3] = 'kueche'; assert.ok(g.lokalWerte(plan).offen);
});
module.exports = { laufe };
