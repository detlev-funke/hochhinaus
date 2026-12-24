// Verbindet Spiel, Bild und Bedienung.
{
  const D = HHDaten, B = D.BAUTEN, Spiel = HHSpiel, K = HHKlang, $ = i => document.getElementById(i);
  const esc = t => String(t).replace(/[&<>"']/g, z => `&#${z.charCodeAt(0)};`), geld = n => Math.round(n).toLocaleString('de-DE') + ' T', etage = f => f === 0 ? 'Erdgeschoss' : f < 0 ? `${-f}. Untergeschoss` : `Etage ${f}`;
  const PLATZ = 'hochhinaus-stand', dlg = $('dialog'), cv = $('bild');
  const lies = () => { try { return localStorage.getItem(PLATZ); } catch { return null; } };
  const bild = new HHZeichner(cv), auf = new HHAufnahme(cv), berichte = new HHBerichte();
  let spiel, titel = true, tempo = 1, vorPause = 1, werkzeug = null, gruppe = 'miete', wahl = null, sicht = null, geist = null, rest = 0, fps = 60, zahlen = [], dialogName = '', letzteAktion = '', abrissWarn = null;

  // ---------- Spielstand ----------
  function starte(s) {
    spiel = s; wahl = null; zahlen = []; spiel.meldung = melde;
    bild.blick = { x: D.BREITE * 8, y: -170, z: titel ? 0.95 : innerWidth < 640 ? 0.7 : 1.15 };
    if (!titel) bild.blick.y = -(innerHeight / 2 - 265) / bild.blick.z;   // Straße knapp über dem Baumenü
    if (titel) bild.blick.x -= innerWidth > 800 ? innerWidth * 0.2 : 0;
  }
  function sichere(laut) { if (titel || !spiel || spiel.s.ende) return; try { localStorage.setItem(PLATZ, JSON.stringify(spiel.s)); if (laut) toast('Spielstand gesichert.', 'gut'); } catch { if (laut) toast('Dieser Browser lässt kein Speichern zu. Nutze „Spielstand kopieren“.', 'schlecht'); } }
  function lade(text) { const o = JSON.parse(text), s = o.vorher || o.jetzt || o; if (s.v !== 1 || !s.etagen || !Array.isArray(s.bauten) || !Array.isArray(s.voegel)) throw new Error('kein Spielstand'); return new Spiel(s); }
  function los(s) { titel = false; document.body.classList.remove('titelbild'); $('titel').hidden = true; starte(s); setzeTempo(1); notiere('Spiel gestartet: ' + s.s.name); frisch(true); if (spiel.s.wahl) zeigeWahl(); }

  // ---------- Meldungen ----------
  const notiere = t => { letzteAktion = t; auf.notiere(t); };
  function toast(t, art = '') { const d = document.createElement('div'); d.className = art; d.textContent = t; $('meldungen').append(d); while ($('meldungen').children.length > 3) $('meldungen').firstChild.remove(); setTimeout(() => d.remove(), 4200); }
  function melde(art, text, daten) {
    if (titel) { if (art === 'wahl') setTimeout(() => spiel.entscheideWahl(0)); return; }
    if (art === 'tag') { K.spiel('geld'); const s = Object.entries(daten).reduce((n, [k, v]) => n + (['miete', 'pension', 'lokale', 'laeden', 'garage', 'unterhalt', 'zinsen'].includes(k) ? v : 0), 0); toast(`Tagesabschluss: ${s >= 0 ? '+' : ''}${geld(s)}`, s >= 0 ? 'gut' : 'schlecht'); sichere(); return; }
    if (art === 'wahl') return zeigeWahl();
    if (art === 'pleite') return oeffne('Pleite', `<h2>Die Bank übernimmt</h2><p>Sechs Tage im Minus waren zu viel. „${esc(spiel.s.name)}“ gehört jetzt der Möwenbank.</p><div class="knoepfe"><button class="haupt" data-tun="titel">Neu anfangen</button></div>`, false, true);
    notiere('Meldung: ' + text);
    if (art === 'rang') { K.spiel('rang'); const neu = Object.values(B).filter(b => b.rang === daten.rang).map(b => b.name); setzeTempo(0); baumenue(); oeffne('Rang', `<h2>${daten.rang === 5 ? 'Dein Haus ist ein Wahrzeichen!' : 'Dein Haus ist jetzt: ' + D.RAENGE[daten.rang].name}</h2><p>${daten.rang === 5 ? 'Das Leuchtfeuer weist jedem Schiff den Weg, und kein einziger Vogel musste dafür fliegen. Du kannst weiterbauen, solange du magst.' : `Die Stadt gratuliert mit ${geld(daten.bonus)}.`}</p>${neu.length ? `<p>Neu im Baumenü: <b>${neu.join(', ')}</b></p>` : ''}<div class="knoepfe"><button class="haupt" data-tun="weiter">Weiterbauen</button></div>`); return; }
    toast(text, art);
  }
  function zeigeWahl() { const w = spiel.s.wahl; setzeTempo(0); oeffne(w.titel, `<h2>${esc(w.titel)}</h2><p>${esc(w.text)}</p><div class="knoepfe">${w.wahl.map((t, i) => `<button data-entscheid="${i}">${esc(t)}</button>`).join('')}</div>`, false, true); }

  // ---------- Dialoge ----------
  let zuSchritt = null;
  function oeffne(name, html, breit, fest) { dialogName = name; dlg.className = breit ? 'breit' : ''; dlg.dataset.fest = fest ? 1 : ''; dlg.innerHTML = html; if (!dlg.open) dlg.showModal(); notiere('Dialog: ' + name); }
  function schliesse() { if (dlg.open) dlg.close(); }
  dlg.addEventListener('cancel', e => { if (dlg.dataset.fest) e.preventDefault(); });
  dlg.addEventListener('close', () => { dialogName = ''; dlg.innerHTML = ''; const z = zuSchritt; zuSchritt = null; z?.(); });
  const kopf = t => `<header><h2>${esc(t)}</h2><button data-tun="zu" aria-label="Schließen">×</button></header>`;

  // ---------- obere Leiste ----------
  function setzeTempo(t) { if (t) vorPause = t; tempo = t; document.querySelectorAll('[data-tempo]').forEach(b => b.classList.toggle('an', +b.dataset.tempo === t)); }
  const setze = (el, t) => { if (el.textContent !== t) el.textContent = t; }, setzeHtml = (el, h) => { if (el._h !== h && !el.matches(':active') && !el.querySelector(':active')) { el._h = h; el.innerHTML = h; } };
  function tipp() {
    const s = spiel.s, z = t => spiel.zaehle(t);
    if (s.geld < 0) return 'Du bist im Minus. Vermiete mehr oder nimm in den Finanzen einen Kredit auf.';
    if (!s.lifte.length && !s.treppen.length) return 'Wähle unter „Verkehr“ den Aufzug und zieh ihn vom Erdgeschoss ein paar Etagen nach oben.';
    if (z('kontor') < 2) return 'Bau neben dem Schacht auf Etage 1 zwei Kontore. Der Boden kommt automatisch mit.';
    if (z('nest') < 2) return 'Kontore brauchen Nachbarn: Setz auf Etage 2 ein paar Nester. Abstand zum Lärm hebt die Laune.';
    if (!z('lokalS') && !z('lokalL')) return 'Mittags wird es hungrig. Bau ein kleines Lokal, klick es an und richte es selbst ein.';
    if (s.lifte.some(l => l.warte > 110)) return 'Vor einem Aufzug stauen sich die Vögel. Klick ihn an und kauf eine Kabine oder einen Motor dazu.';
    if (s.rang >= 2 && !z('warte') && s.bauten.length > 12) return 'Die Räume nutzen sich ab. Eine Hausmeisterei hält sie in Schuss.';
    if (s.rang >= 2 && spiel.kaelte() > 5) return 'Es wird kalt! Bau ein Heizwerk in den Keller.';
    if (s.rang >= 2 && !spiel.stellplaetze() && s.bauten.length > 14) return 'Für Stellplätze: Aufzug in den Keller verlängern, dort eine Rampe und daneben Tiefgaragen bauen.';
    if (spiel.laune() < 50) return 'Die Laune ist im Keller. Klick Räume an, dort steht der Grund.';
    return '';
  }
  const bauName = r => (r.umzug ? 'Umzug: ' : '') + (r.n > 1 ? r.n + '× ' : '') + B[r.type].name;
  let progn = null, prognUm = -1;
  function prognose() { const k = spiel.s.tick + spiel.s.bauten.length / 1e4; if (k !== prognUm) { prognUm = k; progn = spiel.prognose(); } return progn; }
  function frisch(alles) {
    if (titel) return; const s = spiel.s;
    setze($('geld'), geld(s.geld)); $('geld').className = s.geld < 0 ? 'minus' : ''; const sal = Math.round(prognose().summe); document.querySelectorAll('[data-saldo]').forEach(e => { setze(e, (sal > 0 ? '+' : '') + geld(sal) + (e.tagName === 'B' ? '' : '/Tag')); e.classList.toggle('plus', sal >= 0); e.classList.toggle('minus', sal < 0); }); setze($('datum'), `${D.WOCHENTAGE[spiel.wochentag]}, ${D.JAHRESZEITEN[spiel.jahreszeit]}`);
    const m = Math.floor(spiel.stunde * 60 / 10) * 10; setze($('uhr'), `Tag ${spiel.tag + 1}, ${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`); setze($('leute'), String(spiel.leute())); setze($('laune'), Math.round(spiel.laune()) + ' %');
    if (alles) {
      const u = spiel.ruecknahme(); $('b-undo').disabled = !u; $('undo-was').hidden = !u; if (u) setze($('undo-was'), bauName(u));
      const z = spiel.zielStand(), t = tipp();
      setzeHtml($('ziele'), `<button data-tun="ziele" aria-label="Ziele ein- oder ausklappen"><small>${s.rang < 5 ? `Rang ${s.rang} von 5` : 'Höchster Rang'}</small><b>${D.RAENGE[s.rang].name}</b></button>${z.length ? `<ul>${z.map(x => `<li class="${x.ok ? 'ok' : ''}"><span>${x.text}</span><b style="font:inherit">${x.soll > 1 ? Math.min(x.ist, x.soll) + '/' + x.soll : x.ok ? 'da' : 'fehlt'}</b><i style="--w:${Math.min(100, x.ist / x.soll * 100)}%"></i></li>`).join('')}</ul>` : ''}${s.ereignis ? `<p>Gerade: <strong>${esc(s.ereignis.name)}</strong></p>` : ''}${t ? `<div class="tipp">${t}</div>` : ''}`);
      infos(); document.querySelectorAll('#bauliste button').forEach(b => { const x = B[b.dataset.bau]; b.classList.toggle('zu', x.rang > s.rang); });
    }
  }

  // ---------- Infofenster ----------
  let klein = true, zuletztInfo = null;   // auf dem Handy startet das Fenster eingeklappt, damit das Bauteil greifbar bleibt
  const balken = v => `<div class="balken"><i class="${v < 35 ? 'mies' : v < 55 ? 'mittel' : ''}" style="width:${v}%"></i></div>`, zeile = (a, b, k = '') => `<div class="zeile"><span>${a}</span><b class="${k}">${b}</b></div>`;
  function infos() {
    const el = $('info'), d = wahl && spiel.finde(wahl); el.hidden = !d; if (!d) { wahl = zuletztInfo = null; return; }
    if (zuletztInfo !== wahl) { zuletztInfo = wahl; klein = true; } el.classList.toggle('klein', klein);
    let h = `<header><div><h2>${esc(d.name && B[d.type].miete && !d.belegt ? B[d.type].name : d.name || B[d.type].name)}</h2><small>${B[d.type].name}, ${d.type === 'lift' ? `${etage(d.b)} bis ${etage(d.t)}` : etage(d.f)}</small></div><button class="mehr" data-tun="mehr" aria-expanded="${!klein}">${klein ? 'Details' : 'Weniger'}</button><button data-tun="abwahl" aria-label="Schließen">×</button></header>`;
    if (d.type === 'lift') {
      const q = Object.values(d.q).reduce((n, x) => n + x.length, 0), wm = Math.round(d.warte * 0.3);
      h += (d.defekt ? '<p class="minus"><b>Defekt, die Reparatur läuft.</b></p>' : '') + zeile('Mittlere Wartezeit', wm + ' Min.', wm > 30 ? 'minus' : 'plus') + zeile('Warten gerade', q) + zeile('Unterhalt am Tag', geld(d.kabinen.length * B.lift.unterhalt * d.motor));
      h += `<h3>Kabinen: ${d.kabinen.length} von ${D.LIFT_MAX_KABINEN}</h3><div class="wahl"><button data-lift="plus">Kabine kaufen (${geld(D.LIFT_KABINE)})</button><button data-lift="minus" ${d.kabinen.length < 2 ? 'disabled' : ''}>Entfernen</button></div>`;
      h += `<h3>Motor: Stufe ${d.motor} von 3</h3><div class="wahl"><button data-lift="motor" ${d.motor > 2 ? 'disabled' : ''}>${d.motor > 2 ? 'Voll ausgebaut' : `Schneller machen (${geld(D.LIFT_MOTOR[d.motor + 1])})`}</button></div>`;
      h += `<h3>Haltestellen</h3><small>Weniger Halte machen den Aufzug zum Expresslift.</small><div class="wahl"><button data-lift="alle">Alle</button><button data-lift="express">Nur jede 5.</button></div><div class="halte">${Array.from({ length: d.t - d.b + 1 }, (_, i) => d.t - i).map(f => `<button data-halt="${f}" class="${d.aus.includes(f) ? 'aus' : ''}" aria-pressed="${!d.aus.includes(f)}" aria-label="Halt ${etage(f)}">${f === 0 ? 'EG' : f < 0 ? 'U' + -f : f}</button>`).join('')}</div><p><small>Zum Verlängern an den runden Griffen am Schachtende ziehen.</small></p>`;
    } else if (d.type === 'treppe') h += `<p>${B.treppe.info}</p>`;
    else {
      const b = B[d.type], miet = !!b.miete, gew = b.gruppe === 'gewerbe';
      if (miet && !d.belegt) { const nf = spiel.nachfrage(), v = d.type === 'kontor' ? nf.kontor : d.type === 'pension' ? nf.pension : nf.wohnen; h += `<p>${d.type === 'pension' ? 'Gerade frei. Gäste kommen nachmittags.' : 'Steht leer.'}</p>` + (spiel.erreichbar(d.f) ? zeile('Nachfrage', v > 0.75 ? 'hoch' : v > 0.4 ? 'mittel' : 'gering', v > 0.4 ? 'plus' : 'minus') : '<p class="minus"><b>Kein Weg hierher.</b> Es fehlt ein Aufzug oder eine Treppe.</p>'); }
      if ((miet && d.belegt) || gew) h += zeile(gew ? 'Ruf bei den Gästen' : 'Laune', Math.round(d.laune) + ' %') + balken(d.laune);
      if (miet && d.belegt) { const g = spiel.launeGruende(d); h += g.map(([t, v]) => zeile(t, (v > 0 ? '+' : '') + v, v > 0 ? 'plus' : 'minus')).join('') || '<small>Rundum zufrieden.</small>'; if (d.laune < 30) h += '<p class="minus"><b>Zieht bald aus!</b></p>'; }
      if (gew) h += zeile('Gerade da', `${d.da} von ${spiel.sitze(d)}`) + zeile('Gäste heute', d.gaeste) + (spiel.offen(d) ? '' : '<small>Gerade geschlossen.</small>') + (spiel.erreichbar(d.f) ? '' : '<p class="minus"><b>Kein Weg hierher.</b></p>');
      if (d.type === 'garage') { const g = spiel.garagenListe().includes(d); h += zeile('Belegt', `${d.da} von 4`) + (g ? '' : '<p class="minus"><b>Nicht nutzbar.</b> Es fehlt eine Rampe auf dieser oder einer höheren Kelleretage oder der Weg per Aufzug.</p>'); }
      if (miet || gew || d.type === 'garage') h += zeile('Einnahmen gestern', geld(d.gestern || 0)) + zeile('Einnahmen heute', geld(d.einnahme));
      h += zeile('Unterhalt am Tag', geld(b.unterhalt || 0)); if (!miet && !gew) h += `<p><small>${b.info}</small></p>`;
      if (d.plan) h += `<div class="wahl"><button class="haupt" data-tun="lokal">Lokal gestalten</button></div>`;
      if (miet) h += `<h3>${d.type === 'pension' ? 'Zimmerpreis' : 'Miete'}</h3><div class="wahl">${[1, 2, 3].map(i => `<button data-miete="${i}" class="${d.miete === i ? 'an' : ''}">${D.MIETEN[i].name}<small style="color:inherit">${geld(b.miete * D.MIETEN[i].f)}</small></button>`).join('')}</div><button data-tun="mietealle" style="width:100%;font-size:14px">Für alle dieser Art übernehmen</button>`;
      if (d.abnutz > 0) { const p = spiel.renoPreis(d); h += `<h3>Abnutzung ${Math.round(d.abnutz)} %</h3><div class="wahl"><button data-tun="reno">Renovieren (${geld(p)})</button></div>`; }
    }
    if (d.type !== 'lift') h += `<p><small>Zum Verschieben im Haus an den neuen Platz ziehen. Kostet ${geld(spiel.umzugPreis(d))}${B[d.type].miete && d.belegt ? ', die Mieter ziehen mit' : ''}.</small></p>`;
    h += `<div class="wahl" style="margin-top:14px"><button class="weg" data-tun="abriss">${abrissWarn === d.id ? 'Wirklich abreißen?' : `Abreißen (+${geld(spiel.wert(d) * 0.4)})`}</button></div>`;
    setzeHtml(el, h);
  }

  // ---------- Baumenü ----------
  const GRUPPEN = { miete: 'Vermieten', gewerbe: 'Lokale & Läden', verkehr: 'Verkehr', garage: 'Tiefgarage', technik: 'Technik' };
  function baumenue() {
    $('werkzeuge').innerHTML = Object.entries(GRUPPEN).map(([k, n]) => `<button data-gruppe="${k}" class="${k === gruppe ? 'an' : ''}">${n}</button>`).join('') + `<span class="luecke"></span><select id="sicht" aria-label="Übersicht einblenden"><option value="">Normale Ansicht</option><option value="laune">Laune zeigen</option><option value="geld">Ertrag zeigen</option><option value="abnutz">Abnutzung zeigen</option><option value="warte">Wartefrust zeigen</option></select><button data-werkzeug="abriss" class="${werkzeug === 'abriss' ? 'an' : ''}" title="Abriss (X)">Abriss</button>`;
    $('sicht').value = sicht || '';
    $('bauliste').innerHTML = Object.entries(B).filter(([, b]) => b.gruppe === gruppe).map(([k, b]) => `<button data-bau="${k}" class="${werkzeug === k ? 'an' : ''} ${b.rang > spiel.s.rang ? 'zu' : ''}" title="${esc(b.info)}"><canvas width="252" height="100"></canvas><span>${b.name}</span><small>${b.rang > spiel.s.rang ? 'ab ' + D.RAENGE[b.rang].name : k === 'lift' ? geld(b.preis) + ' + Etagen' : k === 'platte' ? `${D.PLATTE_OBEN} T je Feld` : geld(b.preis)}</small></button>`).join('');
    document.querySelectorAll('#bauliste button').forEach(b => bild.symbol(b.firstChild, b.dataset.bau));
  }
  function nimm(w) { werkzeug = werkzeug === w ? null : w; gesetzt = null; geist = null; abrissWarn = null; cv.classList.toggle('baut', !!werkzeug); if (werkzeug) { wahl = null; infos(); notiere('Werkzeug: ' + (B[w]?.name || 'Abriss')); if (B[w]) { if (B[w].rang > spiel.s.rang) { toast(`${B[w].name} gibt es ab Rang „${D.RAENGE[B[w].rang].name}“.`); werkzeug = null; } else if (innerWidth > 640 || spiel.s.bauten.length < 4) toast(B[w].info); } } baumenue(); }

  // ---------- Bauen mit Zeiger ----------
  const xAn = (w, a) => Math.floor(a.fx - B[w].w / 2 + 0.5);
  const liftBei = (f, x) => spiel.s.lifte.find(l => Math.abs(l.x - x) <= 1 && f <= l.t + 1 && f >= l.b - 1);
  // Kann der Bau an diesem Feld beginnen?
  function startFrei(a) {
    const w = werkzeug; if (!B[w]) return true; const x = xAn(w, a), geht = (...r) => spiel.pruefe(w, ...r).ok;
    if (w === 'platte') { const e = spiel.s.etagen[a.f]; return !!e && a.x >= e[0] && a.x < e[1] || geht(a.f, a.x); }
    if (w === 'lift') return !!liftBei(a.f, x) || geht(a.f, x, a.f + 1) || geht(a.f, x, a.f - 1);
    if (w === 'treppe') return spiel.s.treppen.some(t => Math.abs(t.x - x) <= 1 && (t.f === a.f || t.f + 1 === a.f)) || geht(a.f, x) || geht(a.f - 1, x);
    return geht(a.f, x);
  }
  // Zuletzt mit dem aktuellen Werkzeug gesetztes Bauteil. Solange es keins gibt, wird das erste nur platziert, nicht gereiht.
  let gesetzt = null;
  function beginne(s) {
    if (gesetzt?.id && !spiel.finde(gesetzt.id)) gesetzt = null;   // zurückgenommen: wieder von vorn platzieren
    const raum = !['lift', 'treppe', 'platte', 'abriss'].includes(werkzeug), d = raum && gesetzt && treffer(s.f) === gesetzt ? gesetzt : null;
    if (d) { s.f.basis = d; s.folgt = false; return; }             // vom frisch gesetzten Raum aus weiterziehen
    const frei = startFrei(s.f); s.folgt = !frei || (!gesetzt && werkzeug !== 'platte' && werkzeug !== 'abriss');
    if (werkzeug === 'lift' && frei) s.gut = s.f;
  }
  // Startfeld während des Ziehens. Beim ersten Bauteil und auf gesperrtem Platz wandert es mit dem Zeiger. Räume und Treppen folgen bis zum Loslassen,
  // Aufzug und Boden verankern sich am ersten freien Platz, denn sie brauchen das Ziehen für ihre Länge.
  function anker(b) {
    const s = start; if (!s.folgt) return s.f;
    if (s.gut && (werkzeug === 'platte' ? b.f !== s.gut.f || b.x !== s.gut.x : b.f !== s.gut.f)) { s.folgt = false; return s.f = s.gut; }
    if (werkzeug === 'lift' || werkzeug === 'platte') s.gut = startFrei(b) ? b : null;
    return s.f = b;
  }
  // Mit dem Finger weit nach oben oder unten ziehen bricht ab. Aufzug und Treppe werden senkrecht gebaut und sind ausgenommen.
  // Folgt das Bauteil dem Finger, gehört die Höhe zum Zielen; dann bricht erst das Ziehen auf Kopfzeile oder Baumenü ab.
  function bricht(p) {
    if (!start?.finger || !B[werkzeug] || werkzeug === 'lift' || (werkzeug === 'treppe' && !start.folgt)) return false;
    return start.folgt ? p.py < $('leiste').offsetHeight || p.py > bild.h - $('dock').offsetHeight : Math.abs(p.py - start.py) > 90;
  }
  const abbruchBild = a => { const g = plane(a, a); return { ...g, schritte: [], rechtecke: g.rechtecke.slice(0, 1), ok: false, text: 'Loslassen bricht ab' }; };
  function plane(a, b) {   // a, b: Felder von Start und aktueller Position
    const w = werkzeug; if (!w || !a) return null;
    if (w === 'abriss') { const d = treffer(b); return { schritte: [], ok: false, text: d ? `${B[d.type].name} abreißen` : '', rechtecke: d ? [d.type === 'lift' ? { x: d.x, w: 3, b: d.b, t: d.t } : { x: d.x, w: d.w || 3, b: d.f, t: d.type === 'treppe' ? d.f + 1 : d.f }] : [], ziel: d, f: b.f }; }
    const breit = B[w].w, x0 = xAn(w, a); let schritte = [], rechtecke = [];
    if (w === 'lift') { const alt = liftBei(a.f, x0), x = alt ? alt.x : x0; schritte = [[w, a.f, x, b.f]]; rechtecke = [{ x, w: 3, b: Math.min(a.f, b.f), t: Math.max(a.f, b.f) }]; }
    else if (w === 'platte') { schritte = [[w, a.f, a.x, null, b.x]]; rechtecke = [{ x: Math.min(a.x, b.x), w: Math.abs(a.x - b.x) + 1, b: a.f, t: a.f }]; }
    else if (w === 'treppe') {
      const u = Math.min(a.f, b.f), o = Math.max(a.f + (b.f === a.f ? 1 : 0), b.f), nah = spiel.s.treppen.find(t => Math.abs(t.x - x0) <= 1 && t.f + 1 >= u && t.f <= o), x = nah ? nah.x : x0;
      for (let f = u; f < o; f++) if (!spiel.s.treppen.some(t => t.f === f && t.x === x)) schritte.push([w, f, x]);
      if (!schritte.length) schritte.push([w, u, x]); schritte.sort((p, q) => Math.abs(p[1] + 0.5) - Math.abs(q[1] + 0.5)); rechtecke = [{ x, w: 3, b: u, t: o }];   // vom Erdgeschoss nach außen bauen
    }
    else if (a.basis) {
      const u = a.basis, d = xAn(w, b) - u.x, n = Math.min(14, Math.floor(Math.abs(d) / breit)); for (let i = 1; i <= n; i++) schritte.push([w, u.f, u.x + Math.sign(d) * i * breit]);
      rechtecke = (n ? schritte.map(s => s[2]) : [u.x]).map(x => ({ x, w: breit, b: u.f, t: u.f, bild: n && w !== 'leucht' ? { ...u, id: 0, belegt: true } : null }));
      if (!n) return { schritte, rechtecke, ok: true, text: 'Zur Seite ziehen baut weitere' };
    }
    else { const x1 = Math.floor(b.fx - breit / 2 + 0.5), n = Math.min(14, Math.floor(Math.abs(x1 - x0) / breit)), r = Math.sign(x1 - x0); for (let i = 0; i <= n; i++) { const x = x0 + r * i * breit; schritte.push([w, a.f, x]); rechtecke.push({ x, w: breit, b: a.f, t: a.f, bild: w === 'leucht' ? null : { type: w, v: 1, belegt: true, plan: B[w].plaetze ? { kueche: 'fisch', preis: 2, tapete: 1, module: B[w].plaetze === 4 ? ['kueche', 'tisch', 'tafel', 'palme'] : ['tresen', 'kueche', 'tisch', 'tafel', 'palme', 'tisch', 'nische', 'kueche'] } : null } }); } }
    let p = spiel.pruefe(...schritte[0]); if (w === 'lift' && a.f === b.f && !startFrei(a)) p = spiel.pruefe(w, a.f, x0, a.f + 1);   // nennt den wahren Grund statt „weiter ziehen“
    return { schritte, rechtecke, ok: p.ok, text: p.ok ? (schritte.length > 1 ? `${schritte.length} Stück, ab ${geld(p.preis)}` : geld(p.preis)) : p.why };
  }
  function treffer(p) {
    const s = spiel.s; return s.lifte.find(l => p.fx >= l.x && p.fx < l.x + 3 && p.f >= l.b && p.f <= l.t) || [0, 1].map(o => s.treppen.find(t => p.fx >= t.x && p.fx < t.x + 3 && p.f === t.f + o)).find(Boolean)
      || s.bauten.find(u => p.fx >= u.x && p.fx < u.x + u.w && (u.f === p.f || (u.type === 'leucht' && p.f > u.f && p.f < u.f + 5)));
  }
  function fuehreAus(q) {
    if (!q) return;
    if (werkzeug === 'abriss') { if (q.ziel) reisse(q.ziel); else { const r = spiel.abrissEtage(q.f); if (r.ok) { K.spiel('abriss'); notiere('Etage abgerissen: ' + q.f); } else if (spiel.s.etagen[q.f]) toast(r.why); } return; }
    if (!q.schritte.length) return;
    let n = 0, summe = 0, warum = '';
    for (const s of q.schritte) { const r = spiel.baue(...s); if (!r.ok) { warum = r.why; if (n || q.schritte.length < 2 || s[0] === 'treppe') break; continue; } n++; summe += r.preis; gesetzt = r.ding || true; zahlen.push({ x: s[2] + (B[s[0]].w / 2), f: s[1], text: '−' + geld(r.preis), farbe: '#ffd36b', rest: 1.6 }); }
    if (n > 1) spiel.buendle(n);
    if (n) { K.spiel('bau'); notiere(`Gebaut: ${n}× ${B[werkzeug].name}, ${etage(q.schritte[0][1])}, Feld ${q.schritte[0][2]} (${geld(summe)})`); } else { K.spiel('nein'); toast(warum, 'schlecht'); notiere('Bau abgelehnt: ' + warum); }
    frisch(true);
  }
  function reisse(d) {
    if (abrissWarn !== d.id) { abrissWarn = d.id; toast('Nochmal klicken zum Abreißen.'); setTimeout(() => { if (abrissWarn === d.id) { abrissWarn = null; frisch(true); } }, 3500); infos(); return; }
    abrissWarn = null; const r = spiel.abriss(d.id); if (r.ok) { K.spiel('abriss'); notiere(`Abgerissen: ${B[d.type].name}`); if (wahl === d.id) wahl = null; toast(`${B[d.type].name} abgerissen, ${geld(r.preis)} zurück.`); } frisch(true);
  }

  // Ohne Werkzeug: Griffe am Aufzug verlängern den Schacht, Ziehen am ausgewählten Bauteil verschiebt es.
  let griff = null, schwebt = null;
  const gewaehlt = () => wahl && spiel.finde(wahl), griffLift = () => { const d = gewaehlt(); return d?.type === 'lift' ? d : schwebt && spiel.finde(schwebt); };
  function griffBei(p) {
    const l = griffLift(); if (l) for (const q of bild.griffe(l)) if (Math.hypot(p.px - q.x, p.py - q.y) < 25) return { d: l, ende: q.ende };
    const d = gewaehlt(); if (!d || d.type === 'lift') return null;
    const q = bild.schirm(d.x + B[d.type].w / 2, d.f + (d.type === 'treppe' ? 1 : 0));
    return Math.hypot(p.px - q.x, p.py - q.y + 18) < 25 || treffer(bild.feld(p.px, p.py)) === d ? { d } : null;
  }
  function planeGriff(p) {
    const d = griff.d, a = start.f, b = bild.feld(p.px, p.py);
    if (griff.ende) {
      const alt = d[griff.ende], n = Math.round((griff.y0 - bild.welt(p.px, p.py).y) / 40), f = griff.ende === 't' ? Math.max(d.t, d.t + n) : Math.min(d.b, d.b + n); if (f === alt) return null;
      const q = spiel.pruefe('lift', alt, d.x, f); return { ok: q.ok, text: q.ok ? `${etage(f)}: ${geld(q.preis)}` : q.why, why: q.why, los: () => spiel.baue('lift', alt, d.x, f), was: `Aufzug verlängert bis ${etage(f)}`, rechtecke: [{ x: d.x, w: 3, b: Math.min(f, d.b), t: Math.max(f, d.t) }] };
    }
    const x = d.x + Math.round(b.fx - a.fx), f = d.f + b.f - a.f; if (x === d.x && f === d.f) return null;
    const q = spiel.pruefe(d.type, f, x, null, null, d); return { ok: q.ok, text: q.ok ? `Verschieben: ${geld(q.preis)}` : q.why, why: q.why, los: () => spiel.verschiebe(d.id, f, x), was: `Verschoben: ${B[d.type].name} nach ${etage(f)}, Feld ${x}`, rechtecke: [{ x, w: B[d.type].w, b: f, t: d.type === 'treppe' ? f + 1 : f, bild: d.type === 'treppe' || d.type === 'leucht' ? null : d }] };
  }
  function beendeGriff(q) {
    if (!q) return; const r = q.ok ? q.los() : q;
    if (r.ok) { K.spiel('bau'); notiere(`${q.was} (${geld(r.preis)})`); const z = q.rechtecke[0]; zahlen.push({ x: z.x + z.w / 2, f: z.t, text: '−' + geld(r.preis), farbe: '#ffd36b', rest: 1.6 }); } else { K.spiel('nein'); toast(q.why || r.why, 'schlecht'); notiere('Abgelehnt: ' + (q.why || r.why)); }
    frisch(true);
  }
  // Am Bildrand weiterscrollen, solange etwas gezogen wird
  function randlauf(dt) {
    if (!griff || !zug) return; const oben = $('leiste').offsetHeight + 34, unten = bild.h - $('dock').offsetHeight - 34, v = 420 * dt / bild.blick.z, p = griff.p;
    if (p.py < oben) bild.blick.y -= v; else if (p.py > unten) bild.blick.y += v; if (p.px < 24) bild.blick.x -= v; else if (p.px > bild.w - 24) bild.blick.x += v;
    bild.begrenze(); geist = planeGriff(p);
  }
  const legGriffWeg = () => { griff = null; geist = null; document.body.classList.remove('schiebt'); };
  const finger = new Map(); let start = null, zug = null, spreiz = null;
  const ort = e => { const r = cv.getBoundingClientRect(); return { px: e.clientX - r.left, py: e.clientY - r.top }; };
  cv.addEventListener('pointerdown', e => {
    if (titel) return; cv.setPointerCapture(e.pointerId); const p = ort(e); finger.set(e.pointerId, p);
    if (finger.size === 2) { const [a, b] = [...finger.values()]; spreiz = { d: Math.hypot(a.px - b.px, a.py - b.py), z: bild.blick.z, w: bild.welt((a.px + b.px) / 2, (a.py + b.py) / 2) }; start = zug = geist = null; legGriffWeg(); return; }
    const ziehen = !werkzeug || e.button === 1 || e.button === 2; start = { ...p, f: bild.feld(p.px, p.py), knopf: e.button, bx: bild.blick.x, by: bild.blick.y, ziehen }; zug = false; griff = !werkzeug && e.button === 0 ? griffBei(p) : null; if (griff) { griff.p = p; griff.y0 = bild.welt(p.px, p.py).y; } auf.zeiger = { x: p.px / bild.w, y: p.py / bild.h, gedrueckt: true }; if (!ziehen) { start.finger = e.pointerType === 'touch'; beginne(start); geist = plane(start.f, start.f); }
  });
  cv.addEventListener('pointermove', e => {
    const p = ort(e); auf.zeiger = { x: p.px / bild.w, y: p.py / bild.h, gedrueckt: !!start }; if (titel) return; if (finger.has(e.pointerId)) finger.set(e.pointerId, p);
    if (spreiz && finger.size === 2) { const [a, b] = [...finger.values()], m = { x: (a.px + b.px) / 2, y: (a.py + b.py) / 2 }; bild.blick.z = spreiz.z * Math.hypot(a.px - b.px, a.py - b.py) / Math.max(20, spreiz.d); bild.begrenze(); bild.blick.x = spreiz.w.x - (m.x - bild.w / 2) / bild.blick.z; bild.blick.y = spreiz.w.y - (m.y - bild.h / 2) / bild.blick.z; return; }
    if (start && griff) { griff.p = p; if (!zug && Math.hypot(p.px - start.px, p.py - start.py) > 8) { zug = true; document.body.classList.add('schiebt'); } if (zug) geist = planeGriff(p); return; }
    if (!start && !werkzeug && e.pointerType === 'mouse') { const g = griffBei(p), d = treffer(bild.feld(p.px, p.py)); if (!g?.ende) schwebt = d?.type === 'lift' ? d.id : null; cv.style.cursor = g ? (g.ende ? 'ns-resize' : 'move') : ''; } else if (werkzeug) cv.style.cursor = schwebt = '';
    if (start && start.ziehen) { if (Math.hypot(p.px - start.px, p.py - start.py) > 6) zug = true; if (zug) { bild.blick.x = start.bx - (p.px - start.px) / bild.blick.z; bild.blick.y = start.by - (p.py - start.py) / bild.blick.z; cv.classList.add('zieht'); } }
    else if (werkzeug) { const f = bild.feld(p.px, p.py); geist = bricht(p) ? abbruchBild(start.f) : plane(start ? anker(f) : f, f); }
  });
  const hoch = e => {
    const war = finger.delete(e.pointerId); cv.classList.remove('zieht'); if (auf.zeiger) auf.zeiger.gedrueckt = false; if (spreiz) { if (!finger.size) spreiz = null; start = null; return; } if (!war || !start) return;
    const p = ort(e), st = start, aus = !st.ziehen && bricht(p), ziel = bild.feld(p.px, p.py), von = st.ziehen || aus || !werkzeug ? st.f : anker(ziel), mitGriff = griff && zug, q = mitGriff && e.type !== 'pointercancel' ? planeGriff(p) : null; start = null; if (mitGriff || e.type === 'pointercancel') { legGriffWeg(); return beendeGriff(q); } griff = null;
    if (st.ziehen) { if (!zug) { if (griffLift() && !treffer(st.f) && bild.griffe(griffLift()).some(g => Math.hypot(p.px - g.x, p.py - g.y) < 25)) return; if (st.knopf === 2 && werkzeug) return nimm(werkzeug); const d = treffer(st.f); wahl = d ? d.id : null; abrissWarn = null; if (d) { K.spiel(d.type === 'nest' || d.type === 'pension' ? 'piep' : 'klick'); notiere(`Angeklickt: ${B[d.type].name}, ${etage(d.f ?? d.b)}`); } frisch(true); } return; }
    if (aus) { geist = null; return notiere('Bau abgebrochen: ' + B[werkzeug].name); }
    fuehreAus(plane(von, ziel)); geist = null;
  };
  cv.addEventListener('touchend', e => { if (e.cancelable) e.preventDefault(); }, { passive: false });   // sonst landet der Tipp zusätzlich auf dem gerade aufgehenden Fenster
  cv.addEventListener('pointerup', hoch); cv.addEventListener('pointercancel', hoch); cv.addEventListener('pointerleave', () => { if (!start) geist = null; auf.zeiger = null; }); cv.addEventListener('contextmenu', e => e.preventDefault());
  const zoome = (k, px = bild.w / 2, py = bild.h / 2) => { const w = bild.welt(px, py); bild.blick.z *= k; bild.begrenze(); bild.blick.x = w.x - (px - bild.w / 2) / bild.blick.z; bild.blick.y = w.y - (py - bild.h / 2) / bild.blick.z; };
  cv.addEventListener('wheel', e => { e.preventDefault(); if (titel) return; const p = ort(e); if (e.shiftKey) bild.blick.x += (e.deltaY || e.deltaX) / bild.blick.z; else zoome(Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) * 0.0016), p.px, p.py); }, { passive: false });

  // ---------- Dialoge im Einzelnen ----------
  function finanzen() {
    const s = spiel.s, v = s.verlauf[s.verlauf.length - 1] || {}, P = { miete: 'Mieten', pension: 'Pension', lokale: 'Lokale', laeden: 'Läden und Attraktionen', garage: 'Parkgebühren', sonst: 'Sonstiges', unterhalt: 'Unterhalt', zinsen: 'Zinsen', bau: 'Bauen und Abriss' };
    const netto = d => Object.keys(P).reduce((n, k) => n + (k === 'bau' || k === 'sonst' ? 0 : d[k] || 0), 0), tage = s.verlauf.slice(-21), max = Math.max(1, ...tage.map(d => Math.abs(netto(d))));
    const pr = spiel.prognose();
    oeffne('Finanzen', kopf('Finanzen') + `<h3 style="margin-top:0">Erwartet am Tag: <span class="${pr.summe < 0 ? 'minus' : 'plus'}">${pr.summe > 0 ? '+' : ''}${geld(pr.summe)}</span></h3><div class="zwei"><div>${['miete', 'pension', 'lokale', 'laeden'].map(k => zeile(P[k], geld(pr[k]))).join('')}</div><div>${['garage', 'unterhalt', 'zinsen'].map(k => zeile(P[k], geld(pr[k]), pr[k] < 0 ? 'minus' : '')).join('')}</div></div><small>Mieten und Kosten stehen fest. Lokale, Läden, Pension und Garage sind nach dem letzten Tag geschätzt.</small><div class="zwei"><div><h3>Heute bisher</h3>${Object.entries(P).map(([k, n]) => zeile(n, geld(s.heute[k] || 0), (s.heute[k] || 0) < 0 ? 'minus' : '')).join('')}</div><div><h3>Letzter Abschluss</h3>${Object.entries(P).map(([k, n]) => zeile(n, geld(v[k] || 0), (v[k] || 0) < 0 ? 'minus' : '')).join('')}</div></div>
      ${tage.length > 1 ? `<h3>Laufendes Ergebnis der letzten ${tage.length} Tage, ohne Bauen</h3><div class="saeulen">${tage.map(d => `<i class="${netto(d) < 0 ? 'neg' : ''}" style="height:${Math.abs(netto(d)) / max * 100}%" title="Tag ${d.tag + 1}: ${geld(netto(d))}"></i>`).join('')}</div><small>Zuletzt ${geld(netto(v))}</small>` : ''}
      <h3>Kredit bei der Möwenbank</h3>${zeile('Offen', geld(s.kredit))}${zeile('Zinsen am Tag', geld(s.kredit * D.ZINS))}<div class="wahl"><button data-kredit="1" ${s.kredit >= D.KREDIT_MAX ? 'disabled' : ''}>${geld(D.KREDIT)} aufnehmen</button><button data-kredit="-1" ${s.kredit && s.geld >= D.KREDIT ? '' : 'disabled'}>${geld(D.KREDIT)} tilgen</button></div>`);
  }
  let entwurf = null;
  function lokal(u, neu) {
    if (neu) entwurf = { id: u.id, name: u.name, platz: 0, plan: JSON.parse(JSON.stringify(u.plan)) };
    const p = entwurf.plan, w = spiel.lokalWerte(p), kosten = spiel.umbau(u, p), br = B[u.type].w * 16, oben = dlg.scrollTop, stufe = w.amb >= 10 ? 'traumhaft' : w.amb >= 6 ? 'gemütlich' : w.amb >= 2 ? 'ordentlich' : 'kahl';
    const fuell = `${kopf('Lokal gestalten')}<div class="buehne"><canvas width="${br * 5}" height="200"></canvas>${p.module.map((m, i) => `<button data-platz="${i}" class="${entwurf.platz === i ? 'an' : ''}" style="left:${(16 + i * 32) / br * 100}%;width:${32 / br * 100}%" aria-label="Fläche ${i + 1}: ${m ? D.MODULE[m].name : 'leer'}"></button>`).join('')}</div>
      <div class="werte"><div><small>Plätze</small><b>${w.sitz}</b></div><div><small>Ambiente</small><b>${stufe}</b></div><div><small>Aufenthalt</small><b>${w.tempo ? Math.round(w.dauer) + ' Min.' : 'keine'}</b></div><div><small>Umsatz je Gast</small><b>${geld(w.umsatz)}</b></div></div>${w.offen ? '' : '<p class="minus"><b>So bleibt das Lokal zu: Es braucht mindestens eine Kochinsel und Sitzplätze.</b></p>'}
      <h3>Fläche ${entwurf.platz + 1} einrichten</h3><div class="module">${Object.entries(D.MODULE).map(([k, m]) => `<button data-modul="${k}" class="${p.module[entwurf.platz] === k ? 'an' : ''}">${m.name}<small style="color:inherit">${geld(m.preis)}${m.sitz ? `, ${m.sitz} Plätze` : ''}${m.amb > 1 ? ', Ambiente' : ''}${m.tempo ? ', Tempo' : ''}</small></button>`).join('')}</div>
      <div class="zwei"><div><h3>Küche</h3><div class="wahl">${Object.entries(D.KUECHEN).map(([k, x]) => `<button data-kueche="${k}" class="${p.kueche === k ? 'an' : ''}">${x.name}</button>`).join('')}</div><small>${D.KUECHEN[p.kueche].info}</small></div><div><h3>Preise</h3><div class="wahl">${[1, 2, 3].map(i => `<button data-preis="${i}" class="${p.preis === i ? 'an' : ''}">${D.PREISE[i].name}</button>`).join('')}</div><small>${p.preis === 3 && w.amb < 7 ? 'Für gehobene Preise ist das Ambiente zu schlicht.' : 'Höhere Preise verlangen ein besseres Ambiente.'}</small></div>
      <div><h3>Wandfarbe</h3><div class="wahl farben">${D.TAPETEN.map((f, i) => `<button data-tapete="${i}" class="${p.tapete === i ? 'an' : ''}" style="background:${f}" aria-label="Wandfarbe ${i + 1}"></button>`).join('')}</div></div><div><label for="lokalname">Name</label><input id="lokalname" maxlength="28" value="${esc(entwurf.name)}"></div></div>
      <div class="knoepfe"><button class="haupt" data-tun="lokalfertig" ${kosten > spiel.s.geld ? 'disabled' : ''}>${kosten ? `Umbauen für ${geld(kosten)}` : 'Übernehmen'}</button><button data-tun="zu">Abbrechen</button></div>`;
    if (neu) { zuSchritt = () => entwurf = null; oeffne('Lokal gestalten', fuell, true); } else dlg.innerHTML = fuell; dlg.scrollTop = oben; bild.symbol(dlg.querySelector('canvas'), u.type, p); $('lokalname').oninput = e => entwurf.name = e.target.value;
  }
  function menue() {
    oeffne('Menü', kopf(spiel.s.name) + `<div class="knoepfe" style="margin-top:4px"><button class="haupt" data-tun="sichern">Spiel sichern</button><button data-tun="export">Spielstand kopieren</button><button data-tun="import">Spielstand laden</button><button data-tun="titel">Zum Titelbild</button></div><div class="knoepfe"><button data-tun="klang">Geräusche: ${K.effekte() ? 'an' : 'aus'}</button><button data-tun="musik">Musik: ${K.musik() ? 'an' : 'aus'}</button><button data-tun="meine">Berichte</button></div>
      <h3>So geht’s</h3><p>Raum wählen, ins Haus drücken und an den richtigen Platz ziehen. Sitzt der erste, baut Ziehen eine ganze Reihe, auch direkt von ihm aus. Am Handy bricht weit nach oben oder unten ziehen das Setzen ab. Aufzüge senkrecht ziehen, später an den runden Griffen verlängern. Räume und Treppen anklicken und an einen neuen Platz ziehen, das kostet eine Umzugsgebühr. Miete kommt jeden Morgen um 6 Uhr. Wird das Warten zu lang, fliegen die Vögel doch selbst, und die Laune sinkt.</p><p>Laune entsteht aus kurzen Wegen, Ruhe, Wärme, Stellplätzen und gepflegten Räumen. Klick einen Raum an, dort stehen alle Gründe.</p>
      <h3>Tasten</h3>${[['Leertaste', 'Pause'], ['1, 2, 3', 'Tempo'], ['Pfeile, Mausrad', 'Bewegen, Zoomen'], ['X, Strg+Z', 'Abriss, Rückgängig'], ['F, R', 'Finanzen, Problem melden'], ['Esc oder Rechtsklick', 'Werkzeug weglegen']].map(z => zeile(...z)).join('')}`);
  }
  function importDialog() { oeffne('Spielstand laden', kopf('Spielstand laden') + `<p>Füge einen kopierten Spielstand ein oder wähle eine Datei, auch den Spielstand aus einem Problembericht.</p><textarea id="importtext" aria-label="Spielstand"></textarea><label for="importdatei">Datei</label><input type="file" id="importdatei" accept=".json,.txt"><div class="knoepfe"><button class="haupt" data-tun="importlos">Laden</button></div>`); $('importdatei').onchange = async e => { const f = e.target.files[0]; if (f) $('importtext').value = await f.text(); }; }

  // ---------- Problembericht ----------
  let bericht = null;
  const leererBericht = () => ({ art: 'Fehler', wichtig: 'mittel', titel: '', text: '', mitVideo: true, mitStand: true, mitTechnik: true });
  function technik() { const s = spiel.s; return [`Zeitpunkt: ${new Date().toLocaleString('de-DE')}`, `Spiel: Tag ${spiel.tag + 1}, ${$('uhr').textContent.split(', ')[1] || ''} Uhr, ${D.JAHRESZEITEN[spiel.jahreszeit]}, Rang ${s.rang}, ${geld(s.geld)}`, `Haus: ${Object.keys(s.etagen).length} Etagen, ${s.bauten.length} Räume, ${s.lifte.length} Aufzüge, ${s.voegel.length} Vögel, Laune ${Math.round(spiel.laune())}`, `Bild: ${Math.round(fps)} pro Sekunde, Fenster ${innerWidth}×${innerHeight}, Zoom ${bild.blick.z.toFixed(2)}, Tempo ${bericht?.tempo ?? tempo}`, `Browser: ${navigator.userAgent}`, ...auf.fehler.map(f => `Programmfehler: ${f.text}`)].join('\n'); }
  async function melden() {
    if (titel || (dlg.open && dlg.dataset.fest) || bericht?.offen) return;
    const war = tempo; setzeTempo(0); if (dlg.open) schliesse();
    bericht = { ...leererBericht(), ...(bericht || {}), offen: true, tempo: war, fertig: null };
    const protokoll = auf.protokollText(); auf.pause = true;
    let film = null; try { film = await auf.hole(); } catch (e) { auf.merkeFehler(e.message); }
    Object.assign(bericht, { film, protokoll, technik: technik(), stand: JSON.stringify({ hinweis: 'vorher = Beginn der Aufnahme, jetzt = Zeitpunkt der Meldung', vorher: auf.staende[0] ? JSON.parse(auf.staende[0].stand) : null, jetzt: spiel.s }) });
    const b = bericht, url = film && URL.createObjectURL(film.blob), kb = n => n > 1e6 ? (n / 1e6).toFixed(1).replace('.', ',') + ' MB' : Math.ceil(n / 1000) + ' KB', knopf = (n, l) => l.map(x => `<button type="button" data-${n}="${x}" class="${b[n === 'bart' ? 'art' : 'wichtig'] === x ? 'an' : ''}">${x}</button>`).join('');
    zuSchritt = () => { if (url) URL.revokeObjectURL(url); auf.pause = false; b.offen = false; if (b.fertig) bericht = null; setzeTempo(war); };
    oeffne('Problem melden', kopf('Problem oder Idee melden') + `${film ? (film.art === 'video' ? `<video src="${url}" controls muted playsinline loop autoplay></video><small>Die letzten ${film.sekunden} Sekunden vor deinem Klick</small>` : `<img class="bogen" src="${url}" alt="Bilderbogen der letzten Sekunden"><small>Dieser Browser kann kein Video aufzeichnen, deshalb Standbilder der letzten ${film.sekunden} Sekunden.</small>`) : '<p>Es gibt noch keine Aufnahme.</p>'}
      <form id="berichtform"><label for="b-titel">Was ist passiert, in einem Satz?</label><input id="b-titel" maxlength="120" required value="${esc(b.titel)}" placeholder="Zum Beispiel: Aufzug bleibt auf Etage 4 stehen">
      <label for="b-text">Einzelheiten</label><textarea id="b-text" placeholder="Was hast du erwartet, was kam stattdessen? Oder: Was würdest du verbessern?">${esc(b.text)}</textarea>
      <div class="zwei"><div><label>Art</label><div class="wahl">${knopf('bart', ['Fehler', 'Idee', 'Balance', 'Bedienung'])}</div></div><div><label>Wichtigkeit</label><div class="wahl">${knopf('bwichtig', ['niedrig', 'mittel', 'hoch'])}</div></div></div>
      <label>Mitschicken</label>${film ? `<label class="haken"><input type="checkbox" id="b-video" ${b.mitVideo ? 'checked' : ''}>${film.art === 'video' ? 'Video' : 'Bilderbogen'} (${kb(film.blob.size)})</label>` : ''}<label class="haken"><input type="checkbox" id="b-stand" ${b.mitStand ? 'checked' : ''}>Spielstand zum Nachstellen (${kb(b.stand.length)})</label><label class="haken"><input type="checkbox" id="b-technik" ${b.mitTechnik ? 'checked' : ''}>Technische Angaben und letzte Aktionen</label>
      <details><summary>Technische Angaben ansehen</summary><pre>${esc(b.technik)}\n\n${esc(b.protokoll)}</pre></details><div id="b-ziel"></div><p id="b-status" role="status"></p><div class="knoepfe"><button class="haupt" id="b-los">Bericht abschicken</button><button id="b-speichern" value="speichern" hidden>Dateien speichern</button><button type="button" data-tun="zu">Abbrechen</button></div></form>`);
    $('b-titel').oninput = e => b.titel = e.target.value; $('b-text').oninput = e => b.text = e.target.value; if ($('b-video')) $('b-video').onchange = e => b.mitVideo = e.target.checked; $('b-stand').onchange = e => b.mitStand = e.target.checked; $('b-technik').onchange = e => b.mitTechnik = e.target.checked;
    zeigeZiel(); $('berichtform').onsubmit = e => { e.preventDefault(); schicke(b, e.submitter?.value === 'speichern'); }; if (innerWidth > 640) $('b-titel').focus();
  }
  function zeigeZiel() {
    const z = $('b-ziel'); if (!z) return;
    const w = berichte.weg, teilt = w === 'teilen' && berichte.kannTeilen(); $('b-los').textContent = w !== 'teilen' ? 'Bericht abschicken' : teilt ? 'Bericht teilen' : 'Bericht speichern'; $('b-speichern').hidden = !teilt;
    const k = `<label for="b-schl">GitHub-Schlüssel für den Direktversand</label><input id="b-schl" type="password" autocomplete="off" placeholder="github_pat_…"><small>Fine-grained Token nur für dieses Repo, mit Schreibrecht auf Issues und Contents. Er bleibt in diesem Browser gespeichert und geht nur an GitHub.</small><div class="wahl"><button type="button" data-tun="schluessel">Schlüssel merken</button></div>`;
    z.innerHTML = w === 'github' ? '<p><small>Geht direkt als Issue ins GitHub-Repo. <a href="#" data-tun="schluesselweg">Schlüssel vergessen</a></small></p>' : `<p><small>${teilt ? 'Du wählst gleich selbst, worüber der Bericht verschickt wird, zum Beispiel WhatsApp oder Mail.' : 'Der Bericht wird als Dateien gespeichert, die du per Mail oder Messenger weitergeben kannst.'} Ein Konto brauchst du nicht.</small></p><details><summary>Für Mitarbeitende am Repo: direkt als Ticket abschicken</summary>${k}</details>`;
  }
  async function schicke(b, speichern) {
    const st = $('b-status'), knopf = $('b-los'), t = b.titel.trim(); if (!t || knopf.disabled) return; knopf.disabled = true; st.className = '';
    const dateien = []; if (b.mitVideo && b.film) dateien.push({ name: 'aufnahme.' + b.film.endung, blob: b.film.blob, was: b.film.art === 'video' ? 'Video' : 'Bilderbogen' }); if (b.mitStand) dateien.push({ name: 'spielstand.txt', blob: new Blob([b.stand], { type: 'text/plain' }), was: 'Spielstand' });
    try {
      const r = await berichte.sende({ titel: t, text: b.text.trim(), art: b.art, wichtig: b.wichtig, technik: b.mitTechnik ? b.technik : '', protokoll: b.mitTechnik ? b.protokoll : '', dateien }, x => st.textContent = x + ' …', speichern);
      b.fertig = true; if (!st.isConnected) { toast(r.text, 'gut'); if (bericht === b) bericht = null; return; }
      dlg.innerHTML = kopf(r.offen ? 'Bericht gespeichert' : 'Danke!') + `<p>${esc(r.text)}</p><div class="knoepfe">${r.url ? `<a href="${esc(r.url)}" target="_blank" rel="noopener"><button tabindex="-1">${berichte.weg === 'github' ? 'Ticket ansehen' : 'Mit GitHub-Konto: Ticket anlegen'}</button></a>` : ''}<button data-tun="zu">Zurück ins Spiel</button></div>`;
    } catch (e) { const m = `Nicht abgeschickt: ${e.message || e}`; if (st.isConnected) { st.className = 'minus'; st.textContent = m; knopf.disabled = false; } else toast(m + ' Dein Text ist noch im Formular.', 'schlecht'); }
  }
  const meine = () => oeffne('Berichte', kopf('Berichte') + '<p>Tickets zum Spiel findest du im <a href="https://github.com/detlev-funke/hochhinaus/issues" target="_blank" rel="noopener">GitHub-Repo</a>. Neue Berichte schickst du über „Melden“.</p>');

  // ---------- Klicks ----------
  const TUN = {
    zu: schliesse, weiter: () => { schliesse(); setzeTempo(vorPause); }, ziele: () => $('ziele').classList.toggle('zu'), mehr: () => { klein = !klein; $('info')._h = ''; infos(); }, abwahl: () => { wahl = null; frisch(true); }, abriss: () => { const d = spiel.finde(wahl); if (d) reisse(d); }, lokal: () => lokal(spiel.finde(wahl), true),
    lokalfertig: () => { const u = spiel.finde(entwurf.id), r = spiel.gestalte(u, entwurf.plan, entwurf.name.trim() || u.name); if (!r.ok) return toast(r.why, 'schlecht'); K.spiel('bau'); notiere(`Lokal umgebaut: ${u.name} (${geld(r.preis)})`); schliesse(); frisch(true); },
    reno: () => { const u = spiel.finde(wahl), r = spiel.renoviere(u); r.ok ? K.spiel('bau') : toast(r.why, 'schlecht'); notiere('Renoviert: ' + u.name); frisch(true); }, mietealle: () => { const u = spiel.finde(wahl); spiel.s.bauten.forEach(x => { if (x.type === u.type) x.miete = u.miete; }); toast(`Miete „${D.MIETEN[u.miete].name}“ gilt jetzt für alle: ${B[u.type].name}.`); notiere('Miete für alle: ' + u.type); },
    zurueck: () => { const r = spiel.nimmZurueck(); r.ok ? (K.spiel('klick'), toast(`${bauName(r)} zurückgenommen, ${geld(r.preis)} erstattet.`)) : toast(r.why); notiere('Rückgängig: ' + (r.ok ? bauName(r) : 'nichts')); geist = null; frisch(true); },
    sichern: () => { sichere(true); schliesse(); }, export: async () => { const t = JSON.stringify(spiel.s); try { await navigator.clipboard.writeText(t); toast('Spielstand kopiert. Füge ihn irgendwo ein, um ihn aufzuheben.', 'gut'); schliesse(); } catch { oeffne('Spielstand', kopf('Spielstand kopieren') + '<p>Markiere alles und kopiere es.</p><textarea id="exporttext" readonly></textarea>'); $('exporttext').value = t; $('exporttext').select(); } },
    import: importDialog, importlos: () => { try { const s = lade($('importtext').value); schliesse(); los(s); baumenue(); toast('Spielstand geladen.', 'gut'); } catch { toast('Das ist kein gültiger Spielstand.', 'schlecht'); } }, titel: () => { sichere(); schliesse(); zumTitel(); },
    klang: () => { K.effekte(!K.effekte()); menue(); }, musik: () => { K.musik(!K.musik()); menue(); }, meine, schluessel: () => { berichte.setzeSchluessel($('b-schl').value); zeigeZiel(); }, schluesselweg: () => { berichte.setzeSchluessel(''); zeigeZiel(); },
  };
  document.addEventListener('click', e => {
    const b = e.target.closest('button, a[data-tun]'); if (!b || b.disabled) return; const d = b.dataset, u = wahl && spiel.finde(wahl); if (b.tagName === 'A') e.preventDefault();
    if (d.tun) return TUN[d.tun]?.(); if (d.tempo) { setzeTempo(+d.tempo); return notiere('Tempo: ' + d.tempo); } if (d.gruppe) { gruppe = d.gruppe; return baumenue(); } if (d.bau) return nimm(d.bau); if (d.werkzeug) return nimm(d.werkzeug);
    if (d.miete && u) { u.miete = +d.miete; notiere(`Miete ${D.MIETEN[u.miete].name}: ${u.name}`); return frisch(true); }
    if (d.lift && u) { let r = { ok: true }; if (d.lift === 'plus') r = spiel.liftKabine(u, 1); if (d.lift === 'minus') r = spiel.liftKabine(u, -1); if (d.lift === 'motor') r = spiel.liftMotor(u); if (d.lift === 'alle') [...u.aus].forEach(f => spiel.liftHalt(u, f)); if (d.lift === 'express') for (let f = u.b; f <= u.t; f++) if ((f % 5 === 0) === u.aus.includes(f)) spiel.liftHalt(u, f); r.ok ? K.spiel('bau') : toast(r.why, 'schlecht'); notiere('Aufzug: ' + d.lift); return frisch(true); }
    if (d.halt && u) { spiel.liftHalt(u, +d.halt); notiere('Aufzug, Halt umgeschaltet: ' + d.halt); return frisch(true); }
    if (d.kredit) { const r = spiel.kredit(+d.kredit); if (!r.ok) toast(r.why, 'schlecht'); notiere('Kredit ' + (d.kredit > 0 ? 'aufgenommen' : 'getilgt')); return finanzen(); }
    if (d.entscheid) { spiel.entscheideWahl(+d.entscheid); schliesse(); return setzeTempo(vorPause); }
    if (entwurf) { const p = entwurf.plan, v = spiel.finde(entwurf.id); if (d.platz) entwurf.platz = +d.platz; else if (d.modul) p.module[entwurf.platz] = d.modul; else if (d.kueche) p.kueche = d.kueche; else if (d.preis) p.preis = +d.preis; else if (d.tapete) p.tapete = +d.tapete; else return; return lokal(v); }
    if (d.bart || d.bwichtig) { bericht[d.bart ? 'art' : 'wichtig'] = d.bart || d.bwichtig; b.parentNode.querySelectorAll('button').forEach(x => x.classList.toggle('an', x === b)); }
  });
  $('werkzeuge').addEventListener('change', e => { if (e.target.id === 'sicht') { sicht = e.target.value || null; notiere('Ansicht: ' + (sicht || 'normal')); } });
  $('b-geld').onclick = $('b-saldo').onclick = finanzen; $('b-menue').onclick = menue; $('b-bericht').onclick = melden;
  $('t-neu').onclick = () => { if (lies() && !$('t-neu').dataset.sicher) { $('t-neu').dataset.sicher = 1; $('t-neu').textContent = 'Altes Spiel ersetzen?'; return; } los(new Spiel(Spiel.neu($('hausname').value.trim() || 'Haus Hochhinaus', Date.now() % 1e9))); baumenue(); };
  $('t-turm').onclick = () => { if (lies() && !$('t-turm').dataset.sicher) { $('t-turm').dataset.sicher = 1; $('t-turm').textContent = 'Altes Spiel ersetzen?'; return; } const g = Spiel.beispiel(Date.now() % 1e9); g.s.name = $('hausname').value.trim() || g.s.name; for (let i = 0; i < D.TICKS_STUNDE * 27; i++) { g.schritt(); if (g.s.wahl) g.entscheideWahl(0); } g.s.geld = 180000; los(g); baumenue(); };
  $('t-weiter').onclick = () => { try { los(lade(lies())); baumenue(); } catch { toast('Der alte Spielstand ist beschädigt.', 'schlecht'); $('t-weiter').hidden = true; } };
  addEventListener('keydown', e => {
    if (e.key === 'Escape' && !dlg.open && werkzeug) return nimm(werkzeug); if (titel || dlg.open || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; const s = 60 / bild.blick.z;
    if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); return TUN.zurueck(); } if (e.ctrlKey || e.metaKey || e.altKey) return;
    const t = { ' ': () => setzeTempo(tempo ? 0 : vorPause), 1: () => setzeTempo(1), 2: () => setzeTempo(3), 3: () => setzeTempo(10), ArrowLeft: () => bild.blick.x -= s, ArrowRight: () => bild.blick.x += s, ArrowUp: () => bild.blick.y -= s, ArrowDown: () => bild.blick.y += s, '+': () => zoome(1.2), '-': () => zoome(1 / 1.2), x: () => nimm('abriss'), f: finanzen, r: melden }[e.key]; if (t) { e.preventDefault(); t(); }
  });

  // ---------- Hauptschleife ----------
  function zumTitel() { titel = true; document.body.classList.add('titelbild'); $('titel').hidden = false; $('info').hidden = true; werkzeug = null; geist = null; cv.classList.remove('baut'); $('t-weiter').hidden = !lies(); $('t-weiter').parentNode.classList.toggle('alt', !!lies()); $('t-neu').textContent = 'Neues Haus bauen'; $('t-turm').textContent = 'Mit fertigem Turm starten'; delete $('t-neu').dataset.sicher; delete $('t-turm').dataset.sicher; $('t-neu').classList.toggle('haupt', !lies()); const g = Spiel.beispiel(11); starte(g); for (let i = 0; i < D.TICKS_TAG * 1.55; i++) { g.schritt(); if (g.s.wahl) g.entscheideWahl(0); } }
  let zuletzt = performance.now(), sek = 0, kaputt = 0;
  function runde(jetzt) {
    requestAnimationFrame(runde); const dt = Math.min(0.1, (jetzt - zuletzt) / 1000); zuletzt = jetzt; if (dt > 0) fps += (1 / dt - fps) * 0.05;
    try {
      const h = spiel.stunde, nacht = h > 23 || h < 5.5 ? 3 : 1; rest += dt * 20 * (titel ? 1 : tempo) * nacht; const ende = performance.now() + 12;
      while (rest >= 1) { spiel.schritt(); rest--; if (titel && spiel.s.wahl) spiel.entscheideWahl(0); if (spiel.s.ende || (!titel && !tempo) || performance.now() > ende) { rest = 0; break; } }
      if (tempo && !titel && !dlg.open) for (const l of spiel.s.lifte) for (const k of l.kabinen) if (k.klang) { k.klang = false; K.spiel('ding'); }
      randlauf(dt); zahlen = zahlen.filter(z => (z.rest -= dt) > 0); bild.male(spiel, { zeit: jetzt / 1000, geist, wahl: wahl && spiel.finde(wahl), lift: !titel && !werkzeug && !(griff && zug) ? griffLift() : null, sicht: titel ? null : sicht, zahlen });
      if (!titel) auf.bild(jetzt, `Tag ${spiel.tag + 1}, ${$('uhr').textContent.split(', ')[1] || ''} · ${geld(spiel.s.geld)} · Tempo ${tempo} · ${werkzeug ? 'Werkzeug ' + (B[werkzeug]?.name || 'Abriss') : 'kein Werkzeug'}${dialogName ? ' · Dialog ' + dialogName : ''} · ${letzteAktion}`, () => JSON.stringify(spiel.s));
      if (jetzt - sek > 250) { sek = jetzt; frisch(true); }
    } catch (e) { if (kaputt++ < 5) { auf.merkeFehler(e.stack || e.message); console.error(e); } if (kaputt === 1) toast('Da ist etwas schiefgegangen. Bitte auf „Melden“ drücken, der Fehler ist schon vermerkt.', 'schlecht'); }
  }
  const dockHoehe = new ResizeObserver(() => document.body.style.setProperty('--dock', $('dock').offsetHeight + 'px')); dockHoehe.observe($('dock'));
  addEventListener('resize', () => bild.masse()); document.addEventListener('visibilitychange', () => { if (document.hidden) sichere(); }); addEventListener('pagehide', () => sichere());
  $('ziele').classList.toggle('zu', innerWidth <= 640);
  const boot = () => { zumTitel(); baumenue(); setzeTempo(titel ? 1 : tempo); requestAnimationFrame(runde); };
  boot();
  document.fonts?.ready.then(() => bild.bild.clear());
  window.HH = { get spiel() { return spiel; }, bild, auf, berichte };   // für Tests und Neugierige in der Konsole
}
