// Import depuis FFLogs : requêtes à l'API v2, puis conversion des événements en lignes ACT
// pour que l'analyse soit exactement la même que sur un log local.
(() => {
  const API = 'https://www.fflogs.com/api/v2/client', TOKEN = 'https://www.fflogs.com/oauth/token';
  const KEY = 'top-fflogs-token';
  const TRIO_IDS = Object.keys(TOP.TRIO_OF).map((h) => parseInt(h, 16));
  const DYN = 1000000 + parseInt(TOP.S.DYNAMIS, 16);

  const JOB_ID = {
    Paladin: 19, Monk: 20, Warrior: 21, Dragoon: 22, Bard: 23, WhiteMage: 24, BlackMage: 25, Summoner: 27, Scholar: 28,
    Ninja: 30, Machinist: 31, DarkKnight: 32, Astrologian: 33, Samurai: 34, RedMage: 35, BlueMage: 36, Gunbreaker: 37,
    Dancer: 38, Reaper: 39, Sage: 40, Viper: 41, Pictomancer: 42,
  };
  // FFLogs fusionne parfois les acteurs de même nom : l'action dit alors lequel c'est.
  const BASE_OF = {
    '7B8C': TOP.N.BEETLE, '7B94': TOP.N.BEETLE, '7B95': TOP.N.BEETLE, '7E76': TOP.N.BEETLE,
    '7F76': TOP.N.FINAL, '7B96': TOP.N.FINAL, '7B97': TOP.N.FINAL, '7B73': TOP.N.FINAL, '7B9B': TOP.N.FINAL, '7B9C': TOP.N.FINAL,
    '7B21': TOP.N.EYE, '7B8F': TOP.N.REAR, '7BB5': TOP.N.COMET,
  };

  // --- Conversion ---
  const hex = (n, w = 0) => Math.round(n).toString(16).toUpperCase().padStart(w, '0');
  // Heure locale au format d'ACT, 33 caractères
  const stamp = (ms) => `${new Date(ms - new Date(ms).getTimezoneOffset() * 60000).toISOString().slice(0, 23)}0000+00:00`;
  const num = (v) => (v === null || v === undefined ? '' : String(v));
  const spot = (r) => (r && Number.isFinite(r.x) && Number.isFinite(r.y)
    ? [r.x / 100, r.y / 100, 0, Number.isFinite(r.facing) ? (-r.facing - 150 * Math.PI) / 100 : ''] : ['', '', '', '']);
  const abil = (e) => e.abilityGameID ?? e.ability?.guid ?? e.ability?.gameID ?? 0;

  // ctx : { start: début du rapport en ms, actors: Map(id -> {name, type, subType, gameID}), players: Set(id) }
  const convert = (events, ctx) => {
    const npcs = {}, out = [];
    // Identifiant à la manière d'ACT : 1… pour un joueur, 4… pour un PNJ, null pour le décor et les familiers.
    const idOf = (id, inst, inline) => {
      const n = id ?? inline?.id;
      if (n === null || n === undefined || n < 0) return null;
      if (ctx.players.has(n)) return `10${hex(n, 6)}`;
      const a = ctx.actors.get(n) || inline;
      if (a && (a.type === 'Pet' || a.type === 'Player')) return null;
      const h = `4${hex(n, 4)}${hex(inst || 0, 3)}`;
      const base = a?.gameID ?? a?.guid;
      npcs[h] ??= { name: a?.name || '', base: base > 0 && base < 1e6 ? base : undefined };
      return h;
    };
    const src = (e) => idOf(e.sourceID, e.sourceInstance, e.source), tgt = (e) => idOf(e.targetID, e.targetInstance, e.target);
    const nameOf = (id, n) => (id?.[0] === '1' ? ctx.actors.get(n)?.name || id : npcs[id]?.name || '');
    const at = (e) => stamp(ctx.start + e.timestamp);
    const line = (e, ...f) => out.push([f[0], at(e), ...f.slice(1), ''].join('|'));
    const same = (e) => `${e.timestamp}|${e.sourceID ?? e.source?.id}|${e.sourceInstance || 0}|${abil(e)}`;
    const buff = (e) => `${e.timestamp}|${e.targetID ?? e.target?.id}|${abil(e)}`;

    const list = [...events].sort((a, b) => a.timestamp - b.timestamp);
    // Une attaque arrive en « cast » puis en un « calculateddamage » par cible : on garde le second.
    const dealt = new Set(list.filter((e) => e.type === 'calculateddamage').map(same));
    // Un gain à plusieurs stacks arrive deux fois : on garde celui qui porte le nombre.
    const stacked = new Set(list.filter((e) => /^apply\w+stack$/.test(e.type)).map(buff));
    // Le début d'un cast n'a pas de position : on prend celle de sa résolution.
    const casts = {}, byAb = {}, taken = new Set();
    for (const e of list) if (e.type === 'cast' && e.sourceResources) { (casts[`${e.sourceID ?? e.source?.id}|${e.sourceInstance || 0}|${abil(e)}`] ??= []).push(e); (byAb[abil(e)] ??= []).push(e); }

    // FFLogs note une mort dès qu'un coup dépasse les PV, même sous invulnérabilité, et répète les vraies morts deux secondes
    // plus tard. On retire les répétitions, et les morts sans répétition suivies de PV positifs.
    const fallen = list.filter((e) => e.type === 'death'), who = (e) => e.targetID ?? e.target?.id, rankOf = new Map(fallen.map((e, i) => [e, i]));
    const next = (a, b, ms) => who(a) === who(b) && rankOf.get(b) > rankOf.get(a) && b.timestamp - a.timestamp < ms;
    const again = new Set(fallen.filter((e) => fallen.some((x) => next(x, e, 3000))));
    const survived = new Set(fallen.filter((e) => !fallen.some((x) => next(e, x, 3000)) && list.some((x) => x.timestamp > e.timestamp && x.timestamp <= e.timestamp + 2500
      && ((x.targetID === who(e) && x.targetResources?.hitPoints > 0) || (x.sourceID === who(e) && x.sourceResources?.hitPoints > 0)))));

    const last = {};
    const trace = (e, id, r) => {
      if (!id || !r) return;
      const k = `${e.timestamp}|${r.x}|${r.y}|${r.hitPoints}`;
      if (last[id] === k) return;
      last[id] = k;
      line(e, '39', id, '', num(r.hitPoints), num(r.maxHitPoints), num(r.mp), num(r.maxMP), '', '', ...spot(r));
    };
    const action = (e, s, t, amount) => {
      const ab = hex(abil(e)), fx = Array(16).fill('0'), T = e.targetResources, S = e.sourceResources;
      if (npcs[s]) npcs[s].base ??= BASE_OF[ab];
      if (amount !== null) { fx[0] = '3'; fx[1] = hex(amount > 0xffff ? (((amount & 0xffff) << 16) >>> 0) + 0x4000 + (amount >>> 16) : amount * 65536); }
      line(e, t ? '21' : '22', s, nameOf(s, e.sourceID), ab, '', t || '', nameOf(t, e.targetID), ...fx,
        num(T?.hitPoints), num(T?.maxHitPoints), '', '', '', '', ...spot(T), num(S?.hitPoints), num(S?.maxHitPoints), '', '', '', '', ...spot(S));
    };

    for (const e of list) {
      const s = src(e), t = tgt(e), foe = s?.[0] === '4';
      trace(e, s, e.sourceResources);
      trace(e, t, e.targetResources);
      switch (e.type) {
        case 'calculateddamage': if (foe) action(e, s, t, e.amount || 0); break;
        case 'cast': if (foe && !dealt.has(same(e))) action(e, s, t, null); break;
        case 'begincast': {
          if (!foe) break;
          const ab = hex(abil(e)), dur = e.castDuration ?? e.duration ?? 0;
          npcs[s].base ??= BASE_OF[ab];
          const due = (c) => c.timestamp >= e.timestamp && c.timestamp < e.timestamp + dur + 1500 && !taken.has(c);
          // FFLogs attribue parfois le début et la fin d'un cast à deux acteurs : on se rabat sur la même action.
          const end = casts[`${e.sourceID ?? e.source?.id}|${e.sourceInstance || 0}|${abil(e)}`]?.find(due) || byAb[abil(e)]?.find(due);
          if (end) taken.add(end);
          line(e, '20', s, nameOf(s, e.sourceID), ab, '', t || '', nameOf(t, e.targetID), dur / 1000, ...spot(e.sourceResources || end?.sourceResources));
          break;
        }
        case 'applybuff': case 'applydebuff': case 'refreshbuff': case 'refreshdebuff':
        case 'applybuffstack': case 'applydebuffstack': {
          const st = abil(e) - 1000000;
          if (!t || st <= 0 || (!/stack$/.test(e.type) && stacked.has(buff(e)))) break;
          line(e, '26', hex(st), '', (e.duration ?? 9999000) / 1000, s || 'E0000000', '', t, nameOf(t, e.targetID), hex(e.stack ?? (abil(e) === DYN ? 1 : 0), 2), '', '');
          break;
        }
        case 'removebuff': case 'removedebuff':
          if (t && abil(e) > 1000000) line(e, '30', hex(abil(e) - 1000000), '', '', s || 'E0000000', '', t, nameOf(t, e.targetID), '00', '', '');
          break;
        case 'headmarker': if (s) line(e, '27', s, nameOf(s, e.sourceID), '', '', hex(e.markerID, 4)); break;
        case 'tether': if (s && t) line(e, '35', s, nameOf(s, e.sourceID), t, nameOf(t, e.targetID), '', '', hex(e.tetherID, 4)); break;
        case 'death': if (t && !again.has(e) && !survived.has(e)) line(e, '25', t, nameOf(t, e.targetID), s || '', nameOf(s, e.sourceID)); break;
      }
    }
    return { lines: out, npcs };
  };

  // Stacks de Dynamis de chaque joueur juste avant le temps t (ms du rapport)
  const dynamisAt = (events, ctx, t) => {
    const n = {}, from = {};
    for (const l of convert(events.filter((e) => e.timestamp < t && abil(e) === DYN), ctx).lines) TOP.trackDynamis(l.split('|'), n, from);
    return n;
  };

  // Remplit un pull de la liste avec les événements d'une mécanique.
  const fill = (pull, key, events, dyn, ctx) => {
    const trio = pull.trios[key], { lines, npcs } = convert(events, ctx);
    const head = stamp(ctx.start + trio.at);
    // Une ligne par joueur du combat, pour retrouver les huit même sans statut de trio.
    const roster = [...ctx.players].map((n) => `38|${head}|10${hex(n, 6)}|`);
    Object.assign(trio, { raw: [...roster, ...lines], npcs, dynamis: dynamisAt(dyn, ctx, trio.at) });
  };

  // Pulls au format attendu par l'interface. casts : casts qui ouvrent les mécaniques, sur tout le rapport.
  const pullsOf = (report, casts) => {
    const actors = new Map(report.masterData.actors.map((a) => [a.id, a]));
    const wall = (ms) => TOP.time(stamp(report.startTime + ms));
    return report.fights.map((f, i) => {
      // FFLogs range la limit break parmi les joueurs du combat, avec un acteur par jauge : ce n'est pas un joueur.
      const ids = new Set((f.friendlyPlayers || []).filter((n) => actors.get(n)?.subType !== 'LimitBreak')), players = {}, trios = {};
      for (const n of ids) players[`10${hex(n, 6)}`] = { name: actors.get(n)?.name || '?', job: JOB_ID[actors.get(n)?.subType] };
      const mine = casts.filter((e) => e.timestamp >= f.startTime && e.timestamp <= f.endTime).sort((a, b) => a.timestamp - b.timestamp);
      for (const e of mine) {
        const key = TOP.opens(hex(abil(e)), wall(e.timestamp), trios);
        if (!key) continue;
        const at = e.type === 'cast' ? e.timestamp - 4900 : e.timestamp, lim = at + TOP.MECHS[key].window;
        // Une mécanique s'arrête au plus tard quand la suivante commence.
        for (const k in trios) if (trios[k].to > at) Object.assign(trios[k], { to: at, until: wall(at), done: true });
        const stop = lim < f.endTime ? lim : null;
        trios[key] = { at, to: stop ?? f.endTime, cast: wall(at), until: stop && wall(stop), done: stop !== null || !f.inProgress, raw: null, marks: {}, npcs: {}, dynamis: {} };
      }
      const last = Object.keys(TOP.MECHS).filter((k) => trios[k]).at(-1), phase = f.lastPhase || 1;
      const rank = Math.max(last ? TOP.RANK[last] : 0, TOP.PHASES.findIndex(([n]) => n.startsWith(`P${phase}`)));
      return { n: f.id, order: i, start: wall(f.startTime), end: f.inProgress ? null : wall(f.endTime), last: wall(f.endTime), result: f.inProgress ? 'cours' : f.kill ? 'kill' : 'wipe', rank, players, deaths: [], dynamis: {}, trios,
        remote: { code: report.code, fight: f.id, ctx: { start: report.startTime, actors, players: ids } } };
    });
  };

  // --- Client ---
  const parseUrl = (s) => {
    const m = /[#&]report=((?:a:)?[A-Za-z0-9]{16})(?![A-Za-z0-9])/.exec(s) || /(?:reports\/)?((?:a:)?[A-Za-z0-9]{16})(?![A-Za-z0-9])/.exec(s.trim());
    if (!m) return null;
    const f = /[?#&]fight=(\d+|last)/.exec(s), k = /[?#&]mech=(\w+)/.exec(s)?.[1], t = /[?#&]t=(-?\d+(?:\.\d+)?)/.exec(s)?.[1];
    return { code: m[1], fight: !f ? null : f[1] === 'last' ? 'last' : +f[1], ...(k && { mech: k }), ...(k && t && { t: +t }) };
  };
  // Lien vers un moment précis, relu par parseUrl. Tout est après le # : rien n'est envoyé au serveur de la page.
  const linkTo = (page, pull, mech, t) => `${page.split('#')[0]}#report=${pull.remote.code}&fight=${pull.n}&mech=${mech}&t=${t.toFixed(1)}`;

  let token = null;
  const saved = () => {
    if (token && token.until > Date.now()) return token.value;
    try { const t = JSON.parse(localStorage.getItem(KEY)); if (t?.until > Date.now()) { token = t; return t.value; } } catch { /* stockage indisponible */ }
    return null;
  };
  const forget = () => { token = null; try { localStorage.removeItem(KEY); } catch { /* rien à effacer */ } };

  // Une requête ne reste jamais en suspens : au bout de `wait` ms elle est abandonnée, puis tentée une seconde fois.
  const send = async (url, opt, tries = 2) => {
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), TOP.fflogs.wait);
    try {
      const res = await fetch(url, { ...opt, signal: stop.signal }), text = await res.text();
      if (res.status < 500 || tries < 2) return { status: res.status, ok: res.ok, html: !/json/.test(res.headers.get('content-type') || ''), json: () => JSON.parse(text) };
    } catch {
      if (tries < 2) throw new Error(stop.signal.aborted ? 'FFLogs met trop de temps à répondre. Réessaie dans un moment.' : 'FFLogs ne répond pas. Vérifie ta connexion, puis réessaie.');
    } finally { clearTimeout(timer); }
    return send(url, opt, tries - 1);
  };

  // Échange l'ID et le secret contre un jeton. Le secret n'est jamais enregistré.
  const login = async (id, secret, keep) => {
    const res = await send(TOKEN, { method: 'POST', body: new URLSearchParams({ grant_type: 'client_credentials', client_id: id.trim(), client_secret: secret.trim() }) });
    if (res.status === 400 || res.status === 401) throw new Error('FFLogs refuse cette clé. Vérifie le Client ID et le Client Secret.');
    if (!res.ok) throw new Error(`FFLogs a répondu par une erreur ${res.status}. Réessaie dans un moment.`);
    const j = res.json();
    token = { value: j.access_token, until: Date.now() + (j.expires_in - 60) * 1000 };
    if (keep) try { localStorage.setItem(KEY, JSON.stringify(token)); } catch { /* valable jusqu'à la fermeture */ }
  };

  const ask = async (query, variables) => {
    const t = saved();
    if (!t) throw Object.assign(new Error('Il faut une clé FFLogs.'), { auth: true });
    const res = await send(API, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t}` }, body: JSON.stringify({ query, variables }) });
    // Un jeton refusé donne une page 404 en HTML, pas un 401.
    if (res.status === 401 || (res.status === 404 && res.html)) { forget(); throw Object.assign(new Error('FFLogs n’accepte plus cette clé. Entre-la de nouveau.'), { auth: true }); }
    if (res.status === 429) throw new Error('Limite horaire de l’API FFLogs atteinte. Réessaie plus tard.');
    if (!res.ok) throw new Error(`FFLogs a répondu par une erreur ${res.status}. Réessaie dans un moment.`);
    const j = res.json();
    if (j.errors?.length) throw new Error(/permission|private/i.test(j.errors[0].message) ? 'Ce rapport est privé : passe-le en public ou « unlisted » sur FFLogs.' : /exist|not found/i.test(j.errors[0].message) ? 'Ce rapport n’existe pas sur FFLogs.' : `FFLogs : ${j.errors[0].message}`);
    return j.data.reportData.report;
  };

  // Tous les événements d'une plage. Les deux camps sont demandés en même temps, puis les doublons retirés.
  const events = async (code, fight, from, to, extra = {}) => {
    const all = new Map();
    await Promise.all((extra.sides || ['Friendlies', 'Enemies']).map(async (side) => {
      for (let start = from, page = 0; start !== null && start !== undefined && page < 50; page++) {
        // Seuls les arguments utiles sont envoyés : l'API peut mal prendre un null explicite.
        const opt = [extra.type && `,dataType:${extra.type}`, extra.filter && ',filterExpression:$f'].filter(Boolean).join('');
        const r = await ask(`query($code:String!,$ids:[Int],$a:Float,$b:Float${extra.filter ? ',$f:String' : ''}){reportData{report(code:$code){
          events(fightIDs:$ids,startTime:$a,endTime:$b,hostilityType:${side},includeResources:${!extra.light},limit:10000${opt}){data nextPageTimestamp}}}}`,
        { code, ids: fight, a: start, b: to, ...(extra.filter ? { f: extra.filter } : {}) });
        for (const e of r?.events?.data || []) all.set(JSON.stringify(e), e);
        extra.tick?.(r?.events?.data?.length || 0);
        const next = r?.events?.nextPageTimestamp ?? null;
        start = next > start ? next : null; // une page qui n'avance pas tournerait en rond
      }
    }));
    return [...all.values()].sort((a, b) => a.timestamp - b.timestamp);
  };

  const open = async (url) => {
    const ref = parseUrl(url);
    if (!ref) throw new Error('Ce lien n’est pas un rapport FFLogs. Il ressemble à https://www.fflogs.com/reports/…');
    return read(ref, null);
  };
  // old : résultat précédent, pour le suivi en direct. Rend null si le rapport n'a pas bougé, et ne redemande que ce qui est nouveau.
  const read = async (ref, old) => {
    const report = await ask(`query($code:String!){reportData{report(code:$code){code title startTime
      fights{id encounterID name kill inProgress startTime endTime lastPhase friendlyPlayers gameZone{id}}
      masterData{actors{id name type subType gameID}}}}}`, { code: ref.code });
    if (!report) throw new Error('Ce rapport n’existe pas sur FFLogs.');
    report.code ??= ref.code;
    report.fights = (report.fights || []).filter((f) => f.encounterID && f.gameZone?.id === parseInt(TOP.ZONE, 16));
    const sign = (f) => `${f.id}|${f.endTime}|${!!f.inProgress}`, known = new Set(old?.signs), signs = report.fights.map(sign);
    const fresh = report.fights.filter((f) => !known.has(sign(f)));
    if (old && !fresh.length) return null;
    const base = { title: report.title, ref, signs };
    if (!fresh.length) return { ...base, casts: [], pulls: [] };
    const ids = new Set(fresh.map((f) => f.id)), got = await events(ref.code, [...ids], fresh[0].startTime, fresh.at(-1).endTime,
      { type: 'Casts', filter: `ability.id in (${TRIO_IDS.join(',')})`, sides: ['Enemies'], light: true });
    const since = fresh[0].startTime, casts = [...(old?.casts || []).filter((e) => e.timestamp < since), ...got];
    const pulls = pullsOf(report, casts).map((p) => {
      const was = old?.pulls.find((q) => q.n === p.n);
      if (was && !ids.has(p.n)) return was;
      // Pull qui continue : ce qui est déjà chargé et terminé reste valable.
      for (const k in p.trios) { const a = was?.trios[k], b = p.trios[k]; if ((a?.raw || a?.loading) && a.done && a.at === b.at && a.to === b.to) p.trios[k] = a; }
      return p;
    });
    return { ...base, casts, pulls };
  };

  // Charge une mécanique d'un pull, à sa première ouverture. tick(n) : n événements de plus reçus.
  const fetchOne = async (pull, key, tick) => {
    const { code, fight, ctx } = pull.remote, trio = pull.trios[key], p5 = TOP.MECHS[key].phase === 'P5';
    // Dynamis se suit d'un trio à l'autre : il faut les gains depuis le premier.
    const first = p5 ? Math.min(...Object.keys(pull.trios).filter((k) => TOP.MECHS[k].phase === 'P5').map((k) => pull.trios[k].at)) : trio.at;
    const [got, dyn] = await Promise.all([
      events(code, [fight], trio.at, trio.to, { tick }),
      first < trio.at ? events(code, [fight], first, trio.at, { filter: `ability.id = ${DYN}`, light: true, tick }) : [],
    ]);
    // Si le filtre ne rend rien, on relit les trios précédents en entier.
    fill(pull, key, got, first < trio.at && !dyn.length ? await events(code, [fight], first, trio.at, { tick }) : dyn, ctx);
  };
  // Un second clic pendant le chargement attend le premier au lieu de tout redemander.
  const load = (pull, key, tick) => (pull.trios[key].raw ? Promise.resolve() : pull.trios[key].loading ??= fetchOne(pull, key, tick).finally(() => { delete pull.trios[key].loading; }));

  TOP.fflogs = { parseUrl, login, forget, ready: () => !!saved(), open, refresh: (old) => read(old.ref, old), linkTo, load, convert, pullsOf, fill, wait: 30000 };
})();
