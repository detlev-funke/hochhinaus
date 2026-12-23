// Versand der Problemberichte. Drei Wege, je nachdem, wo das Spiel läuft:
//   claude – als Artefakt: Bericht in die Datenbank der Seite, Video und Spielstand als Anhänge
//   github – sonst, wenn ein Zugangsschlüssel hinterlegt ist: Issue im Repo, Dateien im Zweig „berichte“
//   datei  – sonst: Dateien herunterladen und ein vorausgefülltes Issue öffnen
(function (root) {
  const REPO = 'detlev-funke/hochhinaus', ZWEIG = 'berichte', SCHL = 'hochhinaus-github';
  const merk = { get: k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } }, set: (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch { /* ohne Speicher eben nur für diese Sitzung */ } } };
  const b64 = blob => new Promise((ja, nein) => { const r = new FileReader(); r.onload = () => ja(r.result.split(',')[1]); r.onerror = nein; r.readAsDataURL(blob); });

  class Berichte {
    constructor() {
      this.schluessel = merk.get(SCHL); this.db = null; this.assets = null; this.artefakt = !!root.claude?.use;
      if (this.artefakt) { root.claude.use('db').then(d => { this.db = d; this.bereit?.(); }).catch(() => {}); root.claude.use('assets').then(a => this.assets = a).catch(() => {}); }
    }
    get weg() { return this.db ? 'claude' : this.artefakt ? 'keiner' : this.schluessel ? 'github' : 'datei'; }
    setzeSchluessel(k) { this.schluessel = k.trim(); merk.set(SCHL, this.schluessel); }

    text(b, links = '') {
      return [b.text || '_Keine Beschreibung_', '', `**Art:** ${b.art}  \n**Wichtigkeit:** ${b.wichtig}`, links,
        b.technik ? '### Spiel und Gerät\n```\n' + b.technik + '\n```' : '', b.protokoll ? '### Letzte Aktionen\n```\n' + b.protokoll + '\n```' : ''].filter(Boolean).join('\n\n');
    }
    // b: { titel, text, art, wichtig, technik, protokoll, dateien: [{ name, blob, was }] }; melde(text) zeigt Fortschritt
    async sende(b, melde) {
      const nr = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14) + '-' + Math.random().toString(36).slice(2, 6);
      if (this.weg === 'claude') return this.claude(b, nr, melde);
      if (this.weg === 'github') return this.github(b, nr, melde);
      if (this.weg === 'datei') return this.datei(b, nr);
      throw new Error('Die Ablage für Berichte antwortet gerade nicht. Dein Text bleibt hier stehen, versuch es gleich noch einmal.');
    }
    async claude(b, nr, melde) {
      const anhang = [], fehlt = [];
      for (const d of b.dateien) {
        melde(`${d.was} wird hochgeladen`);
        try { if (!this.assets) throw new Error('Anhänge sind hier nicht erlaubt'); const r = await this.assets.upload(d.blob); anhang.push({ was: d.was, name: d.name, id: r.id, bytes: d.blob.size }); }
        catch (e) { fehlt.push(`${d.was}: ${e.message || e}`); }
      }
      melde('Bericht wird gespeichert');
      await this.db.doc('berichte/' + nr).set({ titel: b.titel, text: b.text, art: b.art, wichtig: b.wichtig, technik: b.technik, protokoll: b.protokoll, anhang, fehlt, status: 'offen', erstellt: Date.now() });
      return { ok: true, text: fehlt.length ? `Bericht gespeichert, aber ohne Anhang (${fehlt.join('; ')}).` : 'Bericht samt Aufnahme gespeichert. Danke!' };
    }
    async liste() {
      if (!this.db) return null;
      const s = await this.db.collection('berichte').orderBy('erstellt', 'desc').limit(20).get(); return s.docs.map(d => d.data());
    }
    async api(pfad, methode = 'GET', koerper) {
      const r = await fetch(`https://api.github.com/repos/${REPO}${pfad}`, { method: methode, headers: { Authorization: 'Bearer ' + this.schluessel, Accept: 'application/vnd.github+json' }, body: koerper && JSON.stringify(koerper) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { const e = new Error(r.status === 401 ? 'GitHub kennt den Schlüssel nicht (mehr).' : r.status === 403 || r.status === 404 ? `Dem Schlüssel fehlen Rechte für ${REPO} (Issues und Contents, jeweils Schreiben).` : `GitHub meldet ${r.status}: ${j.message || 'unbekannter Fehler'}`); e.status = r.status; throw e; }
      return j;
    }
    async github(b, nr, melde) {
      let links = '';
      if (b.dateien.length) {
        melde('Ablage wird vorbereitet');
        try { await this.api(`/git/ref/heads/${ZWEIG}`); }
        catch (e) { if (e.status !== 404) throw e; const repo = await this.api(''), ref = await this.api(`/git/ref/heads/${repo.default_branch}`); await this.api('/git/refs', 'POST', { ref: `refs/heads/${ZWEIG}`, sha: ref.object.sha }); }
        const zeilen = [];
        for (const d of b.dateien) {
          melde(`${d.was} wird hochgeladen`);
          const r = await this.api(`/contents/berichte/${nr}/${d.name}`, 'PUT', { message: `Bericht ${nr}: ${d.was}`, branch: ZWEIG, content: await b64(d.blob) });
          zeilen.push(`- [${d.was}](${r.content.html_url})`);
        }
        links = '### Anhänge\n' + zeilen.join('\n');
      }
      melde('Issue wird angelegt');
      const i = await this.api('/issues', 'POST', { title: `[${b.art}] ${b.titel}`, body: this.text(b, links) });
      return { ok: true, text: `Issue #${i.number} ist angelegt.`, url: i.html_url };
    }
    datei(b, nr) {
      for (const d of b.dateien) this.speichere(d.blob, `${nr}-${d.name}`);
      const url = `https://github.com/${REPO}/issues/new?title=${encodeURIComponent(`[${b.art}] ${b.titel}`)}&body=${encodeURIComponent(this.text({ ...b, protokoll: b.protokoll.slice(-1500) }, b.dateien.length ? '_Bitte die gerade heruntergeladenen Dateien hier hineinziehen._' : '').slice(0, 6000))}`;
      return { ok: true, url, text: b.dateien.length ? 'Die Dateien liegen in deinem Download-Ordner. Öffne jetzt das vorbereitete Issue und zieh sie hinein.' : 'Das Issue ist vorbereitet. Öffne es und schick es ab.', offen: true };
    }
    speichere(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
  }
  root.HHBerichte = Berichte;
  if (typeof module !== 'undefined') module.exports = Berichte;
})(globalThis);
