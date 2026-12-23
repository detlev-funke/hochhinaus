// Versand der Problemberichte. Drei Wege, je nachdem, wo das Spiel läuft:
//   claude – als Artefakt: Bericht in die Datenbank der Seite, Video und Spielstand als Anhänge
//   github – sonst, wenn ein Zugangsschlüssel hinterlegt ist: Issue im Repo, Dateien im Zweig „berichte“
//   teilen – sonst: Teilen-Menü des Geräts (WhatsApp, Mail …), ersatzweise Dateien speichern. Braucht kein Konto.
(function (root) {
  const REPO = 'detlev-funke/hochhinaus', ZWEIG = 'berichte', SCHL = 'hochhinaus-github';
  const merk = { get: k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } }, set: (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch { /* ohne Speicher eben nur für diese Sitzung */ } } };
  const b64 = blob => new Promise((ja, nein) => { const r = new FileReader(); r.onload = () => ja(r.result.split(',')[1]); r.onerror = nein; r.readAsDataURL(blob); });

  class Berichte {
    constructor() {
      this.schluessel = merk.get(SCHL); this.db = null; this.assets = null; this.artefakt = !!root.claude?.use;
      if (this.artefakt) { root.claude.use('db').then(d => { this.db = d; this.bereit?.(); }).catch(() => {}); root.claude.use('assets').then(a => this.assets = a).catch(() => {}); }
    }
    get weg() { return this.db ? 'claude' : this.artefakt ? 'keiner' : this.schluessel ? 'github' : 'teilen'; }
    setzeSchluessel(k) { this.schluessel = k.trim(); merk.set(SCHL, this.schluessel); }

    text(b, links = '') {
      return [b.text || '_Keine Beschreibung_', '', `**Art:** ${b.art}  \n**Wichtigkeit:** ${b.wichtig}`, links,
        b.technik ? '### Spiel und Gerät\n```\n' + b.technik + '\n```' : '', b.protokoll ? '### Letzte Aktionen\n```\n' + b.protokoll + '\n```' : ''].filter(Boolean).join('\n\n');
    }
    // b: { titel, text, art, wichtig, technik, protokoll, dateien: [{ name, blob, was }] }; melde(text) zeigt Fortschritt
    async sende(b, melde, speichern) {
      const nr = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14) + '-' + Math.random().toString(36).slice(2, 6);
      if (this.weg === 'claude') return this.claude(b, nr, melde);
      if (this.weg === 'github') return this.github(b, nr, melde);
      if (this.weg === 'teilen') return this.teile(b, nr, speichern);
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
    // Alles als Dateien; bericht.txt ist auch ohne Spiel lesbar
    pakete(b, nr) {
      const text = `${b.titel}\n\n${this.text(b)}\n`;
      return [...b.dateien, { name: 'bericht.txt', blob: new Blob([text], { type: 'text/plain' }) }].map(d => new File([d.blob], `${nr}-${d.name}`, { type: d.blob.type }));
    }
    kannTeilen() { try { return !!navigator.share && navigator.canShare({ files: [new File(['x'], 'x.txt', { type: 'text/plain' }), new File(['x'], 'x.webm', { type: 'video/webm' })] }); } catch { return false; } }
    // Das Teilen-Menü öffnet nur direkt aus dem Klick heraus, deshalb darf davor nichts abgewartet werden.
    async teile(b, nr, speichern) {
      const dateien = this.pakete(b, nr), titel = `[${b.art}] ${b.titel}`;
      const url = `https://github.com/${REPO}/issues/new?title=${encodeURIComponent(titel)}&body=${encodeURIComponent(this.text({ ...b, protokoll: b.protokoll.slice(-1500) }, b.dateien.length ? '_Bitte die Dateien des Berichts hier hineinziehen._' : '').slice(0, 6000))}`;
      if (!speichern && this.kannTeilen()) {
        try { await navigator.share({ title: 'Hochhinaus: ' + b.titel, text: `Hochhinaus, ${titel}${b.text ? '\n' + b.text : ''}`, files: dateien }); }
        catch (e) { throw new Error(e.name === 'AbortError' ? 'Teilen abgebrochen.' : 'Teilen hat nicht geklappt. Nimm stattdessen „Dateien speichern“.'); }
        return { ok: true, url, text: 'Der Bericht ist geteilt.' };
      }
      for (const d of dateien) this.speichere(d, d.name);
      return { ok: true, url, offen: true, text: 'Die Dateien liegen in deinem Download-Ordner. Schick sie einfach per Mail oder Messenger an die Person, von der du das Spiel hast.' };
    }
    speichere(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
  }
  root.HHBerichte = Berichte;
  if (typeof module !== 'undefined') module.exports = Berichte;
})(globalThis);
