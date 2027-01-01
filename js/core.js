// Tronc commun aux mécaniques : lecture des lignes capturées, joueurs, formes des clones, Hello, World de P5, verdict.
// Angles en convention FFXIV : 0 = sud, +90° = est.
(() => {
  const { A, S, C } = TOP;
  const D = Math.PI / 180;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const norm = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const dir = (h) => ({ x: Math.sin(h), y: Math.cos(h) });
  const ang = (v) => Math.atan2(v.x, v.y);
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
  const rel = (p) => sub(p, C);
  TOP.geo = { dist, norm, dir, ang, dot, sub, D };

  // Repère de l'arène : œil au nord relatif, Beetle à l'ouest, Final à l'est.
  const frame = (eye) => {
    const right = { x: -eye.y, y: eye.x };
    return {
      eye, right,
      at: (x, z) => ({ x: C.x + x * right.x - z * eye.x, y: C.y + x * right.y - z * eye.y }),
      loc: (p) => { const v = rel(p); return { x: dot(v, right), z: -dot(v, eye) }; },
    };
  };
  TOP.frame = frame;
  // Point à l'angle a (degrés, sens horaire depuis le nord du repère F) et au rayon r
  TOP.polar = (F, a, r) => F.at(r * Math.sin(a * D), -r * Math.cos(a * D));
  // Attribue à chaque joueur la place libre la plus proche, en commençant par les plus évidentes.
  TOP.nearest = (ids, seats, where, place) => {
    const role = {}, used = new Set();
    const all = ids.flatMap((id) => seats.map((q) => ({ id, q, e: dist(where(id), place(q)) }))).sort((a, b) => a.e - b.e);
    for (const c of all) if (!role[c.id] && !used.has(c.q)) { used.add(c.q); role[c.id] = c.q; }
    return role;
  };

  // Repère dont le nord est en h (cap FFXIV), et passage progressif d'un repère à l'autre.
  TOP.facing = (h) => frame(dir(h));
  TOP.turn = (a, b, k) => { const h = ang(a.eye); return frame(dir(h + norm(ang(b.eye) - h) * Math.max(0, Math.min(1, k)))); };
  // Repère fixe : nord de l'arène en haut
  TOP.NORTH = frame({ x: 0, y: -1 });

  // Attaques des clones d'Omega-M et d'Omega-F, communes à la P2 et à la P5
  const SHAPES = {
    [A.STRENGTH]: { who: 'M', weapon: 'bouclier' }, [A.BLADEWORK]: { who: 'M', weapon: 'épée' },
    [A.STEEL]: { who: 'F', weapon: 'lames' }, [A.BLIZZARD]: { who: 'F', weapon: 'bâton' },
  };
  TOP.arms = {
    SHAPES,
    HITS: [A.STRENGTH, A.BLADEWORK, A.STEEL, A.STEEL_L, A.STEEL_R, A.BLIZZARD],
    // Le point p est-il touché par cette attaque ?
    inside: (c, p) => TOP.arms.depth(c)(p) > 0,
    // Profondeur dans la zone, en yalms : positive dedans, négative dehors
    depth: (c) => (p) => {
      const v = sub(p, c), f = dir(c.h), front = Math.abs(dot(v, f)), side = Math.abs(v.x * f.y - v.y * f.x), r = Math.hypot(v.x, v.y);
      if (c.ab === A.STRENGTH) return r - 10;
      if (c.ab === A.BLADEWORK) return 10 - r;
      if (c.ab === A.STEEL) return side - 4;
      if (c.ab === A.BLIZZARD) return Math.max(5 - side, 5 - front);
      return (60 * D - Math.abs(norm(ang(v) - c.h))) * r; // Diffuse Wave Cannon
    },
    draw: (z, live, { g, s, pt, circle, ray, cone }) => {
      const col = z.ab === A.DIFFUSE ? '255,181,71' : SHAPES[z.ab].who === 'M' ? '100,173,255' : '180,120,255', fill = `rgba(${col},${live ? 0.4 : 0.17})`;
      if (z.ab === A.DIFFUSE) cone(z, z.h, 60 * D, 60, fill);
      else if (z.ab === A.BLADEWORK) circle(z, 10, fill);
      else if (z.ab === A.STRENGTH) { const [x, y] = pt(z); g.beginPath(); g.arc(x, y, 40 * s, 0, 2 * Math.PI); g.closePath(); g.moveTo(x + 10 * s, y); g.arc(x, y, 10 * s, 0, 2 * Math.PI); g.closePath(); g.fillStyle = fill; g.fill('evenodd'); }
      else if (z.ab === A.STEEL) for (const b of [90 * D, -90 * D]) { const v = dir(z.h + b); ray({ x: z.x + 4 * v.x, y: z.y + 4 * v.y }, z.h + b, 40, 40, fill); }
      else for (let k = 0; k < 4; k++) ray(z, z.h + k * 90 * D, 5, 60, fill);
    },
    label: (z, { text, pt }) => { if (SHAPES[z.ab]) text(`${SHAPES[z.ab].who} ${SHAPES[z.ab].weapon}`, ...pt(z), '#fff', 12); },
  };

  // Mêmes profondeurs pour les formes simples. any : réunion de plusieurs zones.
  TOP.depth = {
    circle: (o, rad) => (p) => rad - dist(p, o),
    ray: (o, h, half, len = 60) => (p) => { const v = sub(p, o), f = dir(h), a = dot(v, f); return Math.min(half - Math.abs(v.x * f.y - v.y * f.x), a, len - a); },
    cone: (o, h, half) => (p) => (half - Math.abs(norm(ang(sub(p, o)) - h))) * dist(p, o),
    any: (l) => (p) => Math.max(...l.map((f) => f(p))),
  };

  const HIT = new Set([1, 2, 3, 5, 6, 7, 0x33]);
  const readEffects = (f) => {
    let hit = false, dmg = 0;
    for (let i = 8; i < 24; i += 2) {
      const type = parseInt(f[i], 16) & 0xff;
      if (!HIT.has(type)) continue;
      hit = true;
      const v = parseInt(f[i + 1], 16) || 0;
      dmg += (v >>> 16) + (v & 0x4000 ? (v & 0xff) << 16 : 0);
    }
    return { hit, dmg };
  };

  function collect(pull, cap, castId) {
    const d = { pos: {}, hp: {}, npcs: { ...cap.npcs }, casts: [], hits: [], gains: [], losses: [],
                tethers: [], icons: [], deaths: [], spawns: [], signs: {}, gone: {}, jobs: { ...pull.players } };
    const lines = cap.raw.map((l) => l.split('|'));
    const ev = lines.find((f) => (f[0] === '21' || f[0] === '22') && f[4] === castId);
    const t0 = ev ? TOP.time(ev[1]) : cap.cast + 5000;
    const num = (s) => (s === '' || s === undefined ? NaN : +s);
    const late = (id, mem) => { if (id?.[0] !== '1' || cap.me === TOP.SIM) return 0; const l = id === cap.me ? TOP.LATE.own : TOP.LATE; return mem ? l.mem : l.net; };
    const inside = (x, y) => x > 60 && x < 140 && y > 60 && y < 140;
    const place = (id, at, x, y, h, mem) => {
      if (!inside(x, y)) return;
      const t = at - late(id, mem);
      (d.pos[id] ??= []).push({ t, x, y, h });
    };
    const life = (id, t, hp, max) => {
      if (id[0] === '1' && hp >= 0 && max > 0) (d.hp[id] ??= []).push({ t, hp, max });
    };
    // Marqueurs en jeu : pour chaque cible, la suite de ses changements { t, k }, k null quand il est retiré.
    const held = { ...cap.signs };
    const sign = (t) => {
      const now = Object.fromEntries(Object.entries(held).map(([k, id]) => [id, k]));
      for (const id of new Set([...Object.keys(now), ...Object.keys(d.signs)])) {
        const l = (d.signs[id] ??= []), k = now[id] ?? null;
        if ((l.at(-1)?.k ?? null) !== k) l.push({ t, k });
      }
    };
    sign(-Infinity);
    const due = {}; // coups dont les dégâts ne sont pas encore arrivés
    const spawned = new Set();
    const spawn = (id, t, x, y) => { if (!spawned.has(id)) { spawned.add(id); d.spawns.push({ id, t, x, y }); } };

    for (const f of lines) {
      const t = (TOP.time(f[1]) - t0) / 1000;
      const id = f[2];
      switch (f[0]) {
        case '03':
          if (id[0] === '4') { d.npcs[id] = { name: f[3], base: +f[10] }; spawn(id, t, +f[17], +f[18]); }
          else d.jobs[id] = { name: f[3], job: parseInt(f[4], 16) };
          place(id, t, num(f[17]), num(f[18]), num(f[20]));
          break;
        case '20':
          place(id, t, num(f[9]), num(f[10]), num(f[12]));
          d.casts.push({ t, id, ab: f[4], dur: +f[8], x: num(f[9]), y: num(f[10]), h: num(f[12]) });
          break;
        case '263': {
          const c = d.casts.findLast((c) => c.id === id && c.ab === f[3]);
          if (!c || t - c.t > 0.5) break;
          if (f[7]) c.h2 = +f[7];
          // Lieu visé. La position du lanceur, elle, peut être ancienne : un poing de Delta reste noté là où il est apparu.
          if (inside(+f[4], +f[5])) Object.assign(c, { tx: +f[4], ty: +f[5] });
          break;
        }
        case '21': case '22': {
          place(f[6], t, num(f[30]), num(f[31]), num(f[33]));
          place(id, t, num(f[40]), num(f[41]), num(f[43]));
          if (f[6]?.[0] === '1') life(f[6], t, num(f[24]), num(f[25]));
          if (id[0] === '4') { const h = { t, land: t + TOP.LAND, id, ab: f[4], tgt: f[6], x: num(f[40]), y: num(f[41]), h: num(f[43]), ...readEffects(f) }; d.hits.push(h); if (f[44]) due[f[44] + f[6]] = h; }
          break;
        }
        case '24': life(id, t, num(f[7]), num(f[8])); place(id, t, num(f[13]), num(f[14]), num(f[16])); break;
        case '25': if (id[0] === '1') d.deaths.push({ t, id }); else d.gone[id] ??= t; break;
        case '04': d.gone[id] ??= t; break;
        case '26': d.gains.push({ t, st: f[2], id: f[7], dur: +f[4], stacks: parseInt(f[9], 16) || 0 }); break;
        case '30': d.losses.push({ t, st: f[2], id: f[7] }); break;
        case '29': TOP.trackSign(f, held); sign(t); break;
        case '27': d.icons.push({ t, id, icon: f[6] }); break;
        case '35': d.tethers.push({ t, a: f[2], b: f[4], k: f[8] }); break;
        case '37': if (due[f[4] + id]) { due[f[4] + id].land = t; delete due[f[4] + id]; } life(id, t, num(f[5]), num(f[6])); place(id, t, num(f[11]), num(f[12]), num(f[14])); break;
        case '38': life(id, t, num(f[5]), num(f[6])); place(id, t, num(f[11]), num(f[12]), num(f[14])); break;
        case '39': life(id, t, num(f[4]), num(f[5])); place(id, t, num(f[10]), num(f[11]), num(f[13])); break;
        case '261': {
          const kv = {};
          for (let i = 4; i + 1 < f.length; i += 2) kv[f[i]] = f[i + 1];
          const nid = f[3];
          if (f[2] === 'Add' && kv.BNpcID && nid[0] === '4') {
            d.npcs[nid] = { name: kv.Name || d.npcs[nid]?.name || '', base: parseInt(kv.BNpcID, 16) };
            spawn(nid, t, +kv.PosX, +kv.PosY);
          }
          if (kv.PosX || kv.PosY) {
            const prev = d.pos[nid]?.at(-1);
            place(nid, t, kv.PosX ? +kv.PosX : prev?.x, kv.PosY ? +kv.PosY : prev?.y, kv.Heading ? +kv.Heading : prev?.h, true);
          }
          break;
        }
        case '270': case '271': place(id, t, num(f[6]), num(f[7]), num(f[3])); break;
      }
    }
    for (const list of [...Object.values(d.pos), ...Object.values(d.hp)]) list.sort((a, b) => a.t - b.t);
    // ACT écrit la mort deux secondes après le passage des PV à zéro : on la ramène au moment où ils tombent.
    for (const x of d.deaths) {
      const l = d.hp[x.id] || [], up = l.findLastIndex((e) => e.t <= x.t && e.hp > 0), z = l[up + 1];
      if (z && z.hp === 0 && z.t < x.t && x.t - z.t < 2.6) x.t = z.t;
    }
    d.end = (Math.min(pull.end ?? pull.last, cap.until ?? Infinity) - t0) / 1000;
    d.t0 = t0;
    return d;
  }

  // Position au temps t. est = vrai si l'échantillon le plus proche est loin (position estimée).
  const posAt = (list, t, step) => {
    if (!list?.length) return null;
    let lo = 0, hi = list.length - 1;
    if (t <= list[0].t) return { ...list[0], est: !!list[0].guess || list[0].t - t > 1 };
    if (t >= list[hi].t) return { ...list[hi], est: !!list[hi].guess || t - list[hi].t > 1.5 };
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (list[m].t <= t) lo = m; else hi = m; }
    const a = list[lo], b = list[hi];
    if (step) return { ...a, est: false };
    const k = (t - a.t) / (b.t - a.t || 1);
    const h = Number.isFinite(a.h) && Number.isFinite(b.h) ? a.h + norm(b.h - a.h) * k : a.h;
    return { t, x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, h, est: !!(a.guess || b.guess) || (b.t - a.t > 1.5 && t - a.t > 0.3 && b.t - t > 0.3) };
  };
  TOP.posAt = posAt;

  const NO_CAUSE = 'cause inconnue';
  const fmt = (t) => `${t < 0 ? '-' : '+'}${Math.abs(t).toFixed(1)} s`;
  TOP.fmt = fmt;

  // Contexte d'analyse d'une mécanique. key : 'delta', 'sigma'…
  TOP.context = (pull, key) => {
    const cap = pull.trios[key];
    const d = collect(pull, cap, TOP.MECHS[key].cast);
    const inWin = (e, a, b) => e.t >= a && e.t <= b;
    const at = (id, t) => posAt(d.pos[id], t);
    const base = (id) => d.npcs[id]?.base;
    const uniq = (l) => [...new Set(l)];
    const nm = (l) => uniq(l).map((id) => `{${id}}`).join(', ');
    const reached = (t) => d.end >= t;

    const seen = new Set();
    cap.raw.forEach((l) => { if (l.startsWith('38|') && l[37] === '1') seen.add(l.slice(37, 45)); });
    d.gains.forEach((g) => { if (TOP.ROSTER_STATUS.includes(g.st) && inWin(g, 0, 10)) seen.add(g.id); });
    const P = {};
    for (const id of seen) {
      const j = d.jobs[id] || {};
      const [abbr, role] = TOP.job(j.job);
      P[id] = { id, name: j.name || id, job: abbr, role, color: null, partner: null, hw: null, deathT: null, before: cap.dynamis[id] || 0, dynamis: cap.dynamis[id] || 0 };
    }
    const ids = Object.keys(P);
    for (const x of d.deaths) if (P[x.id] && P[x.id].deathT === null && x.t > -6) P[x.id].deathT = x.t;
    for (const g of d.gains) {
      const p = P[g.id];
      if (!p) continue;
      if (inWin(g, 0, 10) && g.st === S.NEAR) p.hw = 'near';
      if (inWin(g, 0, 10) && g.st === S.FAR) p.hw = 'far';
      if (inWin(g, 0, 70) && g.st === S.DYNAMIS) p.dynamis = Math.max(p.dynamis, g.stacks || p.before + 1);
    }
    // Double job : un numéro les distingue dans les textes et sur le schéma.
    for (const id of ids) { const l = ids.filter((x) => P[x].job === P[id].job); P[id].tag = l.length > 1 ? `${P[id].job}${l.indexOf(id) + 1}` : P[id].job; }
    // Aucune trace d'un joueur alors que les autres en ont : il était déjà à terre avant le début.
    const absent = new Set(d.end > 12 && Object.keys(d.hp).length ? ids.filter((id) => !d.hp[id] && !d.pos[id]) : []);
    const alive = (id, t) => {
      const l = d.hp[id];
      if (!l) return !absent.has(id) && !d.deaths.some((x) => x.id === id && x.t <= t);
      let v = l[0].hp > 0;
      for (const e of l) { if (e.t > t) break; v = e.hp > 0; }
      const dt = d.deaths.filter((x) => x.id === id && x.t <= t).at(-1);
      if (dt && !l.some((e) => e.t > dt.t + 0.5 && e.t <= t && e.hp > 0)) return false;
      return v;
    };
    // Le joueur porte-t-il ce statut au temps t ?
    const has = (id, st, t) => {
      const g = d.gains.filter((x) => x.id === id && x.st === st && x.t <= t).at(-1);
      return !!g && t < g.t + g.dur && !d.losses.some((x) => x.id === id && x.st === st && x.t > g.t && x.t <= t);
    };
    const signAt = (id, t) => TOP.SIGN[d.signs[id]?.findLast((x) => x.t <= t)?.k] || null;
    // Marqueurs portés pendant le trio, dans l'ordre. Moins d'une demi-seconde : simple passage d'un marqueur à l'autre.
    for (const id of ids) P[id].signs = uniq((d.signs[id] || []).filter((x, i, l) => x.k !== null && (l[i + 1]?.t ?? Infinity) > -5 && (l[i + 1]?.t ?? Infinity) - x.t > 0.5).map((x) => TOP.SIGN[x.k]?.[2]).filter(Boolean));
    // Position d'un PNJ de bord d'arène, via ses actions ou à défaut sa trace.
    const npcAt = (b, abs, a = -10, z = 99) => {
      const hit = [...d.casts, ...d.hits].find((e) => abs.includes(e.ab) && inWin(e, a, z) && Math.hypot(e.x - C.x, e.y - C.y) > 10);
      if (hit) return { id: hit.id, x: hit.x, y: hit.y };
      for (const id in d.pos) {
        if (base(id) !== b) continue;
        const p = d.pos[id].findLast((q) => inWin(q, a, z) && dist(q, C) > 10);
        if (p) return { id, x: p.x, y: p.y };
      }
      return null;
    };
    const hitsOf = (abs, a = -5, b = 99) => d.hits.filter((h) => abs.includes(h.ab) && P[h.tgt] && h.hit && inWin(h, a, b));

    const checks = [];
    const add = (id, t, title, status, detail, players = []) => { const c = { id, t, title, status, detail, players }; checks.push(c); return c; };
    const na = (id, t, title) => add(id, t, title, 'na', 'Le pull s’est arrêté avant.');

    const roster = (t = 3) => {
      t = Math.min(t, d.end);
      const dead = ids.filter((id) => !alive(id, t));
      const name = TOP.MECHS[key].name;
      if (ids.length < 8) add('roster', 0, 'Départ', 'warn', `${ids.length} joueurs vus sur 8 : le log est incomplet ou le groupe l’était.`);
      else if (dead.length) add('roster', 0, 'Départ', 'fail', `${nm(dead)} à terre au début ${/^[AEIO]/.test(name) ? 'd’' : 'de '}${name}.`, dead);
      else add('roster', 0, 'Départ', 'ok', `Huit joueurs en vie au début ${/^[AEIO]/.test(name) ? 'd’' : 'de '}${name}.`);
    };

    // Hello, World de P5. extra(chaînes) peut ajouter des remarques propres au trio.
    const helloWorld = (a, b, tRef, extra, { id: cid = 'hw', title = 'Hello, World' } = {}) => {
      const jumps = d.hits.filter((h) => [A.NEAR1, A.NEAR2, A.FAR1, A.FAR2].includes(h.ab) && inWin(h, a, b) && P[h.tgt]);
      const chain = (first, next) => {
        const steps = [];
        for (const h of jumps.filter((j) => j.ab === first || j.ab === next)) {
          const s = steps.at(-1);
          if (s && h.t - s.t < 0.5) { if (!s.ids.includes(h.tgt)) s.ids.push(h.tgt); }
          else steps.push({ t: h.t, ids: [h.tgt], k: steps.length });
        }
        return steps;
      };
      const near = chain(A.NEAR1, A.NEAR2), far = chain(A.FAR1, A.FAR2);
      const wipe = d.hits.find((h) => h.ab === A.HW_WIPE && inWin(h, a, b + 5));
      if (!jumps.length && !wipe) { na(cid, tRef, title); return { near, far }; }
      if (!jumps.length) {
        // Un porteur qui meurt avant l'heure fait exploser son debuff sur tout le groupe.
        const x = d.deaths.filter((q) => P[q.id]?.hw && q.t > wipe.t - 2 && q.t < wipe.t + 0.6)[0];
        add(cid, wipe.t, title, 'fail', x ? `{${x.id}} est mort avec ${P[x.id].hw === 'near' ? 'Near' : 'Distant'} World : le debuff a explosé sur tout le groupe.` : 'Hello, World a explosé sur le groupe avant le premier saut.', x ? [x.id] : []);
        return { near, far };
      }
      const parts = [], bad = [];
      let warn = false;
      const show = (c) => c.map((s) => s.ids.map((id) => `{${id}}`).join(' + ')).join(' → ') || 'rien';
      for (const [n, c] of [['Near', near], ['Distant', far]]) {
        c.forEach((s, i) => {
          if (s.ids.length > 1) { parts.push(`${n} n°${i + 1} a touché ${s.ids.length} joueurs (${nm(s.ids)})`); bad.push(...s.ids); }
        });
      }
      const count = {};
      [...near, ...far].forEach((s) => s.ids.forEach((id) => { count[id] = (count[id] || 0) + 1; }));
      const dbl = Object.keys(count).filter((id) => count[id] > 1);
      if (dbl.length) { parts.push(`${nm(dbl)} touché deux fois`); bad.push(...dbl); }
      const more = extra?.({ near, far });
      if (more) { parts.push(more.text); bad.push(...more.ids); warn = true; }
      const nJ = near.length + far.length;
      if (nJ < 6 && reached((jumps[0]?.t ?? tRef) + 2.5)) { parts.push(`${nJ} sauts sur 6`); warn = true; }
      const hard = wipe || dbl.length || [...near, ...far].some((s) => s.ids.length > 1);
      add(cid, jumps[0]?.t ?? wipe.t, title, hard ? 'fail' : warn ? 'warn' : 'ok',
        `${parts.length ? parts.join(' ; ') + '. ' : 'Six joueurs différents touchés. '}Near : ${show(near)}. Distant : ${show(far)}.`, uniq(bad));
      return { near, far };
    };

    // Party Synergy : le jeu pose Vulnerability Up tant que l'écart d'une paire n'est pas bon.
    const glitchCheck = (pairs, glitch, cid, t, title, na0) => {
      if (!reached(t)) return na(cid, na0, title);
      const both = pairs.filter((q) => q.ids.every((id) => alive(id, t - 0.2)));
      // Le malus multiplie les dégâts par dix ou plus : s'il a été retiré juste à temps, les coups restent normaux.
      const blow = (id) => Math.max(-1, ...d.hits.filter((h) => h.tgt === id && h.dmg > 0 && Math.abs(h.t - t) < 0.7).map((h) => h.dmg));
      const spared = (q) => q.ids.every((id) => blow(id) >= 0 && blow(id) < 250000);
      const bad = both.filter((q) => q.ids.some((id) => has(id, S.VULN, t - 0.05)) && !spared(q));
      const gap = (q) => { const [a, b] = q.ids.map((id) => at(id, t)); return a && b ? dist(a, b) : NaN; };
      // Le jeu a jugé l'écart mauvais : si la mesure dit le contraire, c'est qu'elle est trop vague.
      const vague = (q) => { const g = gap(q); return q.ids.some((id) => at(id, t)?.est) || (glitch === 'mid' ? g >= 20 && g <= 26 : g >= 34); };
      if (!bad.length) return add(cid, t, title, both.length === 4 ? 'ok' : 'warn', both.length === 4 ? `Quatre paires au bon écart (${both.map((q) => `${gap(q).toFixed(0)} y`).join(', ')}).` : `${both.length} paire${both.length > 1 ? 's' : ''} complète${both.length > 1 ? 's' : ''} sur 4.`);
      const hurt = bad.flatMap((q) => q.ids);
      const died = hurt.filter((id) => P[id].deathT !== null && P[id].deathT > t - 0.2 && P[id].deathT < t + 2.5);
      return add(cid, t, title, died.length ? 'fail' : 'warn',
        `${bad.map((q) => `{${q.ids[0]}} et {${q.ids[1]}} ${vague(q) ? `à environ ${gap(q).toFixed(0)} y (position approximative dans le log)` : `à ${gap(q).toFixed(1)} y`}`).join(' ; ')} : il faut ${glitch === 'mid' ? 'entre 20 et 26 y' : 'au moins 34 y'}. ${died.length ? `Le malus de dégâts a tué ${nm(died)}.` : 'Ils ont pris les dégâts avec le malus.'}`, hurt);
    };

    // Joueurs morts juste après un recul, sans dégât reçu : ils ont touché le mur.
    const fellAfter = (t) => d.deaths.filter((x) => P[x.id] && x.t > t && x.t < t + 3.2 && !d.hits.some((h) => h.tgt === x.id && h.dmg > 0 && h.t > x.t - 1.5 && h.t <= x.t + 0.1)
      && !(dist(at(x.id, t) || { x: 0, y: 0 }, C) < 5)).map((x) => x.id); // à moins de 5 y du centre, 13 y de recul ne mènent pas au mur

    // Entre deux positions lointaines, le trajet est une supposition. Le log dit pourtant qui a été touché : on déplace la
    // position estimée au plus près, hors de la zone si le joueur n'a rien pris, dedans sinon. Une position mesurée ne bouge jamais.
    // list : [{ t, depth, hit: ids touchés }]
    const settle = (list) => {
      for (const { t, depth, hit } of [...list].sort((a, b) => a.t - b.t)) for (const id of ids) {
        const l = d.pos[id], struck = hit.has(id);
        if (!l || t > d.end || (!struck && !alive(id, t - 0.3)) || l.some((q) => !q.guess && Math.abs(q.t - t) < 0.35)) continue;
        const q = at(id, t), fine = (p) => (struck ? depth(p) > 0.3 : depth(p) < -0.5);
        if (fine(q)) continue;
        const k = l.findIndex((e) => e.t > t), prev = k < 0 ? l.at(-1) : l[k - 1], next = l[k];
        const near = (p) => (!prev || dist(p, prev) < 9 * (t - prev.t) + 1) && (!next || dist(p, next) < 9 * (next.t - t) + 1);
        let best = null, spare = null;
        for (let r = 0.5; r < 40 && !best; r += 0.5) for (let a = 0; a < 32 && !best; a++) {
          const p = { x: q.x + r * Math.sin(a * Math.PI / 16), y: q.y + r * Math.cos(a * Math.PI / 16) };
          if (dist(p, C) > 19.5 || !fine(p)) continue;
          if (near(p)) best = p; else spare ??= p;
        }
        if (best || spare) l.splice(k < 0 ? l.length : k, 0, { t, h: q.h, ...(best || spare), guess: true });
      }
    };
    // Le groupe suit-il ce placement ? L'écart médian est net sur les pulls réels : moins de 5 y, ou plus de 9 s'il joue autre chose.
    const follows = (t, place) => {
      const v = !reached(t) ? [] : ids.filter((id) => alive(id, t - 0.3)).map((id) => { const e = place(id), q = at(id, t); return e && q ? dist(e, q) : null; }).filter((e) => e !== null).sort((a, b) => a - b);
      return v.length < 4 || v[v.length >> 1] < 5.5;
    };
    const struckBy = (abs, a, b) => new Set(hitsOf(abs, a, b).map((h) => h.tgt));

    // planned(mort) : vrai si la mort fait partie de la strat, elle ne compte alors pas comme une erreur.
    const finish = (tDone, { planned = () => false } = {}) => {
      const name = TOP.MECHS[key].name;
      const deaths = d.deaths.filter((x) => P[x.id] && x.t > -5 && x.t < TOP.MECHS[key].end + 6).map((x) => {
        const h = d.hits.filter((q) => q.tgt === x.id && q.hit && q.t <= x.t + 0.1 && q.t > x.t - 6).at(-1);
        return { ...x, by: h ? (TOP.ABILITY_NAMES[h.ab] || `action ${h.ab}`) : NO_CAUSE, ab: h?.ab, dmg: h?.dmg || 0 };
      });
      checks.sort((a, b) => a.t - b.t);
      const fail = checks.find((c) => c.status === 'fail'), warn = checks.find((c) => c.status === 'warn');
      const done = reached(tDone), first = deaths.find((x) => x.t > 0 && !planned(x));
      let verdict;
      if (d.end < 3) verdict = { status: 'warn', stopped: true, title: `Pull arrêté au début de ${name}`, t: Math.min(0, d.end), detail: 'Le pull s’arrête avant la première étape : rien à vérifier ici.' };
      else if (fail) verdict = { status: 'fail', error: fail.title, players: fail.players, title: `Première erreur : ${fail.title}`, t: fail.t, detail: fail.detail + (first && first.t < fail.t - 2.5 ? ` Avant cela, {${first.id}} est mort à ${fmt(first.t)} (${first.by}).` : '') };
      else if (first) verdict = { status: 'fail', error: 'Mort hors mécanique', players: [first.id], title: 'Une mort, sans erreur de mécanique détectée', t: first.t, detail: first.by === NO_CAUSE ? `{${first.id}} meurt sans dégât reçu juste avant : contact avec le mur, ou arrêt volontaire.` : `{${first.id}} meurt sur ${first.by} : regarder les PV et la mitigation.` };
      else if (!done) verdict = { status: 'warn', stopped: true, title: `Pull arrêté pendant ${name}`, t: d.end, detail: 'Aucune erreur relevée avant l’arrêt.' };
      else if (warn) verdict = { status: 'warn', title: `${name} passé, à surveiller : ${warn.title}`, t: warn.t, detail: warn.detail };
      else verdict = { status: 'ok', title: `${name} propre${/s$/.test(name) ? 's' : ''}`, t: tDone, detail: 'Toutes les étapes sont validées.' };
      return { checks, deaths, verdict, done };
    };

    return { key, d, P, ids, at, alive, signAt, signed: ids.some((id) => P[id].signs.length), has, base, npcAt, hitsOf, inWin, uniq, nm, reached, add, na, roster, helloWorld, glitchCheck, fellAfter, settle, struckBy, follows, finish, checks, near: [], far: [], pairs: [], F: null, marks: cap.marks, end: d.end };
  };
})();
