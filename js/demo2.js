// Pulls simulés de la P2, de la P3 et de la P6. Même principe que demo.js : les coups se calculent sur les positions.
(() => {
  const { D, dirv, dst, inRect, path, walk } = TOP.demoKit;
  const ALL = [0, 1, 2, 3, 4, 5, 6, 7];
  const abs = path; // les points sont déjà en coordonnées d'arène
  const XY = (x, y) => ({ x, y });
  // Repère dont le nord est à deg (0 = nord, sens horaire). at : x à droite, z vers le bas ; polar : angle horaire depuis le nord
  const north = (deg) => {
    const n = { x: Math.sin(deg * D), y: -Math.cos(deg * D) }, r = { x: -n.y, y: n.x };
    const at = (x, z) => ({ x: 100 + x * r.x - z * n.x, y: 100 + x * r.y - z * n.y });
    return { at, polar: (a, q) => at(q * Math.sin(a * D), -q * Math.cos(a * D)) };
  };
  const face = (p, q) => Math.atan2(q.x - p.x, q.y - p.y);
  const C = { x: 100, y: 100 };
  const helpers = (S, t, prefix, n, name = 'Omega', nameId = 7695) => { for (let i = 0; i < n; i++) S.addNpc(t, `${prefix}${i}`, name, nameId, 9020, C, 0); };

  // --- P2 ---
  const synergy = (S, kind, { glitch = 'remote', eyeDeg = 45, northDeg = 90, same = false } = {}) => {
    const err = kind.split('-')[1], E = north(eyeDeg), K = north(northDeg), mid = glitch === 'mid';
    if (err === 'partage') same = true;
    const ROW = [-15.4, -5, 5, 15.4], SHAPE = ['01A3', '01A2', '01A0', '01A1']; // croix, carré, rond, triangle
    const preys = same ? [2, 4] : [2, 5];
    const W = ALL.map((i) => {
      const k = i >> 1, west = i % 2 === 0, row = mid || west ? k : 3 - k;
      const x = (west ? -1 : 1) * (!mid && (row === 1 || row === 2) ? 18.2 : 11.2);
      let west2 = west;
      if (same && err !== 'partage' && k === 2) west2 = !west; // la paire du partage le plus au sud échange
      const a = west2 ? 270 : mid ? 180 : 90, P = (p) => [p.x, p.y];
      const dodge = err === 'clones' && i === 6 ? E.at(-2, 0) : E.at((west ? -1 : 1) * (8 + k * 0.4), k - 1);
      const spot = err === 'distance' && i === 5 ? E.at(9.5, -5) : E.at(x, ROW[row]);
      const jit = (i % 4 - 1.5) * 0.5;
      return [[-6, ...P(E.at(i - 3.5, 4))], [6, ...P(E.at(i - 3.5, 2))], [9, ...P(dodge)], [10.7, ...P(dodge)], [14.5, ...P(spot)], [17.5, ...P(spot)], [21, ...P(K.polar(a, 3 + jit * 0.3))], [24.08, ...P(K.polar(a, 3 + jit * 0.3))], [24.9, ...P(K.polar(a, 16 + jit * 0.3))], [27, ...P(K.polar(a, (mid ? 16 : 18.8) + jit * 0.3))], [31, ...P(K.polar(a, (mid ? 16 : 18.8) + jit * 0.3))]];
    });
    const pos = abs(W, XY);
    S.stage(100, pos, walk(pos));
    const { addNpc, cast, ability, gain, lose, tether, live, heal, icon } = S;
    helpers(S, -8, '400001A', 8);
    cast(-3.7, '400001A0', '7B3E', 'Party Synergy', 3.7);
    ability(0, '400001A0', '7B3E', 'Party Synergy', []);
    const pairs = [[0, 1], [2, 3], [4, 5], [6, 7]];
    pairs.forEach((q, k) => { q.forEach((i) => { icon(3.08, S.pid(i), S.roster[i][0], SHAPE[k]); gain(3.08, mid ? 'D63' : 'D64', mid ? 'Mid Glitch' : 'Remote Glitch', 27, i); }); tether(3.1, ...q, '00DE'); });
    const good = (q, t) => { const g = dst(pos(q[0], t), pos(q[1], t)); return mid ? g >= 20 && g <= 26 : g >= 34; };
    const vuln = (i, t) => { const q = pairs[i >> 1]; return !good(q, t); };
    for (const q of pairs) { let on = false; for (let t = 4.1; t < 30; t += 0.1) { const b = !good(q, t); if (b !== on) { q.forEach((i) => (b ? gain(t, 'D26', 'Vulnerability Up', 9999, i) : lose(t, 'D26', 'Vulnerability Up', i))); on = b; } } }

    // Clones : épée d'Omega-M (cercle), bâton d'Omega-F (croix)
    const m = E.at(0, -10), f = E.at(0, 10);
    addNpc(8.5, '400001B0', 'Omega-M', 7633, 15714, m, face(m, C)); addNpc(8.5, '400001B1', 'Omega-F', 7634, 15713, f, face(f, C));
    cast(9, '400001B0', '7B26', 'Efficient Bladework', 1.2); cast(9, '400001B1', '7B2D', 'Optimized Blizzard III', 1.2);
    ability(10.46, '400001B0', '7B26', 'Efficient Bladework', live(10.46).filter((i) => dst(pos(i, 10.46), m) < 10), 260000);
    ability(10.46, '400001B1', '7B2D', 'Optimized Blizzard III', live(10.46).filter((i) => [0, 90, 180, 270].some((a) => inRect(pos(i, 10.46), f, face(f, C) + a * D, 5))), 260000);
    heal(12);

    // Œil, feux et laser
    const eye = E.at(0, -45);
    addNpc(8.6, '400001C0', 'Optical Unit', 7640, 15716, eye, face(eye, C));
    const before = live(16.8);
    before.forEach((i) => ability(16.86, `400001A${i}`, '7B2F', 'Optimized Fire III', before.filter((j) => dst(pos(i, 16.86), pos(j, 16.86)) < 7), (j) => (vuln(j, 16.76) ? 500000 : 24000)));
    cast(12.2, '400001C0', '7B21', 'Optical Laser', 4.7);
    ability(17.2, '400001C0', '7B21', 'Optical Laser', live(17.2).filter((i) => inRect(pos(i, 17.2), eye, face(eye, C), 8)), 260000);
    preys.filter((i) => live(17.7).includes(i)).forEach((i) => icon(17.75, S.pid(i), S.roster[i][0], '0064'));
    heal(20);
    ability(24.08, '400001A0', '7B2E', 'Discharger', live(24.08), 15000);
    heal(26);
    const ring = [0, 45, 315, 135, 225].map((a) => K.polar(a, 13));
    ring.forEach((p, k) => { addNpc(18.2, `400001D${k}`, 'Omega-M', 7633, 15714, p, face(p, C)); cast(26.4, `400001D${k}`, '7B26', 'Efficient Bladework', 1.9); });
    preys.filter((i) => live(28.3).includes(i)).forEach((i, k) => { const l = live(28.3).filter((j) => dst(pos(j, 28.36), pos(i, 28.36)) < 6); ability(28.36, `400001A${k}`, '7B30', 'Spotlight', l, (j) => (vuln(j, 28.26) ? 520000 : l.length < 4 ? 260000 : 90000)); });
    ring.forEach((p, k) => ability(28.45, `400001D${k}`, '7B26', 'Efficient Bladework', live(28.45).filter((i) => dst(pos(i, 28.45), p) < 10), 260000));
    S.track(35);
    return 35;
  };

  // --- P3 Hello, World ---
  const hello3 = (S, kind, { rot = 0, blueDefam = false } = {}) => {
    const err = kind.split('-')[1];
    const TK = [24.2, 45.2, 66.3, 87.37], NEXT = { def: 'rem', rem: 'stk', stk: 'loc', loc: 'def' }, first = ['def', 'def', 'loc', 'loc', 'stk', 'stk', 'rem', 'rem'];
    const role = (i, k) => { let r = first[i]; while (k-- > 0) r = NEXT[r]; return r; };
    const F = [0, 1, 2, 3].map((k) => north(rot + k * 90));
    const SEAT = { def: [45, 16], loc: [75, 15.2], stk: [153.7, 12.4], rem: [165.5, 11.8] }, AFTER = { def: [45, 13.9], loc: [44, 13.2], stk: [154, 12.5], rem: [137, 12.2] };
    const W = ALL.map((i) => {
      const s = i % 2 ? -1 : 1, l = [[-6, 100 + (i - 3.5) * 1.5, 104], [8, 100 + (i - 3.5) * 1.5, 104]];
      TK.forEach((t, k) => {
        const r = role(i, k), seat = k === 3 && r === 'loc' ? SEAT.rem : SEAT[r], p = (a, q) => { const v = F[k].polar(s * a, q); return [v.x, v.y]; };
        const put = err === 'defamation' && k === 1 && i === 0 ? p(60, 13) : p(...seat); // en série 2, le joueur 0 a le tether bleu
        l.push([t - 6, ...put], [t + 0.4, ...put]);
        const aft = (err === 'rot' || err === 'tard') && k === 0 && i === 2 ? p(100, 12) : p(...AFTER[r]);
        l.push([t + 1.6, ...aft], [t + (err === 'tard' && k === 0 && i === 2 ? 3 : 5), ...aft]);
        if (err === 'tard' && k === 0 && i === 2) l.push([t + 4.6, ...p(...AFTER[r])], [t + 5.6, ...p(...AFTER[r])]);
      });
      return l;
    });
    const pos = abs(W, XY), { cast, ability, gain, lose, tether, live, heal } = S;
    S.stage(250, pos, walk(pos));
    const name = (i) => S.roster[i][0], defC = blueDefam ? 'blue' : 'red', stkC = blueDefam ? 'red' : 'blue';
    const RS = { red: ['DC6', 'Critical Performance Bug'], blue: ['D65', 'Critical Underflow Bug'] }, TS = { red: ['DC8', 'Performance Debugger'], blue: ['D6B', 'Underflow Debugger'] };
    helpers(S, -8, '400002A', 8);
    cast(-4.7, '400002A0', '7B55', 'Hello, World', 4.7);
    ability(0, '400002A0', '7B55', 'Hello, World', ALL, 60000);
    const taken = {}; // instant où le rot a été pris
    const rot2 = {}; // rot porté pour la série en cours
    ALL.forEach((i) => { const r = first[i]; if (r === 'def' || r === 'stk') { rot2[i] = r === 'def' ? defC : stkC; gain(3.04, ...RS[rot2[i]], 27, i); gain(3.04, r === 'def' ? 'DC5' : 'DC4', r === 'def' ? 'Critical Overflow Bug' : 'Critical Synchronization Bug', 21.2, i); } });
    const wipe = (t, ab, nme) => { ability(t, '400002A0', ab, nme, live(t), 999999); S.track(t + 3); return t + 3; };
    for (let k = 0; k < 4; k++) {
      const t = TK[k], who = (r) => ALL.filter((i) => role(i, k) === r);
      heal(t - 5);
      for (const [r, a, b, st, nme] of [['loc', '00C8', '00E0', 'DC9', 'Local Regression'], ['rem', '00C9', '00E1', 'DCA', 'Remote Regression']]) {
        tether(k ? TK[k - 1] + 6.5 : 3.04, ...who(r), a); tether(t - 1.2, ...who(r), b);
        who(r).forEach((i) => gain(t - 1.2, st, nme, 10, i));
      }
      if (k === 3) { who('loc').forEach((i) => lose(t - 1.1, 'DC9', 'Local Regression', i)); [0, 1].forEach(() => ability(t - 1.1, '400002A1', '7B63', 'Patch', live(t - 1.1), 20000)); }
      const up = live(t - 0.1), towers = [[45, defC], [-45, defC], [135, stkC], [-135, stkC]].map(([a, c], j) => ({ id: `400002B${j}`, c, ...F[k].polar(a, 14) }));
      towers.forEach((w) => { S.addNpc(t - 11, w.id, 'Omega', 7695, 9020, w, 0); cast(t - 10, w.id, w.c === 'red' ? '7B5F' : '7B60', 'Latent Performance Defect', 9.7); });
      who('def').filter((i) => up.includes(i)).forEach((i, n) => { const l = up.filter((j) => dst(pos(j, t), pos(i, t)) < 20); ability(t - 0.04, `400002A${2 + n}`, '7B57', 'Critical Overflow Bug', l, (j) => (l.length > (k < 3 ? 2 : 1) && role(j, k) !== 'def' && role(j, k) !== 'loc' ? 260000 : 90000)); });
      who('stk').filter((i) => up.includes(i)).forEach((i, n) => { const l = up.filter((j) => dst(pos(j, t), pos(i, t)) < 5); ability(t - 0.04, `400002A${4 + n}`, '7B56', 'Critical Synchronization Bug', l, 60000); });
      ALL.forEach((i) => { if (['def', 'stk'].includes(role(i, k))) lose(t, role(i, k) === 'def' ? 'DC5' : 'DC4', '', i); });
      let lost = null;
      towers.forEach((w) => {
        const l = live(t).filter((i) => dst(pos(i, t), w) < 6 && rot2[i] === w.c);
        if (l.length) { ability(t, w.id, w.c === 'red' ? '7B5F' : '7B60', 'tower', l, 50000); l.forEach((i) => gain(t + 0.05, ...TS[w.c], 10, i)); } else lost ??= w.c;
      });
      heal(t + 1);
      if (lost) return wipe(t + 0.1, lost === 'red' ? '7B61' : '7B62', 'Latent Performance Defect');
      // Tethers, puis rots : chacun prend celui du porteur qui le touche
      const snap = (at, r, st) => { [0, 1].forEach(() => ability(at, '400002A1', '7B63', 'Patch', live(at), 20000)); who(r).forEach((i) => lose(at, st, '', i)); };
      snap(t + 1.7, 'rem', 'DCA');
      if (k < 3) snap(t + 4.2, 'loc', 'DC9');
      const got = {};
      if (k < 3) for (const i of [...who('loc'), ...who('rem')]) {
        // Pris dès que le porteur est à portée
        const at = [1.6, 2, 5.2].find((x) => Object.keys(rot2).some((j) => live(t + x).includes(+j) && dst(pos(i, t + x), pos(+j, t + x)) < 5));
        const from = at && Object.keys(rot2).map(Number).find((j) => live(t + at).includes(j) && dst(pos(i, t + at), pos(j, t + at)) < 5);
        if (from === undefined) continue;
        got[i] = rot2[from]; taken[i] = t + at; gain(t + at, ...RS[got[i]], 27, i);
        const r = role(i, k + 1); gain(t + 2.1, r === 'def' ? 'DC5' : 'DC4', '', 30, i);
      }
      // Un rot dure 27 s et le debuff de tour 10 s : un rot pris trop tard explose après lui.
      const slow = Object.keys(rot2).find((j) => taken[j] + 27 > t + 10.05);
      Object.keys(rot2).forEach((j) => { if (j === slow) return; const i = +j; lose(t + 5.9, RS[rot2[i]][0], '', i); lose(t + 5.9, TS[rot2[i]][0], '', i); ability(t + 5.9, `400002A${i}`, rot2[i] === 'red' ? '7B5A' : '7B5B', 'rot', live(t + 5.9).includes(i) ? [i] : [], 40000); delete rot2[i]; });
      if (slow) return wipe(t + 10.7, rot2[slow] === 'red' ? '7B5D' : '7B5E', 'Latent Performance Defect');
      Object.assign(rot2, got);
    }
    S.track(101);
    return 101;
  };

  // --- P3 moniteurs ---
  const monitors = (S, kind, { west = false } = {}) => {
    const wrong = kind.endsWith('sens'), sx = west ? -1 : 1;
    const LINE = [4, 0, 5, 1, 6, 2, 7, 3], hold = { 0: 'L', 1: 'R', 7: 'R' }; // ordre nord-sud dans la ligne
    const SEAT = { M: [[-10, -11.2], [10, -8.5], [10, 8.7]], N: [[-1.5, -19], [-17.5, -4.8], [-16.5, 4.8], [-8, 11.7], [-1.2, 19]] };
    const seat = {}, W = []; let m = 0, n = 0;
    LINE.forEach((i, k) => { const s = i in hold ? SEAT.M[m++] : SEAT.N[n++]; seat[i] = { m: i in hold ? m : 0 }; W[i] = [[-6, 100 + (i - 3.5), 104], [3, 100 - sx * 5, 86 + k * 4], [12.8, 100 - sx * 5, 86 + k * 4], [17, 100 + sx * s[0], 100 + s[1]], [30, 100 + sx * s[0], 100 + s[1]]]; });
    const pos = abs(W, XY), step = walk(pos);
    // Côté à couvrir : à l'opposé du boss pour le premier, au nord pour le deuxième, au sud pour le troisième
    const aim = [0, sx > 0 ? -90 : 90, 180, 0];
    const look = (i, t) => { const q = seat[i].m; if (!q || t < 17) return step(i, t); const want = (wrong && q === 1 ? -1 : 1) * aim[q]; return (want + (hold[i] === 'R' ? 90 : -90)) * D; };
    S.stage(360, pos, look);
    helpers(S, -8, '400003A', 8);
    const { cast, ability, gain, live } = S, bossH = 180 * D, R = sx > 0;
    cast(-7.7, '400003A0', '7B64', 'Critical Error', 7.7);
    ability(0, '400003A0', '7B64', 'Critical Error', ALL, 60000);
    S.heal(5);
    Object.entries(hold).forEach(([i, k]) => gain(11.4, k === 'R' ? 'D7C' : 'D7D', 'Oversampled Wave Cannon Loading', 10, +i));
    S.npc['400003A0'].h = bossH;
    cast(11.5, '400003A0', R ? '7B6B' : '7B6C', 'Oversampled Wave Cannon', 9.7);
    const T = 21.6, beams = [{ p: C, h: bossH + (R ? -90 : 90) * D }, ...Object.entries(hold).map(([i, k]) => ({ p: pos(+i, T), h: look(+i, T) + (k === 'R' ? -90 : 90) * D, i: +i }))];
    const count = {}, shots = [];
    beams.forEach((b) => { const f = dirv(b.h); live(T).forEach((i) => { const p = pos(i, T); if (i !== b.i && (p.x - b.p.x) * f.x + (p.y - b.p.y) * f.y > 0) shots.push(i); }); });
    shots.forEach((i, k) => { const l = live(T).filter((j) => dst(pos(j, T), pos(i, T)) < 7); ability(T, `400003A${k % 8}`, '7B6D', 'Oversampled Wave Cannon', l, (j) => (count[j] ? 260000 : 90000)); l.forEach((j) => { count[j] = 1; }); });
    S.track(28);
    return 28;
  };

  // --- P6 : les six blocs à la suite, t compté depuis Cosmo Memory ---
  const p6 = (S, kind, { far = false } = {}) => {
    const [block, err] = kind.split('-');
    const B = { arrow1: 0, cannon1: 47.5, arrow2: 91.4, cannon2: 124.2, meteor: 164.5, magic: 199.8 };
    const spread = (o, i) => [o[0] + (i % 4 - 1.5) * 0.4, o[1] + (i > 3 ? 0.4 : -0.4)];
    // Ordre des joueurs : MT, OT, H1, H2, M1, M2, R1, R2
    const CANNON = [[0, -11], [11, 0], [-11, 0], [0, 11], [-7.8, 7.8], [7.8, 7.8], [-7.8, -7.8], [7.8, -7.8]];
    const S2 = [[-6, -9.7], [6, -9.7], [-6, 7.6], [6, 7.6], [-8.4, 5.5], [8.4, 5.5], [-8.4, -7.5], [8.4, -7.5]], S3 = [[-3, -9.7], [3, -9.7], [-3.2, 9], [3.2, 9], [-9, 4], [9, 4], [-9, -4], [9, -4]];
    const MET = [[-8.5, -8.5], [0, 12], [-12, 0], [12, 0], [-8.5, 8.5], [8.5, 8.5], [0, -12], [8.5, -8.5]];
    const W = ALL.map(() => []), go = (t, f) => ALL.forEach((i) => { const p = f(i); W[i].push([t, 100 + p[0], 100 + p[1]]); });
    const hold = (a, b, f) => { go(a, f); go(b, f); };
    const gale = (i) => (i === 0 ? [0, -6] : i === 1 ? [0, 15] : [(i - 4.5) * 1.6, 3]);
    const charge = (i) => { if (err === 'charge') { if (i === 0) return [0, 12]; if (i === 1) return [0, 8]; if (i === 4) return [0, 4.6]; } return i === 0 ? [0, 4.6] : i === 1 ? [0, 5.4] : [((i % 3) - 1) * 0.5, 10 + i * 0.12]; };
    const dive = (i) => (i === 0 ? [-5, -4.5] : i === 1 ? [5, -4.5] : spread([0, 12], i));
    const corner = (i) => spread([7.5, 7.5], i), mid = (i) => spread([0, 0], i), exaA = (i) => spread([9, 12], i), exaB = (i) => spread([15.5, 1.5], i);
    const dodge = (t) => { hold(t - 0.5, t + 2.1, corner); hold(t + 3.6, t + 6.2, err === 'ligne' ? (i) => (i === 5 ? corner(i) : mid(i)) : mid); };
    hold(-8, 0.5, (i) => spread([0, 6], i)); hold(3.5, 8.5, gale); dodge(14.4); hold(22, 24.6, corner); hold(26, 28.6, mid); hold(30.8, 32, dive); hold(37, 42.6, gale);
    let T = B.cannon1; hold(T + 4, T + 9.2, exaA); hold(T + 11, T + 16, exaB); hold(T + 19, T + 23.6, (i) => CANNON[i]); hold(T + 26, T + 30, charge); hold(T + 33, T + 38, gale);
    T = B.arrow2; dodge(T); hold(T + 7.7, T + 10.2, (i) => S2[i]); hold(T + 11, T + 11.4, (i) => S3[i]); hold(T + 12, T + 12.2, (i) => S3[i].map((v) => v * 0.45)); hold(T + 12.9, T + 13.6, (i) => S3[i]); hold(T + 16.5, T + 20, charge); hold(T + 23.5, T + 27.8, gale);
    T = B.cannon2; hold(T + 4, T + 9.2, exaA); hold(T + 11, T + 16, exaB); hold(T + 19, T + 22, dive); hold(T + 27, T + 32.2, gale);
    T = B.meteor; hold(T - 0.5, T + 1.5, mid); hold(T + 3.6, T + 12.6, (i) => (err === 'spread' && i === 4 ? [-10.5, 4] : MET[i])); hold(T + 20, T + 24, (i) => [[-16.5, 9], [16.5, 9], [0, -18.5]][i] || spread([0, 0], i)); hold(T + 30, T + 100, (i) => spread([0, 6], i));
    const pos = abs(W, XY), step = walk(pos);
    S.stage(700, pos, (i, t) => step(i, t));
    helpers(S, -8, '400006A', 8, 'Alpha Omega', 7636);
    const { cast, ability, gain, live, icon, heal } = S, boss = '400006A0';
    const near = (t, p, r) => live(t).filter((i) => dst(pos(i, t), p) < r);
    const byDist = (t) => live(t).sort((a, b) => dst(pos(a, t), C) - dst(pos(b, t), C));
    const from = (id, p, h) => Object.assign(S.npc[id], { x: p.x, y: p.y, h });
    const xy = (x, y) => ({ x: 100 + x, y: 100 + y });
    const LB = { first: ['C4', 'Last Bastion'], second: ['360', 'Dark Force'] };
    const lb = (t, st) => live(t).forEach((i) => gain(t, ...st, 8, i));
    const stop = (t) => { S.track(t); return t; };

    const gales = (...ts) => ts.forEach((t) => { [0, byDist(t).at(-1)].filter((i) => live(t).includes(i)).forEach((i, k) => ability(t, `400006A${k}`, '7DDF', 'Flash Gale', near(t, pos(i, t), 5), 60000)); heal(t + 1); });
    const arrows = (t0) => {
      cast(t0 - 5.7, boss, '7BA2', 'Cosmo Arrow', 5.7); ability(t0, boss, '7BA2', 'Cosmo Arrow', []);
      // Deux lignes par axe : celles du centre vont vers le bord, celles du bord traversent.
      const step = [[2, '7BA3', [0]], [4, '7BA3', [-15, 15]], [4.1, '7BA4', [-7.5, 7.5]], [6.1, '7BA4', [-7.5, 7.5, -12.5, 12.5]], [8.1, '7BA4', [-2.5, 2.5, -17.5, 17.5]], [10.1, '7BA4', [-2.5, 2.5]], [12.1, '7BA4', [-7.5, 7.5]], [14.1, '7BA4', [-12.5, 12.5]]];
      let n = 0;
      for (const [dt, ab, offs] of step) for (const o of offs) for (const [p, h] of [[xy(-20, o), 90 * D], [xy(o, -20), 0]]) {
        const id = `400006A${1 + (n++ % 7)}`, t = t0 + dt; from(id, p, h);
        ability(t, id, ab, 'Cosmo Arrow', live(t).filter((i) => inRect(pos(i, t), p, h, ab === '7BA3' ? 5 : 2.5)), 260000);
      }
      ALL.forEach((i) => i && from(`400006A${i}`, C, 0));
    };
    const diveAt = (t) => {
      cast(t - 8, boss, '7BA6', 'Cosmo Dive', 5.5); const l = byDist(t);
      l.slice(0, 2).forEach((i, k) => ability(t, `400006A${1 + k}`, '7BA7', 'Cosmo Dive', near(t, pos(i, t), 8), 100000));
      ability(t, '400006A3', '7BA8', 'Cosmo Dive', near(t, pos(l.at(-1), t), 6), 45000); heal(t + 1.5);
    };
    const flares = (t0) => {
      cast(t0 - 4.7, boss, '7BAC', 'Unlimited Wave Cannon', 4.7); ability(t0, boss, '7BAC', 'Unlimited Wave Cannon', []);
      [90, 45, 0, -45].forEach((a, k) => { const v = { x: Math.sin(a * D), y: -Math.cos(a * D) }; for (let n = 0; n < 7; n++) { const t = t0 + 7 + k + (n ? 0.1 + n : 0), p = xy(v.x * (24 - 8 * n), v.y * (24 - 8 * n)), id = `400006A${1 + k}`; from(id, p, Math.atan2(-v.x, -v.y)); ability(t, id, n ? '7BAE' : '7BAD', 'Unlimited Wave Cannon', near(t, p, 8), 260000); } });
      for (let k = 0; k < 5; k++) live(t0 + 8 + 2 * k).slice(0, 4).forEach((i) => { const t = t0 + 8 + 2 * k, q = pos(i, t), p = xy(100 - q.x, 100 - q.y); from(`400006A${5 + (i % 3)}`, p, 0); ability(t, `400006A${5 + (i % 3)}`, '7BAF', 'Wave Cannon', near(t, p, 6), 260000); });
      ALL.forEach((i) => i && from(`400006A${i}`, C, 0));
    };
    const cannon = (t1, tc) => {
      [[0, 1, 2, 3], [4, 5, 6, 7]].forEach((g, w) => g.forEach((i, k) => { const t = t1 + 2 * w; if (live(t).includes(i)) ability(t, `400006A${1 + k}`, '7BAB', 'Wave Cannon', live(t).filter((j) => inRect(pos(j, t), C, face(C, pos(i, t)), 4)), 45000); }));
      heal(t1 + 3);
      const l = live(tc).filter((i) => inRect(pos(i, tc), C, 0, 4)).sort((a, b) => dst(pos(a, tc), C) - dst(pos(b, tc), C));
      ability(tc, boss, '7BAA', 'Wave Cannon', l, (i) => (i !== l[0] ? 40000 : i < 2 ? 200000 : 400000)); heal(tc + 1);
    };

    lb(-2.1, LB.first); cast(-5.7, boss, '7BA1', 'Cosmo Memory', 5.7); ability(0, boss, '7BA1', 'Cosmo Memory', ALL, 90000); heal(1.5);
    gales(4.97, 8.1); arrows(14.4); diveAt(31.6); gales(39.1, 42.2);
    if (block === 'arrow1') return stop(46);
    T = B.cannon1; flares(T); cannon(T + 21.2, T + 29.5); if (block === 'cannon1') return stop(T + 34); gales(T + 34.4, T + 37.6);
    T = B.arrow2; arrows(T); cannon(T + 11.2, T + 19.5); gales(T + 24.4, T + 27.5);
    T = B.cannon2; flares(T); diveAt(T + 21.15); gales(T + 28.7, T + 31.9);
    T = B.meteor; cast(T - 4.7, boss, '7BB0', 'Cosmo Meteor', 4.7); ability(T, boss, '7BB0', 'Cosmo Meteor', []);
    for (let k = 1; k < 4; k++) ability(T + 4, `400006A${k}`, '7BB2', 'Cosmo Meteor', near(T + 4, C, 10), 260000);
    for (const [dt, g] of [[5.2, [0, 1, 2, 3]], [6.2, [4, 5, 6, 7]], [11.2, [0, 1, 2, 3]], [12.2, [4, 5, 6, 7]]]) { const n = {}; g.filter((i) => live(T + dt).includes(i)).forEach((i, k) => { const l = near(T + dt, pos(i, T + dt), 5); ability(T + dt, `400006A${1 + k}`, '7FBB', 'Cosmo Meteor', l, l.length > 1 ? 260000 : 80000); }); heal(T + dt + 0.5); }
    [0, 60, 120, 180, 240, 300].forEach((a, k) => S.addNpc(T + 6.5, `400006C${k}`, 'Cosmo Comet', 7642, 15727, xy(13 * Math.cos(a * D), 13 * Math.sin(a * D)), 0));
    [0, 1, 2, 3, 4, 5].forEach((k) => S.raw(T + 10 + k * 0.6, '25', `400006C${k}`, 'Cosmo Comet', S.pid(4), S.roster[4][0]));
    if (block === 'meteor') { ability(T + 15.5, boss, '7BB5', 'Cosmo Comet', []); return stop(T + 17); }
    [0, 1, 2].forEach((i) => icon(T + 15.1, S.pid(i), S.roster[i][0], '015A'));
    [0, 1, 2].forEach((i) => ability(T + 23.2, `400006A${1 + i}`, '7BB4', 'Cosmo Meteor', live(T + 23.2), 30000));
    ability(T + 23.2, '400006A4', '7BB3', 'Cosmo Meteor', near(T + 23.2, C, 6), 50000); heal(T + 25);
    T = B.magic; lb(T - 2.1, LB.first); cast(T - 4.7, boss, '7BB6', 'Magic Number', 4.7);
    ability(T, boss, '7BB6', 'Magic Number', ALL, (i) => (i ? 90000 : 999999)); heal(T + 2);
    if (err !== 'lb') lb(T + 14, LB.second);
    cast(T + 11.4, boss, '7BB6', 'Magic Number', 4.7); ability(T + 16.15, boss, '7BB6', 'Magic Number', live(T + 16), err === 'lb' ? 999999 : 90000);
    return stop(T + (err === 'lb' ? 20 : 45));
  };

  Object.assign(TOP.DEMOS, { synergy, hello3, monitors, arrow1: p6, cannon1: p6, meteor: p6, magic: p6 });
  TOP.SCENARIOS = {
    'synergy-propre': 'P2 Party Synergy propre',
    'synergy-clones': 'P2 : touché par un clone',
    'synergy-distance': 'P2 : tether trop court',
    'synergy-partage': 'P2 : échange de partage oublié',
    'hello3-propre': 'P3 Hello, World propre',
    'hello3-rot': 'P3 : rot non récupéré',
    'hello3-tard': 'P3 : rot récupéré trop tard',
    'hello3-defamation': 'P3 : trop près de la Defamation',
    'monitors-propre': 'P3 Moniteurs propres',
    'monitors-sens': 'P3 : moniteur à l’envers',
    ...TOP.SCENARIOS,
    'magic-propre': 'P6 complète et propre',
    'arrow1-ligne': 'P6 : touché par Cosmo Arrow',
    'cannon1-charge': 'P6 : pas de tank devant la charge',
    'meteor-spread': 'P6 : spreads trop proches',
    'magic-lb': 'P6 : limit break oublié sur Magic Number 2',
  };
})();
