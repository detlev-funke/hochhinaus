// Rollierende Aufnahme: hält immer die letzten 30 Sekunden Spielbild im Arbeitsspeicher.
// Kodiert laufend mit WebCodecs (VP8) und packt die Stücke erst auf Anforderung in eine WebM-Datei.
// Ohne WebCodecs entsteht ersatzweise ein Bilderbogen aus Standbildern.
(function (root) {
  // ---- kleiner WebM-Schreiber (EBML) ----
  const bytes = (...t) => { const n = t.reduce((s, x) => s + x.length, 0), a = new Uint8Array(n); let o = 0; for (const x of t) { a.set(x, o); o += x.length; } return a; };
  const zahl = (v, n) => { const a = new Uint8Array(n); for (let i = n - 1; i >= 0; i--) { a[i] = v % 256; v = Math.floor(v / 256); } return a; };
  const uint = v => { let n = 1; while (v >= 256 ** n) n++; return zahl(v, n); };
  const id = h => { const a = []; for (let i = 0; i < h.length; i += 2) a.push(parseInt(h.slice(i, i + 2), 16)); return new Uint8Array(a); };
  const elem = (h, ...inhalt) => { const d = bytes(...inhalt), g = zahl(d.length, 8); g[0] = 1; return bytes(id(h), g, d); };
  const text = s => new TextEncoder().encode(s);
  const gleit = v => { const b = new DataView(new ArrayBuffer(8)); b.setFloat64(0, v); return new Uint8Array(b.buffer); };

  // stuecke: [{ t: ms, key: bool, data: Uint8Array }], beginnt mit einem Schlüsselbild
  function webm(stuecke, breite, hoehe, codec = 'V_VP8') {
    const t0 = stuecke[0].t, dauer = stuecke[stuecke.length - 1].t - t0 + 100, gruppen = [];
    for (const s of stuecke) { if (s.key || !gruppen.length) gruppen.push([]); gruppen[gruppen.length - 1].push(s); }
    const cluster = gruppen.map(g => elem('1F43B675', elem('E7', uint(g[0].t - t0)),
      ...g.map(s => { const r = s.t - g[0].t; return elem('A3', new Uint8Array([0x81, (r >> 8) & 255, r & 255, s.key ? 0x80 : 0]), s.data); })));
    const info = elem('1549A966', elem('2AD7B1', uint(1000000)), elem('4489', gleit(dauer)), elem('4D80', text('Hochhinaus')), elem('5741', text('Hochhinaus')));
    const spur = elem('1654AE6B', elem('AE', elem('D7', uint(1)), elem('73C5', uint(1)), elem('9C', uint(0)), elem('83', uint(1)), elem('86', text(codec)), elem('E0', elem('B0', uint(breite)), elem('BA', uint(hoehe)))));
    // Sprungmarken stehen vor den Bildern; feste Feldbreiten halten ihre Größe konstant.
    const marken = ab => { let o = ab; return elem('1C53BB6B', ...gruppen.map((g, i) => { const m = elem('BB', elem('B3', zahl(g[0].t - t0, 4)), elem('B7', elem('F7', uint(1)), elem('F1', zahl(o, 4)))); o += cluster[i].length; return m; })); };
    const ab = info.length + spur.length + marken(0).length;
    const kopf = elem('1A45DFA3', elem('4286', uint(1)), elem('42F7', uint(1)), elem('42F2', uint(4)), elem('42F3', uint(8)), elem('4282', text('webm')), elem('4287', uint(4)), elem('4285', uint(2)));
    return new Blob([kopf, elem('18538067', info, spur, marken(ab), ...cluster)], { type: 'video/webm' });
  }
  // Ältestes wegwerfen, aber nur ganze Gruppen, damit vorn immer ein Schlüsselbild steht.
  function kuerze(stuecke, jetzt, ms) {
    for (;;) { let i = 1; while (i < stuecke.length && !stuecke[i].key) i++; if (i >= stuecke.length || stuecke[i].t > jetzt - ms) return; stuecke.splice(0, i); }
  }

  class Aufnahme {
    constructor(quelle) {
      this.quelle = quelle; this.dauer = 30000; this.takt = 100; this.uhr = 0; this.letzte = 0; this.stuecke = []; this.bilder = []; this.protokoll = []; this.fehler = []; this.staende = [];
      this.cv = document.createElement('canvas'); this.cv.width = 960; this.cv.height = 600; this.c = this.cv.getContext('2d', { alpha: false });
      this.zeiger = null; this.pause = false; this.art = 'bilder';
      root.addEventListener('error', e => this.merkeFehler(e.message + (e.filename ? ` (${e.filename.split('/').pop()}:${e.lineno})` : '')));
      root.addEventListener('unhandledrejection', e => this.merkeFehler('Promise: ' + (e.reason?.message || e.reason)));
      this.kodierer();
    }
    merkeFehler(t) { this.fehler.push({ um: new Date().toISOString(), t: this.uhr, text: String(t).slice(0, 400) }); this.fehler = this.fehler.slice(-15); }
    async kodierer() {
      if (!root.VideoEncoder) return;
      const einst = { codec: 'vp8', width: 960, height: 600, bitrate: 900000, framerate: 10, latencyMode: 'realtime' };
      try {
        if (!(await VideoEncoder.isConfigSupported(einst)).supported) return;
        this.enc = new VideoEncoder({
          output: s => { const d = new Uint8Array(s.byteLength); s.copyTo(d); this.stuecke.push({ t: Math.round(s.timestamp / 1000), key: s.type === 'key', data: d }); kuerze(this.stuecke, this.uhr, this.dauer); },
          error: e => { this.merkeFehler('Aufnahme: ' + e.message); this.enc = null; this.art = 'bilder'; this.stuecke = []; },
        });
        this.enc.configure(einst); this.art = 'video'; this.keyUm = -1e9;
      } catch (e) { this.enc = null; }
    }
    notiere(text) { this.protokoll.push({ t: Math.round(this.uhr), text }); while (this.protokoll.length > 200 || (this.protokoll[0] && this.protokoll[0].t < this.uhr - 60000)) this.protokoll.shift(); }
    // Bei jedem gezeichneten Bild aufrufen. zeile: Statuszeile; stand(): liefert den Spielstand als Text
    bild(jetzt, zeile, stand) {
      const d = jetzt - this.letzte; if (this.pause || d < this.takt - 4) return;
      this.letzte = jetzt; this.uhr += Math.min(d, 300);        // Pausen im Hintergrund-Tab zählen nicht mit
      if (!this.staende.length || this.uhr - this.staende[this.staende.length - 1].t >= 10000) { this.staende.push({ t: this.uhr, stand: stand() }); while (this.staende.length > 1 && this.staende[1].t <= this.uhr - this.dauer) this.staende.shift(); }
      if (this.art === 'bilder' && this.bilder.length && this.uhr - this.bilder[this.bilder.length - 1].t < 1000) return;
      const { c, cv, quelle: q } = this, k = Math.min(cv.width / q.width, (cv.height - 24) / q.height), w = q.width * k, h = q.height * k, x = (cv.width - w) / 2;
      c.fillStyle = '#0c3039'; c.fillRect(0, 0, cv.width, cv.height); c.drawImage(q, x, 0, w, h);
      if (this.zeiger) { const zx = x + this.zeiger.x * w, zy = this.zeiger.y * h; if (this.zeiger.gedrueckt) { c.fillStyle = '#ff4a3a88'; c.beginPath(); c.arc(zx, zy, 15, 0, 7); c.fill(); } c.fillStyle = '#fff'; c.strokeStyle = '#1b1533'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(zx, zy); c.lineTo(zx, zy + 17); c.lineTo(zx + 4.5, zy + 13); c.lineTo(zx + 12, zy + 12); c.closePath(); c.fill(); c.stroke(); }
      c.fillStyle = '#fff'; c.font = '600 13px system-ui, sans-serif'; c.textAlign = 'left'; c.fillText(zeile.slice(0, 150), 8, cv.height - 8);
      if (this.enc) {
        if (this.enc.encodeQueueSize > 5) return;
        const key = this.uhr - this.keyUm >= 2000; if (key) this.keyUm = this.uhr;
        const f = new VideoFrame(cv, { timestamp: Math.round(this.uhr * 1000) }); this.enc.encode(f, { keyFrame: key }); f.close();
      } else { const b = document.createElement('canvas'); b.width = 480; b.height = 300; b.getContext('2d').drawImage(cv, 0, 0, 480, 300); this.bilder.push({ t: this.uhr, b }); if (this.bilder.length > 30) this.bilder.shift(); }
    }
    // Liefert { blob, endung, art, sekunden } der letzten 30 Sekunden
    async hole() {
      if (this.enc) {
        await this.enc.flush(); this.keyUm = -1e9;
        if (this.stuecke.length > 1) return { blob: webm(this.stuecke, 960, 600), endung: 'webm', art: 'video', sekunden: Math.round((this.stuecke[this.stuecke.length - 1].t - this.stuecke[0].t) / 1000) };
      }
      if (!this.bilder.length) return null;
      const n = Math.min(12, this.bilder.length), cv = document.createElement('canvas'); cv.width = 1440; cv.height = 300 * Math.ceil(n / 3); const c = cv.getContext('2d');
      for (let i = 0; i < n; i++) c.drawImage(this.bilder[n === 1 ? 0 : Math.round(i * (this.bilder.length - 1) / (n - 1))].b, i % 3 * 480, Math.floor(i / 3) * 300);
      return { blob: await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.8)), endung: 'jpg', art: 'bild', sekunden: this.bilder.length };
    }
    protokollText() { return this.protokoll.map(p => `${((p.t - this.uhr) / 1000).toFixed(1).padStart(6)} s  ${p.text}`).join('\n'); }
  }
  Aufnahme.webm = webm; Aufnahme.kuerze = kuerze;
  root.HHAufnahme = Aufnahme;
  if (typeof module !== 'undefined') module.exports = Aufnahme;
})(globalThis);
