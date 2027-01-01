// P1 : Program Loop (tours et liens par numéro) et Pantokrator (missiles, partages en ligne, lance-flammes, tankbusters).
(() => {
  const { A, S, C } = TOP;
  const { dist, dir, ang, sub, norm, D } = TOP.geo;

  const NUM = { BBC: 1, BBD: 2, BBE: 3, D7B: 4 };
  // Le numéro n agit en série n, puis de nouveau deux séries plus loin.
  const later = (k) => (k + 2) % 4 + 1;
  const readNumbers = ({ d, P, inWin }) => { for (const g of d.gains) if (P[g.id] && NUM[g.st] && inWin(g, -1, 6)) P[g.id].num = NUM[g.st]; };
  // Coups d'une même action, un groupe par lanceur (chaque lanceur = une zone).
  const byCaster = (hits) => { const m = new Map(); for (const h of hits) { if (!m.has(h.id)) m.set(h.id, []); m.get(h.id).push(h); } return [...m.values()]; };
  const n = (p) => (p.num ? ` (n° ${p.num})` : '');
  const plural = (l, one, many) => (l.length > 1 ? many : one);

  // Outils communs aux deux mécaniques
  const kit = (x) => {
    const { d, P, ids, alive, uniq } = x;
    const who = (l) => uniq(l).map((id) => `{${id}}${n(P[id])}`).join(', ');
    const died = (l, t) => l.some((id) => d.deaths.some((e) => e.id === id && e.t > t - 0.2 && e.t < t + 2.6));
    const num = (k) => ids.filter((id) => P[id].num === k);
    const down = (l, t) => l.filter((id) => !alive(id, t - 0.3));
    // Celui que vise la zone parmi les joueurs touchés : le numéro attendu, sinon le plus au centre.
    const centre = (l, due, t) => l.find((id) => due.includes(id)) ?? [...l].sort((a, b) => l.reduce((s, q) => s + dist(x.at(a, t), x.at(q, t)) - dist(x.at(b, t), x.at(q, t)), 0))[0];
    return { who, died, num, down, centre };
  };

  // --- Program Loop ---
  const TK = [14.2, 23.2, 32.2, 41.2], BLAST = 15;
  // Une tour est toujours à l'un de ces huit endroits, deux par point cardinal.
  const SPOTS = [[103, 88], [97, 88], [112, 103], [112, 97], [97, 112], [103, 112], [88, 97], [88, 103]].map(([x, y], i) => ({ x, y, side: i >> 1 }));
  const nearest = (l, p) => l.reduce((m, q) => (!m || dist(q, p) < dist(m, p) ? q : m), null);
  const EDGE = 16.5; // place d'un porteur de lien : bord d'un côté sans tour
  const edge = (side) => ({ x: C.x + [0, 1, 0, -1][side] * EDGE, y: C.y + [-1, 0, 1, 0][side] * EDGE });

  const loop = (pull) => {
    const x = TOP.context(pull, 'loop'), { d, P, ids, at, alive, base, hitsOf, inWin, uniq, reached, add, na, roster, settle, finish, has } = x;
    for (const id of ids) Object.assign(P[id], { num: null, tower: [], tether: [] });
    roster(); readNumbers(x);
    const { who, died, num, down, centre } = kit(x), zones = [];
    const boss = d.casts.find((c) => c.ab === A.LOOP) || d.hits.find((h) => h.ab === A.LOOP);
    const B = boss && dist(boss, C) < 6 ? { x: boss.x, y: boss.y } : C;

    const rounds = TK.map((ref, k) => {
      const soak = hitsOf([A.TOWER1], ref - 1.5, ref + 1.5), blast = hitsOf([A.LOOP_BLAST], ref - 1.5, ref + 1.5);
      const lost = d.hits.find((h) => h.ab === A.TOWER_WIPE && inWin(h, ref - 1.5, ref + 2.5));
      const t = soak[0]?.t ?? blast[0]?.t ?? lost?.t ?? ref, R = { k, t, lost: !!lost, seat: {}, due: num(k + 1), due2: num(later(k)) };
      // Tours : leur apparition dans un log ACT, sinon le lanceur, sinon l'endroit possible le plus proche du joueur
      const seen = d.spawns.filter((s) => base(s.id) === TOP.N.TOWER1 && s.t > ref - 11.8 && s.t < ref - 8);
      R.towers = seen.map((s) => ({ ...nearest(SPOTS, s), in: [], idle: [] }));
      for (const g of byCaster(soak)) {
        // Une tour ne compte qu'un joueur : un second occupant est « raté » par le coup, sans dégât ni malus.
        const real = g.filter((h) => h.dmg > 0), own = g.find((h) => R.due.includes(h.tgt)), main = [(real.length === 1 ? real[0] : own || real[0] || g[0]).tgt];
        const src = nearest(SPOTS, g[0]), p = at(centre(main, R.due, t), t);
        // La position du lanceur peut dater de la série d'avant : elle ne vaut que si le joueur touché y est.
        const spot = dist(src, g[0]) < 0.8 && (!p || dist(src, p) < 6) ? src : nearest(R.towers.length ? R.towers : SPOTS, p);
        let w = R.towers.find((q) => q.side === spot.side && dist(q, spot) < 0.1);
        if (!w) R.towers.push(w = { ...spot, in: [], idle: [] });
        w.in.push(...main); w.idle.push(...g.map((h) => h.tgt).filter((id) => !main.includes(id)));
      }
      for (const w of R.towers) w.in.forEach((id) => P[id].tower.push(k + 1));
      // Liens : une explosion par lanceur
      R.blasts = byCaster(blast).map((g) => { const l = uniq(g.map((h) => h.tgt)), c = centre(l, R.due2, g[0].t); P[c].tether.push(k + 1); return { t: g[0].t, c, hit: l }; });

      const inT = uniq(soak.filter((h) => R.towers.some((w) => w.in.includes(h.tgt))).map((h) => h.tgt)), title = `Tours ${k + 1}`;
      if (!soak.length && !lost) na(`tower${k}`, t, title);
      else {
        const miss = R.due.filter((id) => !inT.includes(id)), off = down(miss, t), gone = miss.filter((id) => !off.includes(id)), extra = inT.filter((id) => !R.due.includes(id)), parts = [];
        if (lost) parts.push(inT.length ? 'une tour est restée vide' : 'les deux tours sont restées vides');
        if (off.length) parts.push(`${who(off)} ${plural(off, 'était', 'étaient')} à terre`);
        if (gone.length) parts.push(`${who(gone)} ${plural(gone, 'n’était dans aucune tour', 'n’étaient dans aucune tour')}`);
        if (extra.length) parts.push(`${who(extra)} ${plural(extra, 'a pris une tour', 'ont pris une tour')} hors de son tour`.replace('ont pris une tour hors de son tour', 'ont pris une tour hors de leur tour'));
        const twice = inT.filter((id) => has(id, S.TWICE_RUIN, t - 0.3));
        if (twice.length) parts.push(`${who(twice)} déjà touché moins de 11 s avant (Twice-come Ruin)`);
        add(`tower${k}`, t, title, lost || (parts.length && died(inT, t)) ? 'fail' : parts.length ? 'warn' : 'ok', parts.length ? `${parts.join(' ; ')}.` : `Prises par ${who(inT)}.`, uniq([...gone, ...off, ...extra, ...twice]));
      }

      const tt = blast[0]?.t ?? t + 0.1, title2 = `Liens ${k + 1}`, hold = uniq(R.blasts.map((b) => b.c));
      if (!blast.length) { if (soak.length && reached(t + 1)) add(`tether${k}`, tt, title2, 'warn', 'Aucun lien n’a explosé : les porteurs étaient à terre.'); else na(`tether${k}`, tt, title2); } else {
        const parts = [], bad = [];
        for (const b of R.blasts) {
          const more = b.hit.filter((id) => id !== b.c);
          if (more.length) { parts.push(`${who(more)} à moins de ${BLAST} y de {${b.c}} (${more.map((id) => `${dist(at(id, b.t), at(b.c, b.t)).toFixed(0)} y`).join(', ')})`); bad.push(...more, b.c); }
        }
        const wrong = hold.filter((id) => !R.due2.includes(id)), miss = R.due2.filter((id) => !hold.includes(id)), off = down(miss, tt), gone = miss.filter((id) => !off.includes(id));
        if (wrong.length) { parts.push(`${who(wrong)} ${plural(wrong, 'portait un lien', 'portaient un lien')} hors de ${plural(wrong, 'son', 'leur')} tour`); bad.push(...wrong); }
        if (off.length) { parts.push(`${who(off)} ${plural(off, 'était', 'étaient')} à terre`); bad.push(...off); }
        if (gone.length) { parts.push(`${who(gone)} ${plural(gone, 'n’avait pas pris le sien', 'n’avaient pas pris le leur')}`); bad.push(...gone); }
        const all = uniq(R.blasts.flatMap((b) => b.hit)), twice = all.filter((id) => has(id, S.TWICE_RUIN, tt - 0.3));
        if (twice.length) { parts.push(`${who(twice)} déjà touché moins de 11 s avant (Twice-come Ruin)`); bad.push(...twice); }
        add(`tether${k}`, tt, title2, parts.length && died(all, tt) ? 'fail' : parts.length ? 'warn' : 'ok', parts.length ? `${parts.join(' ; ')}.` : `Portés par ${who(hold)}, à l’écart du groupe.`, uniq(bad));
        for (const b of R.blasts) { const o = at(b.c, b.t); if (o) zones.push({ t: b.t, depth: TOP.depth.circle(o, BLAST), hit: new Set(b.hit) }); }
      }
      if (soak.length) zones.push({ t, depth: TOP.depth.any(R.towers.map((w) => TOP.depth.circle(w, 3))), hit: new Set(soak.map((h) => h.tgt)) });
      // Place attendue : la tour ou le bord libre, au plus court pour les deux joueurs concernés
      const give = (l, spots) => {
        const [a, b] = l, [p, q] = spots, g = (id, s) => { const w = at(id, t); return w ? dist(w, s) : 0; };
        if (!a || !q) return;
        const swap = b && g(a, q) + g(b, p) < g(a, p) + g(b, q);
        R.seat[a] = swap ? q : p; if (b) R.seat[b] = swap ? p : q;
      };
      if (R.towers.length === 2) { give(R.due, R.towers); give(R.due2, [0, 1, 2, 3].filter((s) => !R.towers.some((w) => w.side === s)).map(edge)); }
      return R;
    });
    settle(zones);

    // Porteurs au fil du temps : deux liens. Un nouveau porteur prend celui dont la direction est la plus proche de la sienne.
    const held = [], cur = [];
    for (const e of [...d.tethers.filter((q) => P[q.a] && q.k === '0059').map((q) => ({ t: q.t, id: q.a })), ...rounds.flatMap((R) => (R.blasts.length ? [{ t: R.blasts[0].t, end: true }] : []))].sort((a, b) => a.t - b.t)) {
      if (e.end) cur.length = 0;
      else if (!cur.includes(e.id)) {
        if (cur.length > 1) {
          const a = (id) => { const p = at(id, e.t); return p ? ang(sub(p, B)) : 0; }, off = (id) => Math.abs(norm(a(id) - a(e.id)));
          // Dessin seulement : à défaut de mieux, celui dont ce n'est pas le tour est celui qui passe son lien.
          const due = rounds.find((R) => e.t < R.t)?.due2 || [], [p, q] = cur.map((id) => due.includes(id));
          cur.splice(p !== q ? (p ? 1 : 0) : off(cur[0]) <= off(cur[1]) ? 0 : 1, 1);
        }
        cur.push(e.id);
      }
      held.push({ t: e.t, l: [...cur] });
    }
    // À l'explosion, le log dit qui portait : c'est lui qui fait foi pendant les deux dernières secondes.
    const holders = (t) => { const R = rounds.find((q) => q.blasts.length && t > q.blasts[0].t - 2 && t <= q.blasts[0].t); return R ? R.blasts.map((b) => b.c) : held.findLast((h) => h.t <= t)?.l || []; };
    // Autre placement que LPDU ? Jugé sur les séries réussies seulement.
    const fine = (R) => x.checks.filter((c) => c.id === `tower${R.k}` || c.id === `tether${R.k}`).every((c) => c.status === 'ok');
    const near = rounds.flatMap((R) => (reached(R.t) && fine(R) ? Object.entries(R.seat).filter(([id]) => alive(id, R.t - 0.3)).map(([id, s]) => dist(at(id, R.t) || s, s)) : [])).sort((a, b) => a - b);
    return { ...x, B, rounds, held, holders, other: near.length > 3 && near[near.length >> 1] > 5.5, ...finish(41.4) };
  };

  const roundAt = (r, t) => r.rounds.find((R) => t < R.t + 0.5);
  const job = (r, p, t) => { const R = t > 0.8 && roundAt(r, t); return !R || !p.num ? null : p.num === R.k + 1 ? 'tower' : p.num === later(R.k) ? 'tether' : null; };
  Object.assign(TOP.MECHS.loop, {
    analyze: loop,
    expected: (r, id, t) => { const R = roundAt(r, t); return !r.other && R && t > R.t - 5 ? R.seat[id] || null : null; },
    under: (r, t, { circle }) => {
      const R = roundAt(r, t);
      if (!R || t < R.t - 8.5) return;
      for (const w of R.towers) circle(w, 3, w.in.length || t < R.t ? 'rgba(100,173,255,.22)' : 'rgba(255,107,98,.4)', '#64adff', 1.5);
      const live = t > R.t - 0.4;
      if (t > R.t - 3) for (const id of r.holders(Math.min(t, (R.blasts[0]?.t ?? R.t) - 0.01))) { const p = r.alive(id, t) && r.at(id, Math.min(t, R.t + 0.1)); if (p) circle(p, BLAST, `rgba(255,181,71,${live ? 0.3 : 0.1})`, 'rgba(255,181,71,.6)', 1); }
    },
    over: (r, t, { g, pt, circle, COL }) => {
      circle(r.B, 1.4, 'rgba(255,107,98,.35)', COL.danger, 1.5);
      for (const id of r.holders(t)) {
        const p = r.alive(id, t) && r.at(id, t); if (!p) continue;
        g.beginPath(); g.moveTo(...pt(r.B)); g.lineTo(...pt(p)); g.lineWidth = 2.5; g.strokeStyle = COL.amber; g.stroke();
      }
    },
    north: null, pairLine: () => null,
    color: (r, p, t) => ({ tower: 'one', tether: 'amber' }[job(r, p, t)] || 'none'),
    tags: (r, p, t) => [{ tower: 'Tour', tether: 'Lien' }[job(r, p, t)]],
    badge: (r, p, t) => (p.num && t >= 0.8 ? [String(p.num), 'A'] : null),
    sort: (p) => `${p.num || 9}`,
    columns: [['Numéro', (p) => String(p.num || '–')], ['Tour prise', (p) => (p.tower.length ? `série ${p.tower.join(', ')}` : '–')], ['Lien porté', (p) => (p.tether.length ? `série ${p.tether.join(', ')}` : '–')]],
    note: 'Le numéro prend la tour de sa série, puis le lien deux séries plus loin (1 et 2 en séries 3 et 4, 3 et 4 en séries 1 et 2).',
  });

  // --- Pantokrator ---
  const PK = [12.1, 18.1, 24.1, 30.1], MISSILE = 5, HALF = 3;
  const flat = (id, h, q) => ({ x: C.x + q * Math.sin(h), y: C.y + q * Math.cos(h), id });
  const panto = (pull) => {
    const x = TOP.context(pull, 'panto'), { d, P, ids, at, alive, hitsOf, inWin, uniq, reached, add, na, roster, settle, finish } = x;
    for (const id of ids) Object.assign(P[id], { num: null, shared: 0, burnt: 0, kyrios: null });
    roster(); readNumbers(x);
    const { who, died, num, down, centre } = kit(x), zones = [];
    const boss = d.casts.find((c) => c.ab === A.PANTO) || d.hits.find((h) => h.ab === A.PANTO);
    const B = boss && dist(boss, C) < 6 ? { x: boss.x, y: boss.y } : C;
    // Lance-flammes : deux cônes opposés toutes les 2 s, qui tournent toujours dans le même sens
    const flames = d.casts.filter((c) => (c.ab === A.FLAME1 || c.ab === A.FLAME) && inWin(c, 0, 32) && Number.isFinite(c.h2 ?? c.h)).map((c) => ({ start: c.t, t: c.t + 3.98, h: c.h2 ?? c.h }));

    const rounds = PK.map((ref, k) => {
      const mis = hitsOf([A.MISSILE], ref - 1.5, ref + 1.5), line = hitsOf([A.LINE_P1], ref - 1.5, ref + 1.5), t = mis[0]?.t ?? line[0]?.t ?? ref;
      const R = { k, t, due: num(k + 1), due2: num(later(k)) }, title = `Série ${k + 1}`;
      R.missiles = byCaster(mis).map((g) => { const l = uniq(g.map((h) => h.tgt)); return { t: g[0].t, c: centre(l, R.due, g[0].t), hit: l }; });
      R.lines = byCaster(line).map((g) => { const l = uniq(g.map((h) => h.tgt)), c = centre(l, R.due2, g[0].t), p = at(c, g[0].t); return { t: g[0].t, c, hit: l, h: p ? ang(sub(p, B)) : g[0].h }; });
      if (!mis.length && !line.length) { na(`panto${k}`, t, title); return R; }
      const parts = [], bad = [], up = ids.filter((id) => alive(id, t - 0.3)), hitM = uniq(mis.map((h) => h.tgt)), count = {};
      R.lines.forEach((q) => q.hit.forEach((id) => { count[id] = (count[id] || 0) + 1; P[id].shared++; }));
      for (const m of R.missiles) {
        const more = m.hit.filter((id) => id !== m.c);
        if (more.length) { parts.push(`${who(more)} à moins de ${MISSILE} y du missile de {${m.c}}`); bad.push(...more, m.c); }
      }
      const both = up.filter((id) => (hitM.includes(id) ? 1 : 0) + (count[id] || 0) > 1 && !R.missiles.some((m) => m.hit.length > 1 && m.hit.includes(id) && m.c !== id));
      if (both.length) { parts.push(`${who(both)} ${plural(both, 'touché', 'touchés')} deux fois`); bad.push(...both); }
      for (const q of R.lines) if (q.hit.length < 3) { parts.push(`${q.hit.length === 1 ? `{${q.c}} seul` : `${q.hit.length} joueurs`} dans le partage${q.hit.length === 1 ? '' : ` de {${q.c}}`}, il en faut 3`); bad.push(...q.hit); }
      const none = up.filter((id) => !hitM.includes(id) && !count[id]);
      if (none.length) { parts.push(`${who(none)} dans aucun partage`); bad.push(...none); }
      const off = down([...R.due, ...R.due2], t);
      if (off.length) { parts.push(`${who(off)} ${plural(off, 'était', 'étaient')} à terre`); bad.push(...off); }
      const all = uniq([...mis, ...line].map((h) => h.tgt));
      add(`panto${k}`, t, title, parts.length && died(all, t) ? 'fail' : parts.length ? 'warn' : 'ok', parts.length ? `${parts.join(' ; ')}.` : `Missiles sur ${who(hitM)}, partages de ${who(R.lines.map((q) => q.c))}.`, uniq(bad));
      for (const m of R.missiles) { const o = at(m.c, m.t); if (o) zones.push({ t: m.t, depth: TOP.depth.circle(o, MISSILE), hit: new Set(m.hit) }); }
      if (R.lines.length) zones.push({ t: R.lines[0].t, depth: TOP.depth.any(R.lines.map((q) => TOP.depth.ray(B, q.h, HALF, 50))), hit: new Set(line.map((h) => h.tgt)) });
      return R;
    });

    // Zones à éviter : une vérification pour toute la mécanique
    const avoid = (cid, abs, title, good, end) => {
      const l = hitsOf(abs, 0, end + 2);
      if (!l.length) return reached(end) ? add(cid, end, title, 'ok', good) : na(cid, end, title);
      const w = uniq(l.map((h) => h.tgt)), first = l[0].t;
      w.forEach((id) => { P[id].burnt++; });
      add(cid, first, title, l.some((h) => died([h.tgt], h.t)) ? 'fail' : 'warn', `${l.map((h) => `{${h.tgt}} touché à ${TOP.fmt(h.t)}`).filter((s, i, a) => a.indexOf(s) === i).join(' ; ')}.`, w);
    };
    avoid('flames', [A.FLAME1, A.FLAME], 'Lance-flammes', 'Personne dans les cônes.', 32.2);
    avoid('puddles', [A.PUDDLE1], 'Ballistic Impact', 'Personne dans les flaques.', 32.6);

    // Tankbusters en cône sur les deux joueurs les plus loin, et un laser sur chaque joueur marqué
    const busts = hitsOf([A.DIFFUSE_P1], 36, 50), rays = hitsOf([A.KYRIOS], 36, 50);
    if (!busts.length) na('buster', 38.9, 'Diffuse Wave Cannon');
    else {
      const l = uniq(busts.map((h) => h.tgt)).filter((id) => P[id].role !== 'tank'), first = l.length ? busts.find((h) => l.includes(h.tgt)).t : busts[0].t;
      add('buster', first, 'Diffuse Wave Cannon', l.length && died(l, busts.findLast((h) => l.includes(h.tgt)).t) ? 'fail' : l.length ? 'warn' : 'ok', l.length ? `${who(l)} dans les cônes : les deux tanks doivent être les plus loin du boss, seuls de leur côté.` : 'Seuls les tanks sont touchés.', l);
    }
    const R2 = byCaster(rays).flatMap((g) => { const waves = []; for (const h of g) { const w = waves.find((q) => Math.abs(q[0].t - h.t) < 1); if (w) w.push(h); else waves.push([h]); } return waves; });
    const lasers = R2.map((g) => ({ t: g[0].t, hit: uniq(g.map((h) => h.tgt)) })).sort((a, b) => a.t - b.t);
    for (const e of d.icons) if (P[e.id] && e.icon === '0017' && inWin(e, 32, 45)) P[e.id].kyrios ??= e.t < 38 ? 1 : 2;
    [38.9, 47.9].forEach((ref, k) => {
      const l = lasers.filter((q) => Math.abs(q.t - ref) < 1.5), t = l[0]?.t ?? ref, title = `Wave Cannon Kyrios ${k + 1}`;
      if (!l.length) return na(`kyrios${k}`, t, title);
      const m = {}; l.forEach((q) => q.hit.forEach((id) => { m[id] = (m[id] || 0) + 1; }));
      const twice = Object.keys(m).filter((id) => m[id] > 1), plain = Object.keys(m).filter((id) => P[id].kyrios && P[id].kyrios !== k + 1), parts = [];
      if (twice.length) parts.push(`${who(twice)} touché par deux lasers`);
      if (plain.length) parts.push(`${who(plain)} dans le laser d’un autre`);
      add(`kyrios${k}`, t, title, parts.length && died(Object.keys(m), t) ? 'fail' : parts.length ? 'warn' : 'ok', parts.length ? `${parts.join(' ; ')}.` : `Sur ${who(Object.keys(m))}.`, uniq([...twice, ...plain]));
    });
    for (const f of flames) if (reached(f.t)) zones.push({ t: f.t, depth: TOP.depth.cone(B, f.h, 30 * D), hit: new Set(hitsOf([A.FLAME1, A.FLAME], f.t - 0.5, f.t + 0.5).map((h) => h.tgt)) });
    settle(zones);

    // Place attendue, comptée depuis le dernier cône : partage juste avant lui, missile à 45° après
    for (const R of rounds) {
      const cones = flames.filter((f) => Math.abs(f.t - R.t) < 0.8);
      R.seat = {};
      if (cones.length !== 2 || !R.lines.length) continue;
      const turn = Math.sign(norm(2 * ((flames.find((f) => f.start > cones[0].start + 1.5 && f.start < cones[0].start + 2.6)?.h ?? cones[0].h) - cones[0].h)));
      const put = (l, a, q) => { for (const id of l) { const p = at(id, R.t); if (!p) continue; const s = cones.map((c) => flat(id, c.h + a * (turn || 1), q)); R.seat[id] = nearest(s, p); } };
      put(R.due, PLACE.missile[0] * D, PLACE.missile[1]); put(ids.filter((id) => !R.due.includes(id)), PLACE.line[0] * D, PLACE.line[1]);
      R.turn = turn;
    }
    const near = rounds.flatMap((R) => (reached(R.t) && x.checks.find((c) => c.id === `panto${R.k}`).status === 'ok' ? Object.entries(R.seat).filter(([id]) => alive(id, R.t - 0.3)).map(([id, s]) => dist(at(id, R.t) || s, s)) : [])).sort((a, b) => a - b);
    return { ...x, B, rounds, flames, lasers, busts, other: near.length > 3 && near[near.length >> 1] > 5.5, ...finish(47.9) };
  };
  // Degrés dans le sens de rotation des cônes, distance au centre
  const PLACE = { line: [42, 12], missile: [-46, 13] };
  TOP.MECHS.panto.place = PLACE;

  const waveAt = (r, t) => r.rounds.find((R) => t < R.t + 0.4);
  const part = (r, p, t) => { const R = t > 0 && waveAt(r, t); return !R || !p.num ? null : p.num === R.k + 1 ? 'missile' : p.num === later(R.k) ? 'line' : null; };
  Object.assign(TOP.MECHS.panto, {
    analyze: panto,
    expected: (r, id, t) => { const R = waveAt(r, t); return !r.other && R && t > R.t - 2 ? R.seat[id] || null : null; },
    under: (r, t, { circle, ray, cone }) => {
      for (const f of r.flames) if (t > f.start && t < f.t + TOP.LAND) cone(r.B, f.h, 30 * D, 45, `rgba(255,107,98,${t > f.t - 0.4 ? 0.45 : t > f.t - 2.1 ? 0.2 : 0.08})`);
      for (const c of r.d.casts) if (c.ab === A.PUDDLE1 && c.tx && t > c.t && t < c.t + 3 + TOP.LAND) circle({ x: c.tx, y: c.ty }, 5, `rgba(255,107,98,${t > c.t + 2.9 ? 0.3 : 0.1})`);
      const R = waveAt(r, t);
      if (R && t > R.t - 3) {
        const live = t > R.t - 0.4;
        for (const q of R.lines) { const p = r.at(q.c, Math.min(t, q.t)); if (p) ray(r.B, live ? q.h : ang(sub(p, r.B)), HALF, 45, `rgba(100,173,255,${live ? 0.4 : 0.15})`); }
        for (const m of R.missiles) { const p = r.at(m.c, Math.min(t, m.t)); if (p) circle(p, MISSILE, `rgba(255,181,71,${live ? 0.4 : 0.15})`, 'rgba(255,181,71,.7)', 1); }
      }
      for (const h of r.busts) if (t > h.t - 0.35 && t < h.t + TOP.LAND && r.P[h.tgt].role === 'tank') { const p = r.at(h.tgt, h.t); if (p) cone(r.B, ang(sub(p, r.B)), 60 * D, 45, 'rgba(180,120,255,.10)'); }
      for (const q of r.lasers) if (t > q.t - 3 && t < q.t + TOP.LAND) for (const id of q.hit) { const p = r.at(id, Math.min(t, q.t)); if (p) ray(r.B, ang(sub(p, r.B)), HALF, 45, `rgba(100,173,255,${t > q.t - 0.4 ? 0.4 : 0.14})`); }
    },
    over: (r, t, { circle, COL }) => circle(r.B, 1.4, 'rgba(255,107,98,.35)', COL.danger, 1.5),
    north: null, pairLine: () => null,
    color: (r, p, t) => ({ line: 'one', missile: 'amber' }[part(r, p, t)] || (t > 32 && p.kyrios === (t < 39.2 ? 1 : 2) ? 'one' : 'none')),
    tags: (r, p, t) => [{ line: 'Partage', missile: 'Missile' }[part(r, p, t)] || (t > 33 && t < 48.2 && p.kyrios === (t < 39.2 ? 1 : 2) && 'Laser')],
    badge: (r, p, t) => (p.num && t >= 0 && t < 30.6 ? [String(p.num), 'A'] : null),
    sort: (p) => `${p.num || 9}`,
    columns: [['Numéro', (p) => String(p.num || '–')], ['Partages reçus', (p) => String(p.shared)], ['Laser final', (p) => (p.kyrios ? `vague ${p.kyrios}` : '–')], ['Zones évitables', (p) => (p.burnt ? 'touché' : '–')]],
    note: 'Le numéro reçoit le missile de sa série et porte le partage en ligne deux séries plus loin. Chacun doit être dans trois partages.',
  });
})();
