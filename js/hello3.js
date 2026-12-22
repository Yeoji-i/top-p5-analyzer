// P3 Hello, World : quatre séries de tours, chacune suivie de deux ruptures de tether et d'un passage de rots.
(() => {
  const { A, S, C } = TOP;
  const { dist, ang, sub, D } = TOP.geo;
  const { polar, nearest } = TOP;

  const NAME = { def: 'Defamation', stk: 'Stack', loc: 'Tether vert', rem: 'Tether bleu' };
  const ROT = { red: 'rouge', blue: 'bleu' };
  const T0 = [24.2, 45.25, 66.35, 87.4];
  const COLOR = { [A.TOWER_R]: 'red', [A.TOWER_B]: 'blue', [A.TOWER_R_WIPE]: 'red', [A.TOWER_B_WIPE]: 'blue' };
  // Places LPDU : angle depuis le milieu des deux tours Defamation, distance au centre.
  const SEAT = { def: [45, 16], loc: [75, 15.2], stk: [153.7, 12.4], rem: [165.5, 11.8] };
  const AFTER = { def: [45, 13.9], loc: [44, 13.2], stk: [154, 12.5], rem: [137, 12.2] };

  const analyze = (pull) => {
    const x0 = TOP.context(pull, 'hello3');
    const { d, P, ids, at, alive, has, inWin, uniq, nm, reached, add, na, roster, finish } = x0;
    for (const id of ids) P[id].roles = [null, null, null, null];
    roster();
    const gone = (g) => d.losses.find((x) => x.id === g.id && x.st === g.st && x.t > g.t)?.t ?? Infinity;
    const rotAt = (id, t) => (has(id, S.ROT_R, t) ? 'red' : has(id, S.ROT_B, t) ? 'blue' : null);
    const deadBy = (list, a, b) => list.some((id) => d.deaths.some((x) => x.id === id && x.t > a && x.t < b));

    const ts = []; // instant réel de chaque série
    const sets = T0.map((base, k) => {
      const soak = d.hits.filter((h) => COLOR[h.ab] && inWin(h, base - 2, base + 3));
      const t = ts[k] = soak[0]?.t ?? base;
      const n = k + 1, live = (id) => alive(id, t - 0.3);
      // --- Rôles juste avant les tours ---
      for (const id of ids) {
        const g = (st) => d.gains.some((x) => x.id === id && x.st === st && inWin(x, t - 2.6, t + 0.2));
        P[id].roles[k] = has(id, S.DEFAM3, t - 0.35) ? 'def' : has(id, S.STACK3, t - 0.35) ? 'stk' : g(S.GREEN) ? 'loc' : g(S.BLUE) ? 'rem' : null;
      }
      const who = (r) => ids.filter((id) => P[id].roles[k] === r);
      const rot = Object.fromEntries(ids.map((id) => [id, rotAt(id, t - 0.35)]));
      const pairs = ['loc', 'rem'].map((r) => ({ r, ids: who(r) })).filter((q) => q.ids.length === 2).map((q) => ({ ids: q.ids, color: q.r === 'loc' ? 'green' : 'blue', k }));

      // --- Tours ---
      const towers = [];
      for (const c of [...soak, ...d.casts.filter((c) => COLOR[c.ab] && inWin(c, t - 11, t))]) {
        if (!Number.isFinite(c.x) || dist(c, C) < 8 || towers.some((w) => dist(w, c) < 3)) continue;
        towers.push({ x: c.x, y: c.y, color: COLOR[c.ab], in: [] });
      }
      const done = soak.filter((h) => h.ab === A.TOWER_R || h.ab === A.TOWER_B), taken = uniq(done.map((h) => h.tgt).filter((id) => P[id]));
      for (const h of done) if (P[h.tgt]) { const w = towers.find((q) => dist(q, h) < 3) || [...towers].sort((a, b) => dist(a, at(h.tgt, t) || C) - dist(b, at(h.tgt, t) || C))[0]; if (w && !w.in.includes(h.tgt)) w.in.push(h.tgt); }
      const lost = uniq(soak.filter((h) => h.ab === A.TOWER_R_WIPE || h.ab === A.TOWER_B_WIPE).map((h) => COLOR[h.ab]));
      const defColor = who('def').map((id) => rot[id]).find(Boolean) || null;
      const dt = towers.filter((w) => w.color === defColor);
      const F = dt.length === 2 ? TOP.facing(ang({ x: dt[0].x + dt[1].x - 2 * C.x, y: dt[0].y + dt[1].y - 2 * C.y })) : null;

      // --- Vérification 1 : tours, Defamation, stacks ---
      const title = `Tours ${n}`, bad = [], parts = [];
      const group = (ab) => Object.values(d.hits.filter((h) => h.ab === ab && P[h.tgt] && inWin(h, t - 0.8, t + 0.8)).reduce((o, h) => { (o[h.id] ??= new Set()).add(h.tgt); return o; }, {})).map((q) => [...q]);
      const defs = group(A.DEFAM3), stks = group(A.STACK3);
      const fails = d.hits.filter((h) => [A.DEFAM3_FAIL, A.STACK3_FAIL].includes(h.ab) && inWin(h, t - 1, t + 4));
      if (!soak.length && !defs.length && !reached(t + 0.3)) { na(`set${n}`, base, title); na(`rot${n}`, base + 1, `Rots ${n}`); return { k, t, F, towers, pairs, defs, stks, color: defColor, rot }; }
      for (const c of lost) {
        const due = ids.filter((id) => rot[id] === c && !taken.includes(id));
        if (!due.length) {
          const both = towers.filter((w) => w.color === c && w.in.length > 1).flatMap((w) => w.in);
          if (both.length) { parts.push(`Tour ${c === 'blue' ? 'bleue' : 'rouge'} vide : ${nm(both)} dans l’autre`); bad.push(...both); continue; }
        }
        parts.push(`Tour ${c === 'blue' ? 'bleue' : 'rouge'} ratée${due.length ? ` : ${nm(due)} ${due.length > 1 ? 'portaient' : 'portait'} le rot ${ROT[c]}${due.some((id) => !live(id)) ? ' (mort avant)' : ''} et ne l’${due.length > 1 ? 'ont' : 'a'} pas prise` : ''}`);
        bad.push(...due);
      }
      const wrong = taken.filter((id) => towers.some((w) => w.in.includes(id) && rot[id] && w.color !== rot[id]));
      if (wrong.length) { parts.push(`${nm(wrong)} dans une tour de la mauvaise couleur`); bad.push(...wrong); }
      const label = (id) => `{${id}}${P[id].roles[k] ? ` (${NAME[P[id].roles[k]]})` : ''}`;
      for (const q of defs) {
        const from = q.find((id) => P[id].roles[k] === 'def'), more = q.filter((id) => id !== from && (k === 3 || P[id].roles[k] !== 'loc')), extra = k < 3 && q.filter((id) => P[id].roles[k] === 'loc').length > 1;
        if (more.length) { parts.push(`${more.map(label).join(', ')} dans la Defamation${from ? ` de {${from}}` : ''}`); bad.push(...more); }
        if (extra) parts.push(`Les deux tethers verts dans la même Defamation`);
      }
      for (const q of stks) {
        const from = q.find((id) => P[id].roles[k] === 'stk'), more = q.filter((id) => P[id].roles[k] === 'def' || (k < 3 && P[id].roles[k] === 'loc'));
        if (more.length) { parts.push(`${more.map(label).join(', ')} dans le stack${from ? ` de {${from}}` : ''}`); bad.push(...more); }
      }
      const inDef = defs.flat(), inStk = stks.flat();
      const dry = k < 3 ? who('loc').filter((id) => live(id) && !inDef.includes(id)) : [], solo = [...who('rem'), ...(k === 3 ? who('loc') : [])].filter((id) => live(id) && !inStk.includes(id));
      if (defs.length && dry.length) { parts.push(`${nm(dry)} (Tether vert) n’a pris aucune Defamation`); bad.push(...dry); }
      if (stks.length && solo.length) { parts.push(`${nm(solo)} ${solo.length > 1 ? 'n’ont' : 'n’a'} pris aucun stack`); bad.push(...solo); }
      const severe = lost.length || fails.length || deadBy(ids, t - 0.3, t + 2.4);
      add(`set${n}`, t, title, parts.length ? (severe ? 'fail' : 'warn') : lost.length ? 'fail' : 'ok',
        parts.length ? `${uniq(parts).join(' ; ')}.` : `Quatre tours prises${defs.length === 2 && stks.length === 2 ? ', Defamation et stacks bien partagés' : ''}.`, uniq(bad));

      // --- Vérification 2 : tethers et rots ---
      const id2 = `rot${n}`, title2 = k === 3 ? 'Derniers tethers' : `Rots ${n}`, p2 = [], b2 = [];
      const breaks = [];
      for (const h of d.hits.filter((h) => h.ab === A.PATCH && inWin(h, t - 1.8, t + 9))) if (!breaks.length || h.t - breaks.at(-1).t > 0.25) breaks.push({ t: h.t });
      // Tethers de cette série : quand le statut est-il parti ?
      const open = pairs.map((q) => { const st = q.color === 'green' ? S.GREEN : S.BLUE, g = d.gains.filter((x) => q.ids.includes(x.id) && x.st === st && inWin(x, t - 2.6, t + 0.2)); return { ...q, t0: Math.min(...g.map((x) => x.t)), t1: Math.min(...g.map(gone)) }; });
      open.forEach((q) => { pairs.find((x) => x.color === q.color).t1 = Math.min(q.t1, q.t0 + 10.1); });
      const snap = d.hits.find((h) => h.ab === A.TETHER_FAIL && inWin(h, t, t + 11));
      const early = breaks.length > 1 && breaks[1].t - breaks[0].t < 1.2 && d.hits.some((h) => h.ab === A.PATCH && P[h.tgt] && Math.abs(h.t - breaks[1].t) < 0.2 && d.deaths.some((x) => x.id === h.tgt && x.t > h.t && x.t < h.t + 1.5));
      let when = t + 1.7, hard = false;
      if (snap) {
        const kept = open.find((q) => q.t1 > q.t0 + 9.5) || open.find((q) => q.t1 > snap.t - 0.5);
        const died = kept?.ids.filter((id) => !alive(id, snap.t - 0.3)) || [];
        p2.push(kept ? (died.length ? `le tether de {${kept.ids[0]}} et {${kept.ids[1]}} explose, ${nm(died)} étant mort` : `{${kept.ids[0]}} et {${kept.ids[1]}} n’ont pas cassé leur tether ${kept.color === 'green' ? 'vert' : 'bleu'} à temps`) : 'un tether n’a pas été cassé à temps');
        if (kept) b2.push(...kept.ids);
        when = snap.t; hard = true;
      }
      if (early) { p2.push(`deux tethers cassés à ${(breaks[1].t - breaks[0].t).toFixed(1)} s d’écart, le second Patch a tué`); when = Math.min(when, breaks[1].t); hard = true; }
      // Chaque porteur de tether doit repartir avec un rot, qu'il prendra dans la série suivante.
      const passes = ids.filter((id) => P[id].roles[k] === 'loc' || P[id].roles[k] === 'rem');
      const got = (id) => d.gains.find((x) => x.id === id && (x.st === S.ROT_R || x.st === S.ROT_B) && inWin(x, t - 0.2, t + 7));
      if (k < 3 && reached(t + 6)) {
        const miss = passes.filter((id) => alive(id, t + 6) && !got(id));
        if (miss.length) { p2.push(`${nm(miss)} ${miss.length > 1 ? 'n’ont' : 'n’a'} pas récupéré de rot et ne ${miss.length > 1 ? 'pourront' : 'pourra'} pas prendre ${miss.length > 1 ? 'leur' : 'sa'} tour suivante`); b2.push(...miss); when = Math.min(when, t + 5.9); hard = true; }
      }
      if (k === 3) { const more = passes.filter((id) => got(id)); if (more.length) { p2.push(`${nm(more)} ${more.length > 1 ? 'ont' : 'a'} pris un rot de trop`); b2.push(...more); } }
      // Le debuff que laisse une tour explose au bout de 10 s si un rot de même couleur ne le retire pas.
      const boom = d.hits.find((h) => (h.ab === A.ROT_R_WIPE || h.ab === A.ROT_B_WIPE) && inWin(h, t + 5, t + 13));
      if (boom) {
        const st = boom.ab === A.ROT_R_WIPE ? S.TOWER_R : S.TOWER_B, owner = uniq(d.gains.filter((x) => x.st === st && inWin(x, t, t + 2) && gone(x) > boom.t - 0.9).map((x) => x.id)).filter((id) => P[id]);
        const red = boom.ab === A.ROT_R_WIPE, what = `debuff de tour ${red ? 'rouge' : 'bleue'}`;
        if (!owner.length) p2.push(`${what} jamais retiré : il manquait le rot de cette couleur`);
        for (const id of owner) {
          // Un rot dure 27 s : pris plus de 4,5 s après les tours, il explose après le debuff de la tour suivante.
          const g = d.gains.findLast((x) => x.id === id && x.st === (red ? S.ROT_R : S.ROT_B) && x.t <= t + 0.1), late = k && g ? g.t - ts[k - 1] : 0;
          p2.push(!alive(id, boom.t - 0.3) ? `{${id}} meurt avant que son rot ne retire son ${what}`
            : late > 4 ? `le rot ${red ? 'rouge' : 'bleu'} de {${id}} explose après son ${what} : il l’avait pris ${late.toFixed(1)} s après les tours ${k}, il faut moins de 4,5 s`
              : `${what} jamais retiré sur {${id}} : il manquait le rot de cette couleur`);
        }
        b2.push(...owner); when = Math.min(when, boom.t); hard = true;
      }
      if (p2.length) add(id2, when, title2, hard ? 'fail' : 'warn', `${p2.join(' ; ')}.`.replace(/^./, (c) => c.toUpperCase()), uniq(b2));
      else if (reached(t + 6) && breaks.length >= 2) add(id2, breaks[0].t, title2, 'ok', `Tethers cassés à ${breaks.slice(0, 2).map((b) => TOP.fmt(b.t)).join(' puis ')}${k < 3 ? `, rots passés à ${nm(passes)}` : ''}.`);
      else if (reached(t + 11)) add(id2, breaks[0]?.t ?? t + 1.7, title2, 'warn', `${breaks.length} rupture${breaks.length > 1 ? 's' : ''} de tether vue${breaks.length > 1 ? 's' : ''} sur 2.`);
      else na(id2, base + 1.7, title2);
      return { k, t, F, towers, pairs, defs, stks, color: defColor, rot, breaks };
    });

    // --- Placement : chaque rôle a deux places symétriques, chacun prend la plus proche de lui ---
    for (const q of sets) {
      q.seat = {}; q.after = {};
      if (!q.F) continue;
      const put = (table, t, out) => { const te = Math.min(d.end, t); for (const r in table) { const l = ids.filter((id) => P[id].roles[q.k] === r && alive(id, te - 0.3)); const [a, rad] = q.k === 3 && r === 'loc' ? table.rem : table[r]; Object.assign(out, nearest(l, [{ a, rad }, { a: -a, rad }], (id) => at(id, te) || C, (s) => polar(q.F, s.a, s.rad))); } };
      put(SEAT, q.t, q.seat);
      if (q.k < 3) put(AFTER, q.t + 3.2, q.after);
    }

    return { ...x0, sets, pairs: sets.flatMap((q) => q.pairs), rotAt, ...finish(sets[3].t + 6) };
  };

  const current = (r, t) => r.sets.find((q) => t < q.t + 7) || r.sets[3];
  const expected = (r, id, t) => {
    const q = current(r, t);
    if (!q.F || t < q.t - 5) return null;
    if (t < q.t + 0.6) { const s = q.seat[id]; return s ? polar(q.F, s.a, s.rad) : null; }
    const s = t > q.t + 2.4 && t < q.t + 5 && q.after[id];
    return s ? polar(q.F, s.a, s.rad) : null;
  };

  // Le milieu des deux tours Defamation en haut, série par série
  const frameAt = (r, t) => {
    const q = current(r, t), F = q.F || TOP.NORTH, prev = q.k ? r.sets[q.k - 1].F || TOP.NORTH : F;
    return TOP.turn(prev, F, (t - (q.k ? r.sets[q.k - 1].t + 7 : 0)) / 1.5);
  };

  const under = (r, t, { hot, circle, COL }) => {
    const q = current(r, t), rgb = { red: '255,107,98', blue: '100,173,255' };
    if (hot(q.t - 10.1, q.t + 0.6)) for (const w of q.towers) { const n = r.ids.filter((id) => r.alive(id, t) && dist(r.at(id, t) || { x: 0, y: 0 }, w) <= 6 && r.rotAt(id, Math.min(t, q.t - 0.35)) === w.color).length; circle(w, 6, `rgba(${rgb[w.color]},${n ? 0.3 : 0.12})`, COL[w.color], n ? 2.5 : 1.5); }
    if (hot(q.t - 6, q.t + 0.6)) for (const id of r.ids) {
      const role = r.P[id].roles[q.k], p = r.alive(id, t) && r.at(id, t);
      if (p && role === 'def') circle(p, 20, t > q.t - 0.3 ? 'rgba(180,120,255,.25)' : 'rgba(180,120,255,.05)', 'rgba(180,120,255,.6)', 1.5);
      if (p && role === 'stk') circle(p, 5, `rgba(255,215,94,${t > q.t - 0.3 ? 0.4 : 0.14})`, 'rgba(255,215,94,.7)', 1.5);
    }
  };
  const over = (r, t, { hot, circle, COL }) => { if (hot(-6, r.end)) circle(C, 1.4, 'rgba(255,107,98,.25)', COL.danger, 1.5); };

  const SHORT = { def: 'Defam', stk: 'Stack', loc: 'Vert', rem: 'Bleu' };
  Object.assign(TOP.MECHS.hello3, {
    analyze, expected, under, over, frameAt,
    north: 'Tours Defamation en haut',
    color: (r, p, t) => r.rotAt(p.id, t),
    // Lien de la série en cours : pointillé tant qu'il est inactif, plein quand il faut le casser
    pairLine: (r, q, t) => { const s = r.sets[q.k], from = q.k ? r.sets[q.k - 1].t : 3; return t >= from && t < (q.t1 ?? s.t + 9) && q.ids.every((id) => r.alive(id, t)) ? { solid: t > s.t - 1.2 } : null; },
    tags: (r, p, t) => [t > 3 && t < r.sets[3].t + 1 && SHORT[p.roles[(r.sets.find((q) => t < q.t + 0.5) || r.sets[3]).k]]],
    badge: () => null,
    sort: (p) => ['def', 'rem', 'stk', 'loc'].indexOf(p.roles[0]),
    columns: T0.map((_, k) => [`Série ${k + 1}`, (p, r) => (p.roles[k] ? `${NAME[p.roles[k]]}${r.sets[k].rot?.[p.id] ? ` ${ROT[r.sets[k].rot[p.id]]}` : ''}` : '–')]),
    note: 'Un joueur prend la couleur du rot qu’il porte. Lien vert : tether à casser en se rapprochant, bleu : en s’éloignant.',
  });
})();
