// Zeichnet Hafen, Haus und Vögel. Räume und Vögel werden einmal als Bild vorbereitet und danach nur noch kopiert.
(function (root) {
  const D = root.HHDaten, B = D.BAUTEN, F = 16, E = 40, S = 3;   // Feldbreite, Etagenhöhe, Bildschärfe
  const TAU = Math.PI * 2, klemm = (v, a, b) => v < a ? a : v > b ? b : v;
  const misch = (a, b, t) => { const p = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), x = p(a), y = p(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const hell = (c, t) => misch(c, '#ffffff', t), dunkel = (c, t) => misch(c, '#1b1533', t);

  function stift(c) {
    return {
      c,
      R(x, y, w, h, f) { c.fillStyle = f; c.fillRect(x, y, w, h); },
      O(x, y, r, f, ry) { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, r, ry || r, 0, 0, TAU); c.fill(); },
      A(x, y, w, h, r, f) { c.fillStyle = f; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); },
      P(f, ...p) { c.fillStyle = f; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); },
      L(f, b, ...p) { c.strokeStyle = f; c.lineWidth = b; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); },
      K(f, b, x1, y1, cx, cy, x2, y2) { c.strokeStyle = f; c.lineWidth = b; c.lineCap = 'round'; c.beginPath(); c.moveTo(x1, y1); c.quadraticCurveTo(cx, cy, x2, y2); c.stroke(); },
    };
  }
  const HOLZ = '#a8643e', HOLZD = '#7c4329', CREME = '#fff1dc';

  function fenster(g, x, y, w, h, licht, form) {
    const { c, A, R } = g, glas = licht ? '#27335f' : '#bfe6ee';
    A(x - 1.2, y - 1.2, w + 2.4, h + 2.4, form ? [w / 2, w / 2, 1, 1] : 1.5, CREME);
    A(x, y, w, h, form ? [w / 2, w / 2, 0, 0] : 1, glas);
    c.save(); c.beginPath(); c.roundRect(x, y, w, h, form ? [w / 2, w / 2, 0, 0] : 1); c.clip();
    if (!licht) { g.P('#ffffff88', x, y + h * 0.7, x + w * 0.6, y, x + w * 0.85, y, x, y + h); R(x, y + h * 0.8, w, h * 0.2, '#6db6c1'); }
    else { R(x, y + h * 0.75, w, h * 0.25, '#1b2549'); for (let i = 0; i < 3; i++) R(x + 2 + (i * 7 + x) % (w - 2), y + 2 + (i * 5) % (h * 0.6), 0.8, 0.8, '#ffe9a8'); }
    c.restore();
    R(x + w / 2 - 0.5, y, 1, h, CREME);
  }
  function pflanze(g, x, y, k = 1) {
    g.P('#c9583f', x - 3 * k, y - 5 * k, x + 3 * k, y - 5 * k, x + 2.2 * k, y, x - 2.2 * k, y);
    for (const [dx, dy, f] of [[-6, -13, '#2f8f6b'], [6, -12, '#3aa57a'], [-3, -17, '#46b98a'], [3.5, -18, '#2f8f6b'], [0, -14, '#3aa57a']]) g.K(f, 1.7 * k, x, y - 5 * k, x + dx * 0.3 * k, y + dy * k, x + dx * k, y + dy * 0.85 * k);
  }
  function lampe(g, x, y, f, licht) { g.L('#5b4a52', 0.7, x, 0, x, y); g.P(f, x - 4, y + 4, x - 1.5, y, x + 1.5, y, x + 4, y + 4); if (licht) { g.P('#ffeaa840', x - 4, y + 4, x + 4, y + 4, x + 13, 37, x - 13, 37); g.O(x, y + 4.3, 1.6, '#fff6cf'); } }
  function rahmen(g, x, y, w, h, i) {
    g.R(x - 1, y - 1, w + 2, h + 2, '#d9a441'); g.R(x, y, w, h, ['#ffd9c2', '#cfe8e4', '#e9e0f5'][i % 3]);
    if (i % 3 === 0) { g.O(x + w * 0.65, y + h * 0.35, h * 0.18, '#ff6b4a'); g.R(x, y + h * 0.65, w, h * 0.35, '#2b7d8c'); }
    else if (i % 3 === 1) { g.P('#5fa39b', x, y + h, x + w * 0.4, y + h * 0.3, x + w * 0.8, y + h); } else { g.O(x + w / 2, y + h * 0.55, h * 0.28, '#7f6fa8'); g.O(x + w / 2 + h * 0.2, y + h * 0.35, h * 0.16, '#7f6fa8'); }
  }
  function nestbett(g, x, y, w, f) {
    g.c.fillStyle = HOLZD; g.c.beginPath(); g.c.ellipse(x + w / 2, y - 5, w / 2, 6, 0, 0, Math.PI); g.c.fill();
    g.O(x + w / 2, y - 5.5, w / 2 - 1, f, 2.6);
    for (let i = 0; i < 6; i++) g.L(i % 2 ? '#c98a55' : HOLZ, 1.1, x + 1 + i * w / 7, y - 4.5 + (i % 3), x + 5 + i * w / 7, y - 2.5 + (i % 2) * 1.5);
    g.R(x + w / 2 - 0.6 - w * 0.25, y - 1, 1.2, 2, HOLZD); g.R(x + w / 2 + w * 0.25, y - 1, 1.2, 2, HOLZD);
  }

  // ---- Einrichtung eines Lokals, je Modul 32 Einheiten breit ----
  function modul(g, m, x, licht, plan) {
    const { R, O, A, L, P, K } = g, y = 37, akzent = D.TAPETEN[(plan.tapete + 3) % 6];
    const stuhl = (sx, d) => { R(sx, y - 6, 4, 1.3, HOLZD); R(sx + (d > 0 ? 0 : 3), y - 12, 1.1, 7, HOLZD); R(sx + 0.3, y - 5, 0.8, 5, HOLZD); R(sx + 3, y - 5, 0.8, 5, HOLZD); };
    const tisch = (tx, w) => { R(tx, y - 10, w, 1.8, CREME); P(akzent, tx, y - 8.2, tx + w, y - 8.2, tx + w - 1.5, y - 5.5, tx + w / 2, y - 7, tx + 1.5, y - 5.5); R(tx + w / 2 - 0.7, y - 7, 1.4, 7, HOLZD); };
    if (m === 'kueche') {
      A(x + 3, y - 12, 26, 12, 1, '#dfe7ea'); R(x + 3, y - 12, 26, 1.6, '#93a5ad'); O(x + 9, y - 5, 2.8, '#46525c'); O(x + 9, y - 5, 1.6, '#ff8a4a'); R(x + 16, y - 9, 11, 7, '#c3d0d5'); R(x + 18, y - 8, 7, 0.9, '#7c8f98');
      A(x + 6, y - 17, 8, 5, 1, '#c9583f'); R(x + 5, y - 17.6, 10, 1.1, '#8f3829'); A(x + 19, y - 15, 6, 3, 1, '#56626b'); L('#56626b', 1, x + 25, y - 14, x + 29, y - 15);
      P('#aebcc2', x + 6, 9, x + 26, 9, x + 22, 3, x + 10, 3); K('#ffffff99', 1.2, x + 10, 18, x + 7, 15, x + 11, 12);
      if (plan.kueche === 'fisch') { O(x + 22, y - 16, 3, '#6fb2c4', 1.4); P('#6fb2c4', x + 19.5, y - 16, x + 17.5, y - 17.5, x + 17.5, y - 14.5); }
    } else if (m === 'tisch') { stuhl(x + 5, 1); stuhl(x + 23, -1); tisch(x + 10, 12); lampe(g, x + 16, 7, akzent, licht); O(x + 14, y - 11.2, 1.6, '#ffffff', 0.7); R(x + 18, y - 13, 1.2, 3, '#7fc4b4'); }
    else if (m === 'tafel') { for (const sx of [2, 14, 26]) stuhl(x + sx, 1); tisch(x + 2, 28); for (const sx of [6, 13, 20, 26]) O(x + sx, y - 11, 1.5, '#ffffff', 0.7); R(x + 9.5, y - 13.5, 1.6, 3.5, '#d9a441'); R(x + 23, y - 13.5, 1.6, 3.5, '#d9a441'); lampe(g, x + 9, 6, akzent, licht); lampe(g, x + 23, 6, akzent, licht); }
    else if (m === 'nische') {
      A(x + 2, 9, 28, 28, [14, 14, 0, 0], dunkel(D.TAPETEN[plan.tapete], 0.35)); A(x + 4, y - 14, 5, 14, 2, '#b8405e'); A(x + 23, y - 14, 5, 14, 2, '#b8405e'); A(x + 4, y - 6, 8, 6, 1, '#d5587a'); A(x + 20, y - 6, 8, 6, 1, '#d5587a');
      tisch(x + 12, 8); O(x + 16, y - 12.5, 1, '#ffd36b', 1.8); O(x + 16, y - 13, 5, '#ffd36b33');
    } else if (m === 'tresen') {
      R(x + 3, 9, 26, 1, HOLZD); R(x + 3, 16, 26, 1, HOLZD); for (let i = 0; i < 7; i++) { A(x + 4 + i * 3.6, 4.5, 2, 4.5, 0.7, ['#3aa57a', '#d9a441', '#c65b78', '#5fa3c4'][i % 4]); A(x + 4 + i * 3.6, 12, 2.4, 4, 0.5, ['#ffffffaa', '#e98f74', '#ffffffaa'][i % 3]); }
      A(x + 2, y - 13, 28, 13, 1, HOLZ); R(x + 1, y - 14, 30, 2, CREME); for (let i = 0; i < 4; i++) R(x + 5 + i * 6.5, y - 10, 4, 7, HOLZD);
    } else if (m === 'palme') { pflanze(g, x + 10, y, 1.25); pflanze(g, x + 23, y, 0.9); }
    else if (m === 'aquarium') {
      R(x + 3, y - 5, 26, 5, HOLZD); A(x + 2, 9, 28, 23, 1.5, '#38a3b8'); A(x + 3, 12, 26, 19, 1, '#55c1cf'); R(x + 3, 28.5, 26, 2.5, '#f0d9a0');
      for (const [fx, fy, f, d] of [[9, 17, '#ff6b4a', 1], [20, 21, '#ffd36b', -1], [15, 25, '#ffffff', 1]]) { O(x + fx, fy, 2.6, f, 1.6); P(f, x + fx - 2 * d, fy, x + fx - 4.6 * d, fy - 1.8, x + fx - 4.6 * d, fy + 1.8); O(x + fx + 1.2 * d, fy - 0.4, 0.4, '#222'); }
      K('#2f8f6b', 1.4, x + 25, 29, x + 22, 24, x + 25, 19); K('#3aa57a', 1.4, x + 7, 29, x + 9, 26, x + 6, 22); R(x + 2, 8, 28, 1.6, '#46525c'); R(x + 6, 13, 9, 0.7, '#ffffff88');
    } else if (m === 'buehne') {
      R(x + 1, y - 4, 30, 4, HOLZ); R(x + 1, y - 4, 30, 1, '#d9945f'); P('#b8405e', x + 1, 2, x + 9, 2, x + 6, 18, x + 3, y - 4, x + 1, y - 4); P('#b8405e', x + 31, 2, x + 23, 2, x + 26, 18, x + 29, y - 4, x + 31, y - 4); R(x + 1, 1, 30, 3, '#d9a441');
      L('#46525c', 0.9, x + 16, y - 4, x + 16, 19); O(x + 16, 18, 1.6, '#46525c'); if (licht) P('#fff2b044', x + 14, 3, x + 18, 3, x + 25, y - 4, x + 7, y - 4);
    } else { g.c.setLineDash([2, 2]); g.c.strokeStyle = '#ffffff77'; g.c.lineWidth = 0.8; g.c.strokeRect(x + 4, 12, 24, 24); g.c.setLineDash([]); }
  }

  const RAUM = {
    nest(g, w, v, n) {
      const f = ['#ffc9b0', '#bfe0d6', '#f7dc9c', '#d9cdee', '#bcd8ee', '#f5bfcf'][v]; g.R(0, 0, w, 40, f);
      for (let i = 0; i < w; i += 8) g.R(i, 0, 3, 37, hell(f, 0.3)); fenster(g, 8, 8, 13, 15, n, v % 2);
      rahmen(g, 28, 10, 9, 7, v); nestbett(g, 5, 37, 25, ['#ff8d6e', '#4cae9d', '#e6b13e', '#8e7cc0', '#4c86b6', '#d5587a'][v]);
      lampe(g, 45, 6, '#ff8d6e', n); g.R(38, 25, 15, 1.4, HOLZD); g.R(40, 26, 1.2, 11, HOLZD); g.R(50, 26, 1.2, 11, HOLZD); g.A(41, 20, 5, 5, 1, CREME); g.O(49, 23, 1.8, '#3aa57a', 2.4);
      if (v > 2) pflanze(g, 58, 37, 0.8); else { g.R(56, 17, 6, 20, HOLZ); g.R(57, 19, 4, 7, HOLZD); g.R(57, 28, 4, 7, HOLZD); }
    },
    kontor(g, w, v, n) {
      const f = ['#d6e4e2', '#f3e2c4', '#dcd8ea'][v % 3]; g.R(0, 0, w, 40, f); g.R(0, 25, w, 12, dunkel(f, 0.12));
      fenster(g, 6, 7, 18, 14, n); fenster(g, 72, 7, 18, 14, n); g.R(33, 6, 30, 15, '#2b7d8c'); g.P('#f3e2c4', 36, 9, 45, 8, 47, 14, 40, 19, 35, 16); g.P('#f3e2c4', 50, 12, 59, 9, 61, 17, 53, 18); g.L('#ff6b4a', 0.8, 43, 13, 49, 10, 55, 14);
      for (const x of [8, 32, 56]) {
        g.R(x, 25, 20, 2, HOLZ); g.R(x + 1, 27, 2, 10, HOLZD); g.R(x + 13, 27, 6, 10, HOLZD); g.R(x + 14, 29, 4, 1, '#d9a441'); g.A(x + 4, 18, 9, 6, 1, '#46525c'); g.R(x + 5, 19, 7, 4, n ? '#a8e8f0' : '#8fd0da'); g.R(x + 8, 24, 1.4, 1, '#46525c'); g.R(x + 15, 22, 3.5, 3, '#ffffff'); g.R(x + 14.5, 23.4, 3.5, 1.6, '#e98f74');
      }
      pflanze(g, 87, 37, 1); if (n) for (const x of [20, 68]) lampe(g, x, 3, '#46525c', n);
    },
    pension(g, w, v, n) {
      const f = ['#8fc6cf', '#f1b48f', '#b9b2dc'][v % 3]; g.R(0, 0, w, 40, f); g.R(0, 27, w, 10, HOLZ); for (let i = 3; i < w; i += 6) g.R(i, 27, 0.7, 10, HOLZD);
      g.O(34, 13, 7.6, '#d9a441'); g.O(34, 13, 6, n ? '#27335f' : '#bfe6ee'); if (!n) g.R(28.8, 15, 10.4, 2, '#6db6c1');
      g.L('#7c4329', 0.8, 3, 12, 6, 25); g.K('#ffffff', 5, 5, 26, 16, 34, 27, 25); g.K('#ff6b4a', 2.4, 9, 27, 17, 33, 25, 26); g.L('#7c4329', 0.8, 28, 24, 30, 8);
      g.A(34, 29, 10, 8, 1.2, '#c9583f'); g.R(37, 27.5, 4, 1.5, '#7c4329'); g.R(36, 29, 1.2, 8, '#f7dc9c'); g.R(41, 29, 1.2, 8, '#f7dc9c');
    },
    horst(g, w, v, n) {
      const f = ['#5b3a63', '#1f5d63', '#7a3245'][v % 3]; g.R(0, 0, w, 40, f); for (let i = 4; i < w; i += 9) g.O(i, 5 + (i % 2) * 4, 0.8, hell(f, 0.3));
      fenster(g, 34, 5, 58, 21, n); g.P('#e9b14a', 31, 3, 39, 3, 33.5, 27, 31, 27); g.P('#e9b14a', 95, 3, 87, 3, 92.5, 27, 95, 27); g.R(29, 2, 68, 1.5, '#d9a441');
      nestbett(g, 3, 37, 27, '#ffd3e0'); rahmen(g, 9, 9, 14, 10, v);
      g.A(48, 28, 30, 9, 3, '#ff8d6e'); g.A(46, 25, 5, 12, 2, '#e2694b'); g.A(75, 25, 5, 12, 2, '#e2694b'); g.R(56, 28, 14, 1, '#ffb59c');
      g.R(101, 24, 20, 13, '#26212e'); for (let i = 0; i < 9; i++) g.R(102 + i * 2, 28, 1.5, 3, '#ffffff'); g.P('#26212e', 101, 24, 121, 24, 118, 14, 107, 17); pflanze(g, 98, 37, 0.8);
      g.L('#d9a441', 0.8, 63, 0, 63, 5); for (const d of [-8, -4, 0, 4, 8]) { g.K('#d9a441', 0.8, 63, 4, 63 + d, 9, 63 + d, 7); g.O(63 + d, 6.5, 1.3, n ? '#fff3b8' : '#ffffff'); }
    },
    laden(g, w, v, n) {
      const f = ['#e7a13d', '#2e8a86', '#4c7ba6', '#d8809a', '#7f6fa8'][v % 5]; g.R(0, 0, w, 40, hell(f, 0.62)); g.R(0, 0, w, 3, dunkel(f, 0.2));
      for (let i = 0; i < 12; i++) { g.A(i * 8, 3, 8, 6, [0, 0, 4, 4], i % 2 ? CREME : f); }
      for (const y of [18, 26]) g.R(6, y, 48, 1.3, HOLZD); g.R(6, 12, 1.3, 25, HOLZD); g.R(53, 12, 1.3, 25, HOLZD);
      for (let i = 0; i < 7; i++) for (const y of [18, 26, 37]) {
        const x = 11 + i * 6.4, c = ['#ff6b4a', '#2b7d8c', '#e6b13e', '#7f6fa8', '#3aa57a'][(i * 2 + y) % 5];
        if (v % 5 === 0) { g.O(x, y - 1, 2.7, c, 0.9); g.A(x - 1.5, y - 4, 3, 3, 1, c); }
        else if (v % 5 === 1) { g.R(x - 2, y - 6, 1.8, 6, c); g.R(x, y - 5, 1.8, 5, dunkel(c, 0.3)); }
        else if (v % 5 === 2) { g.O(x, y - 2.5, 2.4, c, 1.3); g.P(c, x - 2, y - 2.5, x - 3.8, y - 4, x - 3.8, y - 1); }
        else if (v % 5 === 3) { g.L('#3aa57a', 0.9, x, y, x, y - 3); g.O(x, y - 4.2, 1.9, c); g.O(x, y - 4.2, 0.8, '#ffe9a8'); }
        else { g.O(x, y - 2.8, 2.7, '#26212e'); g.O(x, y - 2.8, 1, c); }
      }
      g.A(64, 25, 26, 12, 1, HOLZ); g.R(62, 23.6, 30, 2, CREME); g.A(70, 17, 9, 6.6, 1, '#46525c'); g.R(71, 18, 5, 2, '#a8e8f0'); if (n) lampe(g, 77, 9, f, n);
    },
    muschel(g, w, v, n) {
      g.R(0, 0, w, 40, '#3b2350'); const cx = 64;
      for (let i = -5; i <= 5; i++) { const a = (i - 0.5) * 0.28 - Math.PI / 2, b = (i + 0.5) * 0.28 - Math.PI / 2; g.P(i % 2 ? '#ff9d7c' : '#ffc7a8', cx, 38, cx + Math.cos(a) * 62, 38 + Math.sin(a) * 36, cx + Math.cos(b) * 62, 38 + Math.sin(b) * 36); }
      g.R(34, 33, 60, 4, HOLZ); g.R(34, 33, 60, 1, '#e0a068'); if (n) g.P('#fff2b04a', 58, 0, 70, 0, 86, 33, 42, 33);
      g.A(44, 23, 13, 10, 1, '#26212e'); g.R(44, 27, 6, 1.5, '#fff'); g.O(80, 29, 4, '#c9803f', 4.4); g.O(80, 24, 2.8, '#c9803f'); g.L('#5a3420', 1, 80, 24, 80, 14);
      for (let i = 0; i < 6; i++) for (const x of [2 + i * 5.2, w - 7 - i * 5.2]) { g.A(x, 27, 4, 10, [2, 2, 0, 0], '#b8405e'); g.R(x, 33, 4.4, 1.2, '#7d2741'); }
      for (let i = 0; i < 24; i++) g.O(5 + i * 10.7, 3, 1.1, n ? '#ffe9a8' : '#d9a441');
    },
    deck(g, w, v, n) {
      g.R(0, 34, w, 3, '#c98a55'); for (let i = 0; i < w; i += 8) g.R(i, 34, 0.8, 3, HOLZD); g.R(0, 22, w, 1.6, CREME); for (let i = 1; i < w; i += 7) g.R(i, 23, 1, 11, CREME);
      for (const [x, f] of [[34, '#ff6b4a'], [118, '#2e8a86']]) { g.R(x - 0.6, 9, 1.2, 25, CREME); g.c.fillStyle = f; g.c.beginPath(); g.c.ellipse(x, 13, 15, 9, 0, Math.PI, 0); g.c.fill(); g.P(CREME, x - 5, 13, x, 4, x + 5, 13); g.R(x - 6, 27, 12, 1.4, HOLZD); }
      for (const x of [72, 88, 146]) { g.L('#46525c', 1.4, x, 34, x, 22); g.L('#5b6a78', 3.6, x - 4, 22, x + 5, 18); g.O(x + 5.5, 17.8, 1.9, '#d9a441'); }
      if (n) for (let i = 0; i < 13; i++) { g.O(6 + i * 12.4, 5 + Math.sin(i) * 1.5, 1.2, '#ffe9a8'); }
    },
    warte(g, w, v, n) {
      g.R(0, 0, w, 40, '#e8c98f'); g.R(0, 26, w, 11, '#d4ae6b'); g.R(8, 6, 36, 16, '#c89a5a');
      g.L('#5b6a78', 1.6, 13, 9, 13, 19); g.O(13, 9, 2.4, '#5b6a78'); g.O(13, 8, 1.1, '#c89a5a'); g.L(HOLZD, 1.4, 21, 10, 21, 20); g.R(18, 8, 6.4, 3, '#5b6a78'); g.L('#c9583f', 2, 30, 9, 30, 13); g.L('#5b6a78', 1, 30, 13, 30, 20); g.O(38, 14, 4, '#46525c'); g.O(38, 14, 2, '#c89a5a');
      g.R(5, 25, 38, 2.2, HOLZ); g.R(7, 27, 2, 10, HOLZD); g.R(39, 27, 2, 10, HOLZD); g.A(12, 20, 11, 5, 1, '#ff6b4a'); g.R(15, 18.5, 5, 1.6, '#a83c24'); g.R(30, 21, 6, 4, '#2e8a86');
      for (const x of [50, 60]) { g.A(x, 10, 9, 27, 1, '#2e8a86'); g.R(x + 2, 13, 5, 0.8, '#1f5d63'); g.R(x + 2, 15, 5, 0.8, '#1f5d63'); g.R(x + 6.5, 23, 1, 3, CREME); } g.L('#c98a55', 1.2, 74, 8, 75, 30); g.P('#e6b13e', 72, 30, 78, 30, 79, 37, 71, 37); if (n) lampe(g, 25, 2, '#46525c', n);
    },
    heizung(g, w, v) {
      g.R(0, 0, w, 40, '#54424e'); for (let y = 0; y < 37; y += 6) for (let x = (y % 12) ? 5 : 0; x < w; x += 11) g.R(x, y, 10, 5, '#63505c');
      for (const x of [10, 70]) { g.A(x, 9, 40, 28, 7, '#c9583f'); g.A(x, 9, 40, 9, [7, 7, 0, 0], '#e2755a'); for (let i = 0; i < 5; i++) g.O(x + 5 + i * 7.5, 20, 0.9, '#7d2f1f'); g.O(x + 20, 28, 6.6, '#7d2f1f'); g.O(x + 20, 28, 5, '#ffb03a'); g.P('#ff6b2a', x + 16, 32, x + 18, 25, x + 20, 28, x + 22, 23, x + 24.5, 32); g.O(x + 32, 14, 3, CREME); g.L('#c9583f', 0.8, x + 32, 14, x + 34, 12.5); }
      g.L('#9fb0ba', 3.4, 30, 9, 30, 4, 98, 4, 98, 9); g.L('#9fb0ba', 3.4, 64, 4, 64, 37); g.L('#d9e2e6', 0.9, 31, 3, 97, 3); g.O(64, 20, 4, '#ff6b4a'); g.O(64, 20, 1.6, '#54424e');
    },
    rampe(g, w) { g.R(0, 0, w, 40, '#6a6f7c'); g.P('#8b909c', 0, 37, w, 37, w, 4); g.P('#a4a9b4', 0, 37, w, 4, w, 7, 6, 37); for (let i = 0; i < 5; i++) g.P('#ffd36b', 16 + i * 14, 32 - i * 7, 21 + i * 14, 29.5 - i * 7, 21 + i * 14, 32 - i * 7, 16 + i * 14, 34.5 - i * 7); g.A(6, 6, 13, 10, 1.5, '#2b7d8c'); g.P('#fff', 9, 9, 16, 9, 12.5, 14); },
    garage(g, w) { g.R(0, 0, w, 40, '#7b808d'); g.R(0, 0, w, 4, '#5b606d'); g.R(0, 27, w, 2, '#ffd36b'); for (let i = 0; i <= 4; i++) { g.R(i * 32 - 2, 4, 4, 33, '#9a9fab'); g.R(i * 32 - 2, 24, 4, 3, '#26212e'); g.R(i * 32 - 2, 30, 4, 3, '#26212e'); } for (let i = 0; i < 4; i++) { g.R(i * 32 + 9, 3.5, 14, 1.6, '#fff8d8'); g.P('#fff8d818', i * 32 + 9, 5, i * 32 + 23, 5, i * 32 + 30, 37, i * 32 + 2, 37); } },
  };
  function lokal(g, w, plan, n) {
    const f = D.TAPETEN[plan.tapete]; g.R(0, 0, w, 40, hell(f, 0.45)); g.R(0, 24, w, 13, f); g.R(0, 23.4, w, 1.2, CREME);
    for (let i = 6; i < w; i += 12) g.O(i, 12, 1.4, hell(f, 0.65));
    for (const x of [0, w - 16]) { g.A(x + 2, 9, 12, 28, [6, 6, 0, 0], dunkel(f, 0.45)); g.A(x + 4, 12, 8, 12, [4, 4, 0, 0], n ? '#ffe2a0' : '#bfe6ee'); g.O(x + 12, 27, 0.8, '#ffd36b'); }
    plan.module.forEach((m, i) => modul(g, m, 16 + i * 32, n, plan));
  }

  class Zeichner {
    constructor(leinwand) { this.cv = leinwand; this.c = leinwand.getContext('2d', { alpha: false }); this.bild = new Map(); this.blick = { x: 42 * F, y: -150, z: 1 }; this.masse(); this.sterne = Array.from({ length: 90 }, (_, i) => [(i * 137.5) % 1, (i * 71.3 % 97) / 97, 0.6 + i % 3 * 0.4].map((v, k) => k ? v : (i * 0.6180339) % 1)); }
    masse() { this.dpr = Math.min(2, root.devicePixelRatio || 1); this.w = this.cv.clientWidth || 800; this.h = this.cv.clientHeight || 600; this.cv.width = this.w * this.dpr; this.cv.height = this.h * this.dpr; }
    welt(px, py) { const b = this.blick; return { x: (px - this.w / 2) / b.z + b.x, y: (py - this.h / 2) / b.z + b.y }; }
    feld(px, py) { const p = this.welt(px, py); return { x: Math.floor(p.x / F), fx: p.x / F, f: Math.ceil(-p.y / E) - 1 }; }
    schirm(x, f) { const b = this.blick; return { x: (x * F - b.x) * b.z + this.w / 2, y: (-(f + 1) * E - b.y) * b.z + this.h / 2 }; }
    begrenze() { const b = this.blick; b.z = klemm(b.z, 0.32, 3); b.x = klemm(b.x, -200, D.BREITE * F + 200); b.y = klemm(b.y, -(D.MAX_ETAGE + 4) * E, 230); }

    vorrat(k, w, h, mal) {
      let b = this.bild.get(k);
      if (!b) { if (this.bild.size > 500) this.bild.clear(); b = document.createElement('canvas'); b.width = w * S; b.height = h * S; const c = b.getContext('2d'); c.scale(S, S); mal(stift(c)); this.bild.set(k, b); }
      return b;
    }
    // licht: 0 Tag, 1 Abend mit Licht, 2 dunkel
    raum(u, licht) {
      const w = B[u.type].w * F, leer = B[u.type].miete && !u.belegt, n = licht === 1 ? 1 : licht === 2 ? 1 : 0;
      return this.vorrat(`${u.type}|${u.plan ? JSON.stringify(u.plan) : u.v}|${licht}|${leer}`, w, 40, g => {
        if (leer) { g.R(0, 0, w, 40, '#e9dcc8'); fenster(g, w / 2 - 9, 8, 18, 14, n); g.R(5, 25, 1.5, 12, HOLZ); g.R(17, 25, 1.5, 12, HOLZ); g.R(3, 24, 18, 1.6, HOLZ); g.A(w - 20, 28, 13, 9, 1, '#d9a874'); g.R(w - 14.5, 28, 2, 9, '#c08a55'); }
        else if (u.plan) lokal(g, w, u.plan, licht === 1); else RAUM[u.type](g, w, u.v, licht === 1 ? 1 : n);
        if (u.type !== 'deck') { g.R(0, 0, 1.4, 37, '#5a34451f'); g.R(w - 1, 0, 1, 37, '#5a344566'); const s = g.c.createLinearGradient(0, 0, 0, 7); s.addColorStop(0, '#2a183355'); s.addColorStop(1, '#2a183300'); g.R(0, 0, w, 7, s); }
        if (licht === 2) g.R(0, 0, w, 40, u.type === 'deck' ? '#0000' : '#171a47a8'); else if (licht === 1) g.R(0, 0, w, 40, '#ff9a3c1c');
        g.R(0, 37, w, 3, licht ? '#a78f9b' : CREME); g.R(0, 39, w, 1, '#00000026');
      });
    }
    vogel(art, bild, zubehoer) {
      return this.vorrat(`v${art}|${bild}|${zubehoer}`, 24, 28, g => {
        const a = D.ARTEN[art], k = a.gr, x = 12, y = 27; g.c.translate(x, y); g.c.scale(k * 0.95, k * 0.95);
        const auf = bild === 'f1' || bild === 'f2', lang = a.name === 'Reiher', bein = lang ? 6 : 3.4, sch = { 0: [0, 0], 1: [2, -1.6], 2: [-1.6, 2] }[bild] || [1, 1];
        if (bild !== 's') { g.L(a.schnabel, 1, -1.2, -bein, -1.2 + sch[0], 0); g.L(a.schnabel, 1, 1.4, -bein, 1.4 + sch[1], 0); }
        const b = bild === 's' ? 0 : bein; g.c.translate(0, -b);
        g.P(a.fluegel, -4, -5, -9, -4.5, -8.4, -2.2, -3, -1.8); g.O(0, -5, 5.4, a.koerper, 5); g.O(1.6, -4.2, 3.6, a.bauch, 3.8);
        if (lang) { g.K(a.koerper, 2.4, 2, -8, 5, -11, 3.2, -13); g.O(3.6, -13.4, 2.4, a.koerper); g.L('#26313c', 1, 2, -14.5, -2, -15.5); g.P(a.schnabel, 5.4, -14.4, 11.5, -12.6, 5.4, -12.3); g.O(4.4, -14, 0.6, '#16161d'); }
        else { g.O(2, -10, 3.9, a.koerper); if (a.name === 'Lund') { g.O(3.2, -9.8, 2.7, '#fff'); g.P(a.schnabel, 5.2, -11.8, 9, -9.2, 5.2, -7.6); g.L('#ffd36b', 0.9, 6.2, -11, 6.2, -8.2); } else g.P(a.schnabel, 5.2, -10.8, 9, -9.4, 5.2, -8.4); if (a.name === 'Dompfaff') { g.c.fillStyle = '#26262e'; g.c.beginPath(); g.c.arc(2, -10.6, 3.8, Math.PI, 0); g.c.fill(); } if (bild === 's') g.L('#16161d', 0.7, 2.6, -10.2, 4.4, -10.2); else g.O(3.6, -10.8, 0.75, '#16161d'); }
        if (auf) g.P(a.fluegel, -3, -6, 2, -6, bild === 'f1' ? -3 : -2, bild === 'f1' ? -16 : 3, -7, bild === 'f1' ? -13 : 1); else g.O(-1.8, -5.2, 3.6, a.fluegel, 2.8);
        const ky = lang ? -15.4 : -13, kx = lang ? 3.4 : 1.8;
        if (zubehoer === 1) { g.R(kx - 3.4, ky, 6.8, 1, '#3b2f3a'); g.A(kx - 2.2, ky - 3, 4.4, 3.4, [1.6, 1.6, 0, 0], '#3b2f3a'); g.A(3, -2.6, 5, 3.6, 0.6, '#8f4f2e'); g.R(4.7, -3.6, 1.6, 1, '#8f4f2e'); }
        if (zubehoer === 2) { g.A(-9, -4 + b * 0.4, 5, 6, 0.8, '#ff6b4a'); g.R(-7.5, -5.4 + b * 0.4, 2, 1.4, '#8f3829'); g.K('#ffd36b', 1.6, -1.6, -7, 1, -5.4, 4.6, -7); }
        if (zubehoer === 3) g.K('#2e8a86', 1.8, -1.6, -7, 1, -5.2, 4.8, -7);
      });
    }

    himmel(g, h, j, wetter) {
      const { c, R, O, P } = g, W = this.w, H = this.h, b = this.blick;
      const K = [[0, '#141a45', '#2d3470'], [4.5, '#1d2354', '#51488a'], [6.2, '#5a6cae', '#ffb59a'], [8, '#6fb9d8', '#ffe3c4'], [12, '#58b4d6', '#d5f0ec'], [16.5, '#62b2cf', '#ffe9c4'], [18.6, '#7a5a9c', '#ff9a72'], [20, '#3a3473', '#c26482'], [22, '#1a2050', '#3d3f7e'], [24, '#141a45', '#2d3470']];
      let i = 1; while (K[i][0] < h) i++; const t = (h - K[i - 1][0]) / (K[i][0] - K[i - 1][0]), gr = wetter === 'sturm' ? 0.55 : 0;
      const o = misch(misch(K[i - 1][1], K[i][1], t), '#4a5568', gr), u = misch(misch(K[i - 1][2], K[i][2], t), '#7d8794', gr); this.luft = u;
      const nacht = klemm(h < 12 ? (6.6 - h) / 1.8 : (h - 18.6) / 1.8, 0, 1); this.nacht = nacht;
      const horiz = (0 - b.y) * b.z * 0.9 + H / 2 - 14 * b.z, v = c.createLinearGradient(0, Math.min(0, horiz - H), 0, Math.max(horiz, 60)); v.addColorStop(0, o); v.addColorStop(1, u); c.fillStyle = v; c.fillRect(0, 0, W, H);
      if (nacht > 0 && !gr) { c.globalAlpha = nacht; for (const [x, y, r] of this.sterne) R(x * W, y * H * 0.9, r * 1.4, r * 1.4, '#fff4d0'); c.globalAlpha = 1; }
      const lauf = (h - 6) / 13, sx = W * (0.08 + lauf * 0.84), sy = horiz - Math.sin(klemm(lauf, -0.1, 1.1) * Math.PI) * Math.min(H * 0.7, 420) + 20;
      if (h > 5 && h < 20) { O(sx, sy, 52, '#fff3c42e'); O(sx, sy, 34, '#fff0b4'); }
      if (nacht > 0) { const m = ((h + 6) % 24) / 13; c.globalAlpha = nacht; O(W * (0.1 + m * 0.75), H * 0.2, 24, '#fdf3d8'); O(W * (0.1 + m * 0.75) - 8, H * 0.2 - 5, 4, '#e5d6b8'); O(W * (0.1 + m * 0.75) + 7, H * 0.2 + 7, 6, '#e5d6b8'); c.globalAlpha = 1; }
      const wolke = misch('#ffffff', u, gr ? 0.6 : 0.35 + nacht * 0.45);
      for (let i = 0; i < 9; i++) { const r = 20 + i * 13 % 22, x = ((i * 337 + this.zeit * (4 + i % 3 * 2) - b.x * 0.12) % (W + 320) + W + 320) % (W + 320) - 160, y = ((i * 173) % 700) - 420 - b.y * b.z * 0.35 + H * 0.35; if (y > horiz - 40) continue; c.fillStyle = wolke; c.beginPath(); c.ellipse(x, y, r * 2.1, r * 0.5, 0, 0, TAU); c.ellipse(x - r * 0.6, y - r * 0.35, r * 0.8, r * 0.62, 0, 0, TAU); c.ellipse(x + r * 0.5, y - r * 0.5, r, r * 0.8, 0, 0, TAU); c.fill(); }
      this.hafen(g, horiz, u, nacht, j);
    }
    hafen(g, hy, luft, nacht, j) {
      const { c, R, O, P, L } = g, W = this.w, b = this.blick, z = b.z;
      if (hy < -50) return;
      const s1 = misch('#7aa9b8', luft, 0.55), s1n = dunkel(s1, nacht * 0.45), s2 = dunkel(misch('#3f7f8e', luft, 0.25), nacht * 0.5);
      // Ferne Stadt auf der anderen Hafenseite
      c.save(); c.translate(W / 2 - b.x * z * 0.3, hy); c.scale(z * 0.8, z * 0.8);
      for (let i = -14; i < 32; i++) { const x = i * 62, h = 24 + (i * i * 7 + i * 13) % 58; R(x, -h, 44, h, s1n); if (i % 3 === 0) P(s1n, x, -h, x + 22, -h - 18, x + 44, -h); if (i % 4 === 1) { R(x + 18, -h - 26, 7, 26, s1n); O(x + 21.5, -h - 26, 5, s1n); } if (nacht > 0.3) for (let k = 0; k < 4; k++) if ((i * 3 + k * 5) % 3) R(x + 6 + (k % 2) * 18, -h + 8 + (k >> 1) * 14, 5, 6, '#ffd98a'); }
      c.restore();
      const wasser = c.createLinearGradient(0, hy, 0, hy + 70 * z); wasser.addColorStop(0, misch(s2, luft, 0.4)); wasser.addColorStop(1, s2); c.fillStyle = wasser; c.fillRect(0, hy, W, this.h - hy);
      c.save(); c.translate(W / 2 - b.x * z * 0.6, hy); c.scale(z, z);
      for (const [i, f] of [[0, '#ff6b4a'], [1, '#ffd36b'], [2, '#ffffff']]) { const x = ((i * 700 + this.zeit * (6 + i * 2)) % 2400) - 700, y = 5 + i * 2 + Math.sin(this.zeit + i) * 0.8, k = dunkel(f, nacht * 0.5); P(dunkel('#7c4329', nacht * 0.4), x - 20, y, x + 24, y, x + 16, y + 9, x - 14, y + 9); L('#5b4a52', 1.2, x, y, x, y - 42); P(k, x + 2, y - 41, x + 2, y - 4, x + 24, y - 6); P(dunkel('#fff1dc', nacht * 0.5), x - 2, y - 36, x - 2, y - 4, x - 15, y - 5); }
      for (let i = 0; i < 40; i++) { const x = i * 71 - 700 + Math.sin(this.zeit * 0.6 + i) * 6; R(x, 6 + (i * 7) % 22, 22, 1, '#ffffff40'); }
      c.restore();
    }
    // Ziehgriffe an den Schachtenden eines Aufzugs, in Bildschirmpunkten
    griffe(l) { const o = this.schirm(l.x + 1.5, l.t), u = this.schirm(l.x + 1.5, l.b - 1); return [{ ende: 't', x: o.x, y: o.y - 9 * this.blick.z - 17 }, { ende: 'b', x: u.x, y: u.y + 18 }]; }
    griff(g, x, y, art) {
      g.O(x, y + 2.5, 16, '#07262d66'); g.O(x, y, 16, '#fdf6ea'); g.O(x, y, 13.5, '#ff6b4a');
      const p = (dx, dy) => g.P('#ffffff', x + dx * 10, y + dy * 10, x + dx * 4 + dy * 4.6, y + dy * 4 + dx * 4.6, x + dx * 4 - dy * 4.6, y + dy * 4 - dx * 4.6);
      p(0, -1); p(0, 1); if (art === 'alle') { p(-1, 0); p(1, 0); }
    }
    kai(g, j, nacht) {   // im Weltmaßstab: Straße, Bäume, Kran, Erdreich
      const { c, R, O, P, L, A } = g, W = D.BREITE * F, l = -1400, br = W + 2800, d = f => dunkel(f, nacht * 0.45);
      R(l, 0, br, 1200, '#6d4a3f'); R(l, 60, br, 1200, '#5b3b38'); R(l, 150, br, 1200, '#472e33'); R(l, 238, br, 900, '#1f4a5a');
      for (let i = 0; i < 90; i++) { const x = l + (i * 397) % br, y = 18 + (i * 61) % 205; O(x, y, 4 + i % 5, i % 2 ? '#7d584b' : '#4f3532', 2.4 + i % 3); }
      // Fundstücke im Boden
      const X = W + 60; c.save(); c.translate(X, 120); L('#d8c9a8', 5, 0, -22, 0, 18); L('#d8c9a8', 4, -10, -14, 10, -14); g.K('#d8c9a8', 5, -18, 6, 0, 32, 18, 6); O(0, -26, 5, '#d8c9a8'); O(0, -26, 2.4, '#5b3b38'); c.restore();
      c.save(); c.translate(-90, 90); A(-20, -8, 40, 22, 3, '#a8643e'); A(-20, -14, 40, 10, [8, 8, 0, 0], '#c17d50'); R(-3, -8, 6, 8, '#ffd36b'); for (let i = 0; i < 5; i++) O(-12 + i * 6, -16 - i % 2 * 2, 3, '#ffd36b'); c.restore();
      c.save(); c.translate(200, 200); for (let i = 0; i < 7; i++) { L('#e9dcc8', 2, i * 9, -7 + i * 0.6, i * 9, 7 - i * 0.6); } L('#e9dcc8', 2.4, -6, 0, 66, 0); P('#e9dcc8', -6, -8, -24, 0, -6, 8); O(-13, -1.5, 1.6, '#472e33'); c.restore();
      R(l, -3, br, 9, d('#cbb9a4')); R(l, -3, br, 1.6, d('#efe0c8')); for (let i = 0; i < br; i += 26) R(l + i, -1, 1, 7, d('#a8937f'));
      for (let i = -6; i < 62; i++) { const x = i * 47 + 10; if (x > 60 && x < W - 60) continue; if (i % 3 === 0) { const f = d(['#f4a6bd', '#3f9c6d', '#e58a35', '#dfe9ee'][j]), f2 = d(['#ffc6d6', '#58b581', '#f3ad4d', '#ffffff'][j]); R(x - 1.6, -24, 3.2, 22, d('#7c4329')); O(x, -33, 13, f); O(x - 7, -28, 8, f); O(x + 4, -38, 8, f2); } else if (i % 3 === 1) { R(x - 0.8, -32, 1.6, 30, d('#3d4a5c')); O(x, -34, 3.4, nacht > 0.2 ? '#fff0b0' : '#e8f0ee'); if (nacht > 0.2) { O(x, -34, 13, '#ffe08a30'); } } else { A(x - 5, -9, 10, 7, 1.5, d('#2b7d8c')); R(x - 6.5, -10, 13, 2, d('#3aa0b0')); } }
      // Hafenkran
      c.save(); c.translate(W + 330, -3); const k = d('#ff6b4a'), k2 = d('#b8432b'); L(k, 5, -26, 0, -14, -110); L(k, 5, 26, 0, 14, -110); L(k2, 3, -23, -30, 18, -76, -18, -76, 23, -30); R(-18, -134, 36, 26, k); R(-12, -128, 13, 11, d('#bfe6ee')); L(k, 5, 6, -132, -120, -196); L(k2, 2, 14, -160, -120, -196); L(k, 4, 10, -134, 14, -162); const h = -120 + Math.sin(this.zeit * 0.25) * 30; L('#3d3540', 1.3, -118, -194, -118, h); R(-140, h, 44, 20, d('#2b7d8c')); for (let i = 0; i < 6; i++) R(-137 + i * 7, h + 3, 2, 14, d('#1f5d63')); c.restore();
    }

    // sicht: null | 'laune' | 'geld' | 'abnutz' | 'warte'
    male(spiel, opt = {}) {
      const c = this.c, g = stift(c), s = spiel.s, h = spiel.stunde, j = spiel.jahreszeit, z = this.blick.z, W = this.w, H = this.h; this.zeit = opt.zeit || 0;
      this.begrenze(); c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      const wetter = s.ereignis?.k === 'sturm' ? 'sturm' : j === 3 ? 'schnee' : '';
      this.himmel(g, h, j, wetter);
      c.translate(W / 2, H / 2); c.scale(z, z); c.translate(-this.blick.x, -this.blick.y);
      const n = this.nacht, abend = h < 6.4 || h > 18.4; this.kai(g, j, n);
      const o = this.welt(0, 0), r = this.welt(W, H), fMin = Math.floor(-r.y / E) - 1, fMax = Math.ceil(-o.y / E), xl = o.x / F, xr = r.x / F;
      const sicht = f => f >= fMin && f <= fMax;

      // Rohbau
      for (const k in s.etagen) {
        const f = +k, [l, e] = s.etagen[k]; if (!sicht(f)) continue; const y = -(f + 1) * E, x = l * F, w = (e - l) * F;
        g.R(x, y, w, E, dunkel(f === 0 ? '#ffe3cc' : f < 0 ? '#8a8490' : '#efd9c0', abend ? 0.42 : 0));
        if (f === 0) { for (let i = 0; i < w; i += 32) { g.R(x + i + 14, y + 5, 4, 32, dunkel('#ffffff', abend ? 0.3 : 0)); g.A(x + i + 20, y + 7, 24, 30, [12, 12, 0, 0], dunkel('#f7b79a', abend ? 0.35 : 0)); } for (let i = 60; i < w; i += 128) pflanze(g, x + i, y + 37, 1.1); }
        else if (f > 0) for (let i = 14; i < w - 14; i += 48) { g.A(x + i, y + 10, 18, 15, 1.5, abend ? '#2c2f5c' : '#a9d3da'); }
        else for (let i = 0; i < w; i += 48) g.R(x + i, y, 5, 37, '#a09aa6');
        g.R(x, y + 37, w, 3, dunkel('#fff1dc', n * 0.35)); g.R(x, y + 39, w, 1, '#0000002a');
      }
      const uebers = [];
      for (const u of s.bauten) {
        if (u.type === 'leucht') { if (u.f <= fMax && u.f + 6 >= fMin) this.leucht(g, u, n); continue; }
        if (!sicht(u.f) || u.x > xr || u.x + u.w < xl) continue;
        const x = u.x * F, y = -(u.f + 1) * E, w = u.w * F, schlaf = (u.type === 'nest' || u.type === 'horst' || u.type === 'pension') && (h > 23 || h < 6);
        const licht = u.f < 0 && !u.plan && u.type !== 'laden' ? 0 : !abend ? 0 : (u.da > 0 && !schlaf) || (u.plan && spiel.offen(u)) || spiel.offen(u) ? 1 : 2;
        c.drawImage(this.raum(u, licht), x, y, w, E);
        if (u.type === 'garage') for (let i = 0; i < u.da; i++) this.auto(g, x + i * 32 + 4, y + 37, (u.id + i) % 5);
        if (u.type === 'heizung' && j >= 2) for (let i = 0; i < 2; i++) g.O(x + 30 + i * 60 + Math.sin(this.zeit * 7 + i) * 0.8, y + 27, 3, '#ffe08a');
        if (u.abnutz > 45) { c.globalAlpha = klemm((u.abnutz - 45) / 60, 0, 0.7); g.L('#5a3445', 1, x + w * 0.2, y + 4, x + w * 0.24, y + 12, x + w * 0.21, y + 18, x + w * 0.27, y + 25); g.L('#5a3445', 1, x + w * 0.7, y + 3, x + w * 0.67, y + 10, x + w * 0.72, y + 16); c.globalAlpha = 1; }
        if (opt.sicht) uebers.push([u, x, y, w]);
      }
      // Treppen
      for (const t of s.treppen) if (sicht(t.f) || sicht(t.f + 1)) {
        const x = t.x * F, y = -t.f * E - 3; c.save(); if (t.f & 1) { c.translate(2 * x + 48, 0); c.scale(-1, 1); } g.R(x + 1, y - E + 3, 46, E - 3, '#6b3f4a22');
        for (let i = 0; i < 10; i++) { g.R(x + 5 + i * 3.9, y - (i + 1) * 4, 6, 1.8, dunkel('#ff8d6e', n * 0.35)); }
        g.L(dunkel('#8f3829', n * 0.3), 1.6, x + 5, y - 2, x + 44, y - E); g.L(dunkel('#fff1dc', n * 0.3), 1.2, x + 5, y - 13, x + 42, y - E - 9); c.restore();
      }
      // Aufzüge
      for (const l of s.lifte) {
        const x = l.x * F, yo = -(l.t + 1) * E, yu = -l.b * E; g.R(x, yo, 48, yu - yo, '#263a52'); g.R(x + 3, yo, 1.5, yu - yo, '#4d6480'); g.R(x + 43.5, yo, 1.5, yu - yo, '#4d6480');
        for (let f = Math.max(l.b, fMin); f <= Math.min(l.t, fMax); f++) { const y = -(f + 1) * E, zu = l.aus.includes(f); g.R(x, y + 38.4, 48, 1.6, zu ? '#41526a' : '#7f96ad'); if (!zu) { c.fillStyle = '#ffffff55'; c.font = '700 8px Nunito, sans-serif'; c.textAlign = 'center'; c.fillText(f === 0 ? 'EG' : f < 0 ? 'U' + -f : f, x + 24, y + 24); } else g.L('#5f738c', 1, x + 18, y + 16, x + 30, y + 28); }
        for (const k of l.kabinen) { const y = -(k.y + 1) * E; g.L('#93a5ad', 1, x + 24, yo, x + 24, y + 3); const f = l.defekt ? '#8a8490' : '#ffb84a'; g.A(x + 5, y + 3, 38, 35, 3, f); g.A(x + 7.5, y + 7, 33, 27, 1.5, l.defekt ? '#5a5560' : '#fff3d0'); g.R(x + 5, y + 34, 38, 4, dunkel(f, 0.25)); if (k.dir) { const m = k.dir > 0; g.P('#c9583f', x + 21, y + (m ? 6 : 4), x + 27, y + (m ? 6 : 4), x + 24, y + (m ? 3.4 : 6.6)); } if (k.p.length >= D.LIFT_PLATZ) g.R(x + 7.5, y + 7, 33, 1.6, '#ff4a3a'); }
        g.A(x - 2, yo - 9, 52, 10, [4, 4, 0, 0], dunkel('#c9583f', n * 0.3)); if (l.defekt) { const y = -(l.kabinen[0].y + 1) * E; g.P('#ffd36b', x + 24, y + 11, x + 33, y + 27, x + 15, y + 27); g.R(x + 23, y + 16, 2, 6, '#26212e'); g.R(x + 23, y + 23.4, 2, 2, '#26212e'); }
      }
      // Dächer, Markisen, Eingänge
      for (const k in s.etagen) { const f = +k; if (f < 0 || !sicht(f)) continue; const [l, e] = s.etagen[k], ob = s.etagen[f + 1], y = -(f + 1) * E, dach = (a, b) => { if (b > a) { g.R(a * F - 3, y - 4, (b - a) * F + 6, 5, dunkel('#c9583f', n * 0.4)); g.R(a * F - 3, y - 4, (b - a) * F + 6, 1.4, dunkel('#ff8d6e', n * 0.4)); } };
        const frei = (a, b) => { let p = a; const v = (spiel.proEtage[f] || []).filter(u => B[u.type].wo === 'dach').sort((q, w) => q.x - w.x); for (const u of v) if (u.x < b && u.x + u.w > a) { dach(p, u.x); p = u.x + u.w; } dach(p, b); };
        if (!ob) frei(l, e); else { frei(l, ob[0]); frei(ob[1], e); } g.R(l * F - 3, y, 3, E, dunkel('#ff8d6e', n * 0.4)); g.R(e * F, y, 3, E, dunkel('#c9583f', n * 0.4));
        if (f === 0) for (const [x, d] of [[l * F, -1], [e * F, 1]]) { for (let i = 0; i < 4; i++) g.P(dunkel(i % 2 ? '#fff1dc' : '#ff6b4a', n * 0.3), x + d * i * 7, -34 + i * 1.5, x + d * (i + 1) * 7, -32.5 + i * 1.5, x + d * (i + 1) * 7, -25 + i, x + d * i * 7, -26 + i); } }
      if (s.etagen[0]) { const [l, e] = s.etagen[0]; c.font = '15px "Lilita One", Nunito, sans-serif'; c.textAlign = 'center'; const top = Math.max(...Object.keys(s.etagen).map(Number)), t = s.etagen[top], y = -(top + 1) * E - 4, br = c.measureText(s.name).width; if (br + 16 < (t[1] - t[0]) * F && !(spiel.proEtage[top] || []).some(u => B[u.type].wo === 'dach')) { let x = t[0] * F + br / 2 + 14; g.R(x - br / 2 + 4, y - 6, 2, 6, '#5b4a52'); g.R(x + br / 2 - 6, y - 6, 2, 6, '#5b4a52'); g.A(x - br / 2 - 7, y - 25, br + 14, 20, 4, '#0f4650'); c.fillStyle = n > 0.3 ? '#ffe9a8' : '#fff1dc'; c.fillText(s.name, x, y - 10); } }

      this.voegel(g, spiel, fMin, fMax, xl, xr, z);
      if (opt.sicht) this.sicht(g, spiel, uebers, opt.sicht, z);
      if (opt.wahl) { const w = opt.wahl; c.strokeStyle = '#fff'; c.lineWidth = 2.6 / z; c.setLineDash([6 / z, 4 / z]); c.lineDashOffset = -this.zeit * 14 / z; if (w.type === 'lift') c.strokeRect(w.x * F, -(w.t + 1) * E, 48, (w.t - w.b + 1) * E); else if (w.type === 'treppe') c.strokeRect(w.x * F, -(w.f + 2) * E, 48, 2 * E); else c.strokeRect(w.x * F, -(w.f + 1) * E, w.w * F, E); c.setLineDash([]); }
      if (opt.geist) this.geist(g, opt.geist, z);
      if (opt.zahlen) for (const p of opt.zahlen) { c.globalAlpha = klemm(p.rest, 0, 1); c.font = `800 ${13 / Math.sqrt(z)}px Nunito, sans-serif`; c.textAlign = 'center'; c.lineWidth = 3 / z; c.strokeStyle = '#2a1833'; c.strokeText(p.text, p.x * F, -(p.f + 1) * E - (1.6 - p.rest) * 22); c.fillStyle = p.farbe; c.fillText(p.text, p.x * F, -(p.f + 1) * E - (1.6 - p.rest) * 22); c.globalAlpha = 1; }
      c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      if (opt.lift) for (const q of this.griffe(opt.lift)) this.griff(g, q.x, q.y);
      if (opt.wahl && opt.wahl.type !== 'lift' && !opt.geist) { const w = opt.wahl, q = this.schirm(w.x + B[w.type].w / 2, w.f + (w.type === 'treppe' ? 1 : 0)); this.griff(g, q.x, q.y - 18, 'alle'); }
      if (wetter) for (let i = 0; i < 90; i++) { const v = wetter === 'schnee' ? 40 : 600, x = ((i * 97.3 + this.zeit * (wetter === 'schnee' ? 12 + i % 9 : 260)) % (W + 40)), y = (i * 61.7 + this.zeit * (v + i % 7 * 12)) % H; if (wetter === 'schnee') g.O(x, y, 1 + i % 3 * 0.6, '#ffffffcc'); else g.L('#dcecf488', 1, x, y, x + 5, y + 14); }
    }
    voegel(g, spiel, fMin, fMax, xl, xr, z) {
      const c = this.c, h = spiel.stunde, s = spiel.s;
      for (const a of s.voegel) {
        if (a.st === 'fort' || a.y < fMin - 1 || a.y > fMax + 1 || a.x < xl - 2 || a.x > xr + 2) continue;
        let bild = 0, x = a.x, dir = a.dir;
        if (a.st === 'geh' || a.st === 'treppe') bild = 1 + (Math.floor(a.x * 2.2 + a.p * 9 || a.x * 2.2) & 1);
        else if (a.st === 'flug') bild = Math.floor(this.zeit * 9 + a.id) & 1 ? 'f1' : 'f2';
        else if (a.st === 'warte') { x += (a.id % 2 ? 1 : -1) * (1.7 + Math.min(a.platz, 14) * 0.42); dir = a.id % 2 ? -1 : 1; }
        else if (a.st === 'drin') { if (a.rolle !== 'arbeit' && a.ort === a.heim && (h > 22.8 || h < 6)) bild = 's'; dir = a.id % 2 ? 1 : -1; const u = spiel.bau.get(a.ort); if (u) x = klemm(x, u.x + 0.7, u.x + u.w - 0.7); }
        const b = this.vogel(a.art, bild, a.rolle === 'arbeit' ? 1 : a.rolle === 'gast' ? 2 : a.rolle === 'wohnt' ? 3 : 0), px = x * F, py = -a.y * E - 3 + (a.st === 'drin' && bild === 0 ? Math.sin(this.zeit * 2 + a.id) * 0.5 - 0.5 : 0);
        if (dir < 0) { c.save(); c.translate(px, py); c.scale(-1, 1); c.drawImage(b, -12, -27, 24, 28); c.restore(); } else c.drawImage(b, px - 12, py - 27, 24, 28);
        if (z > 0.6) {
          if (bild === 's' && (a.id % 3 === 0)) { c.fillStyle = '#ffffffaa'; c.font = '700 6px Nunito, sans-serif'; c.fillText('z', px + 6, py - 14 - (this.zeit * 3 + a.id) % 6); }
          if (a.st === 'warte' && a.wart > 130) { g.A(px - 5, py - 29, 10, 9, 3, a.wart > 270 ? '#ff4a3a' : '#ffffff'); g.P(a.wart > 270 ? '#ff4a3a' : '#ffffff', px - 2, py - 21, px + 2, py - 21, px, py - 18); if (a.wart > 270) g.R(px - 0.8, py - 27.5, 1.6, 4, '#fff'), g.R(px - 0.8, py - 22.8, 1.6, 1.4, '#fff'); else for (const d of [-2.6, 0, 2.6]) g.O(px + d, py - 24.5, 0.8, '#5b4a52'); }
        }
      }
    }
    auto(g, x, y, i) { const f = ['#ff6b4a', '#2e8a86', '#ffd36b', '#d5587a', '#e9f0f0'][i]; g.A(x, y - 9, 25, 7, 2.5, f); g.A(x + 5, y - 15, 14, 8, [4, 4, 0, 0], f); g.A(x + 6.6, y - 13.4, 5, 4.6, 1, '#bfe6ee'); g.A(x + 12.6, y - 13.4, 5, 4.6, 1, '#bfe6ee'); for (const d of [6, 19]) { g.O(x + d, y - 2.6, 2.7, '#26212e'); g.O(x + d, y - 2.6, 1.1, '#cfd6da'); } g.O(x + 24, y - 6.4, 1, '#fff6cf'); }
    leucht(g, u, n) {
      const x = (u.x + 6) * F, y = -u.f * E - 3, { c } = g; g.R(u.x * F, y - 5, u.w * F, 8, '#cbb9a4');
      if (n > 0.2) { const a = this.zeit * 0.8; for (const d of [0, Math.PI]) { const w = Math.cos(a + d); g.P('#fff0a83a', x, y - 168, x + w * 700, y - 168 - 60, x + w * 700, y - 168 + 60); } }
      for (let i = 0; i < 6; i++) { const w1 = 40 - i * 3.4, w2 = 40 - (i + 1) * 3.4; g.P(dunkel(i % 2 ? '#fff1dc' : '#ff5b3a', n * 0.3), x - w1, y - 5 - i * 24, x + w1, y - 5 - i * 24, x + w2, y - 29 - i * 24, x - w2, y - 29 - i * 24); g.P('#2a18331f', x + w1 * 0.3, y - 5 - i * 24, x + w1, y - 5 - i * 24, x + w2, y - 29 - i * 24, x + w2 * 0.3, y - 29 - i * 24); if (i % 2) g.A(x - 4, y - 24 - i * 24, 8, 12, [4, 4, 0, 0], n > 0.3 ? '#ffe08a' : '#4f8c99'); }
      g.A(x - 26, y - 154, 52, 5, 1, '#0f4650'); g.A(x - 14, y - 180, 28, 26, 2, '#ffe9a8'); g.O(x, y - 167, 8, '#fffbe0'); for (const d of [-14, -5, 4, 12]) g.R(x + d, y - 180, 2, 26, '#0f4650'); c.fillStyle = '#ff5b3a'; c.beginPath(); c.ellipse(x, y - 179, 19, 15, 0, Math.PI, 0); c.fill(); g.R(x - 1, y - 206, 2, 14, '#0f4650'); g.O(x, y - 206, 3, '#ffd36b');
    }
    sicht(g, spiel, liste, art, z) {
      const c = this.c; const farbe = t => t < 0.5 ? misch('#e23b3b', '#ffcf4a', t * 2) : misch('#ffcf4a', '#23a27a', t * 2 - 1);
      for (const [u, x, y, w] of liste) {
        let t = null, text = ''; const miet = B[u.type].miete;
        if (art === 'laune' && (miet ? u.belegt : B[u.type].gruppe === 'gewerbe')) { t = u.laune / 100; text = Math.round(u.laune); }
        if (art === 'geld') { const e = u.gestern - (B[u.type].unterhalt || 0); if (miet || B[u.type].gruppe !== 'technik') { t = klemm(0.5 + e / 6000, 0, 1); text = e.toLocaleString('de-DE'); } }
        if (art === 'abnutz') { t = 1 - u.abnutz / 100; text = Math.round(u.abnutz) + ' %'; }
        if (art === 'warte' && miet && u.belegt) { t = 1 - klemm(u.weg / 60, 0, 1); text = Math.round(u.weg); }
        c.globalAlpha = 0.78; g.R(x, y, w, 37, t === null ? '#3a4356' : farbe(t)); c.globalAlpha = 1;
        if (t !== null && z > 0.5) { c.fillStyle = t > 0.25 && t < 0.75 ? '#2a1833' : '#fff'; c.font = '800 13px Nunito, sans-serif'; c.textAlign = 'center'; c.fillText(text, x + w / 2, y + 24); }
      }
    }
    geist(g, q, z) {
      const c = this.c, f = q.ok ? '#33d69f' : '#ff4a3a'; for (const r of q.rechtecke) { const x = r.x * F, y = -(r.t + 1) * E, w = r.w * F, h = (r.t - r.b + 1) * E; if (r.bild) { c.globalAlpha = 0.75; c.drawImage(this.raum(r.bild, 0), x, y, w, E); c.globalAlpha = 1; } g.R(x, y, w, h, f + '44'); c.strokeStyle = f; c.lineWidth = 2.4 / z; c.strokeRect(x, y, w, h); }
      const r = q.rechtecke[0]; if (!r || !q.text) return; c.font = `800 ${13 / z}px Nunito, sans-serif`; c.textAlign = 'center'; const b = c.measureText(q.text).width, x = (r.x + r.w / 2) * F, y = -(Math.max(...q.rechtecke.map(r => r.t)) + 1) * E - 12 / z; g.A(x - b / 2 - 8 / z, y - 15 / z, b + 16 / z, 21 / z, 5 / z, q.ok ? '#0b5a47' : '#9c1f1f'); c.fillStyle = '#fff'; c.fillText(q.text, x, y);
    }
    // Kleines Bild für Baumenü und Lokal-Vorschau
    symbol(cv, type, plan) {
      const b = B[type], w = plan ? b.w * F : b.gruppe === 'verkehr' || type === 'leucht' ? 96 : Math.min(b.w * F, 96), h = 40, k = Math.min(cv.width / w, cv.height / h), c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); c.translate((cv.width - w * k) / 2, (cv.height - h * k) / 2); c.scale(k, k); const g = stift(c);
      if (type === 'lift') { g.R(24, 0, 48, 40, '#263a52'); g.L('#93a5ad', 1, 48, 0, 48, 5); g.A(29, 3, 38, 35, 3, '#ffb84a'); g.A(31.5, 7, 33, 27, 1.5, '#fff3d0'); c.drawImage(this.vogel(0, 0, 1), 30, 7, 24, 28); c.drawImage(this.vogel(4, 0, 0), 42, 7, 24, 28); }
      else if (type === 'treppe') for (let i = 0; i < 9; i++) g.R(20 + i * 6, 36 - i * 4, 9, 3, '#ff8d6e'); else if (type === 'platte') { g.R(4, 14, 88, 16, '#efd9c0'); g.R(4, 30, 88, 4, CREME); g.R(4, 11, 88, 3, '#c9583f'); }
      else if (type === 'leucht') { for (let i = 0; i < 4; i++) g.R(40 + i, 32 - i * 6, 16 - i * 2, 6, i % 2 ? CREME : '#ff5b3a'); g.R(43, 8, 10, 6, '#ffe08a'); g.P('#ff5b3a', 41, 8, 48, 1, 55, 8); }
      else c.drawImage(this.raum({ type, v: 1, belegt: true, plan: plan || (b.plaetze && { kueche: 'fisch', preis: 2, tapete: 1, module: ['tisch', 'aquarium', 'kueche', 'tisch', 'palme', 'tafel', 'tisch', 'kueche'].slice(0, b.plaetze) }) }, 0), 0, 0, w * S, h * S, 0, 0, w, h);
      if (type === 'garage') { this.auto(g, 4, 37, 0); this.auto(g, 36, 37, 1); }
    }
  }
  root.HHZeichner = Zeichner;
})(globalThis);
