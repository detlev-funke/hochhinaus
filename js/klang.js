// Alle Geräusche und die Begleitmusik entstehen live im Browser, es gibt keine Tondateien.
(function (root) {
  let ac = null, laut = null, an = true, musik = false, wann = 0, uhr = 0, stufe = 4;
  const start = () => { if (!ac) { const K = root.AudioContext || root.webkitAudioContext; if (!K) return false; ac = new K(); laut = ac.createGain(); laut.gain.value = 0.35; laut.connect(ac.destination); } if (ac.state === 'suspended') ac.resume().catch(() => {}); return true; };
  function ton(f, t, d, v = 0.3, form = 'sine', bis) { const o = ac.createOscillator(), g = ac.createGain(); o.type = form; o.frequency.setValueAtTime(f, t); if (bis) o.frequency.exponentialRampToValueAtTime(bis, t + d); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g).connect(laut); o.start(t); o.stop(t + d + 0.05); }
  const T = {
    bau: t => { ton(170, t, 0.13, 0.5, 'triangle', 70); ton(520, t + 0.07, 0.1, 0.15); }, geld: t => { ton(1180, t, 0.1, 0.18); ton(1570, t + 0.08, 0.22, 0.18); },
    ding: t => { ton(1318, t, 0.5, 0.05); ton(1046, t + 0.14, 0.6, 0.04); }, nein: t => ton(190, t, 0.2, 0.25, 'square', 120), klick: t => ton(700, t, 0.05, 0.12),
    abriss: t => { ton(120, t, 0.3, 0.5, 'sawtooth', 40); }, rang: t => [523, 659, 784, 1046, 1318].forEach((f, i) => ton(f, t + i * 0.11, 0.6, 0.25, 'triangle')), piep: t => { ton(2100, t, 0.07, 0.07, 'sine', 2900); ton(2500, t + 0.1, 0.09, 0.07, 'sine', 1900); },
  };
  let zuletzt = {};
  root.HHKlang = {
    spiel(n) { if (!an || !start()) return; const t = ac.currentTime; if (t - (zuletzt[n] ?? -9) < (n === 'ding' ? 1.2 : 0.05)) return; zuletzt[n] = t; T[n](t); },
    effekte(v) { if (v !== undefined) an = v; return an; },
    musik(v) {
      if (v === undefined) return musik; musik = v; clearInterval(uhr); if (!v || !start()) return musik;
      wann = ac.currentTime + 0.1; let n = 0; const leiter = [0, 2, 4, 7, 9], bass = [0, -5, -3, -7];
      uhr = setInterval(() => { while (wann < ac.currentTime + 0.6) { const g = 261.6 * 2 ** (bass[Math.floor(n / 16) % 4] / 12); if (n % 8 === 0) ton(g / 2, wann, 1.9, 0.16, 'triangle'); if (Math.random() < (n % 2 ? 0.35 : 0.65)) { stufe = Math.max(0, Math.min(9, stufe + Math.floor(Math.random() * 5) - 2)); ton(261.6 * 2 ** ((leiter[stufe % 5] + 12 * Math.floor(stufe / 5)) / 12), wann, 0.7, 0.09); } wann += 0.27; n++; } }, 200);
      return musik;
    },
  };
})(globalThis);
