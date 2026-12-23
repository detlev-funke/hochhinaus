// Simulation ohne jeden Bezug zum Browser. Der gesamte Spielstand liegt in `s` und ist reines JSON.
(function (root) {
  const D = root.HHDaten || require('./daten.js');
  const B = D.BAUTEN, TS = D.TICKS_STUNDE, TT = D.TICKS_TAG;
  const klemm = (v, a, b) => v < a ? a : v > b ? b : v;

  class Spiel {
    constructor(stand) {
      this.s = stand || Spiel.neu();
      this.meldung = () => {};          // (art, text, daten) – die Oberfläche hängt sich hier ein
      this.index();
    }

    static neu(name, seed) {
      const m = D.BREITE / 2;
      return {
        v: 1, name: name || 'Haus Hochhinaus', rng: seed || 4711, tick: TS * 6, id: 1, geld: D.STARTGELD, kredit: 0,
        rang: 1, etagen: { 0: [m - 14, m + 14] }, bauten: [], treppen: [], lifte: [], voegel: [],
        heute: {}, verlauf: [], ereignis: null, wahl: null, minusTage: 0, ende: null, gewonnen: false,
        stat: { gaeste: 0, geflogen: 0 }, log: [],
      };
    }

    // ---------- Hilfen ----------
    zufall() {
      const s = this.s; s.rng = (s.rng + 0x6D2B79F5) | 0;
      let t = Math.imul(s.rng ^ s.rng >>> 15, 1 | s.rng);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    }
    aus(liste) { return liste[Math.floor(this.zufall() * liste.length)]; }
    index() {
      const s = this.s;
      this.bau = new Map(s.bauten.map(u => [u.id, u]));
      this.vogel = new Map(s.voegel.map(a => [a.id, a]));
      this.proEtage = {};
      for (const u of s.bauten) (this.proEtage[u.f] ||= []).push(u);
      this.wege = new Map(); this.garagen = null;
    }
    get tag() { return Math.floor(this.s.tick / TT); }
    get stunde() { return (this.s.tick % TT) / TS; }
    get wochentag() { return this.tag % 7; }
    get jahreszeit() { return Math.floor(this.tag / D.TAGE_JAHRESZEIT) % 4; }
    um(stunde, tagPlus = 0) { return (this.tag + tagPlus) * TT + Math.round(stunde * TS); }
    buche(art, betrag) { this.s.geld += betrag; this.s.heute[art] = (this.s.heute[art] || 0) + betrag; }
    sage(art, text, daten) {
      this.s.log.unshift({ t: this.s.tick, art, text }); this.s.log.length = Math.min(this.s.log.length, 40);
      this.meldung(art, text, daten);
    }

    // ---------- Bauen ----------
    // Prüft, welche Bodenplatten nötig sind. Jede Etage ist ein zusammenhängendes Stück und liegt auf der darunter.
    platten(liste, ohne) {
      const neu = {}, et = f => neu[f] || this.s.etagen[f];
      let preis = 0;
      liste.sort((a, b) => Math.abs(a.f) - Math.abs(b.f));
      for (const { f, l, r } of liste) {
        if (f > D.MAX_ETAGE) return { why: 'Höher erlaubt das Bauamt nicht.' };
        if (f < D.MIN_ETAGE) return { why: 'Tiefer geht es nicht, hier kommt das Hafenwasser.' };
        const alt = et(f), n = alt ? [Math.min(alt[0], l), Math.max(alt[1], r)] : [l, r];
        const basis = f === 0 ? [6, D.BREITE - 6] : et(f > 0 ? f - 1 : f + 1);
        if (!basis) return { why: f > 0 ? 'Erst die Etage darunter bauen.' : 'Erst das Geschoss darüber ausbauen.' };
        if (n[0] < basis[0] || n[1] > basis[1]) return { why: f === 0 ? 'Hier endet das Grundstück.' : f > 0 ? 'Darunter fehlt tragender Boden.' : 'Darüber fehlt das Geschoss.' };
        if (f > 0) for (const u of this.proEtage[f - 1] || [])
          if (u.id !== ohne && B[u.type].wo === 'dach' && u.x < n[1] && u.x + u.w > n[0]) return { why: `Über ${u.type === 'deck' ? 'dem Aussichtsdeck' : 'dem Leuchtfeuer'} muss der Himmel frei bleiben.` };
        const dazu = (n[1] - n[0]) - (alt ? alt[1] - alt[0] : 0);
        preis += dazu * (f < 0 ? D.PLATTE_UNTEN : D.PLATTE_OBEN);
        if (dazu) neu[f] = n;
      }
      return { ok: true, preis, neu };
    }
    belegt(f, l, r, ohne) {
      for (const u of this.proEtage[f] || []) if (u.id !== ohne && u.x < r && u.x + u.w > l) return u;
      for (const t of this.s.treppen) if (t.id !== ohne && (t.f === f || t.f + 1 === f) && t.x < r && t.x + 3 > l) return t;
      for (const t of this.s.lifte) if (t.id !== ohne && f >= t.b && f <= t.t && t.x < r && t.x + 3 > l) return t;
      return null;
    }
    // Treppen dürfen genau übereinander stehen und bilden dann ein Treppenhaus.
    treppeFrei(f, x, ohne) {
      if (this.s.treppen.some(t => t.f === f && t.x === x && t.id !== ohne)) return false;
      return [f, f + 1].every(e => { const d = this.belegt(e, x, x + 3, ohne); return !d || (d.type === 'treppe' && d.x === x); });
    }
    // Position auf der Treppe, q = 0 unten bis 1 oben. Jede zweite Etage läuft gespiegelt, so geht es im Zickzack weiter.
    treppeX(t, q) { q = klemm(q, 0, 1); return t.x + (t.f & 1 ? 2.6 - q * 2.2 : 0.4 + q * 2.2); }
    // f2 nur für Aufzüge, x2 nur für Etagenböden
    // umzug: bestehendes Bauteil, das hierher verschoben werden soll
    pruefe(type, f, x, f2, x2, umzug) {
      const b = B[type], s = this.s, nein = why => ({ ok: false, why, preis: 0 });
      if (!b) return nein('Unbekanntes Bauteil.');
      const ohne = umzug && umzug.id;
      if (b.rang > s.rang && !umzug) return nein(`Erst ab Rang „${D.RAENGE[b.rang].name}“.`);
      if (b.wo === 'unten' && f >= 0) return nein('Gehört in den Keller.');
      if ((b.wo === 'oben' || b.wo === 'dach') && f <= 0) return nein('Gehört in die oberen Etagen.');
      if (b.minEtage && f < b.minEtage) return nein(`Erst ab Etage ${b.minEtage}.`);
      let p, preis = umzug ? this.umzugPreis(umzug) : b.preis;
      if (type === 'platte') {
        const l = Math.min(x, x2 ?? x), r = Math.max(x, x2 ?? x) + 1;
        p = this.platten([{ f, l, r }]);
        if (p.ok && !p.preis) return nein('Hier liegt schon Boden.');
      } else if (type === 'lift') {
        const u = Math.min(f, f2 ?? f), o = Math.max(f, f2 ?? f), alt = s.lifte.find(l => l.x === x && l.b <= o + 1 && l.t >= u - 1);
        const nb = alt ? Math.min(alt.b, u) : u, nt = alt ? Math.max(alt.t, o) : o;
        if (nb === nt) return nein('Senkrecht über mehrere Etagen ziehen.');
        if (alt && nb === alt.b && nt === alt.t) return nein('Hier fährt schon ein Aufzug.');
        for (let e = nb; e <= nt; e++) if (this.belegt(e, x, x + 3, alt && alt.id)) return nein('Der Schacht ist nicht frei.');
        p = this.platten(Array.from({ length: nt - nb + 1 }, (_, i) => ({ f: nb + i, l: x, r: x + 3 })));
        preis = alt ? (nt - nb - alt.t + alt.b) * D.LIFT_ETAGE : b.preis + (nt - nb + 1) * D.LIFT_ETAGE;
        p.lift = { b: nb, t: nt, alt };
      } else if (type === 'treppe') {
        if (!this.treppeFrei(f, x, ohne)) return nein('Kein Platz für die Treppe, sie braucht beide Etagen.');
        p = this.platten([{ f, l: x, r: x + 3 }, { f: f + 1, l: x, r: x + 3 }], ohne);
      } else {
        if (this.belegt(f, x, x + b.w, ohne)) return nein('Hier steht schon etwas.');
        if (type === 'leucht' && s.bauten.some(u => u.type === 'leucht' && u.id !== ohne)) return nein('Ein Leuchtfeuer genügt.');
        const oben = s.etagen[f + 1];
        if (b.wo === 'dach' && oben && oben[0] < x + b.w && oben[1] > x) return nein('Darüber muss der Himmel frei sein.');
        p = this.platten([{ f, l: x, r: x + b.w }], ohne);
      }
      if (!p.ok) return nein(p.why);
      preis += p.preis;
      if (preis > s.geld) return { ok: false, why: 'Dafür reicht das Geld nicht.', preis };
      return { ok: true, preis, neu: p.neu, lift: p.lift };
    }
    umzugPreis(d) { return Math.max(D.UMZUG_MIN, Math.round(B[d.type].preis * D.UMZUG / 100) * 100); }
    // Setzt ein Bauteil um. Mieter, Einrichtung und Laune ziehen mit, wer gerade unterwegs ist, sucht den neuen Weg.
    setzeUm(d, f, x) {
      const dx = x - d.x; d.f = f; d.x = x; this.index();
      for (const a of this.s.voegel) {
        if (d.type === 'treppe') { if (a.via === d.id && a.hop === 'treppe') { if (a.st === 'treppe') { a.f = a.y = a.hopF; a.st = 'geh'; } a.hop = null; } continue; }
        if (a.st === 'drin' && a.ort === d.id) { a.x += dx; a.f = a.y = f; }
        else if (a.ziel === d.id && a.st !== 'fort') { a.zx = this.zielX(a); if (a.st === 'geh') a.hop = null; }
      }
    }
    verschiebe(id, f, x) {
      const d = this.finde(id), s = this.s; if (!d || d.type === 'lift') return { ok: false, why: 'Aufzüge bleiben, wo sie sind.' };
      if (d.f === f && d.x === x) return { ok: false, why: 'Steht schon hier.' };
      const p = this.pruefe(d.type, f, x, null, null, d); if (!p.ok) return p;
      const vorher = {}; for (const e in p.neu) { vorher[e] = s.etagen[e] || null; s.etagen[e] = p.neu[e]; }
      this.buche('bau', -p.preis);
      this.letzter = (this.letzter || []).slice(-19); this.letzter.push({ type: d.type, id, preis: p.preis, vorher, umzug: [d.f, d.x], tick: s.tick });
      this.setzeUm(d, f, x); this.pruefeRang();
      return { ok: true, preis: p.preis, ding: d };
    }
    baue(type, f, x, f2, x2) {
      const p = this.pruefe(type, f, x, f2, x2), s = this.s;
      if (!p.ok) return p;
      const vorher = {};
      for (const e in p.neu) { vorher[e] = s.etagen[e] || null; s.etagen[e] = p.neu[e]; }
      this.buche('bau', -p.preis);
      let ding = null, altLift = null;
      if (type === 'lift') {
        if (p.lift.alt) { ding = p.lift.alt; altLift = [ding.b, ding.t]; ding.b = p.lift.b; ding.t = p.lift.t; }
        else {
          ding = { id: s.id++, type, x, b: p.lift.b, t: p.lift.t, aus: [], motor: 1, q: {}, warte: 0, defekt: 0,
            kabinen: [{ y: klemm(0, p.lift.b, p.lift.t), dir: 0, halt: 0, p: [], ruf: null }] };
          s.lifte.push(ding);
        }
      } else if (type === 'treppe') { ding = { id: s.id++, type, f, x }; s.treppen.push(ding); }
      else if (type !== 'platte') {
        const b = B[type];
        ding = { id: s.id++, type, f, x, w: b.w, v: Math.floor(this.zufall() * 6), miete: 2, laune: 70, weg: 0, park: 0, abnutz: 0,
          belegt: !['nest', 'kontor', 'pension', 'horst'].includes(type), mies: 0, da: 0, einnahme: 0, gestern: 0, gaeste: 0, name: b.name };
        if (b.plaetze) {
          ding.name = this.aus(D.LOKALNAMEN);
          ding.plan = { kueche: this.aus(Object.keys(D.KUECHEN).slice(0, 3)), preis: 2, tapete: ding.v,
            module: b.plaetze === 4 ? ['kueche', 'tisch', 'tafel', 'palme'] : ['tresen', 'kueche', 'tisch', 'tafel', 'palme', 'tisch', 'nische', 'kueche'] };
        }
        if (type === 'laden') ding.name = D.LAEDEN[ding.v % D.LAEDEN.length];
        s.bauten.push(ding);
      }
      this.letzter = (this.letzter || []).slice(-19);
      this.letzter.push({ type, id: ding && ding.id, preis: p.preis, vorher, altLift, tick: s.tick });
      this.index();
      this.pruefeRang();
      return { ok: true, preis: p.preis, ding };
    }
    // Die letzten n Bauschritte gehören zusammen (gezogene Reihe) und werden gemeinsam zurückgenommen.
    buendle(n) { const g = this.letzter.slice(-n); for (const l of g) l.reihe = g[0]; }
    // Was würde zurückgenommen? { type, n } oder null
    ruecknahme() {
      const alle = (this.letzter || []).filter(l => this.s.tick - l.tick <= TT / 2 && (!l.id || this.finde(l.id))), l = alle[alle.length - 1];
      return l ? { type: l.type, umzug: !!l.umzug, n: l.reihe ? alle.filter(x => x.reihe === l.reihe).length : 1 } : null;
    }
    nimmZurueck() {
      const r = this.ruecknahme(); if (!r) return { ok: false, why: 'Nichts zum Zurücknehmen.' };
      let preis = 0; for (let i = 0; i < r.n; i++) { const e = this.rueckgaengig(); if (!e.ok) return e; preis += e.preis; }
      return { ok: true, preis, ...r };
    }
    // Einzelnen Bauschritt zurücknehmen: volles Geld, solange er keinen halben Tag alt ist.
    rueckgaengig() {
      const l = (this.letzter || []).pop(), s = this.s;
      if (!l || s.tick - l.tick > TT / 2) { this.letzter = []; return { ok: false, why: 'Nichts mehr zum Zurücknehmen.' }; }
      if (l.id && !this.finde(l.id)) return this.rueckgaengig();
      if (l.umzug) {
        const d = this.finde(l.id), [f, x] = l.umzug, w = B[d.type].w, frei = e => { const b = s.etagen[e]; return b && b[0] <= x && b[1] >= x + w && (d.type === 'treppe' || !this.belegt(e, x, x + w, d.id)); };
        if (!frei(f) || (d.type === 'treppe' && (!frei(f + 1) || !this.treppeFrei(f, x, d.id)))) return { ok: false, why: 'Der alte Platz ist nicht mehr frei.' };
        this.setzeUm(d, f, x);
      } else if (l.altLift) { const a = this.finde(l.id); this.leereLift(a); [a.b, a.t] = l.altLift; for (const k of a.kabinen) k.y = klemm(Math.round(k.y), a.b, a.t); }
      else if (l.id) this.entferne(l.id);
      for (const f of Object.keys(l.vorher).sort((a, b) => Math.abs(b) - Math.abs(a))) {
        const v = l.vorher[f], jetzt = s.etagen[f], drueber = s.etagen[+f >= 0 ? +f + 1 : +f - 1];
        const passt = (a, b) => a >= b || (!drueber || (v && drueber[0] >= v[0] && drueber[1] <= v[1])) && !this.belegt(+f, a, b);
        if (jetzt && (v ? passt(jetzt[0], v[0]) && passt(v[1], jetzt[1]) : passt(jetzt[0], jetzt[1]))) { if (v) s.etagen[f] = v; else delete s.etagen[f]; }
      }
      this.buche('bau', l.preis); this.index();
      return { ok: true, preis: l.preis };
    }
    finde(id) { return this.bau.get(id) || this.s.treppen.find(t => t.id === id) || this.s.lifte.find(t => t.id === id); }
    wert(d) {
      return d.type === 'lift' ? B.lift.preis + (d.t - d.b + 1) * D.LIFT_ETAGE + (d.kabinen.length - 1) * D.LIFT_KABINE : B[d.type].preis;
    }
    leereLift(l) {
      for (const f in l.q) for (const id of l.q[f].slice()) this.fliege(this.vogel.get(id));
      for (const k of l.kabinen) { for (const id of k.p.slice()) this.fliege(this.vogel.get(id)); k.p = []; k.ruf = null; k.dir = 0; }
      l.q = {};
    }
    entferne(id) {
      const s = this.s, d = this.finde(id); if (!d) return;
      if (d.type === 'lift') { this.leereLift(d); s.lifte = s.lifte.filter(l => l !== d); }
      else if (d.type === 'treppe') {
        s.treppen = s.treppen.filter(t => t !== d);
        for (const a of s.voegel) if (a.st === 'treppe' && a.via === id) this.fliege(a);
      } else {
        this.auszug(d);
        s.bauten = s.bauten.filter(u => u !== d); this.bau.delete(id);
        for (const a of s.voegel) {
          if (a.wagen === id) a.wagen = 0;
          if (a.ziel === id || a.ort === id) { a.ort = 0; a.schritt = a.rolle === 'arbeit' ? 0 : 9; a.ziel = 0; this.fliege(a); }
        }
      }
      this.index();
    }
    abriss(id) {
      const d = this.finde(id); if (!d) return { ok: false };
      const zurueck = Math.round(this.wert(d) * 0.4);
      this.entferne(id); this.buche('bau', zurueck);
      return { ok: true, preis: zurueck };
    }
    abrissEtage(f) {
      const e = this.s.etagen[f], n = this.s.etagen[f >= 0 ? f + 1 : f - 1];
      if (!e || f === 0) return { ok: false, why: 'Hier gibt es nichts abzureißen.' };
      if (n) return { ok: false, why: f > 0 ? 'Darüber liegt noch eine Etage.' : 'Darunter liegt noch ein Geschoss.' };
      if (this.belegt(f, e[0], e[1])) return { ok: false, why: 'Die Etage ist noch belegt.' };
      delete this.s.etagen[f]; this.index(); return { ok: true, preis: 0 };
    }

    // ---------- Aufzug-Ausbau ----------
    liftKabine(l, n) {
      if (n > 0) {
        if (l.kabinen.length >= D.LIFT_MAX_KABINEN) return { ok: false, why: 'Mehr Kabinen passen nicht in den Schacht.' };
        if (this.s.geld < D.LIFT_KABINE) return { ok: false, why: 'Dafür reicht das Geld nicht.' };
        this.buche('bau', -D.LIFT_KABINE);
        l.kabinen.push({ y: klemm(0, l.b, l.t), dir: 0, halt: 0, p: [], ruf: null });
      } else {
        if (l.kabinen.length < 2) return { ok: false, why: 'Eine Kabine muss bleiben.' };
        for (const id of l.kabinen.pop().p.slice()) this.fliege(this.vogel.get(id));
      }
      return { ok: true };
    }
    liftMotor(l) {
      const p = D.LIFT_MOTOR[l.motor + 1];
      if (!p) return { ok: false, why: 'Schneller geht es nicht.' };
      if (this.s.geld < p) return { ok: false, why: 'Dafür reicht das Geld nicht.' };
      this.buche('bau', -p); l.motor++; return { ok: true };
    }
    liftHalt(l, f) {
      const i = l.aus.indexOf(f);
      if (i >= 0) l.aus.splice(i, 1);
      else {
        l.aus.push(f);
        for (const id of (l.q[f] || []).slice()) { const a = this.vogel.get(id); this.ausSchlange(a); a.st = 'geh'; a.hop = null; }
        for (const g in l.q) for (const id of l.q[g].slice()) { const a = this.vogel.get(id); if (a.hopF === f) { this.ausSchlange(a); a.st = 'geh'; a.hop = null; } }
      }
      this.wege.clear();
    }
    haelt(l, f) { return f >= l.b && f <= l.t && !l.aus.includes(f); }

    // ---------- Lokale ----------
    lokalWerte(plan) {
      let sitz = 0, amb = 0, kochen = 0, tempo = 0, preis = 0; const viele = {};
      for (const m of plan.module) {
        const d = D.MODULE[m]; if (!d) continue;
        viele[m] = (viele[m] || 0) + 1; preis += d.preis; sitz += d.sitz;
        amb += d.amb > 1 ? d.amb / viele[m] : d.amb;          // Wiederholte Deko wirkt schwächer
        tempo += d.tempo; if (m === 'kueche') kochen++;
      }
      const k = D.KUECHEN[plan.kueche];
      tempo = kochen ? klemm(0.5 + tempo * 5 / Math.max(5, sitz), 0.5, 1.6) * k.tempo : 0;
      return { sitz, amb: Math.round(amb), tempo, preis, offen: kochen > 0 && sitz > 0, dauer: tempo ? 48 / tempo : 0,
        umsatz: Math.round(D.PREISE[plan.preis].p * k.faktor) };
    }
    umbau(u, plan) {
      const zaehl = m => m.reduce((o, x) => (o[x] = (o[x] || 0) + 1, o), {}), a = zaehl(u.plan.module), b = zaehl(plan.module);
      let preis = 0;
      for (const m in b) preis += Math.max(0, b[m] - (a[m] || 0)) * (D.MODULE[m]?.preis || 0);
      if (plan.kueche !== u.plan.kueche) preis += 3000;
      if (plan.tapete !== u.plan.tapete) preis += 500;
      return preis;
    }
    gestalte(u, plan, name) {
      const preis = this.umbau(u, plan);
      if (preis > this.s.geld) return { ok: false, why: 'Dafür reicht das Geld nicht.' };
      if (preis) this.buche('bau', -preis);
      u.plan = JSON.parse(JSON.stringify(plan)); if (name) u.name = name.slice(0, 28);
      return { ok: true, preis };
    }
    offen(u) {
      const h = this.stunde;
      if (u.plan) return h >= 10.5 && h < 22 && this.lokalWerte(u.plan).offen;
      if (u.type === 'laden') return h >= 9 && h < 20;
      if (u.type === 'deck') return h >= 10 && h < 21;
      if (u.type === 'muschel') return h >= 18 && h < 22;
      return false;
    }
    sitze(u) { return u.plan ? this.lokalWerte(u.plan).sitz : B[u.type].sitz || 0; }

    // ---------- Wege ----------
    // Dijkstra über Etagen; liefert den nächsten Umstieg { f, via: 'treppe' | 'lift' } oder null.
    weg(von, nach) {
      const k = von * 1000 + nach; if (this.wege.has(k)) return this.wege.get(k);
      const kosten = { [von]: 0 }, erster = {}, offen = [von], fertig = new Set();
      let erg = null;
      while (offen.length) {
        offen.sort((a, b) => kosten[b] - kosten[a]);
        const f = offen.pop(); if (fertig.has(f)) continue; fertig.add(f);
        if (f === nach) { erg = erster[f]; break; }
        const kante = (g, c, via) => {
          c += kosten[f];
          if (kosten[g] === undefined || c < kosten[g]) { kosten[g] = c; erster[g] = f === von ? { f: g, via } : erster[f]; offen.push(g); }
        };
        for (const t of this.s.treppen) { if (t.f === f) kante(f + 1, 16, 'treppe'); if (t.f + 1 === f) kante(f - 1, 16, 'treppe'); }
        for (const l of this.s.lifte) if (!l.defekt && this.haelt(l, f))
          for (let g = l.b; g <= l.t; g++) if (g !== f && this.haelt(l, g)) kante(g, 40 + Math.abs(g - f) * 1.5 + l.warte * 0.4, 'lift');
      }
      this.wege.set(k, erg); return erg;
    }
    erreichbar(f) { return f === 0 || !!this.weg(0, f); }
    garagenListe() {
      if (this.garagen) return this.garagen;
      const tief = new Set(); for (let f = -1; f >= D.MIN_ETAGE; f--) { if ((this.proEtage[f] || []).some(u => u.type === 'rampe')) tief.add(f); else break; }
      return this.garagen = this.s.bauten.filter(u => u.type === 'garage' && tief.has(u.f) && this.erreichbar(u.f));
    }
    stellplaetze() { return this.garagenListe().length * B.garage.stellplaetze; }

    // ---------- Vögel ----------
    neuerVogel(rolle, heim, mehr) {
      const a = { id: this.s.id++, art: Math.floor(this.zufall() * D.ARTEN.length), rolle, heim, ort: 0, ziel: 0, schritt: 0, wach: 0,
        st: 'fort', f: 0, y: 0, x: 0, dir: 1, hop: null, hopF: 0, via: 0, wart: 0, auto: false, wagen: 0, ...mehr };
      this.s.voegel.push(a); this.vogel.set(a.id, a); return a;
    }
    tuerX(a) { const e = this.s.etagen[0]; return a.id % 2 ? e[0] - 7 : e[1] + 7; }
    reise(a, ziel) {
      if (a.st === 'fort') {
        a.f = a.y = 0; a.x = this.tuerX(a);
        if (a.auto) {
          const g = this.garagenListe().find(g => g.da < B.garage.stellplaetze);
          if (g) { g.da++; a.wagen = g.id; a.f = a.y = g.f; a.x = g.x + 1 + this.zufall() * 6; this.buche('garage', 140); g.einnahme += 140; }
          const h = this.bau.get(a.heim); if (h) h.park = h.park * 0.7 + (g ? 0 : 30);
        }
      } else if (a.st === 'drin') {
        const u = this.bau.get(a.ort);
        if (u) { u.da = Math.max(0, u.da - 1); a.f = a.y = u.f; a.x = klemm(a.x, u.x + 0.5, u.x + u.w - 0.5); }
      }
      a.ort = 0; a.ziel = ziel || a.wagen || 0; a.st = 'geh'; a.hop = null; a.wart = 0; a.stufen = 0;
      a.zx = this.zielX(a);
    }
    zielX(a) { const u = this.bau.get(a.ziel); return u ? u.x + 1 + this.zufall() * (u.w - 2) : this.tuerX(a); }
    // Wem es reicht, der fliegt am Ende doch selbst. Das ist schlecht für den Ruf des Hauses.
    fliege(a) {
      if (!a) return;
      if (a.st === 'warte') this.ausSchlange(a);
      if (a.st === 'faehrt') for (const l of this.s.lifte) for (const k of l.kabinen) { const i = k.p.indexOf(a.id); if (i >= 0) k.p.splice(i, 1); }
      a.st = 'flug'; a.hop = null; a.wart = 420; a.zx = this.zielX(a); this.s.stat.geflogen++; }
    ausSchlange(a) {
      const l = this.s.lifte.find(l => l.id === a.via); if (!l) return;
      const q = l.q[a.f]; if (q) { const i = q.indexOf(a.id); if (i >= 0) q.splice(i, 1); if (!q.length) delete l.q[a.f]; }
    }
    bewege(a) {
      const u = a.ziel ? this.bau.get(a.ziel) : null, zf = u ? u.f : 0;
      if (a.st === 'geh') {
        let tx = a.zx;
        if (a.f !== zf) {
          if (!a.hop) {
            const h = this.weg(a.f, zf);
            if (!h) return this.fliege(a);
            let best = null, bk = 1e9;
            if (h.via === 'treppe') { for (const t of this.s.treppen) if (t.f === Math.min(a.f, h.f)) { const k = Math.abs(t.x + 1.5 - a.x); if (k < bk) { bk = k; best = t; } } }
            else for (const l of this.s.lifte) if (!l.defekt && this.haelt(l, a.f) && this.haelt(l, h.f)) {
              const k = Math.abs(l.x + 1.5 - a.x) + (l.q[a.f]?.length || 0) * 6 / l.kabinen.length + l.warte * 0.15;
              if (k < bk) { bk = k; best = l; }
            }
            if (!best) return this.fliege(a);
            a.hop = h.via; a.hopF = h.f; a.via = best.id; a.hx = h.via === 'treppe' ? this.treppeX(best, h.f > a.f ? 0 : 1) : best.x + 1.5;
          }
          tx = a.hx;
        }
        const d = tx - a.x;
        if (Math.abs(d) > 0.25) { a.dir = d < 0 ? -1 : 1; a.x += a.dir * 0.25; return; }
        a.x = tx;
        if (a.f === zf) return this.ankunft(a, u);
        const ding = a.hop === 'lift' ? this.s.lifte.find(l => l.id === a.via) : this.s.treppen.find(t => t.id === a.via);
        if (!ding) { a.hop = null; return; }
        if (a.hop === 'treppe') { a.st = 'treppe'; a.p = 0; a.stufen = (a.stufen || 0) + 1; }
        else { a.st = 'warte'; a.seit = this.s.tick; const q = ding.q[a.f] ||= []; a.platz = q.length; q.push(a.id); }
      } else if (a.st === 'warte') {
        if (++a.wart > 420) this.fliege(a);
      } else if (a.st === 'treppe') {
        const auf = a.hopF > a.f; a.p += 0.05; a.wart += a.stufen > 4 ? 1.5 : 0.2;   // ab der fünften Etage wird es mühsam
        const t = this.s.treppen.find(t => t.id === a.via), q = auf ? a.p : 1 - a.p;
        a.y = Math.min(a.f, a.hopF) + klemm(q, 0, 1); if (t) { a.x = this.treppeX(t, q); a.dir = auf === !(t.f & 1) ? 1 : -1; }
        if (a.p >= 1) { a.f = a.y = a.hopF; a.st = 'geh'; a.hop = null; }
      } else if (a.st === 'flug') {
        const dx = a.zx - a.x, dy = zf - a.y;
        a.dir = dx < 0 ? -1 : 1; a.x += klemm(dx, -0.3, 0.3); a.y += klemm(dy, -0.12, 0.12);
        if (Math.abs(dx) < 0.31 && Math.abs(dy) < 0.13) { a.f = a.y = zf; a.x = a.zx; this.ankunft(a, u); }
      }
    }
    ankunft(a, u) {
      const s = this.s, stress = klemm((a.wart - 70) * 0.32, 0, 100), heim = this.bau.get(a.heim);
      if (heim) heim.weg += (stress - heim.weg) * 0.1;
      a.hop = null;
      const z = this.zufall();
      if (!u || u.type === 'garage') {
        if (u) u.da = Math.max(0, u.da - 1);
        a.wagen = 0; a.st = 'fort'; a.ziel = 0;
        if (a.rolle === 'arbeit' && heim) { a.schritt = 0; a.wach = this.um(7 + z * 2.6, 1); }
        else if (a.rolle === 'wohnt' && heim) { a.schritt = 1; a.wach = Math.max(s.tick + 100, this.um(15.5 + z * 3.5)); }
        else a.weg = true;
        return;
      }
      a.st = 'drin'; a.ort = u.id; u.da++;
      if (u.id === a.heim) {
        if (a.rolle === 'arbeit') a.wach = a.schritt === 1 ? Math.max(s.tick + 60, this.um(11.6 + z * 1.9)) : Math.max(s.tick + 60, this.um(16.8 + z * 2));
        else if (a.rolle === 'wohnt') a.wach = a.schritt === 2 ? s.tick + 60 + z * 400 : this.um(6.5 + z * 2.6, this.stunde > 5 ? 1 : 0);
        else a.wach = a.schritt === 1 ? s.tick + 60 + z * 200 : this.um(7 + z * 3, this.stunde > 5 ? 1 : 0);
        return;
      }
      this.bediene(a, u, stress);
    }
    // Gast kommt in einem Lokal, Laden, Konzert oder Deck an
    bediene(a, u, stress) {
      const s = this.s;
      let gut;
      if (!this.offen(u) || u.da > this.sitze(u)) { gut = 18; a.wach = s.tick + 5; a.enttaeuscht = true; }
      else {
        let geld;
        if (u.plan) {
          const w = this.lokalWerte(u.plan), mag = D.ARTEN[a.art].mag === u.plan.kueche;
          gut = 52 + klemm(w.amb, -4, 14) * 2.6 + (mag ? 12 : 0) + (w.tempo - 1) * 12 - D.PREISE[u.plan.preis].malus;
          geld = w.umsatz; a.wach = s.tick + w.dauer / 0.3;
        } else if (u.type === 'muschel') { gut = 72; geld = B.muschel.umsatz; a.wach = Math.max(s.tick + 200, this.um(21 + this.zufall())); }
        else if (u.type === 'deck') { gut = 55 + u.f; geld = B.deck.umsatz + u.f * 2; a.wach = s.tick + 160; }
        else { gut = 66; geld = B.laden.umsatz; a.wach = s.tick + 90 + this.zufall() * 100; }
        gut -= u.abnutz * 0.25 + stress * 0.3;
        this.buche(u.plan ? 'lokale' : 'laeden', geld); u.einnahme += geld; u.gaeste++; s.stat.gaeste++;
      }
      u.laune = klemm(u.laune + (gut - u.laune) * 0.035, 0, 100);
    }
    waehle(a, arten) {
      let best = null, bk = 25;
      for (const u of this.s.bauten) {
        if (!arten.includes(u.type) || !this.offen(u) || u.da >= this.sitze(u) || !this.erreichbar(u.f)) continue;
        const k = u.laune + (u.plan && D.ARTEN[a.art].mag === u.plan.kueche ? 18 : 0) - Math.abs(u.f - a.f) * 1.4 + this.zufall() * 35;
        if (k > bk) { bk = k; best = u; }
      }
      return best;
    }
    entscheide(a) {
      const s = this.s, heim = this.bau.get(a.heim), h = this.stunde, z = this.zufall();
      const LOKAL = ['lokalS', 'lokalL'], ABEND = ['lokalS', 'lokalL', 'laden', 'muschel', 'deck'];
      if (a.rolle === 'besuch') { if (a.st === 'fort') this.reise(a, a.heimZiel); else this.reise(a, 0); return; }
      if (!heim) { if (a.st === 'fort') a.weg = true; else this.reise(a, 0); return; }
      if (a.rolle === 'arbeit') {
        if (a.schritt === 0) {
          if (this.wochentag === 6 || h > 13) { a.wach = this.um(7 + z * 2.6, 1); return; }
          a.schritt = 1; return this.reise(a, a.heim);
        }
        if (a.schritt === 1) {
          const u = z < 0.75 && this.waehle(a, LOKAL);
          if (u) { a.schritt = 2; return this.reise(a, u.id); }
          if (z < 0.75) heim.hunger = Math.min(20, (heim.hunger || 0) + 1.5);
          a.schritt = 3; a.wach = Math.max(s.tick + 20, this.um(16.8 + z * 2)); return;
        }
        if (a.schritt === 2) { a.schritt = 3; heim.hunger = (heim.hunger || 0) * 0.7; return h > 17 ? (a.schritt = 0, this.reise(a, 0)) : this.reise(a, a.heim); }
        a.schritt = 0; return this.reise(a, 0);
      }
      if (a.rolle === 'wohnt') {
        if (a.schritt === 0) {
          if (z < (this.wochentag === 6 ? 0.4 : 0.75)) { a.schritt = 1; return this.reise(a, 0); }
          a.schritt = 2; a.wach = this.um(11 + z * 7); return;
        }
        if (a.schritt === 1) { a.schritt = 2; return this.reise(a, a.heim); }
        if (a.schritt === 2) {
          const u = z < 0.55 && h < 21 && h > 9 && this.waehle(a, ABEND);
          if (u) { a.schritt = 3; return this.reise(a, u.id); }
          a.schritt = 0; a.wach = this.um(6.5 + z * 2.6, h > 5 ? 1 : 0); return;
        }
        a.schritt = 0; return this.reise(a, a.heim);
      }
      // Pensionsgast
      if (a.schritt === 0) { a.schritt = 1; return this.reise(a, a.heim); }
      if (a.schritt === 1) {
        const u = z < 0.65 && h < 21 && this.waehle(a, ABEND);
        a.schritt = 3; if (u) { a.schritt = 2; return this.reise(a, u.id); }
        a.wach = this.um(7 + z * 3, h > 5 ? 1 : 0); return;
      }
      if (a.schritt === 2) { a.schritt = 3; return this.reise(a, a.heim); }
      if (a.zahlt) { const m = Math.round(a.zahlt * D.MIETEN[heim.miete].f); this.buche('pension', m); heim.einnahme += m; heim.abnutz = Math.min(100, heim.abnutz + 3); heim.belegt = false; }
      a.schritt = 9; a.heim = 0; this.reise(a, 0);
    }

    // ---------- Aufzüge ----------
    lift(l) {
      if (l.defekt) { if (this.s.tick >= l.defekt) { l.defekt = 0; this.wege.clear(); this.sage('gut', 'Der Aufzug fährt wieder.'); } else return; }
      const v = D.LIFT_TEMPO[l.motor];
      for (const k of l.kabinen) {
        if (k.halt > 0) { k.halt--; continue; }
        const f = Math.round(k.y);
        if (Math.abs(k.y - f) < 1e-6) {
          k.y = f; if (k.ruf === f) k.ruf = null;
          const vorher = k.p.length;
          for (const id of k.p) { const a = this.vogel.get(id); if (a && a.hopF === f) { a.f = a.y = f; a.x = l.x + 1.5; a.st = 'geh'; a.hop = null; } }
          k.p = k.p.filter(id => { const a = this.vogel.get(id); return a && a.st === 'faehrt' && a.via === l.id; });
          let n = vorher - k.p.length;
          if (!this.arbeit(l, k, k.dir)) k.dir = k.dir && this.arbeit(l, k, -k.dir) ? -k.dir : 0;
          const q = l.q[f];
          if (q && k.p.length < D.LIFT_PLATZ) {
            if (!k.dir) k.dir = Math.sign(this.vogel.get(q[0]).hopF - f);
            for (let i = 0; i < q.length && k.p.length < D.LIFT_PLATZ;) {
              const a = this.vogel.get(q[i]);
              if (Math.sign(a.hopF - f) === k.dir) {
                q.splice(i, 1); k.p.push(a.id); a.st = 'faehrt'; n++; k.ruf = null;
                l.warte += (this.s.tick - a.seit - l.warte) * 0.04;
              } else i++;
            }
            q.forEach((id, i) => this.vogel.get(id).platz = i);
            if (!q.length) delete l.q[f];
          }
          if (n) { k.halt = 8 + n * 2; k.klang = true; continue; }
          if (!k.dir) {                                   // Leerlauf: nächsten freien Ruf annehmen
            let best = null; for (const g in l.q) if (this.rufFrei(l, k, +g) && (best === null || Math.abs(g - f) < Math.abs(best - f))) best = +g;
            if (best === null || best === f) continue;
            k.ruf = best; k.dir = Math.sign(best - f);
          }
        }
        const next = k.dir > 0 ? Math.floor(k.y + 1e-6) + 1 : Math.ceil(k.y - 1e-6) - 1;
        k.y = Math.abs(next - k.y) <= v ? next : k.y + k.dir * v;
        if (next > l.t || next < l.b) { k.y = klemm(k.y, l.b, l.t); k.dir = 0; k.ruf = null; }
      }
      for (const k of l.kabinen) k.p.forEach((id, i) => { const a = this.vogel.get(id); a.y = k.y; a.x = l.x + 0.5 + (i % 5) * 0.5; });
    }
    rufFrei(l, k, f) { return !l.kabinen.some(o => o !== k && o.ruf === f) || l.q[f].length > D.LIFT_PLATZ; }
    arbeit(l, k, dir) {
      if (!dir) return false;
      for (const id of k.p) if ((this.vogel.get(id).hopF - k.y) * dir > 0) return true;
      if (k.ruf !== null && (k.ruf - k.y) * dir > 0) return true;
      if (k.p.length < D.LIFT_PLATZ) for (const g in l.q) if ((g - k.y) * dir > 0 && this.rufFrei(l, k, +g)) return true;
      return false;
    }

    // ---------- Laune ----------
    launeGruende(u) {
      const r = [], s = this.s, dazu = (t, v) => { v = Math.round(v); if (v) r.push([t, v]); };
      if (u.miete !== 2) dazu(`Miete ${D.MIETEN[u.miete].name}`, D.MIETEN[u.miete].laune);
      dazu('Aussicht', klemm(u.f * 0.5, 0, 12));
      dazu('Wartezeiten', -u.weg * 0.75);
      dazu('Abnutzung', -u.abnutz * 0.35);
      if (['nest', 'horst', 'pension'].includes(u.type)) {
        let n = 0;
        const laut = v => ['lokalS', 'lokalL', 'laden', 'muschel'].includes(v.type);
        for (const v of this.proEtage[u.f] || []) if (laut(v) && v.x < u.x + u.w + 3 && v.x + v.w > u.x - 3) n += 9;
        for (const df of [-1, 1]) for (const v of this.proEtage[u.f + df] || []) if (laut(v) && v.x < u.x + u.w && v.x + v.w > u.x) n += 6;
        for (const l of s.lifte) if (u.f >= l.b && u.f <= l.t && l.x < u.x + u.w + 1 && l.x + 3 > u.x - 1) n += 5;
        dazu('Lärm nebenan', -Math.min(26, n) * (u.type === 'horst' ? 1.4 : 1));
      }
      if (u.type === 'kontor') dazu('Kein Mittagstisch', -(u.hunger || 0));
      if (s.rang >= 2 && u.type !== 'nest') dazu('Kein Stellplatz', -Math.min(12, u.park * (u.type === 'horst' ? 0.2 : 0.12)));
      const kalt = this.kaelte(); if (kalt) dazu('Kalte Heizung', -kalt);
      if (this.zaehle('laden')) dazu('Läden im Haus', 4);
      if (this.zaehle('muschel')) dazu('Konzerte im Haus', 3);
      if (!this.erreichbar(u.f)) dazu('Kein Weg hierher', -45);
      return r;
    }
    zaehle(type) { return this.s.bauten.reduce((n, u) => n + (u.type === type), 0); }
    kaelte() {
      const n = this.s.bauten.length, j = this.jahreszeit; if (n < 20 || j < 2 || this.s.rang < 2) return 0;
      return Math.round(klemm(1 - this.zaehle('heizung') * 45 / n, 0, 1) * (j === 3 ? 22 : 9));
    }
    mieter() { return this.s.bauten.filter(u => u.belegt && ['nest', 'kontor', 'horst', 'pension'].includes(u.type)); }
    leute() { return this.s.voegel.reduce((n, a) => n + (a.rolle !== 'besuch' && a.heim ? 1 : 0), 0); }
    laune() { const m = this.mieter(); return m.length ? m.reduce((n, u) => n + u.laune, 0) / m.length : 70; }
    nachfrage() {
      let w = 0, k = 0; for (const u of this.s.bauten) if (u.belegt) { if (u.type === 'nest' || u.type === 'horst') w += 2; if (u.type === 'kontor') k += 4; }
      return { wohnen: klemm(0.7 + (k - w * 1.6) / 90, 0.12, 1), kontor: klemm(0.7 + (w * 2.4 - k) / 90, 0.12, 1),
        pension: [0.92, 0.6, 0.95, 0.4][this.jahreszeit] };
    }
    einzug(u) {
      const b = B[u.type]; u.belegt = true; u.laune = 70; u.weg = 0; u.mies = 0; u.hunger = 0; u.park = 0; u.seit = this.tag;
      u.name = u.type === 'kontor' ? this.aus(D.FIRMEN) : 'Familie ' + this.aus(D.FAMILIEN);
      for (let i = 0; i < b.leute; i++) {
        const arbeit = u.type === 'kontor';
        this.neuerVogel(arbeit ? 'arbeit' : 'wohnt', u.id, { schritt: arbeit ? 0 : 1, auto: this.zufall() < (u.type === 'horst' ? 0.9 : arbeit ? 0.4 : 0.1),
          wach: arbeit ? this.um(7 + this.zufall() * 2.6, this.stunde < 7 ? 0 : 1) : this.s.tick + this.zufall() * 300 });
      }
    }
    auszug(u) {
      if (['nest', 'kontor', 'pension', 'horst'].includes(u.type)) u.belegt = false;
      for (const a of this.s.voegel) if (a.heim === u.id) { a.heim = 0; if (a.st === 'fort') a.weg = true; else if (a.st === 'drin') a.wach = this.s.tick; else if (a.ziel === u.id) { a.ziel = a.wagen; a.zx = this.zielX(a); if (a.st === 'geh') a.hop = null; } }
    }

    // ---------- Takt ----------
    schritt() {
      const s = this.s; if (s.ende) return;
      s.tick++;
      for (const l of s.lifte) this.lift(l);
      let weg = false;
      for (let i = 0, n = s.voegel.length; i < n; i++) {
        const a = s.voegel[i];
        if (a.st === 'fort' || a.st === 'drin') { if (s.tick >= a.wach) this.entscheide(a); }
        else if (a.st !== 'faehrt') this.bewege(a);
        if (a.weg) { weg = true; this.vogel.delete(a.id); }
      }
      if (weg) s.voegel = s.voegel.filter(a => !a.weg);
      if (s.tick % TS === 0) this.stuendlich();
    }
    stuendlich() {
      const s = this.s, h = Math.round(this.stunde);
      this.wege.clear(); this.garagen = null;
      for (const l of s.lifte) l.warte *= 0.93;
      const nf = this.nachfrage(), ruf = klemm(this.laune() / 65, 0.3, 1.2);
      for (const u of s.bauten) {
        if (!['nest', 'kontor', 'horst', 'pension'].includes(u.type)) continue;
        const soll = klemm(72 + this.launeGruende(u).reduce((n, g) => n + g[1], 0), 0, 100);
        u.laune += (soll - u.laune) * 0.12;
        if (u.belegt || u.type === 'pension' || h < 8 || h > 20 || !this.erreichbar(u.f)) continue;
        if (this.zufall() < 0.4 * (u.type === 'kontor' ? nf.kontor : nf.wohnen) * ruf * [0, 1.3, 1, 0.55][u.miete]) this.einzug(u);
      }
      if (h === 14) for (const u of s.bauten) if (u.type === 'pension' && !u.belegt && this.erreichbar(u.f)) {
        const extra = s.ereignis?.k === 'zug' ? 0.4 : 0;
        if (this.zufall() < (nf.pension + extra) * klemm(u.laune / 65, 0.2, 1.1) * [0, 1.2, 1, 0.7][u.miete]) {
          u.belegt = true; const n = this.zufall() < 0.6 ? 2 : 1;
          for (let i = 0; i < n; i++) this.neuerVogel('gast', u.id, { zahlt: B.pension.miete / 2 * (n === 1 ? 1.3 : 1), auto: this.zufall() < 0.25, wach: this.um(15 + this.zufall() * 4) });
        }
      }
      this.besucher(h);
      if (h === 6) this.taeglich();
      this.pruefeRang();
    }
    besucher(h) {
      const s = this.s, frei = this.wochentag >= 5 ? 1.5 : 1, markt = s.ereignis?.k === 'markt' ? 1.8 : 1;
      if (s.voegel.length > 1500) return;
      for (const u of s.bauten) {
        let n = 0;
        if (u.plan) n = h >= 11 && h <= 20 ? (h >= 18 || h === 12 || h === 13 ? 3.2 : 1.3) * (this.sitze(u) / 9) * markt : 0;
        else if (u.type === 'laden') n = h >= 9 && h <= 18 ? 2.8 : 0;
        else if (u.type === 'deck') n = h >= 10 && h <= 19 ? 3 + u.f / 8 : 0;
        else if (u.type === 'muschel') n = h === 18 ? 26 : h === 19 ? 8 : 0;
        if (!n || !this.erreichbar(u.f)) continue;
        n *= frei * klemm(u.laune / 60, 0.15, 1.5) * (0.7 + s.rang * 0.12);
        for (n = Math.floor(n + this.zufall()); n > 0; n--) this.neuerVogel('besuch', 0, { heimZiel: u.id, auto: this.zufall() < 0.12, wach: s.tick + this.zufall() * TS });
      }
    }
    unterhaltTag() {
      const s = this.s;
      return s.bauten.reduce((n, u) => n + (B[u.type].unterhalt || 0), 0) + s.treppen.length * B.treppe.unterhalt + s.lifte.reduce((n, l) => n + l.kabinen.length * B.lift.unterhalt * l.motor, 0);
    }
    // Erwarteter Tagessaldo: Mieten und Kosten stehen fest, bei Laufkundschaft zählt der letzte volle Tag, bei Neubauten der heutige Umsatz.
    prognose() {
      const p = { miete: 0, pension: 0, lokale: 0, laeden: 0, garage: 0, unterhalt: -this.unterhaltTag(), zinsen: -Math.round(this.s.kredit * D.ZINS) };
      for (const u of this.s.bauten) {
        const b = B[u.type];
        if (b.miete && u.type !== 'pension') p.miete += u.belegt ? Math.round(b.miete * D.MIETEN[u.miete].f) : 0;
        else { const k = u.type === 'pension' ? 'pension' : u.plan ? 'lokale' : u.type === 'garage' ? 'garage' : b.gruppe === 'gewerbe' ? 'laeden' : null; if (k) p[k] += u.gestern || u.einnahme; }
      }
      p.summe = Object.values(p).reduce((n, v) => n + v, 0); return p;
    }
    taeglich() {
      const s = this.s;
      const unterhalt = this.unterhaltTag(); let miete = 0;
      for (const u of s.bauten) {
        const b = B[u.type];
        if (u.belegt && b.miete && u.type !== 'pension') {
          const m = Math.round(b.miete * D.MIETEN[u.miete].f); miete += m; u.einnahme += m;
          u.mies = u.laune < 30 ? u.mies + 1 : 0;
          if (u.mies >= 2) { this.sage('schlecht', `${u.name} zieht aus Etage ${u.f} aus.`, u); this.auszug(u); }
        }
        u.gestern = u.einnahme; u.einnahme = 0; u.gaesteGestern = u.gaeste; u.gaeste = 0;
        u.abnutz = Math.min(100, u.abnutz + (['garage', 'rampe', 'leucht'].includes(u.type) ? 0 : 4));
      }
      for (const w of s.bauten) if (w.type === 'warte')
        s.bauten.filter(u => Math.abs(u.f - w.f) <= 8 && u.abnutz > 0).sort((a, b) => b.abnutz - a.abnutz).slice(0, 25).forEach(u => u.abnutz = Math.max(0, u.abnutz - 14));
      if (miete) this.buche('miete', miete);
      this.buche('unterhalt', -unterhalt);
      if (s.kredit) this.buche('zinsen', -Math.round(s.kredit * D.ZINS));
      s.verlauf.push({ tag: this.tag, geld: s.geld, leute: this.leute(), laune: Math.round(this.laune()), ...s.heute });
      s.verlauf = s.verlauf.slice(-28); s.heute = {};
      this.meldung('tag', '', s.verlauf[s.verlauf.length - 1]);
      s.minusTage = s.geld < 0 ? s.minusTage + 1 : 0;
      if (s.minusTage === 3) this.sage('schlecht', 'Die Bank wird nervös: noch drei Tage im Minus, dann ist Schluss.');
      if (s.minusTage >= 6) { s.ende = 'pleite'; this.meldung('pleite', ''); return; }
      if (s.ereignis && s.tick >= s.ereignis.bis) s.ereignis = null;
      if (!s.ereignis && !s.wahl && this.tag > 3 && this.zufall() < 0.32) this.wuerfle();
    }

    // ---------- Ereignisse ----------
    wuerfle() {
      const s = this.s, j = this.jahreszeit, m = [];
      if (s.bauten.some(u => u.plan)) m.push('markt', 'bande');
      if (j === 0 || j === 2) m.push('zug', 'zug');
      if (j >= 2) m.push('sturm');
      if (s.lifte.length) m.push('defekt');
      if (m.length) this.loese(this.aus(m));
    }
    loese(k) {
      const s = this.s;
      if (k === 'markt') { s.ereignis = { k, name: 'Fischmarkt', bis: s.tick + TT * 2 }; this.sage('gut', 'Fischmarkt am Kai! Zwei Tage lang strömt Kundschaft in die Lokale.'); }
      if (k === 'zug') { s.ereignis = { k, name: 'Zugvogeltage', bis: s.tick + TT * 3 }; this.sage('gut', 'Zugvogeltage: Drei Tage lang sucht halb Skandinavien ein Gästezimmer.'); }
      if (k === 'sturm') {
        s.ereignis = { k, name: 'Sturm', bis: s.tick + TT }; for (const u of s.bauten) if (u.f > 0) u.abnutz = Math.min(100, u.abnutz + 8 + u.f * 0.6);
        this.sage('schlecht', 'Sturm über dem Hafen! Vor allem die oberen Etagen haben gelitten.');
      }
      if (k === 'defekt') {
        const l = this.aus(s.lifte), hilfe = this.zaehle('warte') > 0; this.leereLift(l);
        l.defekt = s.tick + TS * (hilfe ? 2 : 7); this.wege.clear();
        this.sage('schlecht', `Ein Aufzug steckt fest. Reparatur dauert ${hilfe ? 'zwei Stunden, die Hausmeisterei ist dran' : 'sieben Stunden, eine Hausmeisterei wäre schneller'}.`, l);
      }
      if (k === 'bande') {
        const preis = 2000 + s.rang * 2500;
        s.wahl = { k, preis, titel: 'Die Krumenbande ist da', text: 'Fünf zerzauste Möwen lungern vor deinen Lokalen und klauen Gästen das Essen vom Teller.',
          wahl: [`Futterplatz am Kai einrichten (${preis.toLocaleString('de-DE')} T)`, 'Ignorieren', 'Als Kellner einstellen'] };
        this.meldung('wahl', '', s.wahl);
      }
    }
    entscheideWahl(i) {
      const s = this.s, w = s.wahl; if (!w) return; s.wahl = null;
      const lokale = s.bauten.filter(u => u.plan);
      if (i === 0) { this.buche('sonst', -w.preis); this.sage('gut', 'Die Bande zieht zufrieden an den Kai um.'); }
      if (i === 1) { lokale.forEach(u => u.laune = Math.max(0, u.laune - 14)); this.sage('schlecht', 'Die Gäste sind genervt. Der Ruf deiner Lokale leidet.'); }
      if (i === 2) {
        const gut = this.zufall() < 0.5; lokale.forEach(u => u.laune = klemm(u.laune + (gut ? 12 : -20), 0, 100));
        this.sage(gut ? 'gut' : 'schlecht', gut ? 'Überraschung: Die Bande serviert großartig. Der Ruf der Lokale steigt.' : 'Die Bande hat die Küche leer gefressen. Der Ruf der Lokale sinkt.');
      }
    }
    zielStand() {
      const z = D.RAENGE[this.s.rang].ziel; if (!z) return [];
      const ist = { leute: () => this.leute(), laune: () => Math.round(this.laune()), lokale: () => this.s.bauten.filter(u => u.plan).length, stellplaetze: () => this.stellplaetze() };
      return Object.entries(z).map(([k, soll]) => { const i = (ist[k] || (() => this.zaehle(k)))(); return { k, soll, ist: i, ok: i >= soll, text: D.ZIELTEXT[k](soll) }; });
    }
    pruefeRang() {
      const z = this.zielStand();
      if (!z.length || !z.every(x => x.ok)) return;
      this.s.rang++;
      const bonus = [0, 0, 25000, 60000, 120000, 0][this.s.rang]; if (bonus) this.buche('sonst', bonus);
      if (this.s.rang === 5) this.s.gewonnen = true;
      this.sage('rang', `Neuer Rang: ${D.RAENGE[this.s.rang].name}`, { rang: this.s.rang, bonus });
    }
    kredit(n) {
      const s = this.s;
      if (n > 0) { if (s.kredit + D.KREDIT > D.KREDIT_MAX) return { ok: false, why: 'Mehr leiht dir die Bank nicht.' }; s.kredit += D.KREDIT; s.geld += D.KREDIT; }
      else { if (!s.kredit) return { ok: false, why: 'Kein Kredit offen.' }; if (s.geld < D.KREDIT) return { ok: false, why: 'Dafür reicht das Geld nicht.' }; s.kredit -= D.KREDIT; s.geld -= D.KREDIT; }
      return { ok: true };
    }
    renoviere(u) {
      const p = this.renoPreis(u); if (p > this.s.geld) return { ok: false, why: 'Dafür reicht das Geld nicht.' };
      this.buche('unterhalt', -p); u.abnutz = 0; return { ok: true, preis: p };
    }
    renoPreis(u) { return Math.round(B[u.type].preis * 0.1 * u.abnutz / 100 / 10) * 10; }

    // Fertiger kleiner Turm: Titelbild, Schnellstart und Testgrundlage
    static beispiel(seed) {
      const g = new Spiel(Spiel.neu('Haus Möwenblick', seed || 7)), s = g.s; s.geld = 5e6; s.rang = 3;
      const bau = (...a) => { const r = g.baue(...a); if (!r.ok) throw new Error(`Beispielturm ${a}: ${r.why}`); return r.ding; };
      const reihe = (type, f, ...xs) => xs.map(x => bau(type, f, x));
      bau('platte', 0, 22, null, 63); bau('platte', -1, 22, null, 63); bau('platte', -2, 22, null, 63);
      const l1 = bau('lift', -2, 40, 11), l2 = bau('lift', 0, 43, 11);
      for (const l of [l1, l2]) { g.liftKabine(l, 1); g.liftKabine(l, 1); g.liftMotor(l); }
      reihe('lokalL', 0, 22); reihe('laden', 0, 46); reihe('lokalS', 0, 52);
      for (const f of [1, 2, 3]) reihe('kontor', f, 22, 28, 34, 46, 52, 58);
      reihe('pension', 4, 22, 25, 28, 31, 34, 37); reihe('lokalL', 4, 46);
      reihe('warte', 5, 22); reihe('laden', 5, 28, 34); reihe('kontor', 5, 46, 52, 58);
      for (const f of [6, 7, 8, 9]) reihe('nest', f, 22, 26, 30, 34, 47, 51, 55, 59);
      reihe('horst', 10, 22, 31, 47, 55); reihe('nest', 11, 24, 28, 32, 36, 46, 50, 54);
      for (const f of [-1, -2]) { reihe('rampe', f, 22); reihe('garage', f, 27, 46, 54); }
      bau('platte', -3, 22, null, 45); reihe('heizung', -3, 24, 33);
      s.geld = 180000; s.heute = {}; g.letzter = [];
      return g;
    }
  }
  root.HHSpiel = Spiel;
  if (typeof module !== 'undefined') module.exports = Spiel;
})(typeof globalThis !== 'undefined' ? globalThis : this);
