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
  assert.deepEqual(g.ruecknahme(), { type: 'nest', umzug: false, n: 3 }); assert.ok(g.nimmZurueck().ok);
  assert.equal(g.s.geld, geld); assert.equal(g.s.bauten.length, 1); assert.deepEqual(g.s.etagen[1], [30, 34]);
  assert.deepEqual(g.ruecknahme(), { type: 'nest', umzug: false, n: 1 }); laufe(g, 0.6); assert.equal(g.ruecknahme(), null);
});
test('Umzug: Mieter bleiben, Gebühr wird fällig, Rückgängig stellt alles her', () => {
  const g = Spiel.beispiel(); laufe(g, 1.3); g.s.geld = 1e6;
  const u = g.s.bauten.find(u => u.type === 'kontor' && u.f === 5 && u.x === 58), leute = g.s.voegel.filter(a => a.heim === u.id).length, vor = JSON.stringify(g.s.etagen);
  assert.equal(g.verschiebe(u.id, 5, 46).ok, false); assert.equal(g.verschiebe(u.id, 13, 46).ok, false); assert.equal(g.s.geld, 1e6);
  const p = g.verschiebe(u.id, 12, 46); assert.ok(p.ok, p.why); assert.equal(p.preis, 3000 + 6 * D.PLATTE_OBEN); assert.equal(g.s.geld, 1e6 - p.preis); assert.equal(u.f, 12); heil(g);
  assert.ok(g.nimmZurueck().ok); assert.equal(g.s.geld, 1e6); assert.deepEqual([u.f, u.x], [5, 58]); assert.equal(JSON.stringify(g.s.etagen), vor);
  assert.ok(g.verschiebe(g.s.bauten.find(n => n.f === 11 && n.x === 54).id, 11, 55).ok, 'darf den eigenen alten Platz überlappen'); assert.equal(g.s.voegel.filter(a => a.heim === u.id).length, leute);
  // Im laufenden Betrieb kreuz und quer umziehen
  const s = g.s; for (let i = 0; i < 60; i++) { const d = [...s.bauten, ...s.treppen][(i * 37) % (s.bauten.length + s.treppen.length)]; g.verschiebe(d.id, d.f + (i % 5) - 2, 22 + (i * 11) % 38); laufe(g, 0.03); heil(g); if (s.wahl) g.entscheideWahl(0); }
  laufe(g, 1); heil(g); assert.ok(g.leute() > 80);
});
test('Aufzug und Dachbauten: verlängern statt verschieben, Deck darf übers eigene alte Dach ziehen', () => {
  const g = new Spiel(); g.s.rang = 4; g.s.geld = 1e6; g.baue('lift', 0, 40, 3); const l = g.s.lifte[0];
  assert.equal(g.verschiebe(l.id, 0, 44).ok, false); assert.ok(g.baue('lift', 3, 40, 7).ok); assert.ok(g.baue('lift', 0, 40, -2).ok); assert.deepEqual([l.b, l.t, g.s.lifte.length], [-2, 7, 1]);
  g.baue('platte', 1, 28, null, 39); const d = g.baue('deck', 1, 43).ding; assert.ok(g.verschiebe(d.id, 2, 43).ok); assert.equal(g.pruefe('nest', 3, 44).ok, false);
});
test('Treppen: stapelbar, werden für wenige Etagen genutzt und entlasten den Aufzug', () => {
  const baue = treppen => { const g = new Spiel(Spiel.neu('T', 5)); g.s.geld = 1e6; g.baue('lift', 0, 40, 4); if (treppen) for (let f = 0; f < 4; f++) assert.ok(g.baue('treppe', f, 44).ok); for (let f = 1; f <= 4; f++) for (const x of [28, 34, 47]) assert.ok(g.baue('kontor', f, x).ok); return g; };
  const g = baue(true); assert.equal(g.pruefe('treppe', 2, 44).ok, false); assert.equal(g.pruefe('treppe', 1, 45).ok, false);
  const nutz = {}; for (let i = 0; i < 3 * D.TICKS_TAG; i++) { g.schritt(); for (const a of g.s.voegel) if (a.st === 'treppe') nutz[g.bau.get(a.heim)?.f] = (nutz[g.bau.get(a.heim)?.f] || 0) + 1; } heil(g);
  for (const f of [1, 2, 3]) assert.ok(nutz[f] > 0, 'Treppe ungenutzt von Etage ' + f);
  const ohne = baue(false); laufe(ohne, 3); const weg = h => h.s.bauten.reduce((n, u) => n + u.weg, 0); assert.ok(weg(g) <= weg(ohne), `${weg(g)} statt ${weg(ohne)}`);
});
test('Prognose trifft den nächsten Tagesabschluss ungefähr', () => {
  const g = Spiel.beispiel(); laufe(g, 3.2); const p = g.prognose(); let ist = null; g.meldung = (a, t, d) => { if (a === 'tag') ist = d; };
  while (!ist) { g.schritt(); if (g.s.wahl) g.entscheideWahl(1); } assert.equal(ist.unterhalt, p.unterhalt);
  const summe = ['miete', 'pension', 'lokale', 'laeden', 'garage', 'unterhalt'].reduce((n, k) => n + (ist[k] || 0), 0); assert.ok(Math.abs(summe - p.summe) < Math.abs(summe) * 0.15, `${p.summe} erwartet, ${summe} geworden`);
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
