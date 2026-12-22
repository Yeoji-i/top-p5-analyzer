// Pulls simulés de la P1 et de la P4. Même principe que demo.js : les coups se calculent sur les positions.
(() => {
  const { D, dst, inRect, path, walk } = TOP.demoKit;
  const ALL = [0, 1, 2, 3, 4, 5, 6, 7], C = { x: 100, y: 100 };
  const XY = (x, y) => ({ x, y });
  const face = (p, q) => Math.atan2(q.x - p.x, q.y - p.y);
  const flat = (h, q) => ({ x: 100 + q * Math.sin(h), y: 100 + q * Math.cos(h) }); // h en radians depuis le sud
  const helpers = (S, t, prefix, n) => { for (let i = 0; i < n; i++) S.addNpc(t, `${prefix}${i}`, 'Omega', 7695, 9020, C, 0); };
  // Les numéros 1 à 4 vont par deux dans l'ordre du groupe.
  const num = (i) => (i >> 1) + 1, due = (k) => [2 * k, 2 * k + 1], later = (k) => due((k + 2) % 4);
  const numbers = (S, t) => ALL.forEach((i) => S.gain(t, ['BBC', 'BBD', 'BBE', 'D7B'][i >> 1], ['In Line', 'Second in Line', 'Third in Line', 'Fourth in Line'][i >> 1], 60, i));

  // --- Program Loop ---
  const loop = (S, kind, { sides = [[0, 2], [1, 3], [0, 1], [2, 3]] } = {}) => {
    const err = kind.split('-')[1], TK = [14.2, 23.2, 32.2, 41.2];
    const SPOT = [[103, 88], [112, 97], [97, 112], [88, 103]], EDGE = [[100, 83.5], [116.5, 100], [100, 116.5], [83.5, 100]];
    const rounds = sides.map((s, k) => {
      const free = [0, 1, 2, 3].filter((x) => !s.includes(x)), g = [0, 1].map((a) => 100 + 3 * s.reduce((v, x) => v + [[0, -1], [1, 0], [0, 1], [-1, 0]][x][a], 0));
      const seat = {};
      // Chacun va au plus court : les deux joueurs d'un numéro se partagent les deux côtés.
      due(k).forEach((i, j) => { seat[i] = SPOT[s[j]]; }); later(k).forEach((i, j) => { seat[i] = EDGE[free[j]]; });
      ALL.forEach((i) => { seat[i] ??= [g[0] + (i % 2 ? 0.5 : -0.5), g[1] + ((i >> 1) % 2 ? 0.5 : -0.5)]; });
      return { t: TK[k], towers: s.map((x) => XY(...SPOT[x])), seat };
    });
    if (err === 'lien') rounds[1].seat[0] = [100 + (rounds[1].seat[6][0] - 100) * 0.55, 100 + (rounds[1].seat[6][1] - 100) * 0.55]; // le n° 1 reste près d'un porteur
    if (err === 'tour') rounds[3].seat[6] = [100, 104];
    const W = ALL.map((i) => [[-6, 97 + i, 106], [6, 97 + i, 106], ...rounds.flatMap((R) => [[R.t - 5, ...R.seat[i]], [R.t + 0.6, ...R.seat[i]]])]);
    const pos = path(W, XY), { cast, ability, gain, live, heal, raw } = S, boss = '400000A0', hurt = {};
    S.stage(10, pos, walk(pos));
    helpers(S, -8, '400000A', 4);
    const link = (t, i) => raw(t, '35', S.pid(i), S.roster[i][0], boss, 'Omega', '0000', '0000', '0059', boss, '000F', '0000');
    // Un second coup pendant Twice-come Ruin tue.
    const hit = (t, id, ab, name, l) => { ability(t, id, ab, name, l, (i) => (t < (hurt[i] ?? -1) ? 999999 : 60000)); l.forEach((i) => { hurt[i] = t + 10.96; gain(t + 0.01, '9E6', 'Twice-come Ruin', 10.96, i); }); };
    cast(-3.7, boss, '7B03', 'Program Loop', 3.7);
    ability(0, boss, '7B03', 'Program Loop', []);
    numbers(S, 0.76);
    link(6.07, 6); link(6.07, 7);
    let end = 46;
    rounds.forEach((R, k) => {
      if (end < 46) return; // une tour ratée met fin au pull
      const l = live(R.t), w = R.towers.map((p, j) => { const id = `400000B${k * 2 + j}`; S.addNpc(R.t - 10.1, id, '', 0, 0x1EB83D, p, 0); return { p, id: `400000C${k * 2 + j}`, in: l.filter((i) => dst(pos(i, R.t), p) < 3) }; });
      later(k).filter((i) => l.includes(i)).forEach((i, j) => { if (k || j < 2) link(k ? TK[k - 1] + 2 + j * 0.4 : 8 + j * 0.4, i); });
      w.forEach((q) => { S.addNpc(R.t - 0.5, q.id, 'Omega', 7695, 9020, q.p, 0); if (q.in.length) hit(R.t, q.id, '7B04', 'Storage Violation', q.in); });
      later(k).filter((i) => l.includes(i)).forEach((i, j) => hit(R.t + 0.06, `400000A${1 + j}`, '7B0A', 'Blaster', live(R.t).filter((q) => dst(pos(q, R.t + 0.06), pos(i, R.t + 0.06)) < 15)));
      if (w.some((q) => !q.in.length)) { ability(R.t + 0.5, boss, '7B06', 'Storage Violation', live(R.t + 0.5), 999999); end = R.t + 4; }
      heal(R.t + 3);
    });
    S.track(end);
    return end;
  };
  // --- Pantokrator ---
  const panto = (S, kind, { start = 20, turn = 1 } = {}) => {
    const err = kind.split('-')[1], PK = [12.1, 18.1, 24.1, 30.1];
    const h = (t) => start * D + turn * 15 * D * (Math.min(32.1, Math.max(4, t)) - 6.1); // direction des cônes, sens constant
    const FRONT = 42, BACK = 134; // degrés d'avance sur un cône : derrière le partage, l'arrière du cône opposé
    const W = ALL.map((i) => {
      const q = 11.4 + (i >> 1) * 0.4, l = [[-6, FRONT, 6], [2, FRONT, q]];
      PK.forEach((t, k) => {
        const m = num(i) === k + 1;
        if (err === 'partage' && i === 4 && k === 0) l.push([t - 3, FRONT, q], [t - 1.5, 85, q], [t + 0.5, 85, q], [t + 2, FRONT, q]);
        else if (m) l.push([t - 3, FRONT, q], [t - 1.2, BACK, 13], [t + 0.5, BACK, 13], [t + 2, FRONT, q]);
      });
      if (err === 'flammes' && i === 5) l.push([6.5, FRONT, q], [7.5, 5, q], [8.4, 5, q], [9.5, FRONT, q]);
      return l.sort((a, b) => a[0] - b[0]);
    });
    const spin = path(W, XY);
    // Fin : tanks loin à l'est et à l'ouest, les autres au nord et au sud
    const last = (i) => (i < 2 ? flat((i ? -90 : 90) * D, 18) : flat((i % 2 ? 180 : 0) * D + ((i >> 1) - 2) * 25 * D, 10));
    const pos = (i, t) => {
      const u = Math.min(t, 32.4), s = spin(i, u), p = flat(h(u) + turn * s.x * D + (i % 2 ? Math.PI : 0), s.y);
      if (t <= 32.4) return p;
      const q = last(i), k = Math.min(1, (t - 32.4) / 4);
      return { x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k };
    };
    const { cast, ability, live, heal, icon } = S, boss = '400000D0';
    S.stage(60, pos, walk(pos));
    helpers(S, -8, '400000D', 10);
    cast(-4.7, boss, '7B0B', 'Pantokrator', 4.7);
    ability(0, boss, '7B0B', 'Pantokrator', []);
    numbers(S, 0.02);
    let end = 0;
    for (let k = 0; k < 14 && !end; k++) {
      const t = 6.1 + 2 * k, ab = k ? '7E70' : '7B0D';
      heal(t - 1);
      [0, 1].forEach((j) => { const id = `400000D${1 + j + (k % 2) * 2}`, a = h(t) + j * Math.PI; cast(t - 3.98, id, ab, 'Flame Thrower', 3.7, a); });
      [0, 1].forEach((j) => { const a = h(t) + j * Math.PI, l = live(t).filter((i) => Math.abs(Math.atan2(Math.sin(face(C, pos(i, t)) - a), Math.cos(face(C, pos(i, t)) - a))) < 30 * D); if (l.length) ability(t, `400000D${1 + j + (k % 2) * 2}`, ab, 'Flame Thrower', l, 260000); });
      const n = PK.indexOf(t.toFixed(1) * 1);
      if (n < 0) continue;
      const up = live(t + 0.02), mis = due(n).filter((i) => up.includes(i)), line = later(n).filter((i) => up.includes(i));
      const share = line.map((i) => up.filter((q) => inRect(pos(q, t + 0.02), C, face(C, pos(i, t + 0.02)), 3)));
      line.forEach((i, j) => ability(t + 0.02, `400000D${5 + j}`, '7B0F', 'Condensed Wave Cannon Kyrios', share[j], share[j].length < 3 ? 260000 : 90000));
      mis.forEach((i, j) => ability(t + 0.03, `400000D${7 + j}`, '7B0E', 'Guided Missile Kyrios', up.filter((q) => dst(pos(q, t + 0.03), pos(i, t + 0.03)) < 5), 90000));
      if (live(t + 0.1).length < 8 && kind !== 'panto-propre') end = t + 5;
    }
    if (end) { ability(end - 3, boss, '7AE8', 'Atomic Ray', live(end - 3), 999999); S.track(end); return end; }
    const wave = [[2, 3, 4], [5, 6, 7]];
    heal(34);
    wave.forEach((l, k) => { const t = 38.85 + 9.03 * k; l.forEach((i, j) => { icon(t - 5.1, S.pid(i), S.roster[i][0], '0017'); ability(t, `400000D${1 + j}`, '7B11', 'Wave Cannon Kyrios', live(t).filter((q) => inRect(pos(q, t), C, face(C, pos(i, t)), 3)), 80000); }); });
    for (let k = 0; k < 5; k++) { [0, 1].forEach((i) => ability(38.86 + 2.08 * k, `400000D${5 + i}`, '7B10', 'Diffuse Wave Cannon Kyrios', [i], 60000)); heal(39.9 + 2.08 * k); }
    S.track(52);
    return 52;
  };

  // --- P4 Wave Cannon ---
  const wave4 = (S, kind) => {
    const err = kind.split('-')[1], SETS = [[0.6, 5.4, 5.6], [10.8, 15.6, 15.75], [21, 25.75, 25.9]], FAN = [116, 90, 67, 45];
    const side = (i) => (i % 2 ? -1 : 1), aim = (i, q) => flat(side(i) * FAN[i >> 1] * D, q), share = (i, s = side(i)) => flat(s * (19 + ((i >> 1) % 2 ? 1 : -1)) * D, 13.4 + (i >> 1) * 0.4);
    const W = ALL.map((i) => {
      const l = [[-6, 97 + i, 108]], put = (a, b, p) => l.push([a, p.x, p.y], [b, p.x, p.y]);
      SETS.forEach(([a, , c], k) => {
        put(a - 2.4, a + 0.3, aim(i, 14));
        if (k === 1) put(a + 1.1, a + 1.6, aim(i, 9)); // l'anneau de 12 à 18 y passe à +12,2 s
        put(c - 2, c + 0.5, err === 'echo' && k === 0 && i === 3 ? aim(i, 14) : err === 'partage' && k === 1 && i === 5 ? share(i, 1) : share(i));
      });
      put(27.8, 27.9, share(i)); put(29.1, 29.9, flat(face(C, share(i)), 8)); // à l'intérieur de l'anneau de 12 à 18 y
      put(33, 45, { x: 97 + i, y: 108 });
      return l;
    });
    const pos = path(W, XY), { cast, ability, live, heal } = S, boss = '400000E0', far = (i, t) => dst(pos(i, t), C);
    S.stage(390, pos, walk(pos));
    helpers(S, -8, '400000E', 10);
    cast(-4.7, boss, '7B81', 'Wave Cannon', 4.7);
    ability(0, boss, '7B81', 'Wave Cannon', ALL, 40000);
    SETS.forEach(([a, b, c], k) => {
      const t = a, up = live(t), dirs = up.map((i) => face(C, pos(i, t)));
      heal(a - 0.4);
      ability(c - 8.1, boss, '5779', 'unknown_5779', [2, 3].filter((i) => live(c - 8.1).includes(i)));
      up.forEach((i, j) => ability(a, `400000E${1 + j}`, '7B7E', 'Wave Cannon', up.filter((q) => inRect(pos(q, a), C, dirs[j], 3)), 90000));
      heal(b - 0.4);
      live(b).filter((i) => dirs.some((h) => inRect(pos(i, b), C, h, 3))).forEach((i) => ability(b, '400000E1', '7B80', 'Wave Cannon', [i], 260000));
      const l = live(c);
      [2, 3].forEach((i, j) => { const s = l.filter((q) => inRect(pos(q, c), C, face(C, share(i)), 3)); if (s.length) ability(c, `400000E${2 + j}`, '7B7F', 'Wave Cannon', s, s.length < 4 ? 260000 : 90000); });
    });
    [[8, 10.1, 12.2, 14.2], [25.5, 27.6, 29.6, 31.7]].forEach((l) => l.forEach((t, i) => ability(t, '400000E9', ['7B4F', '7B50', '7B51', '7B52'][i], 'Wave Repeater', live(t).filter((q) => far(q, t) >= i * 6 && far(q, t) < i * 6 + 6), 260000)));
    heal(33);
    cast(32.8, boss, '7B7B', 'Blue Screen', 7.9);
    ability(41.8, boss, '7B7C', 'Blue Screen', live(41.8), 60000);
    S.track(46);
    return 46;
  };

  Object.assign(TOP.DEMOS, { loop, panto, wave4 });
  const l = Object.entries(TOP.SCENARIOS), cut = l.findIndex(([k]) => k === 'propre');
  TOP.SCENARIOS = {
    'loop-propre': 'P1 Program Loop propre',
    'loop-lien': 'P1 : trop près d’un lien',
    'loop-tour': 'P1 : tour oubliée',
    'panto-propre': 'P1 Pantokrator propre',
    'panto-partage': 'P1 : absent du partage',
    'panto-flammes': 'P1 : pris dans les lance-flammes',
    ...Object.fromEntries(l.slice(0, cut)),
    'wave4-propre': 'P4 Wave Cannon propre',
    'wave4-echo': 'P4 : resté sur la ligne du laser',
    'wave4-partage': 'P4 : mauvais côté au partage',
    ...Object.fromEntries(l.slice(cut)),
  };
})();
