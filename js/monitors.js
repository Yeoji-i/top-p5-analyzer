// P3 Oversampled Wave Cannon : la ligne, trois porteurs de moniteur, celui du boss, un tir par joueur.
(() => {
  const { A, S, C } = TOP;
  const { dist, dir, dot, sub, D } = TOP.geo;

  const HIT = '7B6D';
  // Places LPDU, boss-moniteur à l'est (x et y depuis le centre, nord en haut). M : porteurs, N : sans moniteur, dans l'ordre nord-sud de la ligne.
  const SEAT = { M1: [-10, -11.2], M2: [10, -8.5], M3: [10, 8.7], N1: [-1.5, -19], N2: [-17.5, -4.8], N3: [-16.5, 4.8], N4: [-8, 11.7], N5: [-1.2, 19] };
  const side = (h, k) => h + (k === 'R' ? -90 : 90) * D;
  const covers = (m, p) => dot(sub(p, m), dir(m.h)) > 0;

  const place = (seat, sx) => { const s = SEAT[seat]; return s ? { x: C.x + s[0] * sx, y: C.y + s[1] } : null; };

  const analyze = (pull) => {
    const x0 = TOP.context(pull, 'monitors');
    const { d, P, ids, at, alive, hitsOf, inWin, uniq, nm, reached, add, na, roster, follows, finish } = x0;
    for (const id of ids) Object.assign(P[id], { monitor: null, seat: null, count: null });
    roster();
    for (const g of d.gains) if (P[g.id] && (g.st === S.MON_R || g.st === S.MON_L) && inWin(g, 4, 18)) { P[g.id].monitor = g.st === S.MON_R ? 'R' : 'L'; P[g.id].tMon ??= g.t; }
    const cast = d.casts.find((c) => c.ab === A.MON3_R || c.ab === A.MON3_L);
    const boss = cast ? { x: cast.x, y: cast.y, h: side(cast.h2 ?? cast.h, cast.ab === A.MON3_R ? 'R' : 'L'), t: cast.t } : null;
    const holders = ids.filter((id) => P[id].monitor), sx = boss ? Math.sign(dir(boss.h).x) || 1 : 0;
    const hits = hitsOf([HIT], 15, 28), t = hits[0]?.t ?? 21.6;

    // Rang nord-sud dans la ligne, une seconde après l'apparition des moniteurs
    if (boss && holders.length === 3 && reached(boss.t + 1)) {
      const z = (id) => at(id, boss.t + 1)?.y ?? 0;
      for (const [k, l] of [['M', holders], ['N', ids.filter((id) => !P[id].monitor)]]) [...l].sort((a, b) => z(a) - z(b)).forEach((id, i) => { if (alive(id, boss.t)) P[id].seat = `${k}${i + 1}`; });
    }
    // Moniteurs au moment du tir
    const beams = (when) => [...(boss ? [{ ...boss, id: null }] : []), ...holders.filter((id) => alive(id, when - 0.3)).map((id) => { const q = at(id, when); return q && Number.isFinite(q.h) ? { id, x: q.x, y: q.y, h: side(q.h, P[id].monitor) } : null; }).filter(Boolean)];

    if (hits.length) {
      const B = beams(t), up = ids.filter((id) => alive(id, t - 0.3)), n = {};
      hits.forEach((h) => { n[h.tgt] = (n[h.tgt] || 0) + 1; });
      up.forEach((id) => { P[id].count = n[id] || 0; });
      const twice = up.filter((id) => n[id] > 1), miss = up.filter((id) => !n[id]);
      const name = (b) => (b.id ? `celui de {${b.id}}` : 'celui du boss');
      const why = twice.map((id) => {
        const p = at(id, t), by = B.filter((b) => b.id !== id && covers(b, p));
        const near = up.filter((x) => x !== id).map((x) => ({ x, e: dist(at(x, t), p) })).sort((a, b) => a.e - b.e)[0];
        const say = by.length > 1 ? `couvert par deux moniteurs, ${by.map(name).join(' et ')}` : near && near.e < 7.3 ? `à ${near.e.toFixed(1)} y de {${near.x}}, il en faut plus de 7` : '';
        return `{${id}} touché ${n[id]} fois${say ? ` (${say})` : ''}`;
      });
      const parts = [...why, ...(miss.length ? [`${nm(miss)} couvert${miss.length > 1 ? 's' : ''} par aucun moniteur`] : [])];
      if (up.length < 8) parts.push(`${up.length} joueur${up.length > 1 ? 's' : ''} en vie sur 8`);
      const died = twice.some((id) => d.deaths.some((x) => x.id === id && x.t > t - 0.2 && x.t < t + 2.5));
      add('monitors', t, 'Moniteurs', died ? 'fail' : parts.length ? 'warn' : 'ok', parts.length ? `${parts.join(' ; ')}.` : 'Un tir par joueur, deux joueurs par moniteur.', [...twice, ...miss]);
      // Un moniteur doit couvrir exactement deux joueurs. Donné à titre d'explication, seulement si le tir a raté.
      const odd = B.map((b) => ({ b, l: up.filter((id) => id !== b.id && covers(b, at(id, t))) })).filter((q) => q.l.length !== 2);
      if (parts.length && odd.length) add('cover', t + 0.01, 'Orientation', 'warn', `Chaque moniteur doit couvrir deux joueurs : ${odd.map(({ b, l }) => `${name(b)} en couvre ${l.length}${l.length ? ` (${nm(l)})` : ''}`).join(' ; ')}.`, odd.map((q) => q.b.id).filter(Boolean));
    } else na('monitors', 21.6, 'Moniteurs');
    const other = !!boss && !follows(t, (id) => place(P[id].seat, sx));
    return { ...x0, boss, other, holders, sx, beams, tHit: t, ...finish(22.5) };
  };

  const expected = (r, id, t) => {
    return r.boss && !r.other && t > r.boss.t + 1.5 && t < r.tHit + 1 ? place(r.P[id].seat, r.sx) : null;
  };

  const under = (r, t, { hot, ray, circle }) => {
    if (!r.boss || !hot(r.boss.t, r.tHit + 0.6)) return;
    const live = t > r.tHit - 0.4;
    // Demi-plan couvert : une bande de 60 y de part et d'autre
    for (const b of r.beams(Math.min(t, r.tHit))) ray(b, b.h, 60, 60, b.id ? `rgba(255,181,71,${live ? 0.2 : 0.07})` : `rgba(255,107,98,${live ? 0.22 : 0.1})`);
    if (live) for (const id of r.ids) { const q = r.alive(id, t) && r.at(id, r.tHit); if (q) circle(q, 7, 'rgba(255,255,255,.08)', 'rgba(255,255,255,.35)', 1); }
  };
  const over = (r, t, { g, s, pt, hot, COL }) => {
    if (!r.boss || !hot(r.boss.t, r.tHit + 0.6)) return;
    for (const b of r.beams(Math.min(t, r.tHit))) {
      const v = dir(b.h), a = pt(b), e = pt({ x: b.x + v.x * 3.2, y: b.y + v.y * 3.2 });
      g.beginPath(); g.moveTo(...a); g.lineTo(...e); g.lineWidth = Math.max(3, 0.35 * s); g.strokeStyle = b.id ? COL.amber : COL.danger; g.stroke();
    }
  };

  const SIDE = { R: 'droite', L: 'gauche' };
  Object.assign(TOP.MECHS.monitors, {
    analyze, expected, under, over,
    north: null,
    pairLine: () => null,
    color: (r, p, t) => (p.monitor && t >= p.tMon ? 'amber' : 'none'),
    tags: (r, p, t) => [p.monitor && t >= p.tMon && t < r.tHit + 0.6 && `Moniteur ${p.monitor === 'R' ? 'D' : 'G'}`],
    badge: () => null,
    sort: (p) => p.seat || 'Z',
    columns: [
      ['Moniteur', (p) => SIDE[p.monitor] || '–'],
      ['Rang', (p) => (p.seat ? `${p.seat[0] === 'M' ? 'moniteur' : 'sans'} ${p.seat[1]}` : '–')],
      ['Tirs reçus', (p) => (p.count === null ? '–' : String(p.count))],
    ],
    note: 'Rang : ordre nord-sud dans la ligne quand les moniteurs apparaissent, porteurs et autres comptés à part.',
  });
})();
