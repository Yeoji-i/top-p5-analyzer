// Delta : assignations, vérifications, placement de la strat LPDU.
(() => {
  const { A, S, N, C } = TOP;
  const { dist, norm, dir, ang, dot, sub, D } = TOP.geo;
  const { frame, posAt, fmt } = TOP;
  const rel = (p) => sub(p, C);

  const analyze = (pull) => {
    const x0 = TOP.context(pull, 'delta');
    const { d, P, ids, at, alive, has, base, npcAt, hitsOf, inWin, uniq, nm, reached, add, na, roster, helloWorld, settle, struckBy, finish } = x0;
    for (const id of ids) Object.assign(P[id], { fist: null, line: null, side: null, arm: null, start: null });

    // --- Repère ---
    const beetle = npcAt(N.BEETLE, [A.SWIVEL_R, A.SWIVEL_L, A.SPAWN_FISTS]);
    const final = npcAt(N.FINAL, [A.MON_R, A.MON_L, A.SPAWN_ARMS]);
    const eyeUnit = npcAt(N.EYE, [A.LASER]);
    let eye = null;
    if (beetle) { const v = rel(beetle); eye = { x: -v.y, y: v.x }; }
    else if (final) { const v = rel(final); eye = { x: v.y, y: -v.x }; }
    else if (eyeUnit) eye = rel(eyeUnit);
    if (eye) { const n = Math.hypot(eye.x, eye.y); eye = { x: eye.x / n, y: eye.y / n }; }
    const F = eye ? frame(eye) : null;

    // --- Tethers et Hello, World ---
    const pairs = [];
    for (const x of d.tethers) {
      const color = TOP.TETHER[x.k];
      if (!color || !P[x.a] || !P[x.b] || !inWin(x, 0, 25)) continue;
      if (pairs.some((q) => q.ids.includes(x.a) || q.ids.includes(x.b))) continue;
      pairs.push({ ids: [x.a, x.b], color, breakT: null, byDeath: false });
      P[x.a].partner = x.b; P[x.b].partner = x.a;
      P[x.a].color = P[x.b].color = color;
    }
    for (const g of d.gains) {
      const p = P[g.id];
      if (!p || !inWin(g, 0, 50)) continue;
      if (g.t < 10 && S.PRE_GREEN.includes(g.st)) p.color ??= 'green';
      if (g.t < 10 && S.PRE_BLUE.includes(g.st)) p.color ??= 'blue';
      if (g.st === S.MON_R || g.st === S.MON_L) p.monitor = g.st === S.MON_R ? 'R' : 'L';
    }
    const actGain = d.gains.find((g) => (g.st === S.GREEN || g.st === S.BLUE) && inWin(g, 15, 25));
    const tAct = actGain?.t ?? 21.05;
    const patches = []; // chaque rupture envoie Patch depuis les deux joueurs liés
    for (const h of d.hits) if (h.ab === A.PATCH) {
      let c = patches.find((q) => Math.abs(q.t - h.t) < 0.1);
      if (!c) patches.push(c = { t: h.t, src: new Map() });
      c.src.set(h.id, h);
    }
    for (const q of pairs) {
      const l = d.losses.filter((x) => (x.st === S.GREEN || x.st === S.BLUE) && q.ids.includes(x.id) && x.t >= tAct - 0.1);
      if (l.length) q.breakT = Math.min(...l.map((x) => x.t));
    }
    // FFLogs n'enregistre pas la perte des tethers : on retrouve la paire par l'origine de Patch et par l'écart
    // (un bleu casse en s'éloignant, un vert en se rapprochant).
    if (pairs.every((q) => q.breakT === null)) for (const c of patches.sort((a, b) => a.t - b.t)) {
      const votes = {};
      for (const h of c.src.values()) {
        const n = dist(h, C) > 0.5 && ids.map((id) => ({ id, r: dist(at(id, c.t) || { x: 0, y: 0 }, h) })).sort((a, b) => a.r - b.r)[0];
        if (n && n.r < 3) votes[n.id] = 1;
      }
      const score = (q) => {
        const [a, b] = q.ids.map((id) => at(id, c.t - 0.2) || C), gap = dist(a, b) - 10;
        return 40 * q.ids.filter((id) => votes[id]).length + (q.color === 'blue' ? gap : -gap);
      };
      pairs.filter((q) => q.breakT === null).sort((a, b) => score(b) - score(a)).slice(0, Math.ceil(c.src.size / 2)).forEach((q) => { q.breakT = c.t; });
    }
    for (const q of pairs) {
      // Mourir de Patch n'est pas une cause de rupture, c'en est l'effet.
      const killer = (id) => d.hits.findLast((h) => h.tgt === id && h.hit && h.t <= P[id].deathT + 0.1)?.ab;
      if (q.breakT !== null) q.byDeath = q.ids.some((id) => P[id].deathT !== null && Math.abs(P[id].deathT - q.breakT) < 0.6 && killer(id) !== A.PATCH);
    }

    // --- Poings ---
    const fists = d.spawns.filter((s) => (base(s.id) === N.FIST_A || base(s.id) === N.FIST_B) && inWin(s, 5, 25));
    const tFists = fists.length ? fists[0].t : null;
    const cand = [];
    for (const s of fists) for (const id of ids) { const q = at(id, s.t); if (q) cand.push({ s, id, r: dist(q, s) }); }
    cand.sort((a, b) => a.r - b.r);
    for (const c of cand) {
      if (c.s.owner || P[c.id].fist) continue;
      c.s.owner = c.id;
      P[c.id].fist = base(c.s.id) === N.FIST_A ? 'A' : 'B';
    }

    // Intérieur / extérieur et nord / sud, d'après les positions à l'apparition des poings.
    let swaps = [];
    if (F) {
      const tRef = tFists ?? Math.min(23, d.end); // sans les poings, on lit les côtés une fois les swaps faits
      const T_BAIT = 28.7;
      for (const color of ['green', 'blue']) {
        const two = pairs.filter((q) => q.color === color);
        if (two.length !== 2) continue;
        for (const q of two) {
          const [a, b] = q.ids.map((id) => F.loc(at(id, tRef) || C));
          q.off = Math.abs(a.x + b.x);
          const n = a.z < b.z ? 0 : 1;
          P[q.ids[n]].side = 'N'; P[q.ids[1 - n]].side = 'S';
        }
        // La paire intérieure est celle qui finit dans l'axe nord-sud. Avant ce moment, on se fie à la ligne de départ.
        if (reached(T_BAIT) && two.every((q) => q.ids.every((id) => alive(id, T_BAIT) && at(id, T_BAIT)))) for (const q of two) q.off = q.ids.reduce((s, id) => s + Math.abs(F.loc(at(id, T_BAIT)).x), 0);
        const [inn, out] = two[0].off <= two[1].off ? two : [two[1], two[0]];
        inn.line = 'inner'; out.line = 'outer';
        two.forEach((q) => q.ids.forEach((id) => { P[id].line = q.line; }));
        // Sans les poings (FFLogs), l'ordre nord-sud d'avant swap se lit sur la ligne elle-même.
        if (tFists === null) {
          const z = inn.ids.map((id) => at(id, 12) && F.loc(at(id, 12)).z);
          if (z.every(Number.isFinite) && Math.abs(z[0] - z[1]) > 2) inn.ids.forEach((id, i) => { P[id].start = z[i] < z[1 - i] ? 'N' : 'S'; });
        }
        const nb = (id) => out.ids.find((o) => P[o].side === P[id].side);
        const need = inn.ids.some((id) => P[id].fist && P[id].fist === P[nb(id)].fist);
        if (tFists !== null) {
          swaps.push({ color, need, ids: inn.ids });
          if (need) inn.ids.forEach((id) => { P[id].side = P[id].side === 'N' ? 'S' : 'N'; });
        }
      }
    }

    roster();

    // 1. Poings
    const boom = d.casts.filter((c) => c.ab === A.FIST_OK || c.ab === A.FIST_WIPE);
    const wipeFists = uniq([...d.casts, ...d.hits].filter((c) => c.ab === A.FIST_WIPE).map((c) => c.id));
    const tBoom = boom.length ? boom[0].t : 23.3;
    const owner = (fid) => fists.find((s) => s.id === fid)?.owner;
    const PAIR = 2; // écart maximal entre deux poings appariés, en yalms : au plus 1,4 sur 64 paires réussies, au moins 2,1 sur 8 paires ratées
    // Flaque : là où était le porteur quand le poing s'est posé. Sans ce lieu (FFLogs), on retrouve le porteur par le point d'apparition du poing.
    const held = new Map();
    for (const q of boom.flatMap((c) => ids.map((id) => ({ c, id, r: dist(at(id, tFists ?? 11.1) || { x: 0, y: 0 }, c) }))).sort((a, b) => a.r - b.r)) if (!held.has(q.c) && ![...held.values()].includes(q.id)) held.set(q.c, q.id);
    const booms = boom.map((c) => { const q = c.tx ? { x: c.tx, y: c.ty } : at(owner(c.id) ?? held.get(c), c.t); return q && { x: q.x, y: q.y, t: c.t, wipe: c.ab === A.FIST_WIPE, by: owner(c.id) }; }).filter(Boolean);
    const fistAt = (id) => booms.find((b) => b.by === id) || at(id, tBoom);
    if (wipeFists.length) {
      const bad = wipeFists.map(owner).filter(Boolean);
      const why = bad.map((id) => {
        const me = fistAt(id);
        const o = ids.filter((x) => x !== id && P[x].fist).map((x) => ({ x, r: dist(me, fistAt(x) || { x: 0, y: 0 }) })).sort((a, b) => a.r - b.r);
        const opp = o.find((e) => P[e.x].fist !== P[id].fist);
        if (o[0] && o[0].r < PAIR && P[o[0].x].fist === P[id].fist && !(opp?.r < PAIR)) return `{${id}} stackait avec {${o[0].x}}, poing du même type`;
        return opp ? `{${id}} était à ${opp.r.toFixed(1)} y du poing opposé le plus proche ({${opp.x}})` : `{${id}} n’avait aucun poing opposé`;
      });
      add('fists', tBoom, 'Poings', 'fail', `Unmitigated Explosion sur ${wipeFists.length} poing${wipeFists.length > 1 ? 's' : ''}.${why.length ? ` ${why.join(' ; ')}. Deux poings opposés doivent presque se superposer (moins de ${PAIR} y).` : ''}`, bad);
    } else if (boom.length) {
      const eaten = uniq(hitsOf([A.FIST_OK]).map((h) => h.tgt));
      const sw = swaps.filter((x) => x.need).map((x) => `les ${x.color === 'green' ? 'verts' : 'bleus'} intérieurs (${nm(x.ids)})`);
      const txt = tFists === null ? 'FFLogs ne dit pas quel joueur porte quel poing.' : sw.length ? `Swap nécessaire pour ${sw.join(' et ')}.` : 'Aucun swap nécessaire.';
      if (eaten.length) add('fists', tBoom + 3, 'Poings', 'fail', `Bien appariés, mais ${nm(eaten)} ${eaten.length > 1 ? 'sont restés' : 'est resté'} dans l’explosion. ${txt}`, eaten);
      else add('fists', tBoom, 'Poings', 'ok', `Tous les poings appariés. ${txt}`);
    } else na('fists', 23.3, 'Poings');

    // 2. Laser de l'œil
    const las = uniq(hitsOf([A.LASER]).map((h) => h.tgt));
    if (las.length) add('laser', 23.2, 'Optical Laser', 'fail', `${nm(las)} dans la ligne de l’œil.`, las);
    else if (reached(23.5)) add('laser', 23.2, 'Optical Laser', 'ok', 'Personne dans la ligne de l’œil.');
    else na('laser', 23.2, 'Optical Laser');

    // 3. Tethers
    const label = (q) => q.ids.map((id) => `{${id}}`).join(' et ');
    if (reached(tAct + 1)) {
      const issues = [], bad = [];
      let tBad = null, sev = 'ok';
      const flag = (s, t, msg, l) => { issues.push({ t, msg }); bad.push(...l); if (s === 'fail' || sev === 'ok') sev = s; tBad = tBad === null ? t : Math.min(tBad, t); };
      const br = pairs.filter((q) => q.breakT !== null).sort((a, b) => a.breakT - b.breakT);
      const boomT = d.hits.find((h) => h.ab === A.TETHER_FAIL)?.t;
      if (boomT !== undefined) {
        const late = pairs.filter((q) => q.breakT === null || q.breakT > boomT - 0.6);
        // Un tether explose aussi quand l'un des deux joueurs meurt : c'est alors une conséquence.
        const dead = d.deaths.filter((x) => late.some((q) => q.ids.includes(x.id)) && x.t > boomT - 3 && x.t < boomT + 0.3)[0];
        if (dead) flag('warn', boomT, `Tether explosé à la mort de {${dead.id}}.`, [dead.id]);
        else flag('fail', boomT, `Tether expiré sans être cassé${late.length ? ` (${late.map(label).join(' ; ')})` : ''}.`, late.flatMap((q) => q.ids));
      }
      for (let i = 1; i < br.length; i++) {
        if (br[i].byDeath || br[i - 1].byDeath) continue;
        const gap = br[i].breakT - br[i - 1].breakT;
        if (gap < 1.0) flag('fail', br[i].breakT, `Deux tethers cassés ${gap < 0.05 ? 'en même temps' : `à ${gap.toFixed(1)} s d’écart`} (${label(br[i - 1])} puis ${label(br[i])}) : les dégâts de Patch se cumulent.`, [...br[i - 1].ids, ...br[i].ids]);
      }
      for (const q of br) {
        if (q.byDeath) { flag('warn', q.breakT, `${label(q)} : rompu par une mort.`, []); continue; }
        if (q.color === 'green' && q.breakT < 34) flag('fail', q.breakT, `${label(q)} : tether vert cassé avant la fin des moniteurs (${fmt(q.breakT)}).`, q.ids);
        else {
          const ruin = ids.filter((id) => has(id, S.TWICE_RUIN, q.breakT - 0.01));
          if (ruin.length) flag('fail', q.breakT, `${label(q)} : cassé alors que ${nm(ruin)} ${ruin.length > 1 ? 'avaient' : 'avait'} encore Twice-come Ruin, qui ne pardonne pas un second coup.`, q.ids);
        }
      }
      const greens = br.filter((q) => q.color === 'green' && !q.byDeath && q.breakT < 47);
      if (greens.length === 2) flag('warn', greens[1].breakT, 'Les deux tethers verts étaient cassés avant Hello, World.', greens[1].ids);
      const order = br.map((q) => `${label(q)} à ${fmt(q.breakT)}`).join(' ; ');
      add('tethers', tBad ?? br.at(-1)?.breakT ?? tAct, 'Tethers', sev, (issues.sort((a, b) => a.t - b.t).map((x) => x.msg).join(' ') || 'Cassés un par un, sans cumul de dégâts.') + (order ? ` Ruptures : ${order}.` : ''), uniq(bad));
    } else na('tethers', tAct, 'Tethers');

    // 4. Bras rotatifs
    const spins = {};
    d.icons.forEach((i) => { if (TOP.ICON[i.icon]) spins[i.id] = TOP.ICON[i.icon]; });
    const arms = d.casts.filter((c) => c.ab === A.PULSE1).map((c) => {
      const near = ids.filter((id) => alive(id, c.t)).map((id) => ({ id, r: dist(at(id, c.t) || { x: 0, y: 0 }, c) })).sort((a, b) => a.r - b.r)[0];
      let h = c.h2 ?? c.h;
      const q = near && at(near.id, c.t);
      if (!Number.isFinite(h) && q) h = ang(sub(q, c));
      if (near) { P[near.id].arm = true; }
      return { ...c, h, rot: (spins[c.id] || 0) * 20 * D, by: near?.id };
    });
    // Avant le bait, les bras sont connus par leur icône de rotation.
    const armUnits = Object.keys(spins).map((id) => {
      const c = arms.find((a) => a.id === id);
      const q = c || d.pos[id]?.findLast((z) => dist(z, C) > 10);
      return q ? { id, x: q.x, y: q.y, spin: spins[id] } : null;
    }).filter(Boolean);
    if (arms.length) {
      const pulse = hitsOf([A.PULSE1, A.PULSE]);
      const by = {};
      pulse.forEach((h) => { (by[h.tgt] ??= new Set()).add(arms.find((a) => a.id === h.id)?.by); });
      const dup = uniq(arms.map((a) => a.by).filter((id, i, l) => id && l.indexOf(id) !== i));
      const parts = Object.entries(by).map(([v, s]) => {
        const src = [...s].filter(Boolean);
        return src.includes(v) && src.length === 1 ? `{${v}} touché par son propre bras` : `{${v}} touché par le bras de ${nm(src.filter((x) => x !== v)) || 'quelqu’un'}`;
      });
      if (dup.length) parts.push(`${nm(dup)} ${dup.length > 1 ? 'ont' : 'a'} pris plusieurs bras`);
      const st = Object.keys(by).length ? 'fail' : dup.length ? 'warn' : 'ok';
      add('arms', arms[0].t + 2.5, 'Bras rotatifs', st, st === 'ok' ? 'Six bras pris par six joueurs, personne touché.' : parts.join(' ; ') + '.', uniq([...Object.keys(by), ...dup]));
    } else na('arms', 31, 'Bras rotatifs');

    // 5. Beyond Defense puis Pile Pitch
    const bd = hitsOf([A.BEYOND]);
    const bdT = bd[0]?.tgt;
    if (bdT) {
      P[bdT].beyond = true;
      const extra = uniq(bd.map((h) => h.tgt)).filter((x) => x !== bdT);
      if (P[bdT].color === 'green') add('beyond', bd[0].t, 'Beyond Defense', 'fail', `{${bdT}} l’a pris alors que c’est un tether vert : ce sont les bleus restés au centre qui doivent le baiter.`, [bdT]);
      else if (extra.length) add('beyond', bd[0].t, 'Beyond Defense', 'fail', `Sur {${bdT}}, mais ${nm(extra)} ${extra.length > 1 ? 'étaient' : 'était'} dans la zone.`, extra);
      else add('beyond', bd[0].t, 'Beyond Defense', 'ok', `Pris par {${bdT}}.`);
    } else na('beyond', 28.8, 'Beyond Defense');

    const pile = uniq(hitsOf([A.PILE]).map((h) => h.tgt));
    if (pile.length) {
      const wrong = pile.filter((id) => id === bdT || P[id].color === 'green');
      pile.forEach((id) => { P[id].pile = true; });
      const t = d.hits.find((h) => h.ab === A.PILE).t;
      if (wrong.length) add('pile', t, 'Pile Pitch', 'fail', `Partagé à ${pile.length}, avec en trop : ${wrong.map((id) => `{${id}} (${id === bdT ? 'cible de Beyond Defense' : 'tether vert'})`).join(', ')}.`, wrong);
      else if (pile.length < 3) add('pile', t, 'Pile Pitch', 'warn', `Partagé à ${pile.length} seulement, il faut trois bleus. Présents : ${nm(pile)}.`, ids.filter((id) => P[id].color === 'blue' && id !== bdT && !pile.includes(id)));
      else add('pile', t, 'Pile Pitch', 'ok', `Partagé par ${nm(pile)}.`);
    } else na('pile', 33.95, 'Pile Pitch');

    // 6. Moniteurs
    const monCast = d.casts.find((c) => c.ab === A.MON_R || c.ab === A.MON_L);
    const holder = ids.find((id) => P[id].monitor);
    let bossMon = null;
    if (monCast) {
      const h0 = final ? ang(sub(C, final)) : monCast.h;
      bossMon = { t0: monCast.t, x: monCast.x, y: monCast.y, h: h0 + (monCast.ab === A.MON_R ? -90 : 90) * D };
    }
    const mh = hitsOf([A.MON_HIT]);
    if (mh.length) {
      const n = {};
      mh.forEach((h) => { n[h.tgt] = (n[h.tgt] || 0) + 1; });
      const twice = Object.keys(n).filter((id) => n[id] > 1);
      const blue = Object.keys(n).filter((id) => P[id].color === 'blue');
      const miss = ids.filter((id) => P[id].color === 'green' && !n[id]);
      Object.keys(n).forEach((id) => { P[id].monHits = n[id]; });
      const parts = [];
      if (blue.length) parts.push(`${nm(blue)} (bleu) touché`);
      if (twice.length) parts.push(`${nm(twice)} touché plusieurs fois`);
      if (miss.length) parts.push(`${nm(miss)} (vert) sans moniteur`);
      if (holder && (blue.length || miss.length)) parts.push(`vérifier la visée de {${holder}}, porteur du moniteur`);
      add('monitors', mh[0].t, 'Moniteurs', blue.length || twice.length ? 'fail' : miss.length ? 'warn' : 'ok',
        parts.length ? parts.join(' ; ') + '.' : `Quatre verts touchés une fois chacun. Porteur : ${holder ? `{${holder}}` : 'inconnu'}.`, uniq([...blue, ...twice]));
    } else na('monitors', 33.6, 'Moniteurs');

    // 7. Swivel Cannon
    const swc = d.casts.find((c) => c.ab === A.SWIVEL_R || c.ab === A.SWIVEL_L);
    let swivel = null;
    if (swc) {
      const face = ang(sub(C, swc));
      let h = swc.h2 ?? swc.h;
      // Si le log ne donne que l'orientation du boss, on en déduit le côté par l'ID du cast.
      if (!Number.isFinite(h) || Math.abs(norm(h - face)) < 30 * D) h = face + (swc.ab === A.SWIVEL_R ? -90 : 90) * D;
      swivel = { t0: swc.t, t1: swc.t + 10, x: swc.x, y: swc.y, h, half: 105 * D, safeN: F ? dot(dir(h), F.eye) < 0 : null };
    }
    const sh = uniq(hitsOf([A.SWIVEL_R, A.SWIVEL_L]).map((h) => h.tgt));
    if (sh.length) add('swivel', swc ? swc.t + 10 : 46.4, 'Swivel Cannon', 'fail', `${nm(sh)} dans la frappe.`, sh);
    else if (swc && reached(swc.t + 9.9)) add('swivel', swc.t + 10, 'Swivel Cannon', 'ok', `Tout le monde du bon côté (${swivel.safeN ? 'nord' : 'sud'} relatif).`);
    else na('swivel', 46.4, 'Swivel Cannon');

    // 8. Hello, World
    const { near, far } = helloWorld(40, 56, 47.2, ({ near, far }) => {
      const free = [...near.slice(1), ...far.slice(1)].flatMap((s) => s.ids).filter((id) => P[id].color === 'blue' && !P[id].hw);
      return free.length ? { ids: free, text: `${nm(free)} (bleu sans debuff) a pris un saut destiné aux verts` } : null;
    });

    settle([
      ...arms.flatMap((a) => [0, 1, 2, 3, 4, 5].map((k) => ({ t: a.t + 2.5 + 0.58 * k, depth: TOP.depth.ray(a, a.h + a.rot * k, 4), hit: new Set(d.hits.filter((h) => h.id === a.id && P[h.tgt] && Math.abs(h.t - a.t - 2.5 - 0.58 * k) < 0.35).map((h) => h.tgt)) }))),
      swivel && { t: swivel.t1, depth: TOP.depth.cone(swivel, swivel.h, swivel.half), hit: struckBy([A.SWIVEL_R, A.SWIVEL_L], 30, 99) },
    ].filter((q) => q && reached(q.t + 0.3)));

    return { ...x0, F, pairs, fists, booms, tFists, tBoom, tAct, arms, armUnits, beetle, final, eyeUnit, holder, bossMon, swivel, near, far, bdT,
             bdHit: bd[0]?.t ?? null, pileT: d.hits.find((h) => h.ab === A.PILE)?.t ?? null, monT: mh[0]?.t ?? null, swaps, ...finish(50) };
  };

  // Placement type de la strat LPDU, pour comparer dans le replay : toolbox LPDU jusqu'aux poings, puis réglé sur 38 Delta réussis de pulls européens.
  const expected = (r, id, t) => {
    const p = r.P[id], F = r.F;
    if (!F || !p.color || !p.side || t < 5) return null;
    const z = p.side === 'N' ? -1 : 1, inner = p.line === 'inner', green = p.color === 'green';
    const bait = (i) => {
      const a = ang(F.eye) + i * 60 * D;
      const c = { x: C.x + 20 * dir(a).x, y: C.y + 20 * dir(a).y };
      const u = r.armUnits.find((q) => dist(q, c) < 4);
      const b = a - (u ? u.spin : 0) * 3 * D;
      return { x: C.x + 19 * dir(b).x, y: C.y + 19 * dir(b).y };
    };
    // Étapes 4 et 5 de la toolbox LPDU : verts extérieurs sur les repères, bleus extérieurs serrés contre Beetle,
    // paires intérieures à 4 y de l'axe. Les groupes réels tiennent la ligne environ 2 s après l'apparition des poings.
    if (t < (r.tFists ?? 11.4) + 2) {
      const s = startSide(r, id) === 'N' ? -1 : 1;
      return green ? (inner ? F.at(6.2, 4 * s) : F.at(11.3, 9.3 * s)) : inner ? F.at(-8.5, 4 * s) : F.at(-13.4, 2 * s);
    }
    // Étapes 6 à 9 : les verts se rangent sur les deux repères. Les bleus extérieurs ne bougent pas, les intérieurs les encadrent
    // d'assez loin pour casser leur tether dès qu'il s'active, puis rejoignent leur poing.
    if (t < r.tBoom + 0.1) return green ? F.at(9.7, 9.5 * z) : F.at(-13.4, (!inner ? 2 : t < r.tAct + 0.2 ? 5.7 : 3.2) * z);
    const tBait = r.arms[0]?.t ?? 28.6;
    if (t < Math.max(tBait, r.bdHit ?? 28.8)) {
      if (green) return inner ? bait(z > 0 ? 3 : 0) : bait(z > 0 ? 4 : 5);
      return inner ? F.at(0, 4.7 * z) : bait(z > 0 ? 2 : 1);
    }
    if (t < (r.pileT ?? 34)) {
      if (green) return F.at(inner ? -8 : 9, 13.5 * z);
      if (!r.bossMon) return null;
      // Le stack se met du côté épargné par Final, le porteur du moniteur un peu plus loin.
      // La cible de Beyond Defense s'écarte vers Final.
      const s = dir(r.bossMon.h), bd = id === r.bdT, k = bd ? (id === r.holder ? 3 : 1.5) : id === r.holder ? 4.7 : 2.4;
      return { x: C.x - s.x * k + (bd ? 12 * F.right.x : 0), y: C.y - s.y * k + (bd ? 12 * F.right.y : 0) };
    }
    if (t > 49.5 || !r.swivel) return null;
    const s = r.swivel.safeN ? -1 : 1, from = z === s;
    if (green) return inner ? F.at(from ? -10 : -9.5, (from ? 11.6 : 4.3) * s) : from ? F.at(16, 10 * s) : F.at(-18.3, 2 * s);
    if (p.hw === 'far') return F.at(0, 19.2 * s);
    if (p.hw === 'near') return F.at(0, 6.3 * s);
    return F.at(9.8, 16.2 * s);
  };
  // Côté d'avant swap
  const startSide = (r, id) => {
    const p = r.P[id];
    if (p.start) return p.start;
    const sw = r.swaps.find((s) => s.need && s.ids.includes(id));
    return sw ? (p.side === 'N' ? 'S' : 'N') : p.side;
  };

  // Zones, dessinées sous les joueurs et limitées à l'arène.
  const under = (r, t, { hot, circle, ray, cone, COL }) => {
    if (r.eyeUnit && r.F && hot(21.9, 23.9)) ray({ x: 100 + r.F.eye.x * 20, y: 100 + r.F.eye.y * 20 }, ang({ x: -r.F.eye.x, y: -r.F.eye.y }), 8, 40, t > 23.1 ? 'rgba(255,107,98,.5)' : 'rgba(255,107,98,.16)');
    if (r.swivel && hot(r.swivel.t0, r.swivel.t1 + 0.8)) cone(r.swivel, r.swivel.h, r.swivel.half, 60, t > r.swivel.t1 - 0.3 ? 'rgba(255,107,98,.42)' : 'rgba(255,107,98,.18)');
    if (r.bossMon && hot(r.bossMon.t0, (r.monT ?? r.bossMon.t0 + 10) + 0.4)) cone(r.bossMon, r.bossMon.h, 90 * D, 60, 'rgba(255,181,71,.13)');
    if (r.holder && r.bossMon && hot(r.bossMon.t0, (r.monT ?? r.bossMon.t0 + 10) + 0.4)) {
      const q = r.at(r.holder, t);
      if (q && Number.isFinite(q.h)) cone(q, q.h + (r.P[r.holder].monitor === 'R' ? -90 : 90) * D, 90 * D, 60, 'rgba(100,173,255,.13)');
    }
    for (const a of r.arms) {
      if (hot(a.t, a.t + 2.4)) for (let k = 0; k < 6; k++) ray(a, a.h + a.rot * k, 4, 60, k ? 'rgba(255,181,71,.05)' : 'rgba(255,181,71,.25)');
      const k = Math.floor((t - a.t - 2.5) / 0.58);
      if (k >= 0 && k < 6) ray(a, a.h + a.rot * k, 4, 60, 'rgba(255,107,98,.4)');
    }
    // Posée à la fin des poings, la flaque explose 3 s plus tard.
    for (const c of r.booms) if (hot(c.t, c.t + 3 + TOP.LAND)) { const now = t > c.t + 2.9; circle(c, 3, c.wipe || now ? 'rgba(255,107,98,.5)' : 'rgba(255,181,71,.22)', c.wipe || now ? COL.danger : COL.amber, 1.5); }
    if (r.bdT && r.bdHit !== null && hot(r.bdHit - 0.2, r.bdHit + 0.7)) circle(r.at(r.bdT, r.bdHit), 5, 'rgba(255,107,98,.35)');
    if (r.pileT !== null && hot(r.pileT - 3, r.pileT + 0.9)) {
      const l = r.ids.filter((id) => r.P[id].pile);
      if (l.length) { const q = l.map((id) => r.at(id, r.pileT)); circle({ x: q.reduce((x, p) => x + p.x, 0) / q.length, y: q.reduce((y, p) => y + p.y, 0) / q.length }, 6, null, COL.blue, 2); }
    }
    if (r.monT !== null && hot(r.monT - 0.4, r.monT + 0.7)) for (const id of r.ids) if (r.P[id].monHits) circle(r.at(id, r.monT), 7, 'rgba(255,181,71,.22)');
  };

  const over = (r, t, { g, s, pt, hot, circle, text, npcOn, COL }) => {
    npcOn(r.eyeUnit, 3, 24, 'Œil');
    npcOn(r.beetle, 3, 50, 'Beetle');
    npcOn(r.final, 3, 37, 'Final');
    if (hot(-6, 3) || hot(23.4, 36) || t > 50) circle(TOP.C, 1.4, 'rgba(255,107,98,.25)', COL.danger, 1.5);
    if (t > 13 && t < 35) for (const u of r.armUnits) {
      const [x, y] = pt(u); g.beginPath(); g.arc(x, y, 1.1 * s, 0, 7); g.fillStyle = '#4a3b52'; g.fill(); g.strokeStyle = '#c58bff'; g.lineWidth = 1.5; g.stroke();
      if (t > 18.2) text(u.spin > 0 ? '↺' : '↻', x, y, '#fff', Math.max(13, s * 1.8), 700);
    }
  };

  const roleOf = (p) => [p.beyond && 'Beyond Defense', p.arm && 'bras', p.pile && 'Pile Pitch', p.monHits && 'moniteur', p.monitor && 'porteur'].filter(Boolean).join(', ') || '–';
  Object.assign(TOP.MECHS.delta, {
    analyze, expected, under, over,
    north: 'Œil en haut',
    pairLine: (r, q, t) => (t >= 3 && !(q.breakT !== null && t >= q.breakT) ? { solid: t >= r.tAct } : null),
    tags: (r, p, t) => [p.hw && t > 3 && t < 48 && (p.hw === 'near' ? 'Near' : 'Distant'), p.monitor && t > 23.4 && t < 34 && 'Moniteur'],
    badge: (r, p, t) => (p.fist && r.tFists !== null && t >= r.tFists && t < r.tBoom ? [p.fist, p.fist] : null),
    sort: (p) => `${p.color === 'green' ? 0 : p.color ? 1 : 2}${p.line === 'inner' ? 0 : 1}${p.side || 'Z'}`,
    columns: [
      ['Tether', (p) => (p.color ? `${p.color === 'green' ? 'Vert' : 'Bleu'} ${p.line === 'inner' ? 'intérieur' : p.line ? 'extérieur' : ''}` : '–')],
      ['Partenaire', (p, r, short) => (p.partner ? short(r.P[p.partner]) : '–')],
      ['Poing', (p) => p.fist || '–'],
      ['Debuff', (p) => (p.hw === 'near' ? 'Near' : p.hw === 'far' ? 'Distant' : '–')],
      ['A pris', roleOf],
    ],
    note: 'A et B distinguent les deux couleurs de poing : le log ne dit pas laquelle est la bleue.',
  });
})();
