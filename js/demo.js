// Pulls simulés : produisent un vrai texte de log ACT, qui passe par le même parseur qu'un log réel.
// Les dégâts sont calculés à partir des positions, donc les erreurs découlent des déplacements.
(() => {
  const D = Math.PI / 180;
  const dirv = (h) => ({ x: Math.sin(h), y: Math.cos(h) });
  const dst = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const n4 = (v) => v.toFixed(4);
  const inRect = (p, o, h, half) => { const v = { x: p.x - o.x, y: p.y - o.y }, f = dirv(h); return v.x * f.x + v.y * f.y > 0 && Math.abs(v.x * f.y - v.y * f.x) < half; };
  // Suit une liste de points [temps, a, b], convertis en position par to(a, b).
  const path = (W, to) => (i, t) => {
    const w = W[i];
    if (t <= w[0][0]) return to(w[0][1], w[0][2]);
    for (let k = 1; k < w.length; k++) {
      if (t <= w[k][0]) {
        const a = w[k - 1], b = w[k], u = (t - a[0]) / (b[0] - a[0]);
        return to(a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u);
      }
    }
    return to(w.at(-1)[1], w.at(-1)[2]);
  };
  const walk = (pos) => (i, t) => {
    const a = pos(i, t - 0.15), b = pos(i, t + 0.15);
    return dst(a, b) > 0.1 ? Math.atan2(b.x - a.x, b.y - a.y) : Math.atan2(100 - b.x, 100 - b.y);
  };

  TOP.SCENARIOS = {
    propre: 'P5 Delta propre',
    poings: 'Delta : swap de poings oublié',
    tethers: 'Delta : deux tethers cassés ensemble',
    hello: 'Delta : Hello, Near World mal placé',
    'sigma-propre': 'P5 Sigma propre',
    'sigma-distance': 'Sigma : tether trop court',
    'sigma-tours': 'Sigma : mauvaise tour',
    'sigma-laser': 'Sigma : trop pressé derrière le laser',
    'omega-propre': 'P5 Omega propre',
    'omega-esquive': 'Omega : seconde esquive ratée',
    'omega-moniteur': 'Omega : mauvais joueur au moniteur',
    'omega-blaster': 'Omega : Blaster trop près',
  };

  // Écrit les lignes. stage() choisit l'instant zéro et les déplacements du trio en cours.
  const writer = (base, until = 540) => {
    const roster = [['Alba', 19], ['Brume', 21], ['Cyan', 24], ['Dune', 40], ['Ecume', 34], ['Fauve', 22], ['Givre', 38], ['Houle', 42]];
    const pid = (i) => `1000000${i + 1}`;
    let T0 = 0, posL, faceOf;
    const out = [];
    const ts = (t) => new Date(base + Math.round(t * 1000)).toISOString().replace('Z', '0000+00:00');
    const push = (t, k, ...f) => out.push([t, out.length, `${k}|${ts(t)}|${f.join('|')}|0000000000000000`]);

    const hp = roster.map(() => 250000), max = 250000, dead = roster.map(() => null);
    const jobHex = (i) => roster[i][1].toString(16).toUpperCase().padStart(2, '0');

    const npc = {};
    const addNpc = (t, id, name, nameId, baseId, p, h) => {
      npc[id] = { name, ...p, h };
      push(T0 + t, '03', id, name, '00', '64', '0000', '00', '', nameId, baseId, 44, 44, 0, 10000, '', '', p.x.toFixed(2), p.y.toFixed(2), '0.00', h.toFixed(2));
    };
    const cast = (t, id, ab, name, dur, h, aim = npc[id]) => {
      const n = npc[id], hh = h ?? n.h;
      push(T0 + t, '20', id, n.name, ab, name, id, n.name, dur.toFixed(3), n.x.toFixed(2), n.y.toFixed(2), '0.00', hh.toFixed(2));
      push(T0 + t, '263', id, ab, aim.x.toFixed(3), aim.y.toFixed(3), '0.000', hh.toFixed(3));
    };
    let seq = 0x5000;
    const ability = (t, id, ab, name, targets, dmg = 0) => {
      const n = npc[id];
      const s = (++seq).toString(16).toUpperCase().padStart(8, '0');
      const line = (tgtId, tgtName, eff, th, tp, thh, i) => push(T0 + t, targets.length > 1 ? '22' : '21', id, n.name, ab, name, tgtId, tgtName, ...eff,
        th, max, 10000, 10000, '', '', tp.x.toFixed(2), tp.y.toFixed(2), '0.00', thh.toFixed(2), 44, 44, 0, 10000, '', '', n.x.toFixed(2), n.y.toFixed(2), '0.00', n.h.toFixed(2), s, i, targets.length, '00', '', '01', ab, ab, '0.600', 'FFFF');
      const zero = Array(14).fill('0');
      if (!targets.length) return line(id, n.name, ['0', '0', ...zero], 44, n, n.h, 0);
      targets.forEach((i, k) => {
        const amt = typeof dmg === 'function' ? dmg(i) : dmg;
        const big = amt > 65535 ? amt >> 16 : 0;
        const v = (((amt & 0xffff) * 65536) + (big ? 0x4000 + big : 0)).toString(16).toUpperCase();
        line(pid(i), roster[i][0], ['750003', v, ...zero], Math.max(0, hp[i]), posL(i, t), faceOf(i, t), k);
        hp[i] = Math.max(0, hp[i] - amt);
        if (hp[i] === 0 && dead[i] === null) { dead[i] = T0 + t; push(T0 + t + 2.4, '25', pid(i), roster[i][0], id, n.name); }
      });
    };
    const gain = (t, st, name, dur, i, stacks = 0) => push(T0 + t, '26', st, name, dur.toFixed(2), 'E0000000', '', pid(i), roster[i][0], stacks.toString(16).padStart(2, '0').toUpperCase(), max, '');
    const lose = (t, st, name, i) => push(T0 + t, '30', st, name, '0.00', 'E0000000', '', pid(i), roster[i][0], '00', max, '');
    const tether = (t, a, b, k) => push(T0 + t, '35', pid(a), roster[a][0], pid(b), roster[b][0], '0000', '0000', k, pid(b), '000F', '0000');
    const live = (t) => roster.map((_, i) => i).filter((i) => dead[i] === null || dead[i] > T0 + t);
    const heal = (t) => live(t).forEach((i) => { hp[i] = max; });

    const dyn = roster.map(() => 0);
    const pick = (from, t, far) => live(t).filter((j) => j !== from).sort((a, b) => (dst(posL(a, t), posL(from, t)) - dst(posL(b, t), posL(from, t))) * (far ? -1 : 1))[0];
    // Trois sauts Near et Distant. Retourne le temps du wipe, ou null. extra : joueurs déjà touchés par autre chose au même moment.
    const hello = (t0, near, far, extra = []) => {
      const vuln = Object.fromEntries(extra.map((i) => [i, true]));
      let wipe = false, n = near, f = far;
      const jump = (t, id, ab, nme, i, r) => {
        const l = live(t).filter((j) => dst(posL(j, t), posL(i, t)) < r);
        if (l.length > 1 || l.some((j) => vuln[j])) wipe = true;
        ability(t, id, ab, nme, l, (j) => (vuln[j] ? 260000 : 70000));
        l.forEach((j) => { dyn[j] = Math.min(3, dyn[j] + 1); gain(t, 'D74', 'Quickening Dynamis', 9999, j, dyn[j]); vuln[j] = true; });
      };
      for (let k = 0; k < 3; k++) {
        const t = t0 + k * 1.02;
        if (k) { n = pick(n, t, false); f = pick(f, t, true); }
        jump(t, '40000021', k ? '7B8A' : '7B89', 'Hello, Near World', n, k ? 4 : 8);
        jump(t + 0.01, '40000022', k ? '8111' : '8110', 'Hello, Distant World', f, k ? 4 : 8);
        if (wipe) { ability(t + 0.5, '40000023', '7B8B', 'Hello, World', live(t), 999999); return t; }
      }
      return null;
    };
    const track = (end) => {
      for (let t = -6; t <= end; t += 0.3) {
        roster.forEach((r, i) => {
          const at = T0 + t + i * 0.02;
          const isDead = dead[i] !== null && at > dead[i], u = isDead ? dead[i] - T0 : t + i * 0.02;
          const p = posL(i, u), h = faceOf(i, u);
          push(at, '38', pid(i), r[0], `6464${jobHex(i).padStart(4, '64')}`, isDead ? 0 : max, max, 10000, 10000, 0, '', p.x.toFixed(2), p.y.toFixed(2), '0.00', h.toFixed(2), 0, 0, 0);
        });
      }
    };
    const stage = (t0, pos, face) => { T0 = t0; posL = pos; faceOf = face; };
    // Déplace un PNJ (ligne 271)
    const move = (t, id, p, h) => { Object.assign(npc[id], p, { h }); push(T0 + t, '271', id, n4(h), '00', '00', n4(p.x), n4(p.y), '0.0000'); };
    const icon = (t, id, name, k) => push(T0 + t, '27', id, name, '0000', '0000', k, id, '0000', '0000');
    const raw = (t, ...f) => push(T0 + t, ...f);
    // Marqueurs en jeu, posés sur la cible par le premier joueur
    const signs = (t0, t1, map) => Object.entries(map).forEach(([k, i]) => { for (const [t, a] of [[t0, 'Add'], [t1, 'Delete']]) raw(t, '29', a, k, pid(0), roster[0][0], pid(i), roster[i][0]); });
    const text = () => { out.sort((a, b) => a[0] - b[0] || a[1] - b[1]); return out.map((o) => o[2]).join('\n') + '\n'; };

    out.push([-30, -2, `01|${ts(-30)}|462|the Omega Protocol (Ultimate)|0000000000000000`], [-30, -1.5, `02|${ts(-30)}|${TOP.SIM}|Simulation|`]);
    [['0', 0], ['1', 90], ['2', 180], ['3', 270], ['4', 45], ['5', 135], ['6', 225], ['7', 315]].forEach(([k, a]) => {
      const p = { x: 100 + (k < 4 ? 10 : 14.14) * Math.sin(a * D), y: 100 - (k < 4 ? 10 : 14.14) * Math.cos(a * D) };
      push(-20, '28', 'Add', k, pid(0), roster[0][0], p.x.toFixed(2), p.y.toFixed(2), '0.00');
    });
    roster.forEach((r, i) => push(-20, '03', pid(i), r[0], jobHex(i), '64', '0000', '00', 'Demo', 0, 0, max, max, 10000, 10000, '', '', '100.00', '110.00', '0.00', '0.00'));
    npc['40000001'] = { name: 'Omega', x: 100, y: 100, h: 0 };
    // Le pull s'ouvre sur l'attaque d'un joueur, comme un vrai : seuls les scénarios de P1 jouent Program Loop.
    push(-1, '03', '40000001', 'Omega', '00', '64', '0000', '00', '', 7695, 15708, 44, 44, 0, 10000, '', '', '100.00', '100.00', '0.00', '0.00');
    push(0, '21', pid(0), roster[0][0], '09', 'Fast Blade', '40000001', 'Omega');
    [[70, '7B40', 'Firewall'], [200, '7B45', 'unknown_7b45'], [430, '7B7B', 'Blue Screen'], [500, '7B85', 'unknown_7b85']].filter(([t]) => t < until).forEach(([t, ab, nme]) => push(t, '20', '40000001', 'Omega', ab, nme, '40000001', 'Omega', '4.700', '100.00', '100.00', '0.00', '0.00'));

    const born = Math.min(200, until - 12);
    addNpc(born, '40000010', 'Omega-M', 7633, 15720, { x: 100, y: 100 }, 0);
    for (let i = 0; i < 6; i++) addNpc(born, `4000002${i}`, 'Omega-M', 7695, 9020, { x: 100, y: 100 }, 0);
    return { roster, pid, npc, addNpc, cast, ability, gain, lose, tether, live, heal, hello, track, stage, move, icon, raw, signs, text };
  };

  const delta = (S, kind, eyeDeg) => {
    const { npc, addNpc, cast, ability, gain, lose, tether, live, heal, icon } = S;
    const eyeH = eyeDeg * D, eye = dirv(eyeH), right = { x: -eye.y, y: eye.x };
    const T = (x, z) => ({ x: 100 + x * right.x - z * eye.x, y: 100 + x * right.y - z * eye.y });
    const H = (relDeg) => eyeH + relDeg * D; // 0 = nord relatif, + = antihoraire
    // --- Déplacements : [temps, x, z] relatifs à T0 ---
    const swap = kind !== 'poings';
    const badHello = kind === 'hello', both = kind === 'tethers';
    const spin = [-1, -1, 1, 1, 1, -1]; // index : 0 = nord relatif puis antihoraire
    const bait = (i) => { // collé au bras, du côté qui envoie le balayage hors de l'arène
      const a = i * 60 * D, b = a - spin[i] * 110 * D;
      return [-(20 * Math.sin(a) + 1.8 * Math.sin(b)), -(20 * Math.cos(a) + 1.8 * Math.cos(b))];
    };
    const W = {
      0: [[-6, 2, 5], [5, 2, 5], [10, 6.2, -4], [13.4, 6.2, -4], swap ? [16.5, 10, 10] : [16.5, 10, -10], [23.7, 10, swap ? 10 : -10], [27, ...bait(3)], [28.7, ...bait(3)], [30.6, -6.5, 12.4], [36, -8, 13.5], [39, -10, 11.6], [50, -10, 11.6], [54, 1, 5]],
      4: [[-6, -2, 5], [5, -2, 5], [10, 6.2, 4], [13.4, 6.2, 4], swap ? [16.5, 10, -10] : [16.5, 10, 10], [23.7, 10, swap ? -10 : 10], [27, ...bait(0)], [28.7, ...bait(0)], [30.6, -6.5, -12.4], [36, -8, -13.5], [40, -10, 0], [42.2, -9.5, 4.3], [50, -9.5, 4.3], [54, -1, 5]],
      2: [[-6, 4, 6], [5, 4, 6], [10, 11.3, -9.3], [14, 11.3, -9.3], [15.5, 10, -10], [23.7, 10, -10], [27, ...bait(5)], [28.7, ...bait(5)], [30.6, 8, -12], [36, 9, -13.5], [40, -10, -8], [43, -18.3, 2], [50, -18.3, 2], [54.7, -2, 3]],
      7: [[-6, -4, 6], [5, -4, 6], [10, 11.3, 9.3], [14, 11.3, 9.3], [15.5, 10, 10], [23.7, 10, 10], [27, ...bait(4)], [28.7, ...bait(4)], [30.6, 8, 12], [36, 9, 13.5], [40, 16, 10], [50, 16, 10], [54.7, 2, 3]],
      6: [[-6, 5, 3], [5, 5, 3], [10, -13.4, -2], [13, -13.4, -2], [15.5, -13.4, -2], ...(both ? [[20, -13.4, -2], [21, -13.5, -5.5]] : []), [23.7, -13.4, -2], [27, ...bait(1)], [28.7, ...bait(1)], [30.9, -5, -1], [32, -0.6, 2.4], [36, -0.6, 2.4], [40, 9.8, 16.2], [50, 9.8, 16.2], [54, 4, 3]],
      1: [[-6, 0, -4], [5, 0, -4], [10, -13.4, 2], [13, -13.4, 2], [15.5, -13.4, 2], ...(both ? [[20, -13.4, 2], [21, -13.5, 5.5]] : []), [23.7, -13.4, 2], [27, ...bait(2)], [28.7, ...bait(2)], [30.9, -5, 3], [32, 0.6, 2.4], [36, 0.6, 2.4], [40, 0, 19.2], [50, 0, 19.2], [54, 0, -3]],
      3: [[-6, -5, 3], [5, -5, 3], [10, -8.5, -4], [13.4, -8.5, -4], [16.5, -13.4, -5.7], [21.3, -13.4, -5.7], [22.4, -13.4, -3.2], [23.7, -13.4, -3.2], [25.6, 0, -4.7], [28.9, 0, -4.7], [32, 12, 1.5], [36, 12, 1.5], ...(badHello ? [[39, 4, 10], [50, 4, 10]] : [[39, 0, 6.3], [50, 0, 6.3]]), [54, -4, 3]],
      5: [[-6, 0, 6], [5, 0, 6], [10, -8.5, 4], [13.4, -8.5, 4], [16.5, -13.4, 5.7], [21.3, -13.4, 5.7], [22.4, -13.4, 3.2], [23.7, -13.4, 3.2], [25.6, 0, 4.9], [28.9, 0, 4.9], [30, 0, 4.7], [36, 0, 4.7], [39, 9.8, 16.2], [50, 9.8, 16.2], [54, 0, 4]],
    };
    const posL = path(W, T);
    // porteur : regarde l'est relatif, moniteur droit vers le sud
    const step = walk(posL), faceOf = (i, t) => (i === 5 && t > 29 && t < 34 ? H(-90) : step(i, t));
    S.stage(540, posL, faceOf); // Delta tombe vers 9:00 avec le stuff actuel
    S.signs(-20, 45, { 0: 0, 1: 4, 2: 2, 3: 7 }); // posés avant le trio
    S.signs(4, 36, { 5: 3, 6: 5 });

    npc['40000010'].h = eyeH;
    cast(-5, '40000010', '7B88', 'Run: ****mi* (Delta Version)', 4.7);
    ability(0, '40000010', '7B88', 'Run: ****mi* (Delta Version)', [0, 1, 2, 3, 4, 5, 6, 7], 90000);
    const greens = [[0, 4], [2, 7]], blues = [[3, 5], [6, 1]];
    greens.flat().forEach((i) => gain(3.1, 'D70', 'Local Code Smell', 18, i));
    blues.flat().forEach((i) => gain(3.1, 'DB0', 'Remote Code Smell', 18, i));
    gain(3.1, 'D72', 'Hello, Near World', 44, 3);
    gain(3.1, 'D73', 'Hello, Distant World', 44, 1);
    greens.forEach(([a, b]) => tether(3.1, a, b, '00C8'));
    blues.forEach(([a, b]) => tether(3.1, a, b, '00C9'));
    addNpc(3.2, '40000030', 'Omega', 7695, 15724, T(-20, 0), H(-90));
    addNpc(3.2, '40000031', 'Omega', 7695, 14669, T(20, 0), H(90));
    addNpc(3.2, '40000032', 'Optical Unit', 7640, 15716, T(0, -20), H(180));
    ability(10.2, '40000030', '7B8C', 'Peripheral Synthesis', []);
    const fistKind = { 0: 'A', 2: 'A', 4: 'B', 7: 'B', 6: 'A', 1: 'B', 3: 'B', 5: 'A' };
    for (let i = 0; i < 8; i++) addNpc(11.4, `4000004${i}`, 'Rocket Punch', fistKind[i] === 'A' ? 7634 : 7635, fistKind[i] === 'A' ? 15709 : 15710, posL(i, 11.4), 0);
    ability(13.2, '40000031', '7F76', 'Archive Peripheral', []);
    spin.forEach((s, i) => {
      const h = H(i * 60), id = `4000005${i}`;
      addNpc(13.3, id, i % 2 ? 'Left Arm Unit' : 'Right Arm Unit', i % 2 ? 7637 : 7638, i % 2 ? 15718 : 15719, { x: 100 + 20 * Math.sin(h), y: 100 + 20 * Math.cos(h) }, h + Math.PI);
      icon(18.4, id, npc[id].name, s > 0 ? '009D' : '009C');
    });
    heal(18);
    greens.flat().forEach((i) => { lose(21.05, 'D70', 'Local Code Smell', i); gain(21.05, 'DC9', 'Local Regression', 36, i); });
    blues.flat().forEach((i) => { lose(21.05, 'DB0', 'Remote Code Smell', i); gain(21.05, 'DCA', 'Remote Regression', 12, i); });
    greens.forEach(([a, b]) => tether(21.05, a, b, '00E0'));
    blues.forEach(([a, b]) => tether(21.05, a, b, '00E1'));
    // Patch part des deux joueurs liés et touche tout le groupe.
    const brk = (t, st, pair, dmg = 10000) => pair.forEach((i, k) => {
      const id = `4000002${k}`;
      lose(t, st, 'Regression', i);
      Object.assign(npc[id], posL(i, t));
      ability(t + 0.09, id, '7B63', 'Patch', live(t), dmg);
    });
    brk(21.2, 'DCA', blues[0]);
    if (both) { brk(21.4, 'DCA', blues[1], 150000); S.track(26); return 26; }
    cast(21.9, '40000032', '7B21', 'Optical Laser', 1);
    ability(23.2, '40000032', '7B21', 'Optical Laser', live(23.2).filter((i) => inRect(posL(i, 23.2), npc['40000032'], H(180), 8)), 200000);

    // Poings : il faut un poing opposé à moins de 3 y
    const paired = (i) => live(23.3).some((j) => fistKind[j] !== fistKind[i] && dst(posL(i, 23.3), posL(j, 23.3)) < 3);
    const failed = [];
    for (let i = 0; i < 8; i++) {
      const id = `4000004${i}`;
      if (paired(i)) cast(23.3, id, '7AFA', 'Explosion', 2.7, undefined, posL(i, 23.3)); else { failed.push(i); cast(23.3, id, '7AFB', 'Unmitigated Explosion', 2.7, undefined, posL(i, 23.3)); }
    }
    let end = 60;
    if (failed.length) {
      ability(26.4, `4000004${failed[0]}`, '7AFB', 'Unmitigated Explosion', live(26.4), 999999);
      end = 29;
    } else {
      for (let i = 0; i < 8; i++) ability(26.4, `4000004${i}`, '7AFA', 'Explosion', live(26.4).filter((j) => dst(posL(j, 26.4), posL(i, 23.3)) < 3), 150000);
      gain(23.4, 'D7C', 'Oversampled Wave Cannon Loading', 9999, 5);
      cast(23.6, '40000031', '7B96', 'Oversampled Wave Cannon', 9.7);
      addNpc(23.5, '40000011', 'Omega-M', 7633, 15714, T(0, 0), eyeH);
      cast(23.7, '40000011', '7B27', 'Beyond Defense', 4.6);
      brk(24.75, 'DCA', blues[1]);
      ability(28.8, '40000011', '7B28', 'Beyond Defense', [3], 60000);
      gain(28.8, '9E6', 'Twice-come Ruin', 6.96, 3);
      lose(35.76, '9E6', 'Twice-come Ruin', 3);
      const lasers = spin.map((s, i) => {
        const id = `4000005${i}`;
        const near = live(28.6).sort((a, b) => dst(posL(a, 28.6), npc[id]) - dst(posL(b, 28.6), npc[id]))[0];
        const q = posL(near, 28.6);
        const h = Math.atan2(q.x - npc[id].x, q.y - npc[id].y);
        cast(28.6, id, '7B70', 'Hyper Pulse', 2.2, h);
        return { id, h, s };
      });
      for (let k = 0; k < 6; k++) lasers.forEach((l) => {
        const t = 31.1 + 0.58 * k, h = l.h + l.s * 20 * D * k;
        npc[l.id].h = h;
        ability(t, l.id, k ? '7B71' : '7B70', 'Hyper Pulse', live(t).filter((i) => inRect(posL(i, t), npc[l.id], h, 4)), 60000);
      });
      heal(33);
      const mon = [];
      const half = (o, h) => live(33.6).filter((i) => { const p = posL(i, 33.6), f = dirv(h); return (p.x - o.x) * f.x + (p.y - o.y) * f.y > 0.01; });
      mon.push(...half(npc['40000031'], H(0)));
      mon.push(...half(posL(5, 33.6), H(180)).filter((i) => i !== 5));
      mon.forEach((i, k) => {
        ability(33.6, `4000002${k % 6}`, '7B6D', 'Oversampled Wave Cannon', live(33.6).filter((j) => dst(posL(i, 33.6), posL(j, 33.6)) < 7), 60000);
        gain(33.6, '9E6', 'Twice-come Ruin', 6.96, i);
        lose(40.56, '9E6', 'Twice-come Ruin', i);
      });
      lose(33.5, 'D7C', 'Oversampled Wave Cannon Loading', 5);
      const c = live(33.95).filter((i) => dst(posL(i, 33.95), posL(1, 33.95)) < 6);
      ability(33.95, '40000011', '7B29', 'Pile Pitch', c, 50000);
      c.forEach((i) => { gain(33.95, '9E6', 'Twice-come Ruin', 6.96, i); lose(40.91, '9E6', 'Twice-come Ruin', i); });
      heal(38);
      const sh = H(0); // frappe le nord relatif depuis l'ouest
      cast(36.3, '40000030', '7B95', 'Swivel Cannon', 9.7, sh);
      brk(42.2, 'DC9', greens[0]);
      heal(45);
      ability(46.35, '40000030', '7B95', 'Swivel Cannon', live(46.3).filter((i) => { const p = posL(i, 46.3), b = npc['40000030']; const a = Math.atan2(p.x - b.x, p.y - b.y) - sh; return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 105 * D; }), 200000);
      const wipe = S.hello(47.15, 3, 1);
      if (wipe) end = wipe + 4;
      if (!wipe) brk(54.8, 'DC9', greens[1]);
    }
    S.track(end);
    return end;
  };

  // northDeg : cap d'Omega-M ; f2Deg : cap d'Omega-F ; rot : sens du laser (+1 antihoraire) ; flip : tours retournées.
  const sigma = (S, kind, { northDeg = 180, f2Deg = 45, glitch = 'remote', steel = false, rot = -1, flip = false } = {}) => {
    const { roster, npc, addNpc, cast, ability, gain, lose, tether, live, heal, move, icon, raw, pid } = S;
    const north = northDeg * D, north2 = f2Deg * D;
    // Position à l'angle a (degrés, horaire depuis le nord h) et au rayon r
    const pol = (h, a, r) => { const v = dirv(h - a * D); return { x: 100 + r * v.x, y: 100 + r * v.y }; };
    const remote = glitch === 'remote';
    const pairs = [[0, 4], [1, 5], [2, 6], [3, 7]];
    const prey = [0, 4, 2, 6, 1, 7];
    const spot = { 0: 0, 4: 180, 2: 270, 6: 90, 5: 315, 1: 135, 3: 45, 7: 225 };

    // Tours : chaque joueur suit le repère au sol où il se trouvait.
    const TW = remote ? [['N', 0, 2, '12'], ['E', 90, 1, 'D'], ['SE', 135, 2, 'C4'], ['SO', 225, 2, 'B3'], ['O', 270, 1, 'A']]
      : [['NO', 337.5, 1, '1'], ['NE', 22.5, 1, '2'], ['E', 112.5, 2, 'D4'], ['SE', 157.5, 1, 'C'], ['SO', 202.5, 1, 'B'], ['O', 247.5, 2, 'A3']];
    const towers = TW.map(([name, a, need, who]) => ({ name, need, who, ...pol(north + (flip ? Math.PI : 0), a, 17) }));
    const markOf = (i) => 'A1B2C3D4'[Math.round((((180 - northDeg + spot[i]) % 360) + 360) % 360 / 45) % 8];
    const towerOf = (i) => {
      if (kind === 'sigma-tours' && markOf(i) === '2') return towers.find((w) => w.name === 'O');
      return towers.find((w) => w.who.includes(markOf(i)));
    };
    // En Remote, contre le mur : [angle, rayon] depuis le nord des tours.
    const WALL = { 1: [3.8, 18.2], 2: [-3.8, 18.2], A: [-87, 18.7], D: [87, 18.7], 3: [-139.5, 18.9], B: [-132.2, 18.8], C: [132.2, 18.8], 4: [139.5, 18.9] };
    const stand = (i) => {
      const w = towerOf(i), k = markOf(i);
      return remote ? pol(north + (flip ? Math.PI : 0), ...(w.who.includes(k) ? WALL[k] : [-85, 19])) : { x: w.x, y: w.y };
    };

    // Fin : [côté, angle dans le sens du laser, rayon], côté 180 = sud, où part le laser.
    const seat = { 5: [180, 87, 10], 2: [180, 0, 10], 6: [180, 79, 19], 4: [180, 102, 19], 7: [180, 0, 19], 3: [0, 0, 19], 0: [0, 45, 19], 1: [0, -45, 19] };
    const T_LASER = 49, T_DOUBLE = 52;
    const last = (i, t) => {
      const [side, goal, r] = seat[i];
      const wall = r > 15, a0 = wall ? -25 : -40;
      const rush = kind === 'sigma-laser' && i === 6, back = goal < a0;
      let a = Math.max(a0, Math.min(back ? -10 : goal, 9 * (t - T_LASER) / 0.6 + (rush && t > T_DOUBLE ? 0 : a0)));
      if (t < T_DOUBLE + 0.1) a = steel ? Math.min(a, 8) : a0;
      else if (!steel) a = Math.min(a, a0 + (rush ? 40 : wall ? 19 : 36) * (t - T_DOUBLE - 0.1));
      if (back && t > 57) a = Math.max(goal, -10 - (t - 57) * 18);
      return pol(north2, side - rot * a, r);
    };

    const W = {};
    const xy = (p) => [p.x, p.y];
    pairs.forEach(([a, b], k) => [a, b].forEach((i, side) => {
      const z = 18.6 - 2.5 * k, x = side ? 3 : -3;
      const col = pol(north, Math.atan2(x, z) / D, Math.hypot(x, z));
      const wide = kind === 'sigma-distance' && i === 4 ? 13 : remote ? 19 : 12.2;
      const s = pol(north, spot[i], wide), g = stand(i), n = Math.hypot(g.x - 100, g.y - 100);
      const pre = { x: 100 + (g.x - 100) * (n - 13) / n, y: 100 + (g.y - 100) * (n - 13) / n };
      W[i] = [[-6, ...xy(pol(0, i * 45, 5))], [4, ...xy(pol(0, i * 45, 5))], [9, ...xy(col)], [14.3, ...xy(col)], [20, ...xy(s)], [25.4, ...xy(s)],
        [29.5, ...xy(pre)], [30.9, ...xy(pre)], [31.5, ...xy(g)], [36, ...xy(g)], [43, ...xy(last(i, 43))]];
    }));
    const walkTo = path(W, (x, y) => ({ x, y }));
    const pos = (i, t) => (t < 43 ? walkTo(i, t) : last(i, t));
    S.stage(622, pos, walk(pos));

    npc['40000010'].h = north;
    cast(-5, '40000010', '8014', 'Run: ****mi* (Sigma Version)', 4.7);
    heal(-5);
    ability(0, '40000010', '8014', 'Run: ****mi* (Sigma Version)', live(0), 90000);
    const dur = 32, st = remote ? ['D64', 'Remote Glitch'] : ['D63', 'Mid Glitch'];
    const all = roster.map((_, i) => i);
    pairs.forEach(([a, b], k) => {
      tether(3.1, a, b, '00DE');
      [a, b].forEach((i) => icon(3.1, pid(i), roster[i][0], ['01A3', '01A2', '01A0', '01A1'][k]));
    });
    all.forEach((i) => gain(3.1, ...st, dur, i));
    gain(3.1, 'D72', 'Hello, Near World', 56, 5);
    gain(3.1, 'D73', 'Hello, Distant World', 56, 2);
    // Vulnerability Up tant que l'écart n'est pas bon
    const weak = {};
    const gapOk = ([a, b], t) => { const r = dst(pos(a, t), pos(b, t)); return remote ? r >= 34 : r >= 20 && r <= 26; };
    for (let t = 4.1; t < 35.1; t += 0.25) for (const q of pairs) {
      const bad = !gapOk(q, t);
      q.forEach((i) => { if (bad !== !!weak[i]?.at(-1)?.on) { (weak[i] ??= []).push({ t, on: bad }); bad ? gain(t, 'D26', 'Vulnerability Up', 9999, i) : lose(t, 'D26', 'Vulnerability Up', i); } });
    }
    const isWeak = (i, t) => !!weak[i]?.findLast((e) => e.t <= t)?.on;
    const harm = (t, v) => (i) => (isWeak(i, t) ? 300000 : v);
    heal(5);

    const arms = ['4000006A', '4000006B'];
    const far = (id, t) => live(t).sort((a, b) => dst(pos(b, t), npc[id]) - dst(pos(a, t), npc[id]))[0];
    const link = (id, t0, t1) => {
      for (let t = t0, was = null; t < t1; t += 0.5) { const i = far(id, t); if (i !== was) { was = i; raw(t, '35', id, npc[id].name, pid(i), roster[i][0], '0000', '0000', '0011', pid(i), '000F', '0000'); } }
    };
    const shoot = (id, t, dmg) => {
      const p = pos(far(id, t), t);
      npc[id].h = Math.atan2(p.x - npc[id].x, p.y - npc[id].y);
      const l = live(t).filter((i) => inRect(pos(i, t), npc[id], npc[id].h, 3));
      ability(t, id, '7B72', 'Hyper Pulse', l, dmg);
      return l;
    };
    arms.forEach((id, k) => {
      const a = k ? 120 : 240;
      addNpc(6, id, 'Right Arm Unit', 7638, 15719, pol(north, a, 20), north - a * D + Math.PI);
      link(id, 6.5, 22.2);
    });
    move(7, '40000010', pol(north, 0, 20), north + Math.PI);
    prey.forEach((i) => icon(13.4, pid(i), roster[i][0], '00F4'));
    addNpc(13, '40000070', 'Omega', 7695, 14669, { x: 100, y: 100 }, north);
    cast(13.6, '40000070', '7B73', 'Wave Cannon', 7.7);
    const tookArm = arms.map((id) => shoot(id, 22.2, harm(22.2, 60000))).flat();
    prey.forEach((i, k) => {
      if (!live(22.4).includes(i)) return;
      const p = pos(i, 22.4), h = Math.atan2(p.x - 100, p.y - 100);
      const l = live(22.4).filter((j) => { const q = pos(j, 22.4), a = Math.atan2(q.x - 100, q.y - 100) - h; return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 22.5 * D; });
      ability(22.4, `4000002${k}`, '7B74', 'Wave Cannon', l, (j) => (tookArm.includes(j) ? 300000 : harm(22.4, 60000)(j)));
    });
    heal(24);
    const wipe = (t) => { S.track(t + 3); return t + 3; };

    towers.forEach((w, k) => raw(25.1, '261', 'Add', `4000008${k}`, 'BNpcID', w.need === 1 ? '1EB83D' : '1EB83E', 'PosX', n4(w.x), 'PosY', n4(w.y), 'PosZ', '0.0000'));
    move(28, '40000010', { x: 100, y: 100 }, 0);
    ability(30.9, '40000010', '7B2E', 'Discharger', live(30.9), 0);
    let missed = false;
    towers.forEach((w, k) => {
      const l = live(34.9).filter((i) => dst(pos(i, 34.9), w) <= 3);
      if (l.length !== w.need) { missed = true; return; }
      Object.assign(npc[`4000002${k}`], { x: w.x, y: w.y });
      ability(34.9, `4000002${k}`, w.need === 1 ? '7B04' : '7B05', 'Storage Violation', l, harm(34.9, 50000));
    });
    if (missed) { ability(35.0, '40000025', '7B06', 'Storage Violation', live(35), 999999); return wipe(35); }
    heal(37);

    // Seconde moitié : Omega-F au nord, laser tournant au centre
    move(37.5, '40000010', pol(north2, 0, 10), north2 + Math.PI); // 10 y du centre, comme en P2
    arms.forEach((id, k) => { const a = k ? 135 : 225; move(38, id, pol(north2, a, 20), north2 - a * D + Math.PI); link(id, 38.5, 59.2); });
    const h0 = north2 + Math.PI;
    addNpc(38, '40000090', 'Rear Power Unit', 7639, 15723, { x: 100, y: 100 }, h0);
    icon(39.2, '40000090', 'Rear Power Unit', rot > 0 ? '009D' : '009C');
    cast(46, '40000090', '7B8F', 'Rear Lasers', 2.7);
    cast(50.5, '40000010', steel ? '7B2A' : '7B2D', steel ? 'Superliminal Steel' : 'Optimized Blizzard III', 1.2);
    for (let k = 0; k < 14; k++) {
      const t = T_LASER + 0.6 * k, h = h0 + rot * 9 * k * D, o = { x: 100, y: 100 };
      npc['40000090'].h = h;
      ability(t, '40000090', k ? '7B90' : '7B8F', 'Rear Lasers', live(t).filter((i) => inRect(pos(i, t), o, h, 6) || inRect(pos(i, t), o, h + Math.PI, 6)), 300000);
      if (k === 4) {
        const f = npc['40000010'], ax = dirv(f.h);
        const off = (i) => { const p = pos(i, T_DOUBLE), v = { x: p.x - f.x, y: p.y - f.y }; return [Math.abs(v.x * ax.y - v.y * ax.x), Math.abs(v.x * ax.x + v.y * ax.y)]; };
        const l = live(T_DOUBLE).filter((i) => { const [side, front] = off(i); return steel ? side > 4 : side < 5 || front < 5; });
        ability(T_DOUBLE, '40000010', steel ? '7B2B' : '7B2D', steel ? 'Superliminal Steel' : 'Optimized Blizzard III', l, 300000);
      }
    }
    heal(58);
    const hit = arms.map((id) => shoot(id, 59.15, 60000)).flat();
    const bad = S.hello(59.2, 5, 2, hit);
    if (bad) return wipe(bad);
    move(63.5, '40000010', { x: 100, y: 100 }, 0);
    S.track(68);
    return 68;
  };

  // frontFirst : premiers cônes au nord et au sud ; sets : [cap d'Omega-M, bouclier ?, lames ?] ; monDeg et beetleDeg : caps du côté balayé et de Beetle.
  const omega = (S, kind, { frontFirst = false, sets = [[135, true, false], [45, false, true]], monDeg = 90, beetleDeg = 180 } = {}) => {
    const { npc, addNpc, cast, ability, gain, live, heal, raw, pid, roster } = S;
    const at = (h, r) => ({ x: 100 + r * Math.sin(h * D), y: 100 + r * Math.cos(h * D) });
    const wrap = (a) => ((a % 360) + 540) % 360 - 180;
    // Place sûre selon le guide : repère voisin d'Omega-M (ou d'Omega-F pour lames + épée), à la bonne distance.
    const axis = [frontFirst ? 0 : 90, frontFirst ? 90 : 0]; // axe des cônes de chaque série
    const spots = sets.map(([m, shield, legs], i) => {
      const from = legs && !shield ? m + 180 : m;
      const h = [from - 45, from + 45].find((a) => Math.round(Math.abs(wrap(a - axis[i]))) % 180 !== 0);
      return at(h, legs ? 4 : shield ? 11 : 16);
    });

    // Rôles : 0 et 3 d'abord, 4 et 1 ensuite. 4 a 2 stacks et Second in Line : il doit prendre un moniteur.
    const wrong = kind === 'omega-moniteur';
    const cw = (north, a, r) => at(north - a, r);
    const seat1 = { 0: [180, 10], 3: [97.5, 10], 1: [-94, 19], [wrong ? 4 : 7]: [94, 19], 5: [166, 19], 6: [194, 19], [wrong ? 7 : 4]: [45, 13.3], 2: [-45, 13.3] };
    const seat2 = { 4: [180, 10], 1: [90, 10], 0: kind === 'omega-blaster' ? [-60, 19] : [-90, 19], 2: [90, 19], 5: [166, 19], 6: [194, 19], 3: [26, 18.8], 7: [-26, 18.8] };
    const W = {};
    const xy = (p) => [p.x, p.y];
    roster.forEach((_, i) => {
      const one = xy(cw(monDeg, ...seat1[i])), two = xy(cw(beetleDeg, ...seat2[i])), late = kind === 'omega-esquive' && i === 5;
      W[i] = [[-6, ...xy(at(i * 45, 4))], [9, ...xy(at(i * 45, 4))], [14, ...xy(spots[0])], [18.6, ...xy(spots[0])],
        ...(late ? [[22.7, ...xy(spots[0])]] : [[21.9, ...xy(spots[1])], [22.7, ...xy(spots[1])]]), [27, ...xy(spots[1])], [33, ...one], [37.6, ...one], [47, ...two], [58, ...two]];
    });
    const pos = path(W, (x, y) => ({ x, y }));
    S.stage(711.5, pos, walk(pos));
    S.signs(4, 36.5, { 5: wrong ? 7 : 4, 6: 2 }); // moniteurs
    S.signs(38, 52, { 0: 3, 1: 7 }); // Blaster

    heal(-5);
    cast(-5, '40000010', '8015', 'Run: ****mi* (Omega Version)', 4.7);
    ability(0, '40000010', '8015', 'Run: ****mi* (Omega Version)', live(0), 90000);
    [[0, 'D72', 'Hello, Near World', 32, 'BBC'], [3, 'D73', 'Hello, Distant World', 32, 'BBC'], [4, 'D72', 'Hello, Near World', 50, 'BBD'], [1, 'D73', 'Hello, Distant World', 50, 'BBD']].forEach(([i, st, nme, dur, line]) => {
      gain(3.1, st, nme, dur, i);
      gain(3.1, line, line === 'BBC' ? 'First in Line' : 'Second in Line', dur, i);
    });
    heal(6);

    // Esquives
    addNpc(8, '400000A0', 'Omega', 7695, 14669, { x: 100, y: 100 }, 0);
    cast(9.3, '400000A0', frontFirst ? '7B9B' : '7B9C', 'Diffuse Wave Cannon', 7.7);
    sets.forEach(([m, shield, legs], i) => {
      const t = i ? 22.3 : 18.3, M = `400000B${i}`, Fe = `400000C${i}`;
      addNpc(5.2 + 4 * i, M, 'Omega-M', 7633, 15721, at(m, 10), (m + 180) * D);
      addNpc(5.2 + 4 * i, Fe, 'Omega-F', 7634, 15722, at(m + 180, 10), m * D);
      const mAb = shield ? ['7B25', 'Beyond Strength'] : ['7B26', 'Efficient Bladework'], fAb = legs ? ['7B2A', 'Superliminal Steel'] : ['7B2D', 'Optimized Blizzard III'];
      cast(t - 1.5, M, ...mAb, 1.2);
      cast(t - 1.5, Fe, ...fAb, 1.2);
      const off = (id, p) => { const n = npc[id], f = dirv(n.h), v = { x: p.x - n.x, y: p.y - n.y }; return [Math.abs(v.x * f.y - v.y * f.x), Math.abs(v.x * f.x + v.y * f.y), Math.hypot(v.x, v.y)]; };
      const hurt = (tt, id, ab, nme, test) => {
        const l = live(tt).filter((j) => test(pos(j, tt)));
        ability(tt, id, ab, nme, l, 90000);
        l.forEach((j) => gain(tt + 0.05, 'B5F', 'Damage Down', 180, j));
      };
      hurt(t, M, ...mAb, (p) => (off(M, p)[2] < 10) !== shield);
      hurt(t, Fe, legs ? '7B2B' : '7B2D', fAb[1], (p) => { const [side, front] = off(Fe, p); return legs ? side > 4 : side < 5 || front < 5; });
      [0, 180].forEach((b, k) => {
        const id = `400000D${i * 2 + k}`, h = axis[i] + b;
        addNpc(8, id, 'Omega', 7695, 9020, { x: 100, y: 100 }, h * D);
        cast(t - 0.86, id, '7B79', 'Diffuse Wave Cannon', 0.7);
        hurt(t + 0.14, id, '7B79', 'Diffuse Wave Cannon', (p) => Math.abs(wrap(Math.atan2(p.x - 100, p.y - 100) / D - h)) < 60);
      });
    });
    heal(26);

    // Moniteurs et premier Hello, World
    npc['400000A0'].h = (monDeg + 90) * D;
    cast(25.8, '400000A0', '7B96', 'Oversampled Wave Cannon', 9.7);
    const inHalf = live(35.6).filter((i) => { const p = pos(i, 35.6), f = dirv(monDeg * D); return (p.x - 100) * f.x + (p.y - 100) * f.y > 0.01; });
    const monHit = [];
    inHalf.forEach((i, k) => {
      const l = live(35.6).filter((j) => dst(pos(j, 35.6), pos(i, 35.6)) < 7);
      ability(35.6, `400000D${k % 4}`, '7B6D', 'Oversampled Wave Cannon', l, 60000);
      monHit.push(...l);
    });
    const stop = (t) => { S.track(t + 3); return t + 3; };
    let bad = S.hello(35.1, 0, 3, monHit);
    if (bad) return stop(bad);
    heal(39);

    // Blaster et second Hello, World
    addNpc(38, '400000E0', 'Omega', 7695, 15724, at(beetleDeg, 20), (beetleDeg + 180) * D);
    cast(39.3, '400000E0', '7E76', 'Blaster', 11.6);
    [[39.3, 0], [39.3, 5], [43, 3], [43.4, 7]].forEach(([t, i]) => raw(t, '35', pid(i), roster[i][0], '400000E0', 'Omega', '0000', '0000', '0059', '400000E0', '000F', '0000'));
    const burnt = [];
    [3, 7].filter((i) => live(51.5).includes(i)).forEach((i, k) => {
      const l = live(51.5).filter((j) => dst(pos(j, 51.5), pos(i, 51.5)) < 15);
      ability(51.5, `400000D${k}`, '7E75', 'Blaster', l, 60000);
      burnt.push(...l);
    });
    heal(52.2);
    bad = S.hello(53.15, 4, 1, burnt);
    if (bad) return stop(bad);
    S.track(62);
    return 62;
  };

  // Les autres phases, dans demo2.js et demo3.js : préfixe du scénario -> fonction
  TOP.demoKit = { D, dirv, dst, inRect, path, walk };
  TOP.DEMOS = {};
  const START = { synergy: 100, hello3: 250, monitors: 360, loop: 10, panto: 60, wave4: 390 };

  TOP.demoLog = (kind = 'propre', { eyeDeg, base = Date.UTC(2026, 0, 1, 20, 0, 0), ...o } = {}) => {
    const name = kind.split('-')[0], other = TOP.DEMOS[name];
    if (other) {
      const S = writer(base, START[name]), end = other(S, kind, eyeDeg === undefined ? o : { eyeDeg, ...o });
      S.raw(end, '33', '800375AC', '40000005', '00', '00', '00', '00');
      return S.text();
    }
    eyeDeg ??= 135;
    const S = writer(base);
    const isOmega = kind.startsWith('omega'), later = isOmega || kind.startsWith('sigma');
    let end = delta(S, later ? 'propre' : kind, eyeDeg);
    if (later) end = sigma(S, isOmega ? 'sigma-propre' : kind, isOmega ? {} : o);
    if (isOmega) end = omega(S, kind, o);
    S.raw(end, '33', '800375AC', '40000005', '00', '00', '00', '00');
    return S.text();
  };
})();
