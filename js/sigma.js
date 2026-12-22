// Sigma : assignations, vérifications, placement de la strat LPDU.
(() => {
  const { A, S, N, C } = TOP;
  const { dist, norm, dir, ang, sub, D } = TOP.geo;
  const { frame, polar, nearest } = TOP;

  const DIR8 = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
  const SYMBOL = { circle: '○ Rond', cross: '✕ Croix', triangle: '△ Triangle', square: '□ Carré' };
  const LINE = ['cross', 'square', 'circle', 'triangle']; // ordre de la ligne en LPDU, d'Omega vers le centre
  const TOWER_R = 16; // distance des tours au centre
  const MARK = ['A', 'B', 'C', 'D', '1', '2', '3', '4'];
  // Tour de chaque repère (macro LPDU), selon le nombre de tours.
  const TOWER_OF = {
    5: { 1: 'N', 2: 'N', A: 'O', D: 'E', B: 'SO', 3: 'SO', C: 'SE', 4: 'SE' },
    6: { 1: 'NO', 2: 'NE', A: 'O', 3: 'O', D: 'E', 4: 'E', B: 'SO', C: 'SE' },
  };
  // Angle en degrés, sens horaire depuis le nord du repère F.
  const cw = (F, p) => { const l = F.loc(p); return Math.atan2(l.x, -l.z) / D; };
  const to8 = (a) => DIR8[((Math.round(a / 45) % 8) + 8) % 8];
  const wrap = (a) => norm(a * D) / D;
  const northOf = (list) => {
    const v = list.reduce((s, p) => ({ x: s.x - (p.x - C.x), y: s.y - (p.y - C.y) }), { x: 0, y: 0 });
    const n = Math.hypot(v.x, v.y);
    return n > 1 ? frame({ x: v.x / n, y: v.y / n }) : null;
  };

  const analyze = (pull) => {
    const x0 = TOP.context(pull, 'sigma');
    const { d, P, ids, at, alive, has, base, hitsOf, inWin, uniq, nm, reached, add, na, roster, helloWorld, finish } = x0;
    for (const id of ids) Object.assign(P[id], { prey: false, spot: null, seenAt: null, mark: null, tower: null, arm1: false, arm2: false });
    const first = (abs, a, b) => [...d.casts, ...d.hits].filter((e) => abs.includes(e.ab) && inWin(e, a, b)).sort((p, q) => p.t - q.t)[0];

    // --- Repères ---
    const isArm = (id) => base(id) === N.ARM_R || base(id) === N.ARM_L;
    const armsIn = (a, b) => {
      const out = {};
      for (const id in d.pos) if (isArm(id)) { const p = d.pos[id].findLast((q) => inWin(q, a, b) && dist(q, C) > 10); if (p) out[id] = { id, x: p.x, y: p.y }; }
      for (const h of d.hits) if (h.ab === A.PULSE_S && inWin(h, a, b) && dist(h, C) > 10) out[h.id] = { id: h.id, x: h.x, y: h.y };
      return Object.values(out);
    };
    const bossIn = (a, b) => { for (const id in d.pos) if (base(id) === N.BOSS) { const p = d.pos[id].findLast((q) => inWin(q, a, b) && dist(q, C) > 5); if (p) return p; } return null; };
    const armsA = armsIn(4, 24), armsB = armsIn(36, 63);
    const facing = (p) => p && northOf([{ x: 2 * C.x - p.x, y: 2 * C.y - p.y }]);
    const F = armsA.length === 2 ? northOf(armsA) : facing(bossIn(3, 22));
    const dbl = d.casts.find((c) => (c.ab === A.STEEL || c.ab === A.BLIZZARD) && inWin(c, 40, 60));
    const F2 = facing(dbl && dist(dbl, C) > 5 ? dbl : null) || (armsB.length === 2 ? northOf(armsB) : facing(bossIn(36, 58)));

    // --- Paires, marques ---
    for (const i of d.icons) {
      if (!P[i.id] || !inWin(i, 0, 24)) continue;
      if (TOP.PAIR[i.icon]) P[i.id].color = TOP.PAIR[i.icon];
      if (i.icon === TOP.PREY) P[i.id].prey = true;
    }
    const tPrey = d.icons.find((i) => i.icon === TOP.PREY && inWin(i, 5, 24))?.t ?? null;
    const pairs = [];
    const link = (a, b) => { if (a !== b && P[a] && P[b] && !P[a].partner && !P[b].partner) { P[a].partner = b; P[b].partner = a; pairs.push({ ids: [a, b], color: P[a].color }); } };
    d.tethers.forEach((x) => { if (x.k === '00DE' && inWin(x, 0, 12)) link(x.a, x.b); });
    for (const c of LINE) { const l = ids.filter((id) => P[id].color === c); if (l.length === 2) link(...l); }
    const glitch = d.gains.some((g) => g.st === S.MID && inWin(g, 0, 12)) ? 'mid' : d.gains.some((g) => g.st === S.REMOTE && inWin(g, 0, 12)) ? 'remote' : null;
    const range = glitch === 'mid' ? 'entre 20 et 26 y' : 'au moins 34 y';

    const tWave = first([A.WAVE], 15, 30)?.t ?? 22.4;
    const tPush = first([A.PUSH], 24, 40)?.t ?? null;
    const tTower = d.hits.find((h) => [A.TOWER1, A.TOWER2, A.TOWER_WIPE].includes(h.ab) && inWin(h, 28, 42))?.t ?? null;

    // Place prévue par la strat, d'après l'ordre réel des colonnes quand les marques tombent.
    if (F && tPrey !== null && pairs.length === 4 && ids.filter((id) => P[id].prey).length === 6) {
      const l = pairs.map((q) => {
        const e = q.ids.map((id) => ({ id, ...F.loc(at(id, tPrey) || C) })).sort((a, b) => a.x - b.x);
        return { ids: e.map((x) => x.id), z: e[0].z + e[1].z, n: q.ids.filter((id) => P[id].prey).length };
      }).sort((a, b) => a.z - b.z);
      const two = l.filter((q) => q.n === 2), one = l.filter((q) => q.n === 1);
      if (two.length === 2 && one.length === 2) {
        const set = (id, a) => { P[id].spot = a; };
        set(two[0].ids[0], 0); set(two[0].ids[1], 180);
        set(two[1].ids[0], 270); set(two[1].ids[1], 90);
        one.forEach((q, i) => q.ids.forEach((id) => set(id, P[id].prey ? (i ? 225 : 135) : i ? 45 : 315)));
      }
    }
    if (F && reached(tWave - 0.5)) for (const id of ids) { const p = at(id, tWave); if (p && alive(id, tWave - 0.2)) P[id].seenAt = cw(F, p); }

    roster();

    // 1. Écart de paire : le jeu pose Vulnerability Up tant qu'il n'est pas bon.
    const glitchCheck = (key, t, title, na0) => {
      if (!reached(t)) return na(key, na0, title);
      const both = pairs.filter((q) => q.ids.every((id) => alive(id, t - 0.2)));
      // Le malus multiplie les dégâts par dix ou plus : s'il a été retiré juste à temps, les coups restent normaux.
      const blow = (id) => Math.max(-1, ...d.hits.filter((h) => h.tgt === id && h.dmg > 0 && Math.abs(h.t - t) < 0.7).map((h) => h.dmg));
      const spared = (q) => q.ids.every((id) => blow(id) >= 0 && blow(id) < 250000);
      const bad = both.filter((q) => q.ids.some((id) => has(id, S.VULN, t - 0.05)) && !spared(q));
      const gap = (q) => { const [a, b] = q.ids.map((id) => at(id, t)); return a && b ? dist(a, b) : NaN; };
      // Le jeu a jugé l'écart mauvais : si la mesure dit le contraire, c'est qu'elle est trop vague.
      const vague = (q) => { const g = gap(q); return q.ids.some((id) => at(id, t)?.est) || (glitch === 'mid' ? g >= 20 && g <= 26 : g >= 34); };
      if (!bad.length) return add(key, t, title, both.length === 4 ? 'ok' : 'warn', both.length === 4 ? `Quatre paires au bon écart (${both.map((q) => `${gap(q).toFixed(0)} y`).join(', ')}).` : `${both.length} paires complètes sur 4.`);
      const hurt = bad.flatMap((q) => q.ids);
      const died = hurt.filter((id) => P[id].deathT !== null && P[id].deathT > t - 0.2 && P[id].deathT < t + 2.5);
      add(key, t, title, died.length ? 'fail' : 'warn',
        `${bad.map((q) => `{${q.ids[0]}} et {${q.ids[1]}} ${vague(q) ? `à environ ${gap(q).toFixed(0)} y (position approximative dans le log)` : `à ${gap(q).toFixed(1)} y`}`).join(' ; ')} : il faut ${range}. ${died.length ? `Le malus de dégâts a tué ${nm(died)}.` : 'Ils ont pris les dégâts avec le malus.'}`, hurt);
    };
    glitchCheck('glitch', tWave - 0.25, glitch === 'mid' ? 'Mid Glitch' : glitch ? 'Remote Glitch' : 'Glitch', 22.2);

    // 2. Wave Cannon et Hyper Pulse : huit attaques, une par joueur.
    const wave = hitsOf([A.WAVE, A.PULSE_S], 15, 30);
    if (wave.length) {
      const by = {};
      wave.forEach((h) => (by[h.tgt] ??= new Set()).add(`${h.ab}${h.id}`));
      wave.filter((h) => h.ab === A.PULSE_S).forEach((h) => { P[h.tgt].arm1 = true; });
      const multi = Object.keys(by).filter((id) => by[id].size > 1);
      const parts = multi.map((id) => {
        const me = at(id, tWave);
        const n = ids.filter((x) => x !== id && P[x].prey && at(x, tWave)).map((x) => ({ x, a: Math.abs(norm(ang(sub(at(x, tWave), C)) - ang(sub(me, C)))) / D })).sort((a, b) => a.a - b.a)[0];
        const arm = P[id].prey && P[id].arm1;
        return `{${id}} touché ${by[id].size} fois (${arm ? 'marqué par Wave Cannon et dans la ligne d’un bras' : n ? `{${n.x}} n’était qu’à ${n.a.toFixed(0)}° de lui` : 'attaques superposées'})`;
      });
      const none = ids.filter((id) => !by[id] && alive(id, tWave - 0.3));
      if (none.length) parts.push(`${nm(none)} ${none.length > 1 ? 'n’ont' : 'n’a'} rien pris`);
      add('wave', tWave, 'Wave Cannon et Hyper Pulse', multi.length ? 'fail' : none.length ? 'warn' : 'ok',
        parts.length ? parts.join(' ; ') + '.' : `Une attaque par joueur. Bras pris par ${nm(ids.filter((id) => P[id].arm1))}.`, multi);
    } else na('wave', 22.4, 'Wave Cannon et Hyper Pulse');

    // 3. Discharger
    if (tPush !== null) {
      const fell = d.deaths.filter((x) => P[x.id] && x.t > tPush && x.t < tPush + 3.2 && !d.hits.some((h) => h.tgt === x.id && h.dmg > 0 && h.t > x.t - 1.5 && h.t <= x.t + 0.1)
        && !(dist(at(x.id, tPush) || { x: 0, y: 0 }, C) < 5)).map((x) => x.id); // à moins de 5 y du centre, 13 y de recul ne mènent pas au mur
      if (fell.length) add('push', tPush, 'Discharger', 'fail', `${nm(fell)} : mort juste après la poussée, sans dégât reçu. Départ trop loin du centre pour 13 y de recul.`, fell);
      else if (reached(tPush + 2)) add('push', tPush, 'Discharger', 'ok', 'Personne projeté dans le mur.');
      else na('push', tPush, 'Discharger');
    } else na('push', 30.9, 'Discharger');

    // 4. Tours
    let towers = d.spawns.filter((s) => (base(s.id) === N.TOWER1 || base(s.id) === N.TOWER2) && inWin(s, 20, 36) && s.x > 60)
      .map((s) => ({ id: s.id, x: s.x, y: s.y, t: s.t, need: base(s.id) === N.TOWER1 ? 1 : 2 }));
    if (towers.length < 5) {
      const src = {};
      d.hits.filter((h) => (h.ab === A.TOWER1 || h.ab === A.TOWER2) && inWin(h, 28, 42) && dist(h, C) > 5).forEach((h) => { src[h.id] ??= { id: h.id, x: h.x, y: h.y, t: 25.1, need: h.ab === A.TOWER1 ? 1 : 2 }; });
      if (Object.keys(src).length > towers.length) towers = Object.values(src);
    }
    if (towers.length < 5) {
      // FFLogs ne place pas les tours : on les déduit des joueurs touchés. Elles sont au bord, tous les 22,5°.
      const by = {};
      hitsOf([A.TOWER1, A.TOWER2], 28, 42).forEach((h) => { (by[h.id] ??= { need: h.ab === A.TOWER1 ? 1 : 2, at: [], hit: [] }).at.push(at(h.tgt, h.t) || C); by[h.id].hit.push(h.tgt); });
      const est = Object.entries(by).map(([id, w]) => {
        const mid = { x: w.at.reduce((s, p) => s + p.x, 0) / w.at.length, y: w.at.reduce((s, p) => s + p.y, 0) / w.at.length };
        const h = Math.round(ang(sub(mid, C)) / (22.5 * D)) * 22.5 * D, v = dir(h);
        return { id, x: C.x + TOWER_R * v.x, y: C.y + TOWER_R * v.y, t: 25.1, need: w.need, hit: uniq(w.hit) };
      });
      if (est.length > towers.length) towers = est;
    }
    // Six tours : nord à l'opposé de leur somme. Cinq : c'est la tour à deux joueurs isolée des deux autres.
    let FT = null;
    if (towers.length === 6) FT = northOf(towers);
    else if (towers.length === 5) {
      const two = towers.filter((w) => w.need === 2);
      const top = two.map((w) => ({ w, e: Math.min(...two.filter((o) => o !== w).map((o) => dist(o, w))) })).sort((a, b) => b.e - a.e)[0]?.w;
      FT = two.length === 3 ? facing(top) : null;
    }
    if (FT) for (const w of towers) {
      const l = FT.loc(w), side = l.x < 0 ? 'O' : 'E';
      w.name = (towers.length === 5) === (w.need === 1) ? side : Math.abs(l.x) < 2 ? 'N' : (l.z < 0 ? 'N' : 'S') + side;
    } else towers.forEach((w, i) => { w.name = `n°${i + 1}`; });
    // Repère au sol de chaque joueur au moment des Wave Cannon, qui donne sa tour.
    if (F) {
      const marks = MARK.map((k, i) => ({ k, a: x0.marks[i] && dist(x0.marks[i], C) > 3 ? ang(sub(x0.marks[i], C)) : (180 - (i < 4 ? i * 90 : 45 + (i - 4) * 90)) * D }));
      const label = (a) => { const h = ang(sub(polar(F, a, 10), C)); return marks.map((m) => ({ k: m.k, e: Math.abs(norm(m.a - h)) })).sort((p, q) => p.e - q.e)[0].k; };
      const seen = ids.map((id) => (P[id].seenAt === null ? null : label(P[id].seenAt)));
      const good = ids.length === 8 && !seen.includes(null) && new Set(seen).size === 8;
      ids.forEach((id, i) => { P[id].mark = good ? seen[i] : P[id].spot !== null ? label(P[id].spot) : null; });
    }
    const plan = (id) => towers.find((w) => w.name === TOWER_OF[towers.length]?.[P[id].mark]) || null;
    glitchCheck('glitch2', (tTower ?? 34.9) - 0.1, 'Glitch dans les tours', 34.8);
    if (tTower !== null) {
      for (const w of towers) {
        w.in = w.hit || ids.filter((id) => alive(id, tTower - 0.2) && dist(at(id, tTower) || { x: 0, y: 0 }, w) <= 3.2);
        if (FT || !w.hit) w.in.forEach((id) => { P[id].tower = w.name; });
      }
      const wipe = d.hits.some((h) => h.ab === A.TOWER_WIPE && inWin(h, 28, 44));
      const off = towers.filter((w) => w.in.length !== w.need);
      const stray = towers.some((w) => w.hit) ? ids.filter((id) => alive(id, tTower - 0.2) && !towers.some((w) => w.in.includes(id))) : [];
      const txt = off.map((w) => {
        const due = ids.filter((id) => plan(id) === w);
        return `Tour ${w.name} (${w.need} joueur${w.need > 1 ? 's' : ''}) : ${w.in.length ? nm(w.in) : 'personne'}${due.length === w.need ? `, la strat LPDU y attend ${nm(due)}` : ''}`;
      });
      if (wipe) add('towers', tTower, 'Tours', 'fail', off.length ? txt.join('. ') + '.' : stray.length ? `Tour ratée. ${nm(stray)} : dans aucune des tours réussies.` : 'Tour ratée, sans que les positions du log disent laquelle.', uniq(stray.length ? stray : off.flatMap((w) => [...w.in, ...ids.filter((id) => plan(id) === w)])));
      else add('towers', tTower, 'Tours', 'ok', `${towers.length || 'Toutes les'} tours prises${FT ? ` : ${towers.map((w) => `${w.name} ${nm(w.in) || '?'}`).join(' ; ')}` : ''}.`);
    } else na('towers', 34.9, 'Tours');

    // 5. Rear Lasers
    const spin = d.icons.find((i) => TOP.ICON[i.icon] && base(i.id) === N.REAR && inWin(i, 34, 50)) || d.icons.find((i) => TOP.ICON[i.icon] && !P[i.id] && inWin(i, 34, 50));
    const shots = [];
    d.hits.filter((h) => (h.ab === A.REAR1 || h.ab === A.REAR) && inWin(h, 40, 62)).forEach((h) => { if (!shots.length || h.t - shots.at(-1) > 0.25) shots.push(h.t); });
    const rc = d.casts.find((c) => c.ab === A.REAR1);
    const rearH = rc?.h2 ?? (spin && at(spin.id, spin.t)?.h) ?? rc?.h ?? null;
    let rear = null;
    if (spin) {
      const t0 = shots[0] ?? (rc ? rc.t + 3 : spin.t + 9.9);
      const h0 = Number.isFinite(rearH) ? rearH : F2 ? ang(F2.eye) : null;
      rear = { tIcon: spin.t, rot: TOP.ICON[spin.icon], t0, h0, time: (k) => shots[k] ?? t0 + 0.6 * k };
    }
    const rh = hitsOf([A.REAR1, A.REAR], 40, 62);
    const cut = uniq(rh.map((h) => h.tgt));
    if (cut.length) {
      const tir = (id) => { const t = rh.find((h) => h.tgt === id).t; return shots.findIndex((s) => Math.abs(s - t) < 0.3) + 1; };
      add('rear', rh[0].t, 'Rear Lasers', 'fail', `${cut.map((id) => `{${id}} touché par le tir n°${tir(id)}`).join(' ; ')} sur 14.`, cut);
    } else if (shots.length && reached(shots[0] + 7.9)) add('rear', shots[0], 'Rear Lasers', 'ok', `Personne touché. Sens ${rear?.rot < 0 ? 'horaire' : 'antihoraire'}.`);
    else na('rear', 49, 'Rear Lasers');

    // 6. Superliminal Steel ou Optimized Blizzard III
    const steel = dbl ? dbl.ab === A.STEEL : null;
    const dblName = steel === null ? 'Steel ou Blizzard' : steel ? 'Superliminal Steel' : 'Optimized Blizzard III';
    const dh = hitsOf([A.STEEL, A.STEEL_L, A.STEEL_R, A.BLIZZARD], 40, 62);
    const tDbl = dh[0]?.t ?? (dbl ? dbl.t + 1.5 : null);
    const caught = uniq(dh.map((h) => h.tgt));
    if (caught.length) add('double', tDbl, dblName, 'fail', `${nm(caught)} touché${caught.length > 1 ? 's' : ''} : ${steel ? 'il faut suivre le laser au plus près pour rentrer entre les lames' : 'il faut attendre la croix avant de suivre le laser'}.`, caught);
    else if (tDbl !== null && reached(tDbl + 0.5)) add('double', tDbl, dblName, 'ok', 'Personne touché.');
    else na('double', 52, dblName);

    // 7. Hello, World et seconds bras
    const { near, far } = helloWorld(50, 68, 59.2);
    const tHW = near[0]?.t ?? far[0]?.t ?? 59.2;
    const ph = hitsOf([A.PULSE_S], 50, 68);
    if (ph.length) {
      const by = {}, jumped = new Set([...near, ...far].flatMap((s) => s.ids));
      ph.forEach((h) => { P[h.tgt].arm2 = true; (by[h.tgt] ??= new Set()).add(h.id); });
      const hit = Object.keys(by);
      const bad = hit.filter((id) => by[id].size > 1 || jumped.has(id));
      if (bad.length) add('arms', ph[0].t, 'Hyper Pulse', 'fail', `${bad.map((id) => `{${id}} touché ${jumped.has(id) ? 'par un bras et par Hello, World' : 'par les deux bras'}`).join(' ; ')}.`, bad);
      else if (hit.length !== 2) add('arms', ph[0].t, 'Hyper Pulse', 'warn', `Les deux bras ont touché ${hit.length} joueur${hit.length > 1 ? 's' : ''} : ${nm(hit)}.`, hit);
      else add('arms', ph[0].t, 'Hyper Pulse', 'ok', `Bras pris par ${nm(hit)}.`);
    } else na('arms', 59.2, 'Hyper Pulse');

    // 8. Dynamis : quatre joueurs à 2, quatre à 1, sinon Omega part mal.
    if (near.length + far.length === 6 && ids.length === 8) {
      const at2 = ids.filter((id) => P[id].dynamis === 2), at1 = ids.filter((id) => P[id].dynamis === 1), rest = ids.filter((id) => ![1, 2].includes(P[id].dynamis));
      const ok = at2.length === 4 && at1.length === 4;
      add('dynamis', tHW + 2.1, 'Dynamis', ok ? 'ok' : 'warn', `À 2 : ${nm(at2) || 'personne'}. À 1 : ${nm(at1) || 'personne'}.${rest.length ? ` ${rest.map((id) => `{${id}} à ${P[id].dynamis}`).join(', ')}.` : ''}${ok ? '' : ' Il faut quatre joueurs à 2 et quatre à 1 pour Omega.'}`, rest);
    } else na('dynamis', 61.3, 'Dynamis');

    // Rôles de la dernière partie, déduits de la place réelle la plus proche.
    const role = {};
    const tEnd = Math.min(d.end, tHW);
    if (F2 && rear && tEnd > 50) {
      const free = [];
      for (const id of ids) {
        if (P[id].hw === 'near') role[id] = { s: 180, a: 86, r: 10 };
        else if (P[id].hw === 'far') role[id] = { s: F2.loc(at(id, tEnd) || C).z < 0 ? 0 : 180, a: 0, r: 10 }; // des deux côtés, les sauts sont les mêmes
        else if (alive(id, tEnd)) free.push(id);
      }
      const seats = [[0, 0], [0, 45], [0, -45], [180, 0], [180, 79], [180, 98]].map(([s, a]) => ({ s, a, r: 19 }));
      Object.assign(role, nearest(free, seats, (id) => at(id, tEnd) || C, (q) => polar(F2, q.s - rear.rot * q.a, q.r)));
    }

    return { ...x0, F, F2, FT, pairs, glitch, armsA, armsB, tPrey, tWave, tPush, tTower, towers, plan, rear, dbl: dbl && { ...dbl, steel, t1: tDbl }, near, far, tHW, role, bad: (id, t) => has(id, S.VULN, t), ...finish(61) };
  };

  // Placement type de la strat LPDU, pour comparer dans le replay.
  const expected = (r, id, t) => {
    const p = r.P[id];
    if (t < (r.tTower ?? 34.9) + 0.3) {
      if (!r.F || t < 6) return null;
      if (r.tPrey === null || t < r.tPrey + 0.8) {
        const k = LINE.indexOf(p.color);
        if (k < 0 || !p.partner) return null;
        const x = (q) => r.F.loc(r.at(q, Math.min(r.tPrey ?? 13.4, r.end)) || C).x;
        return r.F.at(x(id) <= x(p.partner) ? -2 : 2, -(18 - 2.6 * k));
      }
      if (p.spot === null) return null;
      if (!r.towers.length || t < r.towers[0].t + 0.5) return polar(r.F, p.spot, r.glitch === 'mid' ? 11 : 19);
      const w = r.plan(id);
      if (!w) return null;
      // En Remote, on se met au bord de la tour opposé à son partenaire.
      const o = r.glitch === 'remote' && p.partner ? r.plan(p.partner) : null;
      const g = o ? { x: w.x + 2.5 * (w.x - o.x) / dist(w, o), y: w.y + 2.5 * (w.y - o.y) / dist(w, o) } : { x: w.x, y: w.y };
      if (t >= (r.tPush ?? 30.9)) return g;
      const n = dist(g, C), k = Math.max(0, n - 13) / n;
      return { x: C.x + (g.x - C.x) * k, y: C.y + (g.y - C.y) * k };
    }
    const q = r.role[id];
    if (!q || t < 42 || t > r.tHW + 2.1) return null;
    const wall = q.r > 15, gap = wall ? 25 : 40, a0 = -gap;
    const line = 9 * (t - r.rear.t0) / 0.6, over = t > r.rear.time(13) + 0.3;
    const back = q.a < a0; // bras resté en arrière : il attend la fin du laser
    let a = Math.max(a0, Math.min(back ? -10 : q.a, line - gap));
    if (r.dbl && t < r.dbl.t1 + 0.2) a = r.dbl.steel ? Math.min(a, 8) : a0;
    else if (r.dbl && !r.dbl.steel) a = Math.min(a, a0 + (wall ? 19 : 36) * (t - r.dbl.t1 - 0.2));
    if (over && back) a = q.a;
    if (over && t > r.tHW - 0.5) a = q.a;
    return polar(r.F2, q.s - r.rear.rot * a, q.r);
  };

  // Le nord passe d'Omega-M à Omega-F entre les deux moitiés.
  const frameAt = (r, t) => {
    if (!r.F || !r.F2) return r.F || r.F2;
    if (t <= 36) return r.F;
    if (t >= 38) return r.F2;
    const h = ang(r.F.eye);
    return frame(dir(h + norm(ang(r.F2.eye) - h) * (t - 36) / 2));
  };

  const under = (r, t, { hot, circle, ray, cone, COL }) => {
    // Tours
    if (r.towers.length && hot(r.towers[0].t, (r.tTower ?? 34.9) + 0.6)) for (const w of r.towers) {
      const n = r.ids.filter((id) => r.alive(id, t) && dist(r.at(id, t) || { x: 0, y: 0 }, w) <= 3).length;
      circle(w, 3, n === w.need ? 'rgba(87,207,140,.35)' : 'rgba(255,181,71,.2)', n === w.need ? COL.triangle : COL.amber, 2);
    }
    // Wave Cannon (demi-angle de 22,5° non vérifié) et bras
    if (hot(r.tWave - 0.3, r.tWave + 0.6)) for (const id of r.ids) if (r.P[id].prey) { const q = r.at(id, r.tWave); if (q) cone(C, ang(sub(q, C)), 22.5 * D, 40, 'rgba(255,181,71,.22)'); }
    for (const h of r.d.hits) if (h.ab === A.PULSE_S && r.P[h.tgt] && hot(h.t - 0.2, h.t + 0.6)) { const q = r.at(h.tgt, h.t); if (q) ray(h, ang(sub(q, h)), 3, 60, 'rgba(255,107,98,.35)'); }
    // Rear Lasers
    if (r.rear && r.rear.h0 !== null) {
      const { rot, h0, time, tIcon } = r.rear;
      const beam = (k, fill) => { for (const b of [0, Math.PI]) ray(C, h0 + rot * 9 * k * D + b, 6, 60, fill); };
      if (hot(tIcon, time(0) - 0.1)) beam(0, 'rgba(255,181,71,.16)');
      for (let k = 0; k < 14; k++) if (t >= time(k) - 0.1 && t < (k < 13 ? time(k + 1) - 0.1 : time(13) + 0.5)) beam(k, 'rgba(255,107,98,.4)');
    }
    // Lames ou croix
    if (r.dbl && hot(r.dbl.t, r.dbl.t1 + 0.4)) {
      const { x, y, steel } = r.dbl, h = r.dbl.h2 ?? r.dbl.h, fill = t > r.dbl.t1 - 0.2 ? 'rgba(180,120,255,.4)' : 'rgba(180,120,255,.2)';
      if (steel) for (const b of [90 * D, -90 * D]) { const v = dir(h + b); ray({ x: x + 4 * v.x, y: y + 4 * v.y }, h + b, 40, 40, fill); }
      else for (let i = 0; i < 4; i++) ray({ x, y }, h + i * 90 * D, 5, 60, fill);
    }
  };

  const over = (r, t, { g, s, pt, hot, circle, text, npcOn, COL }) => {
    if (r.F) npcOn(polar(r.F, 0, 20), 5, r.tWave + 1, 'Omega-M');
    if (r.F2) npcOn(polar(r.F2, 0, 20), 38, r.end, 'Omega-F');
    if (hot(-6, 3) || hot(r.tWave + 4, 31.5) || t > 63) circle(C, 1.4, 'rgba(255,107,98,.25)', COL.danger, 1.5);
    if (r.rear && hot(r.rear.tIcon, r.rear.time(13))) text(r.rear.rot > 0 ? '↺' : '↻', ...pt(C), '#fff', Math.max(20, s * 3), 700);
    for (const [arms, a, b] of [[r.armsA, 5, r.tWave + 0.6], [r.armsB, 38, r.tHW + 0.6]]) if (hot(a, b)) for (const u of arms) {
      // Le lien suit le joueur le plus éloigné.
      const x = r.d.tethers.findLast((q) => q.k === '0011' && q.t <= t && q.t > a - 3 && (q.a === u.id || q.b === u.id));
      const to = x && r.at(x.a === u.id ? x.b : x.a, t);
      if (to) { g.beginPath(); g.moveTo(...pt(u)); g.lineTo(...pt(to)); g.strokeStyle = '#c58bff'; g.lineWidth = 1; g.stroke(); }
      const [px, py] = pt(u); g.beginPath(); g.arc(px, py, 1.1 * s, 0, 7); g.fillStyle = '#4a3b52'; g.fill(); g.strokeStyle = '#c58bff'; g.lineWidth = 1.5; g.stroke();
    }
  };

  Object.assign(TOP.MECHS.sigma, {
    analyze, expected, under, over, frameAt,
    north: 'Omega en haut',
    pairLine: (r, q, t) => (t >= 3 && t < 35.1 && q.ids.every((id) => r.alive(id, t)) ? { solid: true, bad: q.ids.some((id) => r.bad(id, t)) } : null),
    tags: (r, p, t) => [p.hw && t > 3 && t < r.tHW + 0.5 && (p.hw === 'near' ? 'Near' : 'Distant')],
    badge: (r, p, t) => (p.prey && r.tPrey !== null && t >= r.tPrey && t < r.tWave + 0.2 ? ['!', 'danger'] : null),
    sort: (p) => `${LINE.indexOf(p.color)}${p.prey ? 1 : 0}`,
    columns: [
      ['Paire', (p) => SYMBOL[p.color] || '–'],
      ['Partenaire', (p, r, short) => (p.partner ? short(r.P[p.partner]) : '–')],
      ['Marque', (p) => (p.prey ? 'Wave Cannon' : p.arm1 ? 'Bras' : '–')],
      ['Place', (p) => (p.seenAt === null ? '–' : to8(wrap(p.seenAt)))],
      ['Tour', (p) => p.tower || '–'],
      ['Debuff', (p) => (p.hw === 'near' ? 'Near' : p.hw === 'far' ? 'Distant' : '–')],
      ['Second bras', (p) => (p.arm2 ? 'oui' : '–')],
    ],
    note: 'Place : relative à Omega-M. Tour : le nord est le côté qui compte le moins de tours. Lien de paire en rouge : écart non respecté.',
  });
})();
