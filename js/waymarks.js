// Marqueurs de terrain : lecture et écriture au format du plugin Waymark Preset, et disposition choisie pour les pulls FFLogs.
(() => {
  const KEY = 'top-waymarks', NAMES = ['A', 'B', 'C', 'D', 'One', 'Two', 'Three', 'Four'];

  // Texte JSON -> { 0: { x, y }, … } comme dans un log ACT. Lance une erreur lisible si le texte ne va pas.
  const parse = (text) => {
    let j;
    try { j = JSON.parse(text); } catch { throw new Error('Ce texte n’est pas une disposition exportée : il doit commencer par { et finir par }.'); }
    const marks = {};
    NAMES.forEach((n, i) => {
      const m = j?.[n] ?? (i > 3 ? j?.[String(i - 3)] : undefined);
      if (!m || m.Active === false) return;
      const x = m.X ?? m.x, y = m.Z ?? m.z ?? m.y;
      if (typeof x === 'number' && typeof y === 'number' && Math.hypot(x - TOP.C.x, y - TOP.C.y) < 30) marks[i] = { x, y };
    });
    if (!Object.keys(marks).length) throw new Error('Aucun marqueur dans l’arène de TOP dans ce texte.');
    return marks;
  };
  const format = (marks) => JSON.stringify(Object.fromEntries(NAMES.map((n, i) => [n, { X: marks[i]?.x ?? 0, Y: 0, Z: marks[i]?.y ?? 0, ID: i, Active: !!marks[i] }])));

  let mine = null;
  try { mine = parse(localStorage.getItem(KEY)); } catch { /* rien d'enregistré */ }
  const save = (marks) => {
    mine = marks;
    try { if (marks) localStorage.setItem(KEY, format(marks)); else localStorage.removeItem(KEY); } catch { /* valable jusqu'à la fermeture */ }
  };

  TOP.marks = { parse, format, save, mine: () => mine };
  // Marqueurs du log, sinon ceux de l'utilisateur ou la disposition par défaut pour un pull FFLogs.
  TOP.waymarks = (r, remote) => (Object.keys(r.marks || {}).length ? r.marks : remote ? mine || TOP.WAYMARKS : {});
})();
