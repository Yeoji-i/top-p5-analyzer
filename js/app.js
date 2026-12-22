(() => {
  const $ = (s) => document.querySelector(s);
  const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  const app = TOP.app = { parser: null, handle: null, offset: 0, name: '', pull: null, key: null, cache: new Map(), busy: false };
  const opts = { sel: null, expected: true, rotate: true, names: false, signs: true, ground: true, remote: false };
  let replay = null, raf = 0, playing = false, speed = 1;

  const clock = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const LABEL = { ok: 'OK', warn: 'À voir', fail: 'Erreur', na: 'Non joué' };

  // --- Chargement ---
  async function read(blob, from) {
    if (app.busy) return;
    app.busy = true;
    const bar = $('#progress');
    bar.hidden = blob.size - from < 4e6;
    try {
      app.offset = await TOP.readLog(blob, app.parser, from, (p) => { bar.firstElementChild.style.width = `${p * 100}%`; });
    } catch (e) {
      showEmpty('Lecture impossible', e.message);
    } finally { app.busy = false; bar.hidden = true; }
  }
  app.load = async (blob, name) => {
    stop();
    app.parser = new TOP.LogParser(); app.name = name; app.offset = 0; app.pull = null; app.cache.clear();
    $('#source').textContent = `Lecture de ${name}…`;
    await read(blob, 0);
    refreshList(true);
  };
  async function reread() {
    if (!app.handle || app.busy) return;
    const f = await app.handle.getFile();
    if (f.size <= app.offset) return;
    const count = () => app.parser.pulls.reduce((n, p) => n + done(p).length, 0), before = count();
    await read(f, app.offset);
    refreshList(count() > before);
  }
  $('#open').onclick = async () => {
    if (!window.showOpenFilePicker) return $('#file').click();
    try {
      [app.handle] = await showOpenFilePicker({ types: [{ description: 'Log réseau ACT', accept: { 'text/plain': ['.log', '.txt'] } }] });
    } catch (e) { if (e.name === 'AbortError') return; app.handle = null; return $('#file').click(); }
    $('#refresh').hidden = $('#liveWrap').hidden = false;
    app.load(await app.handle.getFile(), app.handle.name);
  };
  const loose = (f) => { app.handle = null; $('#live').checked = false; $('#refresh').hidden = $('#liveWrap').hidden = true; app.load(f, f.name); };
  $('#file').onchange = (e) => { if (e.target.files[0]) loose(e.target.files[0]); e.target.value = ''; };
  $('#refresh').onclick = reread;
  setInterval(() => { if ($('#live').checked) reread(); }, 5000);
  addEventListener('dragover', (e) => e.preventDefault());
  addEventListener('drop', (e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) loose(f); });

  const demo = $('#demo');
  demo.append(el('option', { value: '', textContent: 'Pull simulé…' }), ...Object.entries(TOP.SCENARIOS).map(([k, v]) => el('option', { value: k, textContent: v })));
  demo.onchange = () => { const k = demo.value; demo.value = ''; if (k) loose(new File([TOP.demoLog(k)], `simulation « ${TOP.SCENARIOS[k]} »`)); };

  // --- Import FFLogs ---
  const ffl = $('#ffl');
  function askFflogs(message = '') {
    const ready = TOP.fflogs.ready();
    $('#fflKey').hidden = ready; $('#fflForget').hidden = !ready;
    $('#fflErr').textContent = message; $('#fflErr').hidden = !message;
    if (!ffl.open) ffl.showModal();
  }
  $('#fflogs').onclick = () => askFflogs();
  $('#fflCancel').onclick = () => ffl.close();
  $('#fflForget').onclick = () => { TOP.fflogs.forget(); askFflogs(); };
  $('#fflForm').onsubmit = async (e) => {
    e.preventDefault();
    const go = $('#fflGo');
    if (go.disabled) return;
    go.disabled = true; go.textContent = 'Import en cours…'; $('#fflErr').hidden = true;
    try {
      if (!TOP.fflogs.parseUrl($('#fflUrl').value)) throw new Error('Ce lien n’est pas un rapport FFLogs. Il ressemble à https://www.fflogs.com/reports/…');
      if (!TOP.fflogs.ready()) {
        if (!$('#fflId').value.trim() || !$('#fflSecret').value.trim()) throw new Error('Entre le Client ID et le Client Secret.');
        await TOP.fflogs.login($('#fflId').value, $('#fflSecret').value, $('#fflKeep').checked);
        $('#fflSecret').value = '';
      }
      const report = await TOP.fflogs.open($('#fflUrl').value);
      ffl.close();
      showReport(report);
    } catch (err) { askFflogs(err.message); } finally { go.disabled = false; go.textContent = 'Importer'; }
  };
  function showReport({ title, pulls, ref }) {
    stop();
    app.handle = null; $('#live').checked = false; $('#refresh').hidden = $('#liveWrap').hidden = true;
    app.parser = { pulls }; app.name = `FFLogs « ${title} »`; app.pull = null; app.cache.clear();
    const asked = ref.fight === 'last' ? pulls.at(-1) : pulls.find((p) => p.n === ref.fight);
    if (asked && ready(asked)) { if (!shown().includes(asked)) $('#reach').value = ''; refreshList(false); return open(asked); }
    refreshList(true);
    if (asked) showEmpty(`Le pull ${asked.n} n’atteint pas Party Synergy`, `Il s’arrête en ${TOP.PHASES[asked.rank][0]}. Choisis un autre pull dans la liste.`);
    else if (ref.fight && pulls.length) $('#source').textContent += ` Le pull ${ref.fight} du lien n’est pas un pull de TOP.`;
  }
  app.showReport = showReport;

  // --- Liste des pulls ---
  const M = TOP.MECHS;
  const PHASE = [...new Set(Object.values(M).map((m) => m.phase))];
  // Une mécanique coupée pendant son cast n'a rien à montrer, sauf si le pull n'a qu'elle.
  const lasted = (p, k) => !p.trios[k].done || (p.trios[k].until ?? p.end ?? p.last) - p.trios[k].cast > 8000;
  const trios = (p) => { const all = Object.keys(M).filter((k) => p.trios[k]), l = all.filter((k) => lasted(p, k)); return l.length ? l : all; };
  const done = (p) => trios(p).filter((k) => p.trios[k].done);
  const ready = (p) => done(p).length > 0;
  const loaded = (p, k) => !!p.trios[k].raw; // un pull FFLogs se charge mécanique par mécanique, à l'ouverture
  const analysis = (p, key) => {
    if (!app.cache.has(p)) app.cache.set(p, {});
    return app.cache.get(p)[key] ??= M[key].analyze(p);
  };
  const seen = (k) => (app.parser?.pulls || []).filter((p) => p.trios[k]).length;
  // Filtre de la liste : « any » pour toute mécanique analysée, le nom d'une mécanique, ou vide pour tous les pulls
  const wanted = () => { const k = $('#reach').value; return M[k] && seen(k) ? k : null; };
  function shown() {
    const all = app.parser?.pulls || [], min = (+$('#minLen').value || 0) * 60000, want = wanted(), any = $('#reach').value !== '' && all.some(ready);
    return all.filter((p) => (want ? p.trios[want] : !any || trios(p).length) && (p.end ?? p.last) - p.start >= min);
  }
  const target = (p) => { const k = wanted(); return k && p.trios[k]?.done ? k : done(p).at(-1); };
  function refreshList(pick) {
    const all = app.parser?.pulls || [], list = shown();
    const best = all.reduce((m, p) => Math.max(m, p.rank), 0);
    $('#source').textContent = !app.parser ? '' : !all.length ? `${app.name} : aucun pull de TOP.`
      : `${app.name} : ${all.length} pull${all.length > 1 ? 's' : ''}, ${PHASE.map((f) => `${all.filter((p) => Object.keys(M).some((k) => M[k].phase === f && p.trios[k])).length} avec ${f}`).join(', ')}, progression max. ${TOP.PHASES[best][0]}.`;
    $('#pulls').replaceChildren(...list.map((p) => {
      const ok = ready(p);
      const key = target(p), live = ok ? key : trios(p).at(-1);
      let st = null;
      try { if (ok && loaded(p, key)) st = analysis(p, key).verdict; } catch { st = { status: 'fail', title: 'analyse impossible' }; }
      const label = !live ? TOP.PHASES[p.rank][0] : ok && !st ? `${M[live].phase} ${M[live].name}, à charger` : !ok ? `${M[live].phase} ${M[live].name} en cours…` : st.status === 'ok' || / (de|pendant) /.test(st.title) ? `${M[key].phase} ${st.title}` : `${M[key].phase} ${M[key].name} : ${st.title.replace('Première erreur : ', '')}`;
      const b = el('button', { disabled: !ok, title: new Date(p.start).toLocaleTimeString('fr', { timeZone: 'UTC', hour: '2-digit', minute: '2-digit' }) },
        el('span', { className: 'n', textContent: p.n }), el('span', { className: st?.status || '', textContent: label }), el('span', { className: 'len', textContent: clock((p.end ?? p.last) - p.start) }));
      b.setAttribute('aria-current', p === app.pull);
      b.onclick = () => open(p);
      return el('li', {}, b);
    }));
    if (pick) {
      const last = list.filter(ready).at(-1);
      if (last) return open(last);
      const web = !app.parser.feed;
      if (!all.length) showEmpty(web ? 'Aucun pull de TOP dans ce rapport' : 'Aucun pull de TOP dans ce log', web ? 'Vérifie le lien : le rapport doit contenir The Omega Protocol (Ultimate).' : 'Vérifie la date du fichier : ACT crée un log par jour.');
      else showEmpty(`Aucune mécanique analysée dans ce ${web ? 'rapport' : 'log'}`, `${all.length} pulls de TOP lus, le plus loin s’arrête en ${TOP.PHASES[best][0]}. En attendant, les pulls simulés du menu en haut montrent ce que donnera l’analyse.`);
    }
  }
  $('#reach').append(el('option', { value: 'any', textContent: 'P2 et plus loin' }), ...PHASE.map((f) => el('optgroup', { label: f }, ...Object.entries(M).filter(([, m]) => m.phase === f).map(([k, m]) => el('option', { value: k, textContent: m.name })))), el('option', { value: '', textContent: 'Tous les pulls' }));
  $('#minLen').oninput = () => refreshList(false);
  // Choisir une mécanique filtre la liste et ouvre son onglet dans le pull affiché.
  $('#reach').onchange = () => { const k = wanted(); refreshList(false); if (k && app.pull?.trios[k]?.done && app.key !== k) open(app.pull, k); };

  function showEmpty(title, body) {
    stop(); app.pull = null;
    $('#main').replaceChildren(el('div', { className: 'empty' }, el('h2', { textContent: title }), el('p', { textContent: body })));
  }

  // --- Vue d'un pull ---
  const m6 = (r) => M[r.key].phase === 'P6';
  const short = (p) => p.tag; // le job, comme sur le schéma
  function rich(r, s) {
    const box = document.createDocumentFragment();
    s.split(/(\{[0-9A-F]+\})/).forEach((part) => {
      const p = part[0] === '{' && r.P[part.slice(1, -1)];
      box.append(p ? el('span', { className: `who ${p.color || (m6(r) ? p.role : '')}`, textContent: short(p) }) : part);
    });
    return box;
  }
  async function open(p, key = target(p)) {
    stop();
    app.pull = p; app.key = key; opts.sel = null;
    if (!loaded(p, key)) {
      showEmpty(`Chargement du pull ${p.n}, ${M[key].name}…`, 'Récupération des événements sur FFLogs.');
      app.pull = p;
      refreshList(false);
      let got = 0;
      const t0 = Date.now(), note = $('#main p'), clockId = setInterval(() => { note.textContent = `Récupération des événements sur FFLogs : ${got.toLocaleString('fr')} reçus en ${Math.round((Date.now() - t0) / 1000)} s.`; }, 500);
      try { await TOP.fflogs.load(p, key, (n) => { got += n; }); } catch (e) {
        if (app.pull !== p || app.key !== key) return;
        showEmpty('Chargement impossible', `${e.message} Clique de nouveau sur le pull pour réessayer.`);
        refreshList(false);
        if (e.auth) askFflogs(e.message);
        return;
      } finally { clearInterval(clockId); }
      if (app.pull !== p || app.key !== key) return refreshList(false); // autre pull ou autre onglet choisi entre-temps
    }
    // Une erreur d'analyse s'affiche, au lieu de laisser l'écran de chargement.
    try { render(analysis(p, key)); } catch (e) {
      console.error(e);
      showEmpty('Analyse impossible', `${M[key].name} du pull ${p.n} fait échouer l’analyse (${e.message}). Recharge la page ; si l’erreur revient, note le lien du rapport et le numéro du pull.`);
      app.pull = p;
    }
    refreshList(false);
  }

  function render(r, keepT) {
    replay?.destroy();
    const m = M[r.key];
    const T1 = Math.min(m.end, Math.max(5, r.end)), T0 = -4, pc = (t) => `${Math.max(0, Math.min(100, (t - T0) / (T1 - T0) * 100))}%`;
    const v = r.verdict;
    const go = (t) => { stop(); seek(t); };
    // Un onglet par mécanique, groupés par phase. Sans couleur tant que FFLogs ne l'a pas chargée.
    const own = done(app.pull);
    const tabs = el('nav', { className: 'tabs', hidden: own.length < 2 }, ...own.flatMap((k, i) => {
      const b = el('button', { textContent: M[k].name, className: loaded(app.pull, k) ? analysis(app.pull, k).verdict.status : '' });
      b.setAttribute('aria-pressed', k === r.key); b.onclick = () => open(app.pull, k);
      return i && M[own[i - 1]].phase === M[k].phase ? [b] : [el('span', { textContent: M[k].phase }), b];
    }));
    const verdict = el('section', { className: `verdict ${v.status}` }, el('strong', { textContent: v.title }), el('span', { className: 'muted', textContent: TOP.fmt(v.t) }), el('p', {}, rich(r, v.detail)));

    // Replay
    opts.remote = !!app.pull.remote;
    const cv = el('canvas'); cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', `Replay de ${m.name} vu de dessus`);
    const steps = el('div', { className: 'steps' });
    m.steps.forEach(([t, n], i) => {
      const e = Math.min(T1, m.steps[i + 1]?.[0] ?? T1);
      if (t >= T1) return;
      const b = el('button', { textContent: n, title: n }); b.style.left = pc(t); b.style.width = `calc(${pc(e)} - ${pc(t)})`; b.dataset.t = t; b.dataset.e = e;
      b.onclick = () => go(t); steps.append(b);
    });
    const marks = el('div', { className: 'marks' });
    for (const c of r.checks) if (c.status === 'fail' || c.status === 'warn') { const b = el('button', { className: c.status, title: c.title }); b.style.left = pc(c.t); b.onclick = () => go(c.t - 1); marks.append(b); }
    for (const x of r.deaths) { const b = el('button', { className: 'death', title: `Mort : ${short(r.P[x.id])} (${x.by})` }); b.style.left = pc(x.t); b.onclick = () => go(x.t - 1); marks.append(b); }
    const range = el('input', { type: 'range', min: T0, max: T1, step: 0.05 }); range.setAttribute('aria-label', 'Temps du replay');
    range.oninput = () => go(+range.value);
    const out = el('output');
    const btn = el('button', { textContent: 'Lire' });
    btn.onclick = () => playing ? stop() : start();
    const sp = el('select', {}, ...[0.25, 0.5, 1, 2].map((x) => el('option', { value: x, textContent: `×${String(x).replace('.', ',')}`, selected: x === speed }))); sp.setAttribute('aria-label', 'Vitesse');
    sp.onchange = () => { speed = +sp.value; };
    const tog = (key, text, full) => { const c = el('input', { type: 'checkbox', checked: opts[key] }); c.onchange = () => { opts[key] = c.checked; full ? render(r, replay.t) : replay.draw(); }; return el('label', {}, c, ` ${text}`); };
    const ground = Object.keys(TOP.waymarks(r, opts.remote)).length > 0;
    const stage = el('section', { className: 'stage' }, cv, steps, marks, range,
      el('div', { className: 'play' }, btn, out, sp, tog('expected', 'Placement LPDU'), m.north ? tog('rotate', m.north) : '', tog('names', 'Pseudos', true), ground ? tog('ground', 'Marqueurs au sol') : '', r.signed ? tog('signs', 'Marqueurs des joueurs') : ''),
      el('p', { className: 'legend', textContent: `Cercles pointillés vides : placement de la strat LPDU. Joueur pâle à contour pointillé : position estimée${app.parser?.feed ? '' : '. FFLogs n’en donne une que lorsqu’un joueur agit ou est touché'}.${r.other ? ' Placement LPDU masqué : ce groupe se place autrement.' : ''}${ground && !Object.keys(r.marks).length ? ' Marqueurs au sol : disposition par défaut (A au nord, 1 au nord-est), car FFLogs ne donne pas celle du pull. Un log ACT montre les vrais.' : ''}` + (r.signed ? ' En haut à gauche d’un joueur, son marqueur en jeu : hexagone pour Attack, maillon pour Bind (chain), rond barré pour Ignore.' : app.pull.remote ? ' Les marqueurs en jeu (Attack, Bind…) ne sont pas affichés : FFLogs ne les enregistre pas, il faut le log ACT.' : '') }));

    // Vérifications
    const list = el('ol', { className: 'checks' }, ...r.checks.map((c) => {
      const b = el('button', { className: c.status, disabled: c.status === 'na' }, el('span', { className: 'st', textContent: LABEL[c.status] }), el('b', { textContent: c.title }), el('time', { textContent: c.status === 'na' ? '' : TOP.fmt(c.t) }), el('p', {}, rich(r, c.detail)));
      b.onclick = () => go(c.t - 1);
      return el('li', {}, b);
    }));
    const right = el('section', {}, el('h2', { textContent: 'Déroulé' }), list);
    if (r.deaths.length) right.append(el('h2', { textContent: 'Morts' }), el('ol', { className: 'checks' }, ...r.deaths.map((x) => {
      const b = el('button', { className: 'fail' }, el('span', { className: 'st', textContent: 'Mort' }), el('b', {}, rich(r, `{${x.id}}`)), el('time', { textContent: TOP.fmt(x.t) }), el('p', { textContent: x.dmg ? `${x.by}, ${x.dmg.toLocaleString('fr')} dégâts` : x.by }));
      b.onclick = () => go(x.t - 1); return el('li', {}, b);
    })));

    // Tableau
    const hw = (id) => { for (const [n, c] of [['Near', r.near], ['Distant', r.far]]) { const i = c.findIndex((s) => s.ids.includes(id)); if (i >= 0) return `${n} n°${i + 1}`; } return '–'; };
    const sorted = [...r.ids].sort((a, b) => (m.sort(r.P[a]) < m.sort(r.P[b]) ? -1 : 1));
    const rows = sorted.map((id) => {
      const p = r.P[id];
      const tr = el('tr', {}, el('td', {}, rich(r, `{${id}}`), opts.names ? el('span', { className: 'muted', textContent: ` ${p.name}` }) : ''),
        ...[...m.columns.map(([, f]) => f(p, r, short)), ...(r.signed ? [p.signs.join(' → ') || '–'] : []), ...(m.phase === 'P5' ? [m.hop ? m.hop(r, id) : hw(id), p.before ? `${p.before} → ${p.dynamis}` : String(p.dynamis)] : [])].map((x) => el('td', { textContent: x })));
      tr.dataset.id = id;
      tr.classList.toggle('sel', opts.sel === id);
      tr.onclick = () => { opts.sel = opts.sel === id ? null : id; document.querySelectorAll('tr[data-id]').forEach((x) => x.classList.toggle('sel', x.dataset.id === opts.sel)); replay.draw(); };
      return tr;
    });
    const table = el('section', { className: 'table' }, el('h2', { textContent: 'Assignation' }), el('table', {},
      el('thead', {}, el('tr', {}, ...['Joueur', ...m.columns.map(([n]) => n), ...(r.signed ? ['Marqueur'] : []), ...(m.phase === 'P5' ? ['Hello, World', 'Dynamis'] : [])].map((x) => el('th', { textContent: x })))), el('tbody', {}, ...rows)),
      el('p', { className: 'legend', textContent: `Clique sur un joueur pour le suivre dans le replay. ${m.note}` }));

    $('#main').replaceChildren(tabs, verdict, el('div', { className: 'cols' }, stage, right), table);
    replay = new TOP.Replay(cv, r, opts);
    app.ui = { range, out, btn, steps, T0, T1 };
    seek(keepT ?? (v.status === 'ok' ? 3.5 : v.t - 1));
  }

  function seek(t) {
    const u = app.ui; if (!u) return;
    t = Math.max(u.T0, Math.min(u.T1, t));
    replay.t = t; u.range.value = t; u.out.textContent = TOP.fmt(t);
    for (const b of u.steps.children) b.classList.toggle('on', t >= +b.dataset.t && t < +b.dataset.e);
    replay.draw();
  }
  function start() {
    if (!replay) return;
    if (replay.t >= app.ui.T1 - 0.05) seek(app.ui.T0);
    playing = true; app.ui.btn.textContent = 'Pause';
    let last = performance.now();
    const loop = (now) => {
      if (!playing) return;
      seek(replay.t + (now - last) / 1000 * speed); last = now;
      if (replay.t >= app.ui.T1) return stop();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
  }
  function stop() { playing = false; cancelAnimationFrame(raf); if (app.ui) app.ui.btn.textContent = 'Lire'; }
  app.seek = seek;

  addEventListener('keydown', (e) => {
    if (!app.pull || /^(INPUT|SELECT|BUTTON|TEXTAREA)$/.test(e.target.tagName)) return;
    if (e.key === ' ') { e.preventDefault(); playing ? stop() : start(); }
    if (e.key === 'ArrowLeft') { stop(); seek(replay.t - (e.shiftKey ? 2 : 0.25)); }
    if (e.key === 'ArrowRight') { stop(); seek(replay.t + (e.shiftKey ? 2 : 0.25)); }
  });

  showEmpty('Où est-ce que le pull a cassé ?', 'Ouvre un log réseau ACT (dossier %APPDATA%\\Advanced Combat Tracker\\FFXIVLogs) ou dépose-le ici. L’outil trouve tes pulls de TOP, vérifie chaque étape de Party Synergy (P2), de Hello, World et des moniteurs (P3), de Delta, Sigma et Omega (P5) et de toute la P6, puis rejoue la mécanique vue de dessus. Le fichier n’est envoyé nulle part. Tu peux aussi importer un rapport FFLogs. Pour essayer sans log, choisis un pull simulé en haut.');
})();
