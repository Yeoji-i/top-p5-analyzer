// P4 Wave Cannon : trois fois un laser par joueur, son écho au même endroit, puis deux partages en ligne, avec les anneaux de Wave Repeater.
(() => {
  const { A, C } = TOP;
  const { dist, dir, ang, sub, norm, D } = TOP.geo;
  const HALF = 3, SETS = [[0.6, 5.4, 5.6], [10.8, 15.6, 15.8], [21, 25.8, 25.9]];
  const RINGS = [[A.RING4_1, 0, 6], [A.RING4_2, 6, 12], [A.RING4_3, 12, 18], [A.RING4_4, 18, 24]];
  const deg = (h) => norm(h) / D;

  const analyze = (pull) => {
    const x = TOP.context(pull, 'wave4'), { d, P, ids, at, alive, hitsOf, inWin, uniq, nm, reached, add, na, roster, settle, finish } = x, zones = [];
    for (const id of ids) Object.assign(P[id], { aim: [], side: [], extra: 0 });
    roster(-2);
    const died = (l, t) => l.some((id) => d.deaths.some((e) => e.id === id && e.t > t - 0.2 && e.t < t + 2.9));
    const to = (id, t) => { const p = at(id, t); return p ? ang(sub(p, C)) : null; };

    const sets = SETS.map(([a, b, c], k) => {
      const first = hitsOf([A.PROTEAN4], a - 1.5, a + 1.5), echo = hitsOf([A.ECHO4], b - 1.5, b + 1.5), share = hitsOf([A.STACK4], c - 1.5, c + 1.5);
      const Q = { k, t1: first[0]?.t ?? a, t2: echo[0]?.t ?? b, t3: share[0]?.t ?? c, aims: {}, targets: uniq(d.hits.filter((h) => h.ab === A.TARGET4 && inWin(h, c - 9.5, c - 6) && P[h.tgt]).map((h) => h.tgt)) };
      // Un laser part vers chaque joueur en vie.
      const up = ids.filter((id) => alive(id, Q.t1 - 0.3));
      if (!first.length) na(`protean${k}`, a, `Lasers ${k + 1}`);
      else {
        const n = {}; first.forEach((h) => { n[h.tgt] = (n[h.tgt] || 0) + 1; });
        for (const id of up) { const h = to(id, Q.t1); if (h !== null) { Q.aims[id] = h; P[id].aim[k] = h; } }
        const twice = up.filter((id) => n[id] > 1), parts = twice.map((id) => {
          const by = Object.keys(Q.aims).filter((o) => o !== id && TOP.depth.ray(C, Q.aims[o], HALF)(at(id, Q.t1)) > -0.6);
          return `{${id}} touché ${n[id]} fois${by.length ? ` (laser de ${nm(by)})` : ''}`;
        });
        if (up.length < 8) parts.push(`${up.length} joueur${up.length > 1 ? 's' : ''} en vie sur 8`);
        add(`protean${k}`, Q.t1, `Lasers ${k + 1}`, twice.length && died(twice, Q.t1) ? 'fail' : parts.length ? 'warn' : 'ok', parts.length ? `${parts.join(' ; ')}.` : 'Un laser par joueur.', twice);
      }
      const hit = uniq(echo.map((h) => h.tgt));
      if (hit.length) add(`echo${k}`, Q.t2, `Échos ${k + 1}`, died(hit, Q.t2) ? 'fail' : 'warn', `${nm(hit)} encore sur la ligne d’un laser précédent.`, hit);
      else if (reached(Q.t2 + 0.2)) add(`echo${k}`, Q.t2, `Échos ${k + 1}`, 'ok', 'Tout le monde a quitté les lignes.'); else na(`echo${k}`, Q.t2, `Échos ${k + 1}`);

      const groups = new Map(); share.forEach((h) => { if (!groups.has(h.id)) groups.set(h.id, []); if (!groups.get(h.id).includes(h.tgt)) groups.get(h.id).push(h.tgt); });
      Q.shares = [...groups.values()].map((l) => { const c0 = l.find((id) => Q.targets.includes(id)) ?? l[0]; return { c: c0, hit: l, h: to(c0, Q.t3) ?? 0 }; });
      if (!share.length) na(`share${k}`, c, `Partages ${k + 1}`);
      else {
        const alive3 = ids.filter((id) => alive(id, Q.t3 - 0.3)), n = {}, parts = [], bad = [];
        Q.shares.forEach((q) => q.hit.forEach((id) => { n[id] = (n[id] || 0) + 1; }));
        const twice = alive3.filter((id) => n[id] > 1), none = alive3.filter((id) => !n[id]);
        if (twice.length) { parts.push(`${nm(twice)} dans les deux partages`); bad.push(...twice); }
        if (none.length) { parts.push(`${nm(none)} dans aucun partage`); bad.push(...none); }
        const size = Q.shares.map((q) => q.hit.length).sort();
        if (size.length < 2 || size[0] !== 4 || size[1] !== 4) parts.push(`${size.length === 2 ? `${size[1]} joueur${size[1] > 1 ? 's' : ''} d’un côté, ${size[0]} de l’autre` : `${size[0]} joueur${size[0] > 1 ? 's' : ''} dans un seul partage`}, il en faut 4 et 4`);
        if (Q.targets.length === 2 && Q.shares.some((q) => q.hit.filter((id) => Q.targets.includes(id)).length > 1)) { parts.push(`${nm(Q.targets)}, les deux cibles, du même côté`); bad.push(...Q.targets); }
        add(`share${k}`, Q.t3, `Partages ${k + 1}`, parts.length && died(ids, Q.t3) ? 'fail' : parts.length ? 'warn' : 'ok', parts.length ? `${parts.join(' ; ')}.` : 'Quatre joueurs dans chaque partage.', uniq(bad));
        // Côté : positif à l'est
        for (const q of Q.shares) q.hit.forEach((id) => { P[id].side[k] = Math.sin(q.h) > 0 ? 'est' : 'ouest'; });
        zones.push({ t: Q.t3, depth: TOP.depth.any(Q.shares.map((q) => TOP.depth.ray(C, q.h, HALF))), hit: new Set(share.map((h) => h.tgt)) });
      }
      const lines = Object.values(Q.aims);
      if (lines.length && reached(Q.t2)) zones.push({ t: Q.t2, depth: TOP.depth.any(lines.map((h) => TOP.depth.ray(C, h, HALF))), hit: new Set(hit) });
      return Q;
    });

    const rings = [[8, 10.1, 12.2, 14.2], [25.5, 27.6, 29.6, 31.7]].map((l) => l.map((t, i) => ({ t: d.hits.find((h) => h.ab === RINGS[i][0] && inWin(h, t - 1, t + 1))?.t ?? t, r0: RINGS[i][1], r1: RINGS[i][2], ab: RINGS[i][0] })));
    rings.forEach((l, k) => {
      const w = l.flatMap((q) => hitsOf([q.ab], q.t - 0.6, q.t + 0.6)), who = uniq(w.map((h) => h.tgt)), title = `Anneaux ${k + 1}`;
      if (who.length) add(`ring${k}`, w[0].t, title, w.some((h) => died([h.tgt], h.t)) ? 'fail' : 'warn', `${nm(who)} touché${who.length > 1 ? 's' : ''} par Wave Repeater.`, who);
      else if (reached(l[3].t)) add(`ring${k}`, l[3].t, title, 'ok', 'Personne touché.'); else na(`ring${k}`, l[3].t, title);
      for (const q of l) zones.push({ t: q.t, depth: (p) => Math.min(dist(p, C) - q.r0, q.r1 - dist(p, C)), hit: new Set(hitsOf([q.ab], q.t - 0.6, q.t + 0.6).map((h) => h.tgt)) });
    });
    const lost = d.hits.find((h) => h.ab === A.BLUE_FAIL && inWin(h, 30, 46)), won = d.hits.find((h) => h.ab === A.BLUE_OK && inWin(h, 30, 46));
    if (lost) add('blue', lost.t, 'Blue Screen', 'fail', 'Omega avait encore trop de PV à la fin du cast : il manquait des dégâts.');
    else if (won) add('blue', won.t, 'Blue Screen', 'ok', 'Omega avait perdu assez de PV avant la fin du cast.'); else na('blue', 41.8, 'Blue Screen');
    settle(zones);

    // Places LPDU : lasers en éventail de part et d'autre, partages au sud. Chacun est rangé du nord au sud de son côté.
    for (const Q of sets) {
      Q.seat1 = {}; Q.seat3 = {};
      const l = Object.keys(Q.aims);
      for (const s of [1, -1]) l.filter((id) => Math.sign(Math.sin(Q.aims[id])) === s).sort((a, b) => Math.abs(deg(Q.aims[b])) - Math.abs(deg(Q.aims[a]))).slice(0, 4).forEach((id, i) => { const h = s * FAN[i] * D; Q.seat1[id] = { x: C.x + 14 * Math.sin(h), y: C.y + 14 * Math.cos(h) }; });
      for (const q of Q.shares) for (const id of q.hit) { const h = (Math.sin(q.h) > 0 ? 1 : -1) * SOUTH * D; Q.seat3[id] ??= { x: C.x + 14 * Math.sin(h), y: C.y + 14 * Math.cos(h) }; }
    }
    const far = (Q, t, seat) => (reached(t) && x.checks.every((c) => c.status !== 'fail' || c.t > t) ? Object.keys(seat).filter((id) => alive(id, t - 0.3)).map((id) => dist(at(id, t) || seat[id], seat[id])) : []);
    const e = sets.flatMap((Q) => [...far(Q, Q.t1, Q.seat1), ...far(Q, Q.t3, Q.seat3)]).sort((a, b) => a - b);
    return { ...x, sets, rings, other: e.length > 3 && e[e.length >> 1] > 5.5, ...finish(41.8) };
  };
  const FAN = [116, 90, 67, 45], SOUTH = 19; // degrés depuis le sud
  const compass = (h) => ['S', 'SE', 'E', 'NE', 'N', 'NO', 'O', 'SO'][Math.round((deg(h) + 360) / 45) % 8];

  Object.assign(TOP.MECHS.wave4, {
    analyze,
    expected: (r, id, t) => {
      if (r.other) return null;
      for (const Q of r.sets) { if (t > Q.t1 - 3 && t < Q.t1 + 0.4) return Q.seat1[id] || null; if (t > Q.t1 + 0.8 && t < Q.t3 + 0.3) return Q.seat3[id] || null; }
      return null;
    },
    under: (r, t, { g, s, pt, ray }) => {
      for (const Q of r.sets) {
        if (t > Q.t1 - 2.5 && t < Q.t1 + 0.3) for (const id of Object.keys(Q.aims)) { const p = r.at(id, t); if (p) ray(C, t > Q.t1 - 0.2 ? Q.aims[id] : ang(sub(p, C)), HALF, 45, `rgba(100,173,255,${t > Q.t1 - 0.2 ? 0.4 : 0.12})`); }
        else if (t >= Q.t1 + 0.3 && t < Q.t2 + 0.3) for (const h of Object.values(Q.aims)) ray(C, h, HALF, 45, `rgba(255,107,98,${t > Q.t2 - 0.4 ? 0.42 : 0.16})`);
        if (t > Q.t1 + 0.3 && t < Q.t3 + 0.4) for (const q of Q.shares) { const p = r.at(q.c, Math.min(t, Q.t3)); if (p) ray(C, t > Q.t3 - 0.3 ? q.h : ang(sub(p, C)), HALF, 45, `rgba(87,207,140,${t > Q.t3 - 0.3 ? 0.42 : 0.14})`); }
      }
      for (const l of r.rings) for (const [i, q] of l.entries()) {
        const from = i ? l[i - 1].t : q.t - 4.7;
        if (t < from || t > q.t + 0.25) continue;
        const [x, y] = pt(C); g.beginPath(); g.arc(x, y, q.r1 * s, 0, 2 * Math.PI); if (q.r0) { g.moveTo(x + q.r0 * s, y); g.arc(x, y, q.r0 * s, 0, 2 * Math.PI); }
        g.fillStyle = `rgba(255,181,71,${t > q.t - 0.3 ? 0.4 : 0.15})`; g.fill('evenodd');
      }
    },
    over: (r, t, { circle, COL }) => circle(C, 1.4, 'rgba(255,107,98,.35)', COL.danger, 1.5),
    north: null, pairLine: () => null,
    color: (r, p, t) => (r.sets.some((Q) => t > Q.t3 - 8 && t < Q.t3 + 0.4 && Q.targets.includes(p.id)) ? 'green' : 'none'),
    tags: (r, p, t) => [r.sets.some((Q) => t > Q.t3 - 8 && t < Q.t3 + 0.4 && Q.targets.includes(p.id)) && 'Partage'],
    badge: () => null,
    sort: (p) => `${p.side[0] || 'z'} ${200 - Math.abs(deg(p.aim[0] ?? 0)).toFixed(0)}`,
    columns: [0, 1, 2].flatMap((k) => [[`Laser ${k + 1}`, (p) => (p.aim[k] === undefined ? '–' : compass(p.aim[k]))], [`Partage ${k + 1}`, (p, r) => (p.side[k] ? `${p.side[k]}${r.sets[k].targets.includes(p.id) ? ' (cible)' : ''}` : '–')]]),
    note: 'Laser : direction visée depuis le centre. Partage : côté pris, avec les deux joueurs marqués.',
  });
})();
