// Tronc commun aux trios de P5 : lecture des lignes capturées, joueurs, Hello, World, verdict.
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
                tethers: [], icons: [], deaths: [], spawns: [], signs: {}, jobs: { ...pull.players } };
    const lines = cap.raw.map((l) => l.split('|'));
    const ev = lines.find((f) => (f[0] === '21' || f[0] === '22') && f[4] === castId);
    const t0 = ev ? TOP.time(ev[1]) : cap.cast + 5000;
    const num = (s) => (s === '' || s === undefined ? NaN : +s);
    const place = (id, t, x, y, h) => {
      if (!(x > 60 && x < 140 && y > 60 && y < 140)) return;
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
          if (c && t - c.t < 0.5 && f[7]) c.h2 = +f[7];
          break;
        }
        case '21': case '22': {
          place(f[6], t, num(f[30]), num(f[31]), num(f[33]));
          place(id, t, num(f[40]), num(f[41]), num(f[43]));
          if (f[6]?.[0] === '1') life(f[6], t, num(f[24]), num(f[25]));
          if (id[0] === '4') d.hits.push({ t, id, ab: f[4], tgt: f[6], x: num(f[40]), y: num(f[41]), h: num(f[43]), ...readEffects(f) });
          break;
        }
        case '24': life(id, t, num(f[7]), num(f[8])); place(id, t, num(f[13]), num(f[14]), num(f[16])); break;
        case '25': if (id[0] === '1') d.deaths.push({ t, id }); break;
        case '26': d.gains.push({ t, st: f[2], id: f[7], dur: +f[4], stacks: parseInt(f[9], 16) || 0 }); break;
        case '30': d.losses.push({ t, st: f[2], id: f[7] }); break;
        case '29': TOP.trackSign(f, held); sign(t); break;
        case '27': d.icons.push({ t, id, icon: f[6] }); break;
        case '35': d.tethers.push({ t, a: f[2], b: f[4], k: f[8] }); break;
        case '37': life(id, t, num(f[5]), num(f[6])); place(id, t, num(f[11]), num(f[12]), num(f[14])); break;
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
            place(nid, t, kv.PosX ? +kv.PosX : prev?.x, kv.PosY ? +kv.PosY : prev?.y, kv.Heading ? +kv.Heading : prev?.h);
          }
          break;
        }
        case '270': case '271': place(id, t, num(f[6]), num(f[7]), num(f[3])); break;
      }
    }
    for (const list of Object.values(d.pos)) list.sort((a, b) => a.t - b.t);
    d.end = (Math.min(pull.end ?? pull.last, cap.until ?? Infinity) - t0) / 1000;
    d.t0 = t0;
    return d;
  }

  // Position au temps t. est = vrai si l'échantillon le plus proche est loin (position estimée).
  const posAt = (list, t, step) => {
    if (!list?.length) return null;
    let lo = 0, hi = list.length - 1;
    if (t <= list[0].t) return { ...list[0], est: list[0].t - t > 1 };
    if (t >= list[hi].t) return { ...list[hi], est: t - list[hi].t > 1.5 };
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (list[m].t <= t) lo = m; else hi = m; }
    const a = list[lo], b = list[hi];
    if (step) return { ...a, est: false };
    const k = (t - a.t) / (b.t - a.t || 1);
    const h = Number.isFinite(a.h) && Number.isFinite(b.h) ? a.h + norm(b.h - a.h) * k : a.h;
    return { t, x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, h, est: b.t - a.t > 1.5 };
  };
  TOP.posAt = posAt;

  const NO_CAUSE = 'cause inconnue';
  const fmt = (t) => `${t < 0 ? '-' : '+'}${Math.abs(t).toFixed(1)} s`;
  TOP.fmt = fmt;

  // Contexte d'analyse d'un trio. key : 'delta', 'sigma'…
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
    const alive = (id, t) => {
      const l = d.hp[id];
      if (!l) return true;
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
    const add = (id, t, title, status, detail, players = []) => checks.push({ id, t, title, status, detail, players });
    const na = (id, t, title) => add(id, t, title, 'na', 'Le pull s’est arrêté avant.');

    const roster = () => {
      const dead = ids.filter((id) => !alive(id, 3));
      const name = TOP.MECHS[key].name;
      if (ids.length < 8) add('roster', 0, 'Départ', 'warn', `${ids.length} joueurs vus sur 8 : le log est incomplet ou le groupe l’était.`);
      else if (dead.length) add('roster', 0, 'Départ', 'fail', `${nm(dead)} à terre au début ${/^[AEIO]/.test(name) ? 'd’' : 'de '}${name}.`, dead);
      else add('roster', 0, 'Départ', 'ok', `Huit joueurs en vie au début ${/^[AEIO]/.test(name) ? 'd’' : 'de '}${name}.`);
    };

    // Hello, World. extra(chaînes) peut ajouter des remarques propres au trio.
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

    const finish = (tDone) => {
      const name = TOP.MECHS[key].name;
      const deaths = d.deaths.filter((x) => P[x.id] && x.t > -5 && x.t < TOP.MECHS[key].end + 6).map((x) => {
        const h = d.hits.filter((q) => q.tgt === x.id && q.hit && q.t <= x.t + 0.1 && q.t > x.t - 6).at(-1);
        return { ...x, by: h ? (TOP.ABILITY_NAMES[h.ab] || `action ${h.ab}`) : NO_CAUSE, ab: h?.ab, dmg: h?.dmg || 0 };
      });
      checks.sort((a, b) => a.t - b.t);
      const fail = checks.find((c) => c.status === 'fail'), warn = checks.find((c) => c.status === 'warn');
      const done = reached(tDone);
      let verdict;
      if (fail) verdict = { status: 'fail', title: `Première erreur : ${fail.title}`, t: fail.t, detail: fail.detail };
      else if (deaths[0]) verdict = { status: 'fail', title: 'Une mort, sans erreur de mécanique détectée', t: deaths[0].t, detail: deaths[0].by === NO_CAUSE ? `{${deaths[0].id}} meurt sans dégât reçu juste avant : contact avec le mur, ou arrêt volontaire.` : `{${deaths[0].id}} meurt sur ${deaths[0].by} : regarder les PV et la mitigation.` };
      else if (!done) verdict = { status: 'warn', title: `Pull arrêté pendant ${name}`, t: d.end, detail: 'Aucune erreur relevée avant l’arrêt.' };
      else if (warn) verdict = { status: 'warn', title: `${name} passé, à surveiller : ${warn.title}`, t: warn.t, detail: warn.detail };
      else verdict = { status: 'ok', title: `${name} propre`, t: tDone, detail: 'Toutes les étapes sont validées.' };
      return { checks, deaths, verdict, done };
    };

    return { key, d, P, ids, at, alive, signAt, signed: ids.some((id) => P[id].signs.length), has, base, npcAt, hitsOf, inWin, uniq, nm, reached, add, na, roster, helloWorld, finish, marks: cap.marks, end: d.end };
  };
})();
