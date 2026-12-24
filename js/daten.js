// Spieldaten: alles, was man zum Balancieren anfassen möchte, steht hier.
(function (root) {
  const D = {
    BREITE: 84,          // Baufeld in Feldern
    MAX_ETAGE: 45, MIN_ETAGE: -6,
    TICKS_TAG: 4800,     // 1 Tick = 0,3 Spielminuten
    TICKS_STUNDE: 200,
    STARTGELD: 240000,
    PLATTE_OBEN: 250, PLATTE_UNTEN: 500,
    UMZUG: 0.15, UMZUG_MIN: 500,   // Verschieben kostet diesen Anteil vom Baupreis
    KREDIT: 100000, KREDIT_MAX: 300000, ZINS: 0.015,
    LIFT_KABINE: 12000, LIFT_ETAGE: 2500, LIFT_MOTOR: [0, 0, 25000, 60000],
    LIFT_TEMPO: [0, 0.12, 0.19, 0.28], LIFT_PLATZ: 12, LIFT_MAX_KABINEN: 5,
    WOCHENTAGE: ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'],
    JAHRESZEITEN: ['Frühling', 'Sommer', 'Herbst', 'Winter'],
    TAGE_JAHRESZEIT: 7,
  };

  // rang = ab welchem Rang baubar; wo: 'oben' | 'unten' | 'dach'
  D.BAUTEN = {
    nest:    { name: 'Nest', w: 4, preis: 9000, rang: 1, wo: 'oben', gruppe: 'miete', miete: 1700, leute: 2, unterhalt: 120,
               info: 'Wohnung für ein Vogelpaar. Mag Ruhe: Lokale, Läden und Aufzüge direkt nebenan stören.' },
    kontor:  { name: 'Kontor', w: 6, preis: 20000, rang: 1, wo: 'oben', gruppe: 'miete', miete: 3700, leute: 4, unterhalt: 250,
               info: 'Büro mit vier Angestellten. Kommen morgens alle auf einmal und wollen mittags essen.' },
    pension: { name: 'Zugvogel-Pension', w: 3, preis: 12000, rang: 2, wo: 'oben', gruppe: 'miete', miete: 2100, leute: 2, unterhalt: 200,
               info: 'Gästezimmer pro Nacht. Im Frühling und Herbst, zur Zugzeit, fast immer ausgebucht.' },
    horst:   { name: 'Horst', w: 8, preis: 48000, rang: 3, wo: 'oben', gruppe: 'miete', miete: 8800, leute: 2, unterhalt: 600, minEtage: 10,
               info: 'Luxuswohnung ab Etage 10. Sehr einträglich, sehr empfindlich, will einen Stellplatz.' },
    lokalS:  { name: 'Kleines Lokal', w: 10, preis: 24000, rang: 1, wo: 'alle', gruppe: 'gewerbe', plaetze: 4, unterhalt: 700,
               info: 'Restaurant mit vier Gestaltungsflächen. Küche, Tische, Deko und Preise bestimmst du.' },
    lokalL:  { name: 'Großes Lokal', w: 18, preis: 46000, rang: 2, wo: 'alle', gruppe: 'gewerbe', plaetze: 8, unterhalt: 1300,
               info: 'Restaurant mit acht Gestaltungsflächen, genug Platz für Bühne und Aquarium.' },
    laden:   { name: 'Laden', w: 6, preis: 22000, rang: 2, wo: 'alle', gruppe: 'gewerbe', sitz: 8, unterhalt: 500, umsatz: 85,
               info: 'Lockt Kundschaft von außen und hebt die Laune der Bewohner.' },
    muschel: { name: 'Konzertmuschel', w: 16, preis: 95000, rang: 3, wo: 'oben', gruppe: 'gewerbe', sitz: 40, unterhalt: 2200, umsatz: 130,
               info: 'Abendkonzerte ab 19 Uhr. Großer Andrang, also gute Aufzüge einplanen.' },
    deck:    { name: 'Aussichtsdeck', w: 10, preis: 70000, rang: 4, wo: 'dach', gruppe: 'gewerbe', sitz: 24, unterhalt: 900, umsatz: 90,
               info: 'Je höher, desto beliebter. Darüber darf nichts mehr gebaut werden.' },
    warte:   { name: 'Hausmeisterei', w: 5, preis: 16000, rang: 2, wo: 'alle', gruppe: 'technik', unterhalt: 1100,
               info: 'Repariert 25 Einheiten im Umkreis von 8 Etagen und bringt defekte Aufzüge schneller in Gang.' },
    heizung: { name: 'Heizwerk', w: 8, preis: 38000, rang: 2, wo: 'unten', gruppe: 'technik', unterhalt: 1500,
               info: 'Wärmt 45 Einheiten. Ohne Heizung wird es ab 20 Einheiten in Herbst und Winter ungemütlich.' },
    rampe:   { name: 'Rampe', w: 5, preis: 12000, rang: 2, wo: 'unten', gruppe: 'garage', unterhalt: 50,
               info: 'Zufahrt zur Tiefgarage. Jede Parketage braucht eine Rampe, lückenlos von oben nach unten.' },
    garage:  { name: 'Tiefgarage', w: 8, preis: 14000, rang: 2, wo: 'unten', gruppe: 'garage', stellplaetze: 4, unterhalt: 150,
               info: 'Vier Stellplätze. Kontore, Horste und Pensionsgäste kommen gern mit dem Wagen.' },
    leucht:  { name: 'Leuchtfeuer', w: 12, preis: 750000, rang: 4, wo: 'dach', gruppe: 'technik', unterhalt: 0, minEtage: 24,
               info: 'Das Ziel: ein Leuchtturm auf dem Dach, ab Etage 24. Damit wird dein Haus zum Wahrzeichen.' },
    treppe:  { name: 'Treppe', w: 3, preis: 4000, rang: 1, wo: 'alle', gruppe: 'verkehr', unterhalt: 20,
               info: 'Erst eine Treppe setzen, dann baut senkrechtes Ziehen ein ganzes Treppenhaus. Für ein paar Etagen nehmen Vögel gern die Treppe und entlasten so die Aufzüge.' },
    lift:    { name: 'Aufzug', w: 3, preis: 15000, rang: 1, wo: 'alle', gruppe: 'verkehr', unterhalt: 350,
               info: 'Senkrecht über die gewünschten Etagen ziehen. Kabinen, Motor und Haltestellen lassen sich später ausbauen.' },
    platte:  { name: 'Etagenboden', w: 1, preis: 0, rang: 1, wo: 'alle', gruppe: 'verkehr',
               info: 'Leere Etage auf Vorrat. Wird sonst beim Bauen automatisch mitgebaut.' },
  };

  D.RAENGE = [null,
    { name: 'Bootsschuppen', ziel: { leute: 30 } },
    { name: 'Kaihaus', ziel: { leute: 100, laune: 50, warte: 1, lokale: 2 } },
    { name: 'Hafenturm', ziel: { leute: 210, laune: 55, stellplaetze: 12, heizung: 1 } },
    { name: 'Stadtkrone', ziel: { leute: 320, laune: 58, leucht: 1 } },
    { name: 'Wahrzeichen', ziel: null },
  ];
  D.ZIELTEXT = {
    leute: n => `${n} Vögel im Haus`, laune: n => `Laune mindestens ${n}`, warte: () => 'Eine Hausmeisterei',
    lokale: n => `${n} Lokale`, stellplaetze: n => `${n} nutzbare Stellplätze`, heizung: () => 'Ein Heizwerk',
    leucht: () => 'Das Leuchtfeuer auf dem Dach',
  };

  // Vogelarten: Körperfarben, Größe, Lieblingsküche
  D.ARTEN = [
    { name: 'Möwe',     koerper: '#f7f6f2', fluegel: '#9fb0ba', bauch: '#ffffff', schnabel: '#f5a623', gr: 1.0, mag: 'fisch' },
    { name: 'Spatz',    koerper: '#9a6a44', fluegel: '#6f4629', bauch: '#ecd9bd', schnabel: '#4b3a30', gr: 0.78, mag: 'korn' },
    { name: 'Reiher',   koerper: '#8fa6b8', fluegel: '#52697d', bauch: '#e9eff2', schnabel: '#f0b93a', gr: 1.28, mag: 'fein' },
    { name: 'Taube',    koerper: '#8b8aa6', fluegel: '#62617f', bauch: '#c1a8c9', schnabel: '#3c3b48', gr: 0.95, mag: 'nudel' },
    { name: 'Lund',     koerper: '#2b2f3a', fluegel: '#1b1e27', bauch: '#ffffff', schnabel: '#ff5b34', gr: 0.92, mag: 'fisch' },
    { name: 'Dompfaff', koerper: '#e2553f', fluegel: '#5d6470', bauch: '#f08a6c', schnabel: '#2b2b33', gr: 0.8, mag: 'nudel' },
  ];

  D.KUECHEN = {
    fisch: { name: 'Fischbude', faktor: 0.9, tempo: 1.3, info: 'schnell und günstig, beliebt bei Möwe und Lund' },
    korn:  { name: 'Körnerküche', faktor: 0.95, tempo: 1.15, info: 'gesund, beliebt beim Spatz' },
    nudel: { name: 'Wurm-Pasteria', faktor: 1.05, tempo: 1.0, info: 'der Klassiker, beliebt bei Taube und Dompfaff' },
    fein:  { name: 'Feine Bucht', faktor: 1.4, tempo: 0.75, info: 'teuer und langsam, beliebt beim Reiher' },
  };
  D.MODULE = {
    kueche:   { name: 'Kochinsel', preis: 4000, sitz: 0, amb: 0, tempo: 1 },
    tisch:    { name: 'Zweiertisch', preis: 1200, sitz: 3, amb: 1, tempo: 0 },
    tafel:    { name: 'Lange Tafel', preis: 1800, sitz: 6, amb: -1, tempo: 0 },
    nische:   { name: 'Kuschelnische', preis: 3200, sitz: 3, amb: 3, tempo: 0 },
    tresen:   { name: 'Tresen', preis: 2600, sitz: 4, amb: 0, tempo: 0.4 },
    palme:    { name: 'Zimmerpalme', preis: 800, sitz: 0, amb: 3, tempo: 0 },
    aquarium: { name: 'Aquarium', preis: 7000, sitz: 0, amb: 6, tempo: 0 },
    buehne:   { name: 'Kleinkunstbühne', preis: 9000, sitz: 0, amb: 8, tempo: 0 },
  };
  D.TAPETEN = ['#e98f74', '#5fa39b', '#d9a441', '#7f6fa8', '#4c7ba6', '#c65b78'];
  D.PREISE = [null, { name: 'günstig', p: 48, malus: 0 }, { name: 'mittel', p: 76, malus: 9 }, { name: 'gehoben', p: 118, malus: 24 }];
  D.MIETEN = [null, { name: 'günstig', f: 0.75, laune: 10 }, { name: 'üblich', f: 1, laune: 0 }, { name: 'teuer', f: 1.3, laune: -14 }];

  D.LAEDEN = ['Hutmacher', 'Buchhandlung', 'Angelbedarf', 'Blumenladen', 'Schallplatten'];
  D.FIRMEN = ['Reederei Schnabel', 'Feder & Partner', 'Kontor Kielwasser', 'Nestbau AG', 'Büro Morgenrot', 'Seekarten Lund',
    'Krume & Korn', 'Flaute Versicherungen', 'Studio Gegenwind', 'Kanzlei Reiher', 'Möwenpost', 'Agentur Zwitscher', 'Tau & Tampen', 'Wolkenamt'];
  D.FAMILIEN = ['Pick', 'Flaum', 'Zwirbel', 'Sturmvogel', 'Kralle', 'Hansen', 'Piep', 'Federkiel', 'Brise', 'Watt', 'Schwinge', 'Krabbe', 'Dünung', 'Körnchen'];
  D.LOKALNAMEN = ['Zum satten Lund', 'Kombüse', 'Krumen & Co', 'Die Flosse', 'Schnabelweide', 'Ebbe & Gut', 'Pfanne Sieben', 'Backbord'];

  root.HHDaten = D;
  if (typeof module !== 'undefined') module.exports = D;
})(typeof globalThis !== 'undefined' ? globalThis : this);
