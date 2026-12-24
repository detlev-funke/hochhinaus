// Durchlauf im echten Browser: node test/browser.js [Ordner für Bilder]
const { chromium } = require('playwright'), assert = require('node:assert'), path = require('node:path'), fs = require('node:fs');
const seite = 'file://' + path.resolve(__dirname, '../index.html'), aus = process.argv[2];
(async () => {
  const b = await chromium.launch(), fehler = [];
  const neu = async (opt, vorher) => { const c = await b.newContext({ acceptDownloads: true, ...opt }), p = await c.newPage(); p.on('pageerror', e => fehler.push(e.message)); if (vorher) await p.addInitScript(vorher); await p.goto(seite); await p.waitForTimeout(600); return p; };
  const foto = (p, n) => aus && p.screenshot({ path: path.join(aus, n + '.png') });
  const punkt = (p, x, f) => p.evaluate(([x, f]) => { const q = HH.bild.schirm(x, f); return [q.x, q.y + 20 * HH.bild.blick.z]; }, [x, f]);
  const ziehe = async (p, x, f, x2, f2) => { await p.mouse.move(...await punkt(p, x, f)); await p.mouse.down(); await p.mouse.move(...await punkt(p, x2, f2), { steps: 5 }); await p.mouse.up(); };
  const reihe = async (p, x, f, x2) => { await ziehe(p, x, f, x, f); await ziehe(p, x, f, x2, f); };   // erst setzen, dann davon weiterziehen
  const stand = p => p.evaluate(() => ({ geld: HH.spiel.s.geld, typen: HH.spiel.s.bauten.map(u => u.type), lifte: HH.spiel.s.lifte.map(l => [l.x, l.b, l.t]) }));

  // --- Neues Haus nur mit der Maus, dann Berichte ohne und mit GitHub-Schlüssel ---
  const neuesHaus = async () => {
  const p = await neu({ viewport: { width: 1280, height: 800 } });
  await p.fill('#hausname', 'Testhaus <b>'); await p.click('#t-neu');
  await p.click('[data-gruppe=verkehr]'); await p.click('[data-bau=lift]'); await ziehe(p, 41.5, 0, 41.5, 4);
  assert.deepEqual((await stand(p)).lifte, [[40, 0, 4]]);
  await p.click('[data-gruppe=miete]'); await p.click('[data-bau=kontor]'); await reihe(p, 46, 1, 52);
  await p.click('[data-bau=nest]'); await reihe(p, 45, 2, 53);
  await p.click('[data-gruppe=gewerbe]'); await p.click('[data-bau=lokalS]'); await ziehe(p, 34, 0, 34, 0);
  assert.deepEqual((await stand(p)).typen, ['kontor', 'kontor', 'nest', 'nest', 'nest', 'lokalS']); await foto(p, 'neu');
  const vor = (await stand(p)).geld; await ziehe(p, 34, 1, 34, 1); await p.keyboard.press('Control+z'); assert.equal((await stand(p)).geld, vor);
  await p.keyboard.press('Escape');
  // Lokal gestalten
  await p.mouse.click(...await punkt(p, 34, 0)); await p.click('[data-tun=lokal]');
  await p.click('[data-platz="1"]'); await p.click('[data-modul=aquarium]'); await p.click('[data-kueche=fein]'); await p.click('[data-tapete="4"]'); await p.fill('#lokalname', 'Zur Probe'); await p.waitForTimeout(200); await foto(p, 'lokal');
  await p.click('[data-tun=lokalfertig]'); const plan = await p.evaluate(() => { const u = HH.spiel.s.bauten.find(u => u.plan); return [u.name, u.plan.module[1], u.plan.kueche]; }); assert.deepEqual(plan, ['Zur Probe', 'aquarium', 'fein']);
  // Aufzug ausbauen
  await p.mouse.click(...await punkt(p, 41.5, 3)); await p.click('[data-lift=plus]'); await p.click('[data-halt="3"]'); await foto(p, 'aufzug');
  assert.deepEqual(await p.evaluate(() => [HH.spiel.s.lifte[0].kabinen.length, HH.spiel.s.lifte[0].aus]), [2, [3]]);
  // Treppenhaus in einem Zug
  await p.click('[data-gruppe=verkehr]'); await p.click('[data-bau=treppe]'); await ziehe(p, 38.5, 0, 38.5, 1); assert.equal(await p.evaluate(() => HH.spiel.s.treppen.length), 1, 'erst nur eine setzen'); await ziehe(p, 38.5, 1, 38.5, 0); assert.equal(await p.evaluate(() => HH.spiel.s.treppen.length), 1, 'unten belegt');
  await ziehe(p, 38.5, 1, 38.5, 3); assert.deepEqual(await p.evaluate(() => HH.spiel.s.treppen.map(t => [t.f, t.x])), [[1, 37], [2, 37]]); await p.keyboard.press('Escape'); await foto(p, 'treppe'); await p.click('#b-undo'); await p.click('#b-undo'); assert.equal(await p.evaluate(() => HH.spiel.s.treppen.length), 0);
  // Schacht am Griff verlängern, Nest verschieben, beides zurücknehmen
  const griff = (s, ende) => s.evaluate(e => { const g = HH.bild.griffe(HH.spiel.s.lifte[0]).find(g => g.ende === e); return [g.x, g.y]; }, ende), hoehe = await p.evaluate(() => 40 * HH.bild.blick.z);
  assert.ok(await p.isHidden('#info'), 'Infofenster schließt beim Bauen'); await p.mouse.click(...await punkt(p, 41.5, 2));
  const [gx, gy] = await griff(p, 't'); await p.mouse.move(gx, gy); await p.mouse.down(); await p.mouse.move(gx, gy - 2 * hoehe, { steps: 6 }); await foto(p, 'verlaengern'); await p.mouse.up(); assert.deepEqual((await stand(p)).lifte, [[40, 0, 6]]);
  const orte = () => p.evaluate(() => HH.spiel.s.bauten.filter(u => u.type === 'nest').map(u => [u.f, u.x])), alt = await orte(), kasse = (await stand(p)).geld;
  await p.mouse.click(...await punkt(p, alt[2][1] + 2, 2)); await ziehe(p, alt[2][1] + 2, 2, alt[0][1] + 2, 3); assert.deepEqual((await orte())[2], [3, alt[0][1]]); assert.equal((await stand(p)).geld, kasse - 1400 - 1000);
  await p.click('#b-undo'); assert.deepEqual(await orte(), alt); assert.equal((await stand(p)).geld, kasse); await p.click('#b-undo'); assert.deepEqual((await stand(p)).lifte, [[40, 0, 4]]);
  await p.click('#b-geld'); await p.keyboard.press('Escape'); await p.keyboard.press('3');

  // --- Bericht ohne Schlüssel und ohne Teilen-Menü: Dateien ---
  await p.waitForTimeout(36000);
  const geladen = []; p.on('download', d => geladen.push(d)); await p.click('#b-bericht'); await p.waitForSelector('#berichtform');
  const film = await p.evaluate(async () => { const v = document.querySelector('dialog video'); if (v.readyState < 2) await new Promise(r => v.onloadeddata = r); const d = v.duration; v.pause(); v.currentTime = 20; await new Promise(r => v.onseeked = r); return { d, w: v.videoWidth, t: v.currentTime }; });
  assert.ok(film.d >= 27 && film.d <= 33, 'Videolänge ' + film.d); assert.equal(film.w, 960); assert.ok(Math.abs(film.t - 20) < 0.3); await foto(p, 'bericht');
  await p.fill('#b-titel', 'Aufzug hängt'); await p.fill('#b-text', 'Er steht.'); await p.click('#b-los'); await p.waitForSelector('dialog a[href*="issues/new"]'); await p.waitForTimeout(500);
  assert.equal(geladen.length, 3); assert.match(fs.readFileSync(await geladen[2].path(), 'utf8'), /Aufzug hängt[\s\S]*Er steht/); const datei = await geladen[0].path(); if (aus) fs.copyFileSync(datei, path.join(aus, 'aufnahme.webm')); console.log('Video:', film.d.toFixed(1), 's,', Math.round(fs.statSync(datei).size / 1000), 'KB');
  const st = JSON.parse(fs.readFileSync(await geladen[1].path())); assert.ok(st.jetzt.tick - st.vorher.tick > 1000);
  await p.click('dialog [data-tun=zu]');
  // Speichern und Weiterspielen
  await p.click('#b-menue'); await p.click('[data-tun=sichern]'); await p.reload(); await p.waitForTimeout(500); await p.click('#t-weiter'); assert.equal(await p.evaluate(() => HH.spiel.s.name), 'Testhaus <b>');

  // --- Bericht mit GitHub-Schlüssel, GitHub ist nachgestellt ---
  let kaputt = false; const rufe = []; await p.context().route('https://api.github.com/**', r => { const q = r.request(), u = q.url().replace(/.*repos\/[^\/]+\/[^\/]+/, ''); rufe.push([q.method(), u, q.postDataJSON()]); if (kaputt) return r.fulfill({ status: 500, headers: { 'access-control-allow-origin': '*' }, json: {} }); if (q.method() === 'GET' && u.endsWith('/berichte')) return r.fulfill({ status: 404, json: {} }); return r.fulfill({ status: q.method() === 'GET' ? 200 : 201, headers: { 'access-control-allow-origin': '*' }, json: { default_branch: 'main', object: { sha: 'abc' }, content: { html_url: 'https://github.com/x' }, number: 7, html_url: 'https://github.com/x/issues/7' } }); });
  await p.evaluate(() => HH.berichte.setzeSchluessel('github_pat_test')); await p.waitForTimeout(1500); await p.keyboard.press('r'); await p.fill('#b-titel', 'Idee'); await p.click('[data-bart=Idee]'); kaputt = true; await p.click('#b-los'); await p.waitForSelector('text=Nicht abgeschickt: GitHub meldet 500'); assert.equal(await p.inputValue('#b-titel'), 'Idee'); kaputt = false; rufe.length = 0; await p.click('#b-los'); await p.waitForSelector('text=Issue #7');
  assert.deepEqual(rufe.map(r => r[0]), ['GET', 'GET', 'GET', 'POST', 'PUT', 'PUT', 'POST']); assert.equal(rufe[6][2].title, '[Idee] Idee'); assert.equal(rufe[4][2].branch, 'berichte'); await p.click('dialog [data-tun=zu]');

  };
  // --- Gesperrter Startplatz: Bauteil folgt dem Zeiger ---
  const folgen = async () => {
  const f = await neu({ viewport: { width: 760, height: 800 } }); await f.click('#t-neu'); const orte = () => f.evaluate(() => HH.spiel.s.bauten.map(u => [u.type, u.f, u.x]));
  await f.click('[data-bau=nest]'); await ziehe(f, 34, 3, 34, 1); assert.deepEqual(await orte(), [['nest', 1, 32]], 'aus der Luft auf Etage 1');
  await ziehe(f, 34, 1, 46, 1); assert.deepEqual((await orte()).map(o => o[2]), [32, 36, 40, 44], 'vom gesetzten Raum aus eine Reihe');
  await ziehe(f, 34, 1, 50, 1); assert.deepEqual((await orte()).slice(4), [['nest', 1, 48]], 'von anderem belegten Platz weg, genau eins');
  await ziehe(f, 34, 2, 42, 2); assert.equal((await orte()).length, 8, 'freier Start baut eine Reihe'); await ziehe(f, 34, 1, 34, 6); assert.equal((await orte()).length, 8, 'nirgends erlaubt, nichts gebaut');
  await f.click('[data-bau=kontor]'); await ziehe(f, 49, 2, 48, 2); assert.deepEqual((await orte()).slice(8), [['kontor', 2, 45]], 'neuer Typ: erst platzieren, auch bei freiem Start'); await f.click('#b-undo'); await ziehe(f, 47, 2, 49, 2); assert.deepEqual((await orte()).slice(8), [['kontor', 2, 46]], 'nach Rückgängig wieder platzieren');
  await f.click('[data-gruppe=verkehr]'); await f.click('[data-bau=lift]'); const [ax, ay] = await punkt(f, 33.5, 1), [bx, by] = await punkt(f, 54.5, 0), [, cy] = await punkt(f, 54.5, 3);
  await f.mouse.move(ax, ay); await f.mouse.down(); await f.mouse.move(bx, by, { steps: 8 }); await f.mouse.move(bx, cy, { steps: 6 }); await f.mouse.up(); assert.deepEqual((await stand(f)).lifte.map(l => l.slice(1)), [[0, 3]]);
  };
  // --- Ohne WebCodecs: Bilderbogen; dazu Handy mit Fingerbedienung ---
  const handy = async () => {
  const m = await neu({ viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true }, () => { delete window.VideoEncoder; window.geteilt = []; navigator.canShare = () => true; navigator.share = async d => { if (!navigator.userActivation.isActive) throw new Error('kein Klick'); geteilt.push(d.files.map(f => [f.name.replace(/^.*?-.*?-/, ''), f.type, f.size > 0])); if (geteilt.length < 2) throw new DOMException('zu', 'AbortError'); }; }); await foto(m, 'handy-titel');
  await m.click('#t-turm'); await m.waitForTimeout(3500); await foto(m, 'handy'); assert.ok(await m.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await m.tap('#b-bericht'); await m.waitForSelector('dialog img.bogen'); await foto(m, 'handy-bericht');
  await m.fill('#b-titel', 'Vom Handy'); await m.tap('#b-los'); await m.waitForSelector('text=Teilen abgebrochen'); assert.equal(await m.inputValue('#b-titel'), 'Vom Handy'); await foto(m, 'handy-teilen'); await m.tap('#b-los'); await m.waitForSelector('text=Der Bericht ist geteilt');
  assert.deepEqual(await m.evaluate(() => geteilt[1]), [['aufnahme.jpg', 'image/jpeg', true], ['spielstand.txt', 'text/plain', true], ['bericht.txt', 'text/plain', true]]); await m.tap('dialog header button');

  };
  // --- Rückgängig-Knopf am Handy ---
  const undo = async () => {
  const u = await neu({ viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true }); await u.tap('#t-neu'); assert.ok(await u.isDisabled('#b-undo'));
  await u.tap('[data-gruppe=verkehr]'); await u.tap('[data-bau=lift]'); await ziehe(u, 41.5, 0, 41.5, 3); const vor = await stand(u);
  await u.tap('[data-gruppe=miete]'); await u.tap('[data-bau=nest]'); await reihe(u, 45, 1, 53); assert.equal((await stand(u)).typen.length, 3); await u.waitForSelector('#undo-was:text("2× Nest")'); await foto(u, 'undo');
  const k = await u.locator('#b-undo').boundingBox(); assert.ok(k.x >= 0 && k.x + k.width <= 390 && k.height >= 44); await u.tap('#b-undo'); assert.equal((await stand(u)).typen.length, 1); await u.tap('#b-undo'); assert.deepEqual(await stand(u), vor); await u.tap('#b-undo'); assert.equal((await stand(u)).lifte.length, 0); assert.ok(await u.isDisabled('#b-undo'));
  await u.tap('[data-gruppe=verkehr]'); await u.tap('[data-bau=lift]'); await ziehe(u, 41.5, 0, 41.5, 3); await u.keyboard.press('Escape'); await u.touchscreen.tap(...await punkt(u, 41.5, 1)); await u.waitForSelector('#info h2'); await u.waitForTimeout(300); assert.equal(await u.evaluate(() => HH.spiel.s.lifte[0].motor), 1, 'Tipp darf nichts kaufen');
  const [hx, hy] = await u.evaluate(() => { const g = HH.bild.griffe(HH.spiel.s.lifte[0])[0]; return [g.x, g.y]; }); assert.equal(await u.evaluate(([x, y]) => document.elementFromPoint(x, y).id, [hx, hy]), 'bild', 'Griff verdeckt');
  const t = await u.context().newCDPSession(u), finger = (type, y) => t.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: hx, y }] }); await finger('touchStart', hy); for (const d of [15, 30, 45, 62]) await finger('touchMove', hy - d); await finger('touchEnd'); assert.equal((await stand(u)).lifte[0][2], 5); await u.waitForTimeout(300); await foto(u, 'handy-griff');
  // Setzen abbrechen: vom freien Platz weit nach oben, zurück gilt wieder; gesperrt erst auf dem Baumenü
  await u.tap('[data-gruppe=miete]'); await u.tap('[data-bau=nest]'); const nester = async () => (await stand(u)).typen.length, [nx, ny] = await punkt(u, 46, 1), [, luft] = await punkt(u, 46, 3);
  const zieh = async (x, y, ...ys) => { await t.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); for (const z of ys) await t.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: z }] }); if (ys.length === 2) { await u.waitForTimeout(150); await foto(u, 'abbruch'); } await t.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
  await zieh(nx, luft, luft + 60, 700); assert.equal(await nester(), 0, 'auf dem Baumenü abgebrochen'); await zieh(nx, luft, luft + 20, luft + 40, ny); assert.equal(await nester(), 1, 'aus der Luft gesetzt');
  const [mx] = await punkt(u, 52, 1); await zieh(mx, ny, ny - 50, ny - 110); assert.equal(await nester(), 1, 'abgebrochen'); await zieh(mx, ny, ny - 50, ny - 110, ny - 10); assert.equal(await nester(), 2, 'zurückgezogen gilt wieder');
  await u.keyboard.press('Escape'); const [lx, ly] = await punkt(u, 41.5, 1); await u.touchscreen.tap(lx, ly); await u.waitForSelector('#info .mehr'); await u.tap('#info .mehr'); assert.ok(await u.isVisible('[data-lift=motor]')); const i = await u.locator('#info').boundingBox(), b = await u.locator('#b-undo').boundingBox(); assert.ok(i.y + i.height <= b.y, 'Infofenster verdeckt Rückgängig'); await foto(u, 'undo-info');
  };
  await Promise.all([neuesHaus(), folgen(), handy(), undo()]);

  // --- Tempo mit großem Haus, allein gemessen ---
  const g = await neu({ viewport: { width: 1280, height: 800 } }); await g.click('#t-turm'); await g.keyboard.press('3'); await g.waitForTimeout(800);
  const ms = await g.evaluate(() => { let t = performance.now(); for (let i = 0; i < 60; i++) HH.bild.male(HH.spiel, { zeit: i }); const male = (performance.now() - t) / 60; t = performance.now(); for (let i = 0; i < 4800; i++) { HH.spiel.schritt(); if (HH.spiel.s.wahl) HH.spiel.entscheideWahl(0); } return { male, tag: performance.now() - t }; }); console.log('Bild zeichnen', ms.male.toFixed(1), 'ms, ein Spieltag', ms.tag.toFixed(0), 'ms');
  for (const w of ['laune', 'geld', 'abnutz', 'warte']) await g.selectOption('#sicht', w); await g.selectOption('#sicht', 'laune'); await g.waitForTimeout(300); await foto(g, 'laune');
  assert.deepEqual(fehler, []); assert.deepEqual(await g.evaluate(() => HH.auf.fehler), []); console.log('Alles in Ordnung.'); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
