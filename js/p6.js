// P6, Alpha Omega : six blocs dans l'ordre du combat. Chaque bloc réunit des vérifications communes.
(() => {
  const { A, N, C } = TOP;
  const { dist, dir, ang, dot, sub } = TOP.geo;
  const { nearest } = TOP;

  const LB = Object.keys(TOP.TANK_LB);
  const CLASS = [['tank', ['MT', 'OT']], ['heal', ['H1', 'H2']], ['phys', ['R1']], ['cast', ['R2']], ['melee', ['M1', 'M2']]];
  const CAST = ['BLM', 'SMN', 'RDM', 'PCT', 'BLU'], PHYS = ['BRD', 'MCH', 'DNC'];
  const kind = (p) => (p.role !== 'dps' ? p.role : CAST.includes(p.job) ? 'cast' : PHYS.includes(p.job) ? 'phys' : 'melee');

  // Places LPDU : x vers l'est, y vers le sud, depuis le centre.
  const ring = (r, q) => ({ MT: [0, -r], OT: [r, 0], H1: [-r, 0], H2: [0, r], R1: [-q, -q], R2: [q, -q], M1: [-q, q], M2: [q, q] });
  const south = (z, y) => ({ MT: [0, z], OT: [0, z], H1: [0, y], H2: [0, y], R1: [0, y], R2: [0, y], M1: [0, y], M2: [0, y] });
  const CANNON = ring(11, 7.8);
  const SPREAD2 = { MT: [-6, -9.7], OT: [6, -9.7], H1: [-6, 7.6], H2: [6, 7.6], R1: [-8.4, -7.5], R2: [8.4, -7.5], M1: [-8.4, 5.5], M2: [8.4, 5.5] };
  const SPREAD3 = { MT: [-3, -9.7], OT: [3, -9.7], H1: [-3.2, 9], H2: [3.2, 9], R1: [-9, -4], R2: [9, -4], M1: [-9, 4], M2: [9, 4] };
  const METEOR = { R1: [0, -12], R2: [8.5, -8.5], H2: [12, 0], M2: [8.5, 8.5], OT: [0, 12], M1: [-8.5, 8.5], H1: [-12, 0], MT: [-8.5, -8.5] };
  // Par bloc : [début, fin, places, instant où l'on vérifie que le groupe joue bien ce placement]. seatAt : instant où l'on reconnaît la place de chacun.
  const PLAN = {
    cannon1: { seatAt: 21, on: CANNON, list: [[16.5, 23.4, CANNON, 21.1], [25.5, 29.8, south(4.9, 10.4), 29.4]] },
    arrow2: { seatAt: 9.3, on: SPREAD2, list: [[7.4, 9.9, SPREAD2, 9.2], [10.5, 13.6, SPREAD3, 11.1], [16.4, 19.8, south(4.9, 10.4), 19.4]] },
    meteor: { seatAt: 5, on: METEOR, list: [[3.6, 6.4, METEOR, 5.1], [9.8, 12.4, METEOR, 11.1]] },
  };

  // Vérifications partagées par les blocs. Chacune se fonde sur les coups du log.
  const tools = (x0) => {
    const { d, P, ids, at, alive, has, hitsOf, inWin, uniq, nm, reached, add, na } = x0;
    const diedBy = (l, t, w = 2.5) => l.some((id) => d.deaths.some((x) => x.id === id && x.t > t - 0.3 && x.t < t + w));
    const list = (l) => l.map((id) => `{${id}}`).join(' et ');
    // Joueurs pris ensemble dans une même attaque qui n'en vise qu'un
    const shared = (hits) => { const o = {}; hits.forEach((h) => (o[`${h.id}|${h.t.toFixed(1)}`] ??= new Set()).add(h.tgt)); return Object.values(o).filter((q) => q.size > 1).map((q) => [...q]).filter((q, i, l) => l.findIndex((x) => [...x].sort().join() === [...q].sort().join()) === i); };
    const dies = (l) => `${nm(l)} ${uniq(l).length > 1 ? 'meurent' : 'meurt'}`;
    for (const id of ids) Object.assign(P[id], { seat: null, wave: null, flare: false, oops: [], cover: {} });

    // Attaque qui ne doit toucher personne
    const dodge = (cid, title, abs, [a, b], tRef, tEnd, what) => {
      const hits = hitsOf(abs, a, b), who = uniq(hits.map((h) => h.tgt));
      who.forEach((id) => P[id].oops.push(title));
      if (who.length) add(cid, hits[0].t, title, who.some((id) => hits.some((h) => h.tgt === id && diedBy([id], h.t))) ? 'fail' : 'warn', `${who.map((id) => { const n = hits.filter((h) => h.tgt === id); return `{${id}} touché ${n.length > 1 ? `${n.length} fois, d’abord ` : ''}à ${TOP.fmt(n[0].t)}`; }).join(' ; ')} : ${what}.`, who);
      else if (reached(tEnd)) add(cid, tRef, title, 'ok', 'Personne touché.');
      else na(cid, tRef, title);
    };

    // Flash Gale : deux fois un tankbuster sur la cible principale et un sur le joueur le plus loin
    const gale = (cid, title, a, b, tRef) => {
      const hits = hitsOf([A.GALE], a, b);
      if (!hits.length) return na(cid, tRef, title);
      const parts = [], bad = [], waves = [];
      for (const h of hits) { const w = waves.at(-1); w && h.t - w[0].t < 1 ? w.push(h) : waves.push([h]); }
      for (const w of waves) {
        const who = uniq(w.map((h) => h.tgt)), soft = who.filter((id) => P[id].role !== 'tank'), tk = who.filter((id) => P[id].role === 'tank'), n = `coup ${waves.indexOf(w) + 1}`;
        if (soft.length) { parts.push(`${n} : ${nm(soft)} touché${soft.length > 1 ? 's' : ''}, seuls les tanks doivent le prendre (cible principale et joueur le plus loin)`); bad.push(...soft); }
        const multi = tk.filter((id) => uniq(w.filter((h) => h.tgt === id).map((h) => h.id)).length > 1);
        if (multi.length) { parts.push(`${n} : {${multi[0]}} a pris les deux`); bad.push(...multi); }
      }
      const died = uniq(hits.map((h) => h.tgt)).filter((id) => hits.some((h) => h.tgt === id && diedBy([id], h.t, 1.5)));
      if (!parts.length && died.length) { parts.push(`${nm(died)} mort sur le tankbuster : regarder les mitigations`); bad.push(...died); }
      add(cid, waves[0][0].t, title, died.length ? 'fail' : parts.length ? 'warn' : 'ok', parts.length ? `${parts.join(' ; ')}.` : 'Un tankbuster par tank à chaque coup.', uniq(bad));
    };

    // Cosmo Dive : les deux plus proches prennent un tankbuster, le plus loin attire le stack
    const dive = (tRef) => {
      const tb = hitsOf([A.DIVE_TANK], tRef - 4, tRef + 4), st = uniq(hitsOf([A.DIVE_STACK], tRef - 4, tRef + 4).map((h) => h.tgt));
      if (!tb.length && !st.length) return na('dive', tRef, 'Cosmo Dive');
      const t = tb[0]?.t ?? tRef, up = ids.filter((id) => alive(id, t - 0.3)), main = uniq(tb.map((h) => h.tgt)), parts = [], bad = [];
      const soft = main.filter((id) => P[id].role !== 'tank');
      if (soft.length) { parts.push(`${nm(soft)} parmi les deux plus proches : tankbuster pris par un joueur qui n’est pas tank`); bad.push(...soft); }
      const both = main.filter((id) => st.includes(id)), twice = main.filter((id) => uniq(tb.filter((h) => h.tgt === id).map((h) => h.id)).length > 1), out = up.filter((id) => !main.includes(id) && !st.includes(id));
      if (both.length) { parts.push(`${nm(both)} dans le tankbuster et le stack`); bad.push(...both); }
      if (twice.length) { parts.push(`${nm(twice)} dans les deux tankbusters`); bad.push(...twice); }
      if (out.length) { parts.push(`${nm(out)} hors du stack`); bad.push(...out); }
      const died = diedBy([...main, ...st], t);
      if (!parts.length && died) parts.push(`Bien placé, mais ${dies([...main, ...st].filter((id) => diedBy([id], t)))} : regarder les PV et la mitigation`);
      add('dive', t, 'Cosmo Dive', parts.length ? (died ? 'fail' : 'warn') : 'ok', parts.length ? `${parts.join(' ; ')}.` : `Tankbusters sur ${list(main)}, stack à ${st.length}.`, uniq(bad));
    };

    // Wave Cannon : deux vagues de quatre lasers, un par joueur, puis une charge en ligne avec un tank devant
    const cannon = (t1, tc) => {
      const hits = hitsOf([A.WC_PROTEAN], t1 - 3, t1 + 6);
      if (hits.length) {
        const t = hits[0].t, n = {}; hits.forEach((h) => (n[h.tgt] ??= []).push(h));
        for (const id in n) P[id].wave = n[id][0].t - t > 1 ? 2 : 1;
        // Un laser ne doit toucher que sa cible : à deux dedans, chacun prend aussi celui de l'autre.
        const pack = shared(hits), twice = Object.keys(n).filter((id) => n[id].length > 1), wide = uniq([...twice, ...pack.flat()]);
        const parts = [...pack.map((q) => `${list(q)} dans le même laser`), ...twice.filter((id) => !pack.flat().includes(id)).map((id) => `{${id}} touché ${n[id].length} fois${n[id].at(-1).t - n[id][0].t > 1 ? ', aux deux vagues' : ''}`)];
        const miss = reached(t + 2.6) ? ids.filter((id) => alive(id, t + 2.4) && !n[id]) : [];
        if (miss.length) parts.push(`${nm(miss)} sans laser`);
        const weak = Object.keys(n).filter((id) => n[id].length === 1 && !wide.includes(id) && diedBy([id], n[id][0].t, 1.5));
        if (weak.length) parts.push(`${dies(weak)} sur son seul laser : regarder les PV`);
        add('proteans', t, 'Wave Cannon', parts.length ? (weak.length || wide.some((id) => n[id].some((h) => diedBy([id], h.t))) ? 'fail' : 'warn') : 'ok', parts.length ? `${parts.join(' ; ')}.` : 'Un laser par joueur.', [...wide, ...miss, ...weak]);
      } else na('proteans', t1, 'Wave Cannon');
      const line = hitsOf([A.WC_CHARGE], tc - 4, tc + 4);
      if (!line.length) return na('charge', tc, 'Wave Cannon (charge)');
      const t = line[0].t, who = uniq(line.map((h) => h.tgt)), up = ids.filter((id) => alive(id, t - 0.3)), out = up.filter((id) => !who.includes(id));
      const front = [...who].sort((a, b) => dist(at(a, t), C) - dist(at(b, t), C)), parts = [], bad = [];
      // Une position à moins d'un yalm près ne départage pas deux joueurs.
      const lead = front[0], tank = front.find((id) => P[id].role === 'tank');
      if (P[lead].role !== 'tank' && (!tank || dist(at(tank, t), C) - dist(at(lead, t), C) > 1)) { parts.push(`{${lead}} devant : c’est un tank qui doit être le plus près du boss`); bad.push(lead); }
      if (out.length) { parts.push(`${nm(out)} hors de la ligne`); bad.push(...out); }
      const died = who.filter((id) => diedBy([id], t));
      if (!parts.length && died.length) parts.push(`${dies(died)} sur la charge : regarder les mitigations`);
      add('charge', t, 'Wave Cannon (charge)', died.length ? 'fail' : parts.length ? 'warn' : 'ok', parts.length ? `${parts.join(' ; ')}.` : `{${lead}} devant, ${who.length} joueurs dans la ligne.`, uniq([...bad, ...(parts.length ? died : [])]));
    };

    // Gros dégâts de zone couverts par un limit break de tank
    const raid = (cid, title, ab, tRef) => {
      const hit = d.hits.find((h) => h.ab === ab && Math.abs(h.t - tRef) < 3);
      if (!hit && !reached(tRef + 0.3)) return na(cid, tRef, title);
      const t = hit?.t ?? tRef, st = LB.find((s) => ids.some((id) => has(id, s, t)));
      const dead = ids.filter((id) => diedBy([id], t)), tk = dead.filter((id) => P[id].role === 'tank'), cover = st ? TOP.TANK_LB[st] : null;
      for (const id of ids) P[id].cover[cid] = dead.includes(id) ? 'mort' : !alive(id, t - 0.2) ? 'à terre' : st && has(id, st, t) ? 'protégé' : 'sans limit break';
      const planned = cid !== 'memory' && dead.length === 1 && tk.length === 1 && cover;
      if (!dead.length || planned) add(cid, t, title, 'ok', `${cover ? `Limit break de tank posé (${cover}).` : 'Personne ne meurt, sans limit break de tank vu dans le log.'}${planned ? ` {${tk[0]}} meurt : normal pour le tank qui a lancé le limit break.` : ''}`);
      else {
        const naked = cover ? dead.filter((id) => !has(id, st, t)) : [];
        add(cid, t, title, 'fail', `${nm(dead)} : mort sur ${title.replace(/ \d$/, '')}. ${cover ? `${cover} était posé${naked.length ? `, mais pas sur ${nm(naked)}` : ' : il manquait des PV ou de la mitigation'}.` : 'Aucun limit break de tank vu dans le log à ce moment.'}`, dead);
      }
    };
    return { diedBy, dies, shared, list, dodge, gale, dive, cannon, raid };
  };

  const seats = (x0, plan) => {
    const { P, ids, at, alive, reached } = x0;
    if (!plan || !reached(plan.seatAt)) return;
    const up = ids.filter((id) => alive(id, plan.seatAt)), put = (l, names) => {
      const r = nearest(l, names.map((n) => ({ n })), (id) => at(id, plan.seatAt) || C, (q) => ({ x: C.x + plan.on[q.n][0], y: C.y + plan.on[q.n][1] }));
      for (const id in r) P[id].seat = r[id].n;
    };
    for (const [k, names] of CLASS) put(up.filter((id) => kind(P[id]) === k), names);
    const used = ids.map((id) => P[id].seat);
    put(up.filter((id) => !P[id].seat), CLASS.flatMap(([, n]) => n).filter((n) => !used.includes(n)));
  };

  const RUN = {
    arrow1: (x, k) => {
      k.raid('memory', 'Cosmo Memory', A.MEMORY, 0);
      k.gale('gale1', 'Flash Gale 1', 3, 11, 5);
      k.dodge('arrow', 'Cosmo Arrow', [A.ARROW1, A.ARROW2], [14, 31], 16.4, 30.6, 'les lignes avancent de 5 y toutes les 2 s');
      k.dive(31.6);
      k.gale('gale2', 'Flash Gale 2', 36, 46, 39.1);
      return 42.3;
    },
    cannon1: (x, k) => {
      k.dodge('exa', 'Exaflares', [A.EXA1, A.EXA], [5, 19], 7, 17.5, 'cercles de 8 y qui avancent de 8 y par seconde');
      k.dodge('puddles', 'Flaques', [A.PUDDLE6], [6, 20], 8, 18.4, 'une série de flaques toutes les 2 s, posées sous les joueurs');
      k.cannon(21.2, 29.5);
      k.gale('gale', 'Flash Gale', 31, 41, 34.4);
      return 37.7;
    },
    arrow2: (x, k) => {
      k.dodge('arrow', 'Cosmo Arrow', [A.ARROW1, A.ARROW2], [0.5, 17], 2, 14.6, 'les lignes avancent de 5 y toutes les 2 s');
      k.cannon(11.2, 19.5);
      k.gale('gale', 'Flash Gale', 21, 31, 24.4);
      return 27.6;
    },
    cannon2: (x, k) => {
      k.dodge('exa', 'Exaflares', [A.EXA1, A.EXA], [5, 19], 7, 17.5, 'cercles de 8 y qui avancent de 8 y par seconde');
      k.dodge('puddles', 'Flaques', [A.PUDDLE6], [6, 20], 8, 18.4, 'une série de flaques toutes les 2 s, posées sous les joueurs');
      k.dive(21.15);
      k.gale('gale', 'Flash Gale', 25.5, 36, 28.7);
      return 32;
    },
    meteor: (x, k) => {
      const { d, P, ids, at, alive, hitsOf, inWin, uniq, nm, reached, add, na } = x;
      k.dodge('puddles', 'Flaques', [A.METEOR_PUDDLE], [1, 14], 4, 5, 'cercles de 10 y posés sous les joueurs');
      const round = (n, a, b, tRef) => {
        const hits = hitsOf([A.METEOR_SPREAD], a, b), cid = `spread${n}`, title = `Spreads ${n}`;
        if (!hits.length) return na(cid, tRef, title);
        const c = {}; hits.forEach((h) => (c[h.tgt] ??= []).push(h));
        const pack = k.shared(hits), twice = Object.keys(c).filter((id) => c[id].length > 1), bad = uniq([...pack.flat(), ...twice]);
        const parts = pack.map((q) => { const e = q.length === 2 ? dist(at(q[0], hits[0].t), at(q[1], hits[0].t)) : 99; return `${k.list(q)} dans le même spread${e < 5.5 ? ` (${e.toFixed(1)} y, il en faut plus de 5)` : ''}`; });
        parts.push(...twice.filter((id) => !pack.flat().includes(id)).map((id) => `{${id}} touché ${c[id].length} fois`));
        const weak = Object.keys(c).filter((id) => !bad.includes(id) && k.diedBy([id], c[id][0].t, 1.5));
        if (weak.length) parts.push(`${k.dies(weak)} sur un seul spread : regarder les PV`);
        add(cid, hits[0].t, title, [...bad, ...weak].some((id) => c[id].some((h) => k.diedBy([id], h.t))) ? 'fail' : parts.length ? 'warn' : 'ok', parts.length ? `${parts.join(' ; ')}.` : 'Un spread par joueur.', [...bad, ...weak]);
      };
      round(1, 3.5, 8, 5.2); round(2, 9.5, 14, 11.2);
      const boom = d.hits.find((h) => h.ab === A.COMET_WIPE && inWin(h, 8, 22));
      if (boom) add('comets', boom.t, 'Comètes', 'fail', 'Au moins une comète n’a pas été détruite à temps et a explosé sur le groupe.');
      else if (reached(16.5)) add('comets', 15.5, 'Comètes', 'ok', 'Toutes les comètes détruites à temps.');
      else na('comets', 15.5, 'Comètes');
      d.icons.forEach((i) => { if (P[i.id] && i.icon === TOP.FLARE && inWin(i, 10, 21)) P[i.id].flare = true; });
      const st = uniq(hitsOf([A.METEOR_STACK], 18, 28).map((h) => h.tgt)), fl = hitsOf([A.METEOR_FLARE], 18, 28), t = (d.hits.find((h) => [A.METEOR_STACK, A.METEOR_FLARE].includes(h.ab) && inWin(h, 18, 28))?.t) ?? 23.2;
      if (st.length || fl.length) {
        const hold = ids.filter((id) => P[id].flare), up = ids.filter((id) => alive(id, t - 0.3)), out = up.filter((id) => !P[id].flare && !st.includes(id)), wrong = hold.filter((id) => st.includes(id)), parts = [];
        if (wrong.length) parts.push(`${nm(wrong)} (flare) dans le stack`);
        if (out.length) parts.push(`${nm(out)} hors du stack`);
        const died = uniq([...st, ...fl.map((h) => h.tgt)]).filter((id) => k.diedBy([id], t));
        const gap = Math.min(...hold.flatMap((a) => hold.filter((b) => b > a).map((b) => dist(at(a, t) || C, at(b, t) || C))));
        if (died.length) parts.push(`${k.dies(died)}${Number.isFinite(gap) ? ` (flares les plus proches : ${gap.toFixed(0)} y d’écart)` : ''}`);
        add('flares', t, 'Flares et stack', died.length ? 'fail' : parts.length ? 'warn' : 'ok', parts.length ? `${parts.join(' ; ')}.` : `Flares sur ${nm(hold)}, stack à ${st.length}.`, uniq([...wrong, ...out, ...died]));
      } else na('flares', 23.2, 'Flares et stack');
      return 24.5;
    },
    magic: (x, k) => {
      const { d, reached, add, na } = x;
      k.raid('magic1', 'Magic Number 1', A.MAGIC, 0);
      k.raid('magic2', 'Magic Number 2', A.MAGIC, 16.15);
      const end = d.hits.find((h) => h.ab === A.ENRAGE6);
      if (end) add('enrage', end.t, 'Enrage', 'fail', 'Le boss a fini son dernier cast : il manquait des dégâts.');
      else if (reached(18)) add('enrage', Math.min(d.end, 55), 'Enrage', 'ok', 'Le pull se termine avant l’enrage.');
      else na('enrage', 55, 'Enrage');
      return 17;
    },
  };

  // Les unités qui tirent les lignes et les cercles sont réutilisées : le log leur prête parfois leur place d'avant.
  // Le motif est fixe, on le redessine donc à partir des premiers tirs.
  const rows = (raw, end) => {
    const one = raw.filter((h) => h.ab === A.ARROW1 && dist(h, C) > 10), T1 = one[0]?.t;
    if (T1 === undefined) return raw;
    const mid = (h) => Math.abs(h.x - C.x) < 5 || Math.abs(h.y - C.y) < 5, start = one.filter((h) => h.t < T1 + 1), first = start.filter(mid).length * 2 > start.length;
    // Une croix centrale qui s'ouvre, un carré extérieur qui se referme puis ressort, à 2 s d'écart
    const IN = [0, 7.5, 12.5, 17.5], OUT = [15, 7.5, 2.5, 2.5, 7.5, 12.5, 17.5], list = [];
    for (const [off, t0] of [[first ? IN : OUT, T1], [first ? OUT : IN, T1 + 2.02]]) off.forEach((o, k) => {
      const due = t0 + 2.02 * k, t = raw.map((h) => h.t).sort((a, b) => Math.abs(a - due) - Math.abs(b - due))[0], at = Math.abs(t - due) < 0.6 ? t : due;
      if (due > end + 2) return;
      for (const s of o ? [-o, o] : [0]) list.push({ t: at, ab: k ? A.ARROW2 : A.ARROW1, x: C.x + s, y: C.y - 20, h: 0 }, { t: at, ab: k ? A.ARROW2 : A.ARROW1, x: C.x - 20, y: C.y + s, h: Math.PI / 2 });
    });
    return list.sort((a, b) => a.t - b.t);
  };
  const flares = (raw, end) => {
    const one = raw.filter((h) => h.ab === A.EXA1 && dist(h, C) > 15);
    if (!one.length) return raw;
    // Sept cercles par ligne, 8 y vers le centre à chaque fois
    return one.flatMap((o) => [0, 1, 2, 3, 4, 5, 6].map((k) => {
      const n = dist(o, C), due = o.t + 1.02 * k, p = { x: o.x + (C.x - o.x) / n * 8 * k, y: o.y + (C.y - o.y) / n * 8 * k };
      return { ...o, ...p, ab: k ? A.EXA : A.EXA1, t: raw.find((h) => Math.abs(h.t - due) < 0.35 && dist(h, p) < 1.5)?.t ?? due };
    })).filter((h) => h.t < end + 1).sort((a, b) => a.t - b.t);
  };

  const analyze = (key) => (pull) => {
    const x0 = TOP.context(pull, key), k = tools(x0), { d, P, ids, inWin } = x0;
    x0.roster(-0.5);
    const last = x0.checks?.at?.(-1);
    if (last?.status === 'fail') last.status = 'warn'; // l'erreur est dans un bloc précédent
    seats(x0, PLAN[key]);
    const tDone = RUN[key](x0, k);
    const once = (l) => { const s = new Set(); return l.filter((h) => { const q = `${h.t.toFixed(1)}|${Math.round(h.x)}|${Math.round(h.y)}|${h.tgt && [A.WC_PROTEAN, A.METEOR_SPREAD, A.GALE, A.DIVE_TANK].includes(h.ab) ? h.tgt : ''}`; return Number.isFinite(h.x) && !s.has(q) && s.add(q); }); };
    const shots = (abs) => once(d.hits.filter((h) => abs.includes(h.ab) && inWin(h, -1, 70)));
    const arrow = rows(shots([A.ARROW1, A.ARROW2]), d.end), exa = flares(shots([A.EXA1, A.EXA]), d.end), pud = shots([A.PUDDLE6]);
    const { circle, ray, any } = TOP.depth, waves = (l, abs, shape) => {
      const out = [];
      for (const h of l) { const w = out.at(-1); if (w && h.t - w.t < 0.25) w.l.push(h); else out.push({ t: h.t, l: [h] }); }
      return out.filter((w) => x0.reached(w.t + 0.3)).map((w) => ({ t: w.t, depth: any(w.l.map(shape)), hit: x0.struckBy(abs, w.t - 0.3, w.t + 0.3) }));
    };
    x0.settle([
      ...waves(arrow, [A.ARROW1, A.ARROW2], (h) => ray(h, h.h, h.ab === A.ARROW1 ? 5 : 2.5)),
      ...waves(exa, [A.EXA1, A.EXA], (h) => circle(h, 8)), ...waves(pud, [A.PUDDLE6], (h) => circle(h, 6)),
    ]);
    // Comètes et météore : de leur apparition (ou du premier coup reçu) à leur mort
    const rocks = Object.keys(d.npcs).filter((id) => [N.METEOR, N.COMET].includes(d.npcs[id].base) && d.pos[id]?.length).map((id) => ({ x: d.pos[id][0].x, y: d.pos[id][0].y, big: d.npcs[id].base === N.METEOR, a: d.pos[id][0].t, b: d.gone[id] ?? 15.5 }));
    const other = (PLAN[key]?.list || []).map(([, , on, when]) => !x0.follows(when, (id) => on[P[id].seat] && { x: C.x + on[P[id].seat][0], y: C.y + on[P[id].seat][1] }));
    if (other[0]) for (const id of ids) P[id].seat2 = '–';
    return { ...x0, rocks, other: other.some(Boolean), others: other, shots: { arrow, exa, pud, big: shots([A.METEOR_PUDDLE]), wc: shots([A.WC_PROTEAN]), charge: shots([A.WC_CHARGE]), gale: shots([A.GALE]), tb: shots([A.DIVE_TANK]), stk: shots([A.DIVE_STACK, A.METEOR_STACK]), spread: shots([A.METEOR_SPREAD]), flare: shots([A.METEOR_FLARE]) },
      ...x0.finish(tDone, { planned: (x) => key === 'magic' && P[x.id].role === 'tank' && x.ab === A.MAGIC }) };
  };

  const expected = (r, id, t) => {
    const s = r.P[id].seat, w = s && PLAN[r.key]?.list.find(([a, b], i) => t >= a && t <= b && !r.others[i]);
    return w ? { x: C.x + w[2][s][0], y: C.y + w[2][s][1] } : null;
  };

  const under = (r, t, { hot, circle, ray, COL }) => {
    const q = r.shots, zone = (h, lead, tail, draw) => { if (hot(h.t - lead, h.t + tail)) draw(t > h.t - 0.25); };
    const on = (h) => (r.P[h.tgt] && r.at(h.tgt, Math.min(t, h.t))) || h;
    for (const h of q.arrow) zone(h, h.ab === A.ARROW1 ? 4 : 1.9, TOP.LAND, (now) => ray(h, h.h, h.ab === A.ARROW1 ? 5 : 2.5, 44, `rgba(255,140,70,${now ? 0.5 : 0.16})`));
    for (const h of q.exa) zone(h, h.ab === A.EXA1 ? 4 : 1, TOP.LAND, (now) => circle(h, 8, `rgba(255,140,70,${now ? 0.42 : 0.14})`));
    for (const h of q.pud) zone(h, 2, TOP.LAND, (now) => circle(h, 6, `rgba(255,107,98,${now ? 0.42 : 0.15})`));
    for (const h of q.big) zone(h, 3, TOP.LAND, (now) => circle(h, 10, `rgba(255,107,98,${now ? 0.42 : 0.15})`));
    for (const h of q.wc) zone(h, 1, TOP.LAND, (now) => ray(C, ang(sub(on(h), C)), 4, 44, `rgba(100,173,255,${now ? 0.4 : 0.14})`));
    for (const h of q.charge) zone(h, 4, TOP.LAND, (now) => { const far = r.d.hits.filter((x) => x.ab === h.ab && Math.abs(x.t - h.t) < 0.3 && r.P[x.tgt]).map((x) => r.at(x.tgt, h.t)).filter(Boolean).sort((a, b) => dist(b, C) - dist(a, C))[0]; if (far) ray(C, ang(sub(far, C)), 4, 44, `rgba(255,215,94,${now ? 0.4 : 0.13})`); });
    for (const h of q.gale) zone(h, 1, TOP.LAND, (now) => circle(on(h), 5, `rgba(255,107,98,${now ? 0.45 : 0.16})`));
    for (const h of q.tb) zone(h, 2.4, TOP.LAND, (now) => circle(on(h), 8, `rgba(255,107,98,${now ? 0.4 : 0.14})`));
    for (const h of q.spread) zone(h, 1.5, TOP.LAND, (now) => circle(on(h), 5, `rgba(255,181,71,${now ? 0.45 : 0.15})`));
    for (const h of q.flare) zone(h, 6, TOP.LAND, () => { for (const id of r.ids) { const p = r.P[id].flare && r.alive(id, t) && r.at(id, t); if (p) circle(p, 7, 'rgba(255,107,98,.05)', COL.danger, 1); } });
    const st = q.stk[0];
    if (st) zone(st, 2.4, TOP.LAND, (now) => { const l = r.d.hits.filter((x) => x.ab === st.ab && Math.abs(x.t - st.t) < 0.3 && r.P[x.tgt]).map((x) => r.at(x.tgt, Math.min(t, st.t))).filter(Boolean); if (l.length) circle({ x: l.reduce((n, p) => n + p.x, 0) / l.length, y: l.reduce((n, p) => n + p.y, 0) / l.length }, 6, `rgba(255,215,94,${now ? 0.4 : 0.14})`, 'rgba(255,215,94,.7)', 1.5); });
  };
  const over = (r, t, { hot, circle, text, pt, COL }) => {
    circle(C, 1.4, 'rgba(255,107,98,.25)', COL.danger, 1.5);
    for (const q of r.rocks) if (hot(q.a, q.b)) { circle(q, q.big ? 2.4 : 1.6, 'rgba(170,140,110,.55)', '#c9a27a', 1.5); text(q.big ? 'Météore' : 'Comète', pt(q)[0], pt(q)[1], '#fff', 10); }
  };

  const place = ['Place', (p) => p.seat2 || p.seat || '–'], oops = ['Touché par', (p) => [...new Set(p.oops)].join(', ') || '–'], wave = ['Wave Cannon', (p) => (p.wave ? `vague ${p.wave}` : '–')];
  const COLS = {
    arrow1: [['Cosmo Memory', (p) => p.cover.memory || '–'], oops], cannon1: [place, wave, oops], arrow2: [place, wave, oops], cannon2: [oops],
    meteor: [place, ['Fin', (p) => (p.flare ? 'flare' : 'stack')], oops], magic: [['Magic Number 1', (p) => p.cover.magic1 || '–'], ['Magic Number 2', (p) => p.cover.magic2 || '–']],
  };
  const NOTE = {
    arrow1: 'Pas de placement LPDU affiché : la strat n’en fixe pas pour ce bloc.', cannon2: 'Pas de placement LPDU affiché : la strat n’en fixe pas pour ce bloc.', magic: 'Protégé : sous le limit break d’un tank. Le tank qui le lance meurt en général sur le coup, c’est prévu.',
  };
  for (const key in RUN) Object.assign(TOP.MECHS[key], {
    analyze: analyze(key), expected, under, over,
    north: null,
    pairLine: () => null,
    color: (r, p) => p.role,
    tags: (r, p, t) => [p.flare && t > 15 && t < 23.6 && 'Flare'],
    badge: () => null,
    sort: (p) => `${{ tank: 0, heal: 1, dps: 2 }[p.role] ?? 3}${p.seat || p.job}`,
    columns: COLS[key],
    note: NOTE[key] ?? 'Place : position LPDU la plus proche parmi celles du rôle (R1 distance physique, R2 caster).',
  });
})();
