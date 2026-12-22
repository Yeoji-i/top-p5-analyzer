// Omega : esquives, deux Hello, World, moniteurs, Blaster et comptage de Dynamis.
(() => {
  const { A, S, N, C } = TOP;
  const { dist, norm, dir, ang, dot, sub, D } = TOP.geo;
  const { frame, polar, nearest } = TOP;

  const SHAPES = {
    [A.STRENGTH]: { who: 'M', weapon: 'bouclier' }, [A.BLADEWORK]: { who: 'M', weapon: 'épée' },
    [A.STEEL]: { who: 'F', weapon: 'lames' }, [A.BLIZZARD]: { who: 'F', weapon: 'bâton' },
  };
  const DODGE = [A.STRENGTH, A.BLADEWORK, A.STEEL, A.STEEL_L, A.STEEL_R, A.BLIZZARD, A.DIFFUSE];
  const SIDES = [['N', 180], ['E', 90], ['S', 0], ['O', -90]];
  const RANGES = [[4, 'près du centre'], [11, 'à mi-distance'], [16, 'vers le mur']];

  // Le point p est-il touché par cette attaque ?
  const inside = (c, p) => {
    const v = sub(p, c), f = dir(c.h), front = dot(v, f), side = Math.abs(v.x * f.y - v.y * f.x), r = Math.hypot(v.x, v.y);
    if (c.ab === A.STRENGTH) return r > 10;
    if (c.ab === A.BLADEWORK) return r < 10;
    if (c.ab === A.STEEL) return side > 4;
    if (c.ab === A.BLIZZARD) return side < 5 || Math.abs(front) < 5;
    return Math.abs(norm(ang(v) - c.h)) < 60 * D; // Diffuse Wave Cannon
  };

  const analyze = (pull) => {
    const x0 = TOP.context(pull, 'omega');
    const { d, P, ids, at, alive, has, hitsOf, inWin, uniq, nm, reached, add, na, npcAt, roster, helloWorld, finish } = x0;
    const know = ids.some((id) => P[id].before > 0);
    for (const id of ids) Object.assign(P[id], { turn: null, mon: 0, blast: false, color: !know ? null : P[id].before >= 2 ? 'two' : 'one' });
    for (const g of d.gains) {
      const p = P[g.id];
      if (!p || !inWin(g, 0, 10)) continue;
      if (g.st === S.LINE1) p.turn = 1;
      if (g.st === S.LINE2) p.turn = 2;
    }
    // À défaut des statuts In Line, la durée du debuff départage les deux tours.
    for (const g of d.gains) if (P[g.id]?.hw && P[g.id].turn === null && inWin(g, 0, 10) && (g.st === S.NEAR || g.st === S.FAR)) P[g.id].turn = g.dur < 41 ? 1 : 2;
    const stacks = (id, t) => d.gains.reduce((n, g) => (g.id === id && g.st === S.DYNAMIS && g.t >= 0 && g.t <= t ? Math.max(n, g.stacks || n + 1) : n), P[id].before);

    roster();

    // 1 et 2. Esquives : deux clones et deux cônes par série.
    const sets = [[10, 19.6, 18.4], [19.6, 26, 22.5]].map(([a, b, t0], i) => {
      const seen = new Set();
      const zones = d.casts.filter((c) => (SHAPES[c.ab] || c.ab === A.DIFFUSE) && inWin(c, a, b) && !seen.has(c.id + c.ab) && seen.add(c.id + c.ab)).map((c) => ({ ...c, h: c.h2 ?? c.h }));
      // Cônes sans orientation dans le log : le long cast qui les précède donne l'axe du premier, le second est perpendiculaire.
      const axis = d.casts.find((c) => c.ab === A.DIFFUSE_NS || c.ab === A.DIFFUSE_EW)?.ab;
      const blind = zones.filter((z) => z.ab === A.DIFFUSE && !Number.isFinite(z.h + z.x + z.y));
      if (axis) blind.forEach((z, k) => Object.assign(z, { x: C.x, y: C.y, h: ((axis === A.DIFFUSE_NS) === (i === 0) ? 0 : Math.PI / 2) + k * Math.PI }));
      const hits = hitsOf(DODGE, a + 1, b + 1.2).filter((h) => zones.some((z) => z.id === h.id) || inWin(h, a + 1, b));
      const t = d.hits.find((h) => h.ab === A.DIFFUSE && inWin(h, a + 1, b + 1.2))?.t ?? hits[0]?.t ?? t0;
      let safe = null;
      if (zones.length === 4 && zones.every((z) => Number.isFinite(z.h + z.x + z.y))) {
        const ok = SIDES.flatMap(([side, h]) => RANGES.map(([r, range]) => ({ side, range, r, x: C.x + r * dir(h * D).x, y: C.y + r * dir(h * D).y }))).filter((p) => !zones.some((z) => inside(z, p)));
        safe = ok[0] || null;
      }
      const kit = zones.filter((z) => SHAPES[z.ab]).map((z) => `${SHAPES[z.ab].who} ${SHAPES[z.ab].weapon}`).sort().join(' et ');
      return { i, zones, hits, t, safe, kit };
    });
    sets.forEach((q) => {
      const id = `dodge${q.i + 1}`, title = `Esquive ${q.i + 1}`;
      const where = q.safe ? ` Place sûre : ${q.safe.side}, ${q.safe.range} (${q.kit}).` : '';
      const hurt = uniq(q.hits.map((h) => h.tgt));
      if (hurt.length) {
        const by = hurt.map((v) => `{${v}} touché par ${uniq(q.hits.filter((h) => h.tgt === v).map((h) => TOP.ABILITY_NAMES[h.ab])).join(' et ')}`);
        const down = hurt.filter((v) => has(v, S.DOWN, q.t + 1.5));
        add(id, q.hits[0].t, title, 'fail', `${by.join(' ; ')}.${down.length ? ` Damage Down sur ${nm(down)}.` : ''}${where}`, hurt);
      } else if (reached(q.t + 0.4)) add(id, q.t, title, 'ok', `Personne touché.${where}`);
      else na(id, q.t, title);
    });

    // 3. Premier Hello, World et moniteurs
    const one = helloWorld(31, 42, 35.1, null, { id: 'hw1', title: 'Hello, World 1' });
    const mh = hitsOf([A.MON_HIT], 31, 42);
    const tMon = mh[0]?.t ?? 35.7;
    const jumped = (c) => new Set([...c.near, ...c.far].flatMap((s) => s.ids));
    mh.forEach((h) => { P[h.tgt].mon += 1; });
    const took = ids.filter((id) => P[id].mon);
    const must = ids.filter((id) => P[id].before === 2 && P[id].turn === 2);
    if (mh.length) {
      const j = jumped(one);
      const bad = took.filter((id) => P[id].mon > 1 || j.has(id));
      const parts = bad.map((id) => `{${id}} touché ${j.has(id) ? 'par un moniteur et par Hello, World' : `${P[id].mon} fois`}`);
      const low = know ? took.filter((id) => stacks(id, tMon - 0.1) < 2) : [];
      const absent = must.filter((id) => !took.includes(id));
      if (took.length !== 2) parts.push(`${took.length} joueur${took.length > 1 ? 's' : ''} touché${took.length > 1 ? 's' : ''} au lieu de 2`);
      if (low.length) parts.push(`${nm(low)} ${low.length > 1 ? 'n’avaient' : 'n’avait'} pas 2 stacks de Dynamis et finira en retard`);
      if (absent.length) parts.push(`${nm(absent)} (2 stacks et Second in Line) devait en prendre un`);
      add('mon', tMon, 'Moniteurs', bad.length ? 'fail' : parts.length ? 'warn' : 'ok', `${parts.length ? parts.join(' ; ') + '. ' : ''}Pris par ${nm(took)}.`, uniq([...bad, ...low, ...absent]));
    } else na('mon', 35.7, 'Moniteurs');

    // 4. Blaster
    const bh = hitsOf([A.BLASTER], 44, 58);
    const tBlast = bh[0]?.t ?? 51.5;
    const links = d.tethers.filter((x) => x.k === '0059' && inWin(x, 36, 53)).map((x) => (P[x.a] ? { t: x.t, p: x.a, npc: x.b } : { t: x.t, p: x.b, npc: x.a })).filter((x) => P[x.p]);
    // Le log ne marque pas la fin d'un lien. La cible sûre est le seul joueur touché par une explosion ;
    // à plusieurs, c'est le seul d'entre eux à avoir eu un lien. Sinon on ne désigne personne.
    const groups = Object.values(bh.reduce((o, h) => { (o[h.id] ??= new Set()).add(h.tgt); return o; }, {})).map((q) => [...q]);
    const linked = new Set(links.filter((x) => x.t <= tBlast).map((x) => x.p));
    const sure = groups.filter((q) => q.length === 1).map((q) => q[0]);
    const main = groups.map((q) => {
      if (q.length === 1) return q[0];
      const c = q.filter((id) => linked.has(id) && !sure.includes(id));
      return c.length === 1 ? c[0] : null;
    });
    const lastLink = links.filter((x) => x.t <= tBlast).at(-1)?.t ?? 0;
    const carriers = (t) => (main.length === 2 && !main.includes(null) && t >= lastLink ? main : uniq(links.filter((x) => x.t <= t).map((x) => x.p).reverse()).slice(0, 2));
    const two = helloWorld(tBlast + 0.6, 62, 53.2, null, { id: 'hw2', title: 'Hello, World 2' });
    if (bh.length) {
      const own = uniq(main.filter(Boolean)), parts = [], bad = [];
      own.forEach((id) => { P[id].blast = true; });
      groups.forEach((q, i) => {
        if (q.length === 1) return;
        const more = main[i] ? q.filter((id) => id !== main[i]) : q;
        parts.push(main[i] ? `${nm(more)} dans l’explosion de {${main[i]}}` : `${nm(q)} dans la même explosion de 15 y, le log ne dit pas qui portait le lien`);
        bad.push(...more);
      });
      if (own.length === 1 && groups.length === 2 && main.every(Boolean)) { parts.push(`{${own[0]}} a pris les deux liens`); bad.push(own[0]); }
      const low = know ? own.filter((id) => stacks(id, tBlast - 0.1) < 3) : [];
      if (low.length) parts.push(`${nm(low)} ${low.length > 1 ? 'ont' : 'a'} pris un lien sans avoir 3 stacks de Dynamis`);
      add('blast', tBlast, 'Blaster', bad.length ? 'fail' : low.length ? 'warn' : 'ok', `${parts.length ? parts.join(' ; ') + '. ' : ''}${own.length ? `Liens pris par ${nm(own)}.` : ''}`, uniq([...bad, ...low]));
    } else na('blast', 51.5, 'Blaster');

    // 5. Dynamis : tout le monde doit finir à 3.
    const done2 = two.near.length + two.far.length === 6;
    if (done2) {
      const late = ids.filter((id) => P[id].dynamis < 3);
      const why = (id) => {
        const p = P[id], l = [];
        if (p.before < 1) l.push('n’en avait aucun avant Omega');
        if (p.mon && p.before < 2) l.push(`moniteur avec ${p.before}`);
        if (p.blast && stacks(id, tBlast - 0.1) < 3) l.push(`Blaster avec ${stacks(id, tBlast - 0.1)}`);
        return l.length ? ` (${l.join(', ')})` : '';
      };
      add('dynamis', (two.near.at(-1) ?? two.far.at(-1)).t + 0.1, 'Dynamis', late.length ? 'warn' : 'ok',
        late.length ? `Il faut 3 stacks à tous : ${late.map((id) => `{${id}} à ${P[id].dynamis}${why(id)}`).join(' ; ')}.` : 'Huit joueurs à 3 stacks.', late);
    } else na('dynamis', 55.3, 'Dynamis');

    // --- Repères des deux Hello, World ---
    const mc = d.casts.find((c) => (c.ab === A.MON_R || c.ab === A.MON_L) && inWin(c, 22, 34));
    let mon = null;
    if (mc) {
      let h = (mc.h2 ?? mc.h) + (mc.ab === A.MON_R ? -90 : 90) * D;
      // Les joueurs touchés sont forcément du côté balayé.
      if (took.length && took.reduce((s, id) => s + dot(sub(at(id, tMon) || C, C), dir(h)), 0) < 0) h += Math.PI;
      mon = { t0: mc.t, t1: tMon, h };
    }
    const FM = mon ? frame(dir(mon.h)) : null;
    const src = links.length ? d.pos[links[0].npc]?.findLast((p) => inWin(p, 36, 53) && dist(p, C) > 5) : null;
    const beetle = src || npcAt(N.BEETLE, [A.BLASTER_CAST], 36, 56);
    const FB = beetle ? frame({ x: (beetle.x - C.x) / dist(beetle, C), y: (beetle.y - C.y) / dist(beetle, C) }) : null;

    const plan = (turn, F, t, extra) => {
      if (!F || d.end < t - 4) return {};
      const te = Math.min(d.end, t), role = {}, free = [];
      const far = ids.find((id) => P[id].hw === 'far' && P[id].turn === turn);
      const side = far && F.loc(at(far, te) || C).x < 0 ? -1 : 1, low = turn === 1 ? 94.5 : 90;
      for (const id of ids) {
        if (P[id].turn === turn && P[id].hw) role[id] = P[id].hw === 'near' ? { a: 180, r: 10 } : { a: side * low, r: 10 };
        else if (alive(id, te)) free.push(id);
      }
      const near2 = turn === 1 ? 9 : 10;
      const seats = [[low, 19], [-low, 19], [180 - near2, 19], [180 + near2, 19], ...extra].map(([a, r]) => ({ a, r }));
      return Object.assign(role, nearest(free, seats, (id) => at(id, te) || C, (q) => polar(F, q.a, q.r)));
    };
    const t1 = one.near[0]?.t ?? one.far[0]?.t ?? 35.1, t2 = two.near[0]?.t ?? two.far[0]?.t ?? 53.2;
    const role1 = plan(1, FM, t1, [[45, 15], [-45, 15]]), role2 = plan(2, FB, t2, [[34, 18.9], [-34, 18.9]]);

    return { ...x0, F: null, pairs: [], sets, one, two, near: [...one.near, ...two.near], far: [...one.far, ...two.far], stacks, know, mon, mh, FM, FB, beetle, carriers, blasts: bh, tBlast, t1, t2, role1, role2, ...finish(55.5) };
  };

  // Placement type de la strat LPDU, pour comparer dans le replay.
  const expected = (r, id, t) => {
    if (t < 9.5) return null;
    if (t < r.sets[0].t + 0.2) return r.sets[0].safe;
    if (t < r.sets[1].t + 0.2) return r.sets[1].safe;
    if (r.FM && r.mon && t > r.mon.t0 && t < r.t1 + 2.2) { const q = r.role1[id]; return q ? polar(r.FM, q.a, q.r) : null; }
    if (r.FB && t > r.t1 + 4 && t < r.t2 + 2.2) { const q = r.role2[id]; return q ? polar(r.FB, q.a, q.r) : null; }
    return null;
  };

  // Vrai nord pendant les esquives, puis le côté balayé, puis Beetle.
  const NORTH = frame({ x: 0, y: -1 });
  const turn = (a, b, k) => { const h = ang(a.eye); return frame(dir(h + norm(ang(b.eye) - h) * Math.max(0, Math.min(1, k)))); };
  const frameAt = (r, t) => {
    const m = r.FM || NORTH;
    if (t < 25.5) return NORTH;
    if (t < 38.5) return turn(NORTH, m, (t - 25.5) / 1.5);
    return turn(m, r.FB || m, (t - 38.5) / 1.5);
  };

  const under = (r, t, { g, s, pt, hot, circle, ray, cone }) => {
    r.sets.forEach((q, i) => {
      const from = i ? r.sets[0].t + 0.3 : 9.5;
      if (!hot(from, q.t + 0.4)) return;
      const live = t > q.t - 0.3;
      for (const z of q.zones) {
        const col = z.ab === A.DIFFUSE ? '255,181,71' : SHAPES[z.ab].who === 'M' ? '100,173,255' : '180,120,255', fill = `rgba(${col},${live ? 0.4 : 0.17})`;
        if (z.ab === A.DIFFUSE) cone(z, z.h, 60 * D, 60, fill);
        else if (z.ab === A.BLADEWORK) circle(z, 10, fill);
        else if (z.ab === A.STRENGTH) { const [x, y] = pt(z); g.beginPath(); g.arc(x, y, 40 * s, 0, 2 * Math.PI); g.closePath(); g.moveTo(x + 10 * s, y); g.arc(x, y, 10 * s, 0, 2 * Math.PI); g.closePath(); g.fillStyle = fill; g.fill('evenodd'); }
        else if (z.ab === A.STEEL) for (const b of [90 * D, -90 * D]) { const v = dir(z.h + b); ray({ x: z.x + 4 * v.x, y: z.y + 4 * v.y }, z.h + b, 40, 40, fill); }
        else for (let k = 0; k < 4; k++) ray(z, z.h + k * 90 * D, 5, 60, fill);
      }
    });
    if (r.mon && hot(r.mon.t0, r.mon.t1 + 0.3)) cone(C, r.mon.h, 90 * D, 60, 'rgba(255,181,71,.13)');
    for (const h of r.mh) if (hot(h.t - 0.3, h.t + 0.6)) { const q = r.at(h.tgt, h.t); if (q) circle(q, 7, 'rgba(255,181,71,.25)'); }
    if (hot(39, r.tBlast + 0.5)) for (const id of r.carriers(t)) { const q = r.at(id, Math.min(t, r.tBlast)); if (q) circle(q, 15, t > r.tBlast - 0.3 ? 'rgba(255,107,98,.3)' : 'rgba(255,107,98,.09)', 'rgba(255,107,98,.5)', 1); }
  };

  const over = (r, t, { g, pt, hot, circle, text, npcOn, COL }) => {
    r.sets.forEach((q, i) => {
      if (hot(i ? r.sets[0].t + 0.3 : 9.5, q.t + 0.4)) for (const z of q.zones) if (SHAPES[z.ab]) text(`${SHAPES[z.ab].who} ${SHAPES[z.ab].weapon}`, ...pt(z), '#fff', 12);
    });
    if (hot(-6, 36)) circle(C, 1.4, 'rgba(255,107,98,.25)', COL.danger, 1.5);
    if (r.beetle) npcOn(r.beetle, 38, 52.5, 'Beetle');
    if (r.beetle && hot(39, r.tBlast)) for (const id of r.carriers(t)) { const q = r.at(id, t); if (!q) continue; g.beginPath(); g.moveTo(...pt(r.beetle)); g.lineTo(...pt(q)); g.strokeStyle = COL.danger; g.lineWidth = 2; g.stroke(); }
  };

  const NAME = { near: 'Near', far: 'Distant' };
  const hop = (c, id) => { for (const k of ['near', 'far']) { const i = c[k].findIndex((s) => s.ids.includes(id)); if (i >= 0) return `${NAME[k]} n°${i + 1}`; } return '–'; };
  Object.assign(TOP.MECHS.omega, {
    analyze, inside, expected, under, over, frameAt,
    north: 'Nord relatif en haut',
    pairLine: () => null,
    tags: (r, p, t) => [p.hw && t > 3 && !(t > 9.5 && t < r.sets[1].t) && t < (p.turn === 1 ? r.t1 : r.t2) + 0.5 && `${NAME[p.hw]} ${p.turn ?? ''}`],
    badge: (r, p, t) => { const n = r.know && t > 0 ? r.stacks(p.id, t) : 0; return n ? [String(n), n >= 3 ? 'green' : 'A'] : null; },
    sort: (p) => `${p.turn ?? 3}${p.hw === 'near' ? 0 : 1}${9 - p.before}`,
    hop: (r, id) => `${hop(r.one, id)} / ${hop(r.two, id)}`,
    columns: [
      ['Debuff', (p) => (p.hw ? `${NAME[p.hw]}, ${p.turn === 1 ? '1er' : p.turn === 2 ? '2e' : '?'} tour` : '–')],
      ['Moniteur', (p) => (p.mon ? 'oui' : '–')],
      ['Blaster', (p) => (p.blast ? 'oui' : '–')],
    ],
    note: 'Rose : 2 stacks de Dynamis au départ, bleu : 1 ou moins. La pastille compte les stacks en direct. Hello, World : premier tour / second tour.',
  });
})();
