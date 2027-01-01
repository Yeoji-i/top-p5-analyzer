// P2 Party Synergy : formes, écart des paires, laser, poussée et partages.
(() => {
  const { A, S, N, C } = TOP;
  const { dist, dir, ang, sub, D } = TOP.geo;
  const { polar } = TOP;
  const { draw, label } = TOP.arms;

  const LINE = ['cross', 'square', 'circle', 'triangle']; // ordre de la ligne en LPDU, de l'œil vers le bas
  const SHAPE = { circle: '○ Rond', cross: '✕ Croix', triangle: '△ Triangle', square: '□ Carré' };
  const ROW = [-15.4, -5, 5, 15.4]; // écart au centre sur l'axe de l'œil

  const analyze = (pull) => {
    const x0 = TOP.context(pull, 'synergy');
    const { d, P, ids, at, alive, base, npcAt, hitsOf, inWin, uniq, nm, reached, add, na, roster, glitchCheck, fellAfter, settle, struckBy, finish } = x0;
    for (const id of ids) Object.assign(P[id], { side: null, row: null, prey: false, plan: null, group: null });
    roster();

    // --- Formes, paires, œil ---
    for (const i of d.icons) {
      if (!P[i.id]) continue;
      if (TOP.PAIR[i.icon] && inWin(i, 0, 12)) P[i.id].color = TOP.PAIR[i.icon];
      if (i.icon === TOP.SPOTLIGHT && inWin(i, 14, 24)) P[i.id].prey = true;
    }
    const pairs = [];
    const link = (a, b) => { if (a !== b && P[a] && P[b] && !P[a].partner && !P[b].partner) { P[a].partner = b; P[b].partner = a; pairs.push({ ids: [a, b], color: P[a].color }); } };
    d.tethers.forEach((x) => { if (x.k === '00DE' && inWin(x, 0, 12)) link(x.a, x.b); });
    for (const c of LINE) { const l = ids.filter((id) => P[id].color === c); if (l.length === 2) link(...l); }
    const glitch = d.gains.some((g) => g.st === S.MID && inWin(g, 0, 12)) ? 'mid' : d.gains.some((g) => g.st === S.REMOTE && inWin(g, 0, 12)) ? 'remote' : null;
    const name = glitch === 'mid' ? 'Mid Glitch' : glitch ? 'Remote Glitch' : 'Glitch';
    const eye = npcAt(N.EYE, [A.LASER], -3, 26);
    const F = eye ? TOP.facing(ang(sub(eye, C))) : null;

    const tFire = d.hits.find((h) => h.ab === A.FIRE && inWin(h, 12, 22))?.t ?? 16.86;
    const tPush = d.hits.find((h) => h.ab === A.PUSH && inWin(h, 20, 28))?.t ?? 24.1;
    const tStack = d.hits.find((h) => h.ab === A.SPOTLIGHT && inWin(h, 25, 32))?.t ?? 28.36;

    // 1. Clones : un d'Omega-M, un d'Omega-F
    const seen = new Set();
    const zones = d.casts.filter((c) => TOP.arms.SHAPES[c.ab] && inWin(c, 6, 11.5) && !seen.has(c.id + c.ab) && seen.add(c.id + c.ab)).map((c) => ({ ...c, h: c.h2 ?? c.h }));
    const kit = zones.map((z) => `${TOP.arms.SHAPES[z.ab].who} ${TOP.arms.SHAPES[z.ab].weapon}`).sort().join(' et ');
    const tDodge = d.hits.find((h) => TOP.arms.HITS.includes(h.ab) && inWin(h, 8.5, 13))?.t ?? 10.46;
    const cut = hitsOf(TOP.arms.HITS, 8.5, 13);
    if (cut.length) add('dodge', tDodge, 'Clones', 'fail', `${uniq(cut.map((h) => h.tgt)).map((v) => `{${v}} touché par ${uniq(cut.filter((h) => h.tgt === v).map((h) => TOP.ABILITY_NAMES[h.ab])).join(' et ')}`).join(' ; ')} (${kit}).`, uniq(cut.map((h) => h.tgt)));
    else if (reached(tDodge + 0.4)) add('dodge', tDodge, 'Clones', 'ok', `Personne touché${kit ? ` (${kit})` : ''}.`);
    else na('dodge', 10.46, 'Clones');

    // 2. Écart des paires quand le feu tombe
    glitchCheck(pairs, glitch, 'glitch', tFire - 0.1, name, 16.7);

    // 3. Optimized Fire III : un feu par joueur, 7 y
    const fire = hitsOf([A.FIRE], 12, 22);
    const multi = (hits) => { const n = {}; hits.forEach((h) => (n[h.tgt] ??= new Set()).add(h.id)); return n; };
    if (fire.length) {
      const by = multi(fire), bad = Object.keys(by).filter((id) => by[id].size > 1);
      add('fire', tFire, 'Optimized Fire III', bad.length ? 'fail' : 'ok', bad.length ? `${bad.map((id) => {
        const n = ids.filter((x) => x !== id && alive(x, tFire - 0.2)).map((x) => ({ x, e: dist(at(x, tFire) || { x: 0, y: 0 }, at(id, tFire)) })).sort((a, b) => a.e - b.e)[0];
        return `{${id}} touché ${by[id].size} fois${n && n.e < 7.5 ? ` ({${n.x}} à ${n.e.toFixed(1)} y, il en faut plus de 7)` : ''}`;
      }).join(' ; ')}.${ids.some((id) => !alive(id, tFire - 0.2)) ? ' Les feux des morts retombent sur les vivants.' : ''}` : 'Un feu par joueur.', bad);
    } else na('fire', 16.86, 'Optimized Fire III');

    // 4. Optical Laser
    const burnt = uniq(hitsOf([A.LASER], 12, 26).map((h) => h.tgt)), tLaser = d.hits.find((h) => h.ab === A.LASER && inWin(h, 12, 26))?.t ?? 17.2;
    if (burnt.length) add('laser', tLaser, 'Optical Laser', 'fail', `${nm(burnt)} dans le laser : il fait 16 y de large, il faut être à plus de 8 y de l’axe de l’œil.`, burnt);
    else if (reached(tLaser + 0.3)) add('laser', tLaser, 'Optical Laser', 'ok', 'Personne dans le laser.');
    else na('laser', 17.2, 'Optical Laser');

    // Côté et rang de chacun quand le feu tombe
    if (F && reached(tFire - 1)) {
      const t = Math.min(tFire, d.end), loc = (id) => F.loc(at(id, t) || C);
      for (const k of [-1, 1]) ids.filter((id) => alive(id, t - 0.3) && Math.sign(loc(id).x) === k).sort((a, b) => loc(a).z - loc(b).z).forEach((id, i) => Object.assign(P[id], { side: k < 0 ? 'O' : 'E', row: i + 1 }));
    }

    // 5. Discharger : 13 y de recul depuis le centre
    const fell = fellAfter(tPush);
    if (fell.length) add('push', tPush, 'Discharger', 'fail', `${nm(fell)} : mort juste après la poussée, sans dégât reçu. Départ trop loin du centre pour 13 y de recul.`, fell);
    else if (reached(tPush + 2)) add('push', tPush, 'Discharger', 'ok', 'Personne projeté dans le mur.');
    else na('push', 24.1, 'Discharger');

    // 6. Cinq épées : le clone entouré de deux voisins à 45° donne le nord du groupe en LPDU
    const blades = [];
    for (const c of [...d.hits, ...d.casts]) if (c.ab === A.BLADEWORK && inWin(c, 25.5, 31) && Number.isFinite(c.x) && !blades.some((b) => dist(b, c) < 2)) blades.push({ x: c.x, y: c.y });
    const tBlade = d.hits.find((h) => h.ab === A.BLADEWORK && inWin(h, 25.5, 31))?.t ?? 28.45;
    let FK = null;
    const ring = blades.filter((b) => dist(b, C) > 8).map((b) => Math.round(ang(sub(b, C)) / (45 * D)) & 7);
    const top = ring.filter((k) => ring.includes((k + 1) & 7) && ring.includes((k + 7) & 7));
    if (ring.length === 5 && top.length === 1) FK = TOP.facing(top[0] * 45 * D);
    // Groupes LPDU : chacun part de son côté ; deux partages du même côté, et la paire du plus au sud échange.
    const preys = ids.filter((id) => P[id].prey);
    let swap = null;
    if (preys.length === 2 && ids.every((id) => P[id].side) && pairs.length === 4) {
      ids.forEach((id) => { P[id].plan = P[id].side; });
      if (P[preys[0]].side === P[preys[1]].side) {
        const low = P[preys[0]].row > P[preys[1]].row ? preys[0] : preys[1];
        if (P[low].partner && P[P[low].partner].side !== P[low].side) { swap = [low, P[low].partner]; swap.forEach((id) => { P[id].plan = P[id].side === 'O' ? 'E' : 'O'; }); }
      }
    }
    // Ouest de l'œil à l'ouest ; l'autre groupe à l'est en Remote, au sud en Mid
    const spotOf = (id) => (P[id].plan ? (P[id].plan === 'O' ? 270 : glitch === 'mid' ? 180 : 90) : null);

    // 7. Écart des paires, puis partages
    const g2 = glitchCheck(pairs, glitch, 'glitch2', tStack - 0.1, `${name} aux partages`, 28.4);
    if (g2.status !== 'na') g2.t = tStack + 0.02; // un écart raté ici vient le plus souvent d'un mauvais groupe : le partage se lit d'abord
    const shares = Object.values(hitsOf([A.SPOTLIGHT], 25, 32).reduce((o, h) => { (o[h.id] ??= new Set()).add(h.tgt); return o; }, {})).map((q) => [...q]);
    const swapText = swap ? ` Les deux partages étaient du même côté : en LPDU, {${swap[0]}} et {${swap[1]}} échangent.` : preys.length === 2 ? ' Un partage de chaque côté : pas d’échange.' : '';
    if (shares.length) {
      const up = ids.filter((id) => alive(id, tStack - 0.3)), hit = uniq(shares.flat()), none = up.filter((id) => !hit.includes(id)), both = hit.filter((id) => shares.filter((q) => q.includes(id)).length > 1);
      // Le groupe ouest est celui qui réunit le plus de joueurs attendus à l'ouest.
      const score = (q) => q.reduce((n, id) => n + (P[id].plan === 'O' ? 1 : P[id].plan ? -1 : 0), 0);
      const west = shares.length === 2 ? [...shares].sort((a, b) => score(b) - score(a))[0] : null;
      if (west) shares.forEach((q) => q.forEach((id) => { P[id].group = q === west ? 'O' : 'E'; }));
      const lost = west ? hit.filter((id) => P[id].plan && P[id].group !== P[id].plan && !both.includes(id)) : [];
      const ok = up.length === 8 && shares.length === 2 && shares.every((q) => q.length === 4) && !both.length;
      const died = d.deaths.some((x) => P[x.id] && x.t > tStack - 0.2 && x.t < tStack + 2);
      const parts = [ok ? `Quatre joueurs par partage : ${shares.map(nm).join(' / ')}.` : both.length ? `Les deux partages se chevauchent${up.length < 8 ? `, avec ${up.length} joueur${up.length > 1 ? 's' : ''} en vie` : ''}.` : `Partages à ${shares.map((q) => q.length).join(' et ')} au lieu de 4 et 4${up.length < 8 ? ` (${up.length} joueur${up.length > 1 ? 's' : ''} en vie)` : ''}.`];
      if (both.length) parts[0] += ` ${nm(both)} dans les deux.`;
      if (none.length) parts.push(`${nm(none)} dans aucun.`);
      if (!ok && lost.length && up.length === 8) parts.push(`En LPDU, ${nm(lost)} ${lost.length > 1 ? 'étaient attendus' : 'était attendu'} dans l’autre groupe.`);
      add('stacks', tStack, 'Spotlight', ok ? 'ok' : died ? 'fail' : 'warn', parts.join(' ') + (up.length === 8 ? swapText : ''), ok ? [] : uniq([...both, ...none, ...lost]));
    } else na('stacks', 28.36, 'Spotlight');

    // 8. Efficient Bladework des cinq clones
    const slashed = uniq(hitsOf([A.BLADEWORK], 25.5, 31).map((h) => h.tgt));
    if (slashed.length) add('blades', tBlade, 'Efficient Bladework', 'fail', `${nm(slashed)} dans le cercle d’un clone (10 y).`, slashed);
    else if (reached(tBlade + 0.3)) add('blades', tBlade, 'Efficient Bladework', 'ok', 'Personne touché.');
    else na('blades', 28.45, 'Efficient Bladework');

    const { circle, ray, any } = TOP.depth;
    settle([
      zones.length === 2 && reached(tDodge + 0.4) && { t: tDodge, depth: any(zones.map(TOP.arms.depth)), hit: struckBy(TOP.arms.HITS, 8.5, 13) },
      F && reached(tLaser + 0.3) && { t: tLaser, depth: ray(polar(F, 0, 24), ang(F.eye) + Math.PI, 8), hit: struckBy([A.LASER], 12, 26) },
      blades.length === 5 && reached(tBlade + 0.3) && { t: tBlade, depth: any(blades.map((b) => circle(b, 10))), hit: struckBy([A.BLADEWORK], 25.5, 31) },
    ].filter(Boolean));

    return { ...x0, F, FK, eye, pairs, glitch, zones, tDodge, tFire, tLaser, tPush, tStack, tBlade, blades, preys, spotOf, bad: (id, t) => x0.has(id, S.VULN, t), ...finish(29) };
  };

  const expected = (r, id, t) => {
    const p = r.P[id], k = LINE.indexOf(p.color);
    if (r.F && k >= 0 && p.side && t > 11.5 && t < r.tFire + 0.8) {
      const mate = p.partner && r.P[p.partner], x = (q) => r.F.loc(r.at(q, Math.min(r.tFire, r.end)) || C).x;
      const west = mate ? x(id) <= x(p.partner) : p.side === 'O';
      const row = r.glitch === 'remote' && !west ? 3 - k : k; // en Remote, la colonne est s'inverse
      return r.F.at((west ? -1 : 1) * (r.glitch === 'remote' && (row === 1 || row === 2) ? 18.2 : 11.2), ROW[row]);
    }
    const a = r.spotOf(id);
    if (r.FK && a !== null && t > 21 && t < r.tStack + 0.8) return polar(r.FK, a, t < r.tPush ? 3 : r.glitch === 'mid' ? 16 : 18.8);
    return null;
  };

  // L'œil en haut, puis le clone central des cinq.
  const frameAt = (r, t) => (r.F && r.FK ? TOP.turn(r.F, r.FK, (t - 19) / 1.5) : r.F || r.FK);

  const under = (r, t, G) => {
    const { hot, circle, ray } = G;
    if (hot(7, r.tDodge + 0.7)) for (const z of r.zones) draw(z, t > r.tDodge - 0.3, G);
    if (r.F && hot(4, r.tLaser + 0.5)) ray(polar(r.F, 0, 24), ang(r.F.eye) + Math.PI, 8, 60, `rgba(255,107,98,${t > r.tLaser - 0.3 ? 0.4 : 0.1})`);
    if (hot(r.tFire - 1.5, r.tFire + 0.7)) for (const id of r.ids) { const q = r.alive(id, t) && r.at(id, Math.min(t, r.tFire)); if (q) circle(q, 7, `rgba(255,181,71,${t > r.tFire - 0.2 ? 0.25 : 0.1})`); }
    if (hot(18.5, r.tBlade + 0.7)) for (const b of r.blades) circle(b, 10, `rgba(100,173,255,${t > r.tBlade - 0.3 ? 0.35 : 0.13})`);
    if (hot(17.8, r.tStack + 0.7)) for (const id of r.preys) { const q = r.at(id, Math.min(t, r.tStack)); if (q) circle(q, 6, `rgba(255,215,94,${t > r.tStack - 0.3 ? 0.4 : 0.14})`, 'rgba(255,215,94,.7)', 1.5); }
  };
  const over = (r, t, G) => {
    const { hot, circle, npcOn, COL } = G;
    if (r.eye) npcOn(r.eye, 4, r.tLaser + 0.6, 'Œil');
    if (hot(7, r.tDodge + 0.4)) for (const z of r.zones) label(z, G);
    if (hot(18.5, r.tPush + 0.3)) circle(C, 1.4, 'rgba(255,107,98,.25)', COL.danger, 1.5);
  };

  Object.assign(TOP.MECHS.synergy, {
    analyze, expected, under, over, frameAt,
    north: 'Œil en haut',
    pairLine: (r, q, t) => (t >= 3 && t < 30.1 && q.ids.every((id) => r.alive(id, t)) ? { solid: true, bad: t > 4.1 && q.ids.some((id) => r.bad(id, t)) } : null),
    shape: (r, p, t) => (t >= 3 ? p.color : null),
    tags: (r, p, t) => [p.prey && t > 17.8 && t < r.tStack + 0.5 && 'Partage'],
    badge: () => null,
    sort: (p) => `${LINE.indexOf(p.color)}${p.side === 'O' ? 0 : 1}`,
    columns: [
      ['Forme', (p) => SHAPE[p.color] || '–'],
      ['Partenaire', (p, r, short) => (p.partner ? short(r.P[p.partner]) : '–')],
      ['Place', (p) => (p.side ? `${p.side}${p.row}` : '–')],
      ['Partage', (p) => (p.prey ? 'cible' : '–')],
      ['Groupe', (p, r) => { const n = { O: 'ouest', E: r.glitch === 'mid' ? 'sud' : 'est' }; return p.group ? n[p.group] + (p.plan && p.plan !== p.group ? ` (LPDU : ${n[p.plan]})` : '') : '–'; }],
    ],
    note: 'Place : colonne ouest ou est, rang depuis l’œil. Groupe : relatif au clone central des cinq, après la poussée. Lien de paire en rouge : écart non respecté.',
  });
})();
