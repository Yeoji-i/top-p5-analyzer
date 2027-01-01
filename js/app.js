(() => {
  const $ = (s) => document.querySelector(s);
  const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  const app = TOP.app = { parser: null, handle: null, offset: 0, name: '', pull: null, key: null, cache: new Map(), sums: new WeakMap(), report: null, view: null, busy: false };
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
    app.parser = new TOP.LogParser(); app.name = name; app.offset = 0; app.pull = app.report = null; app.cache.clear(); address('');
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
    arrived(count() > before);
  }
  // Une nouvelle mécanique est lisible : on l'ouvre, sauf si l'utilisateur regarde un replay ou le bilan.
  function arrived(more) {
    if (app.view === 'recap') { refreshList(false); return showRecap(); }
    refreshList(more && !playing);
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
  const again = () => (app.report ? follow() : reread());
  $('#refresh').onclick = again;
  setInterval(() => { if ($('#live').checked && !app.report) reread(); }, 5000);
  // FFLogs compte les demandes de chacun : une toutes les 45 s, et aucune quand la page est cachée.
  setInterval(() => { if ($('#live').checked && app.report && !document.hidden) follow(); }, 45000);
  addEventListener('visibilitychange', () => { if ($('#live').checked && app.report && !document.hidden && Date.now() - app.asked > 45000) follow(); });
  $('#live').onchange = () => { if ($('#live').checked) again(); };
  async function follow() {
    const old = app.report;
    if (!old || app.busy) return;
    app.busy = true; app.asked = Date.now();
    try {
      const count = () => app.parser.pulls.reduce((n, p) => n + done(p).length, 0), before = count(), next = await TOP.fflogs.refresh(old);
      if (app.report !== old || !next) return;
      app.report = next; app.parser = { pulls: next.pulls };
      // Le pull affiché a pu grandir : on garde l'écran, sauf s'il attendait encore ses données.
      const was = app.pull, now = was && next.pulls.find((p) => p.n === was.n);
      if (now && now !== was) {
        if (app.cache.has(was)) app.cache.set(now, app.cache.get(was));
        app.pull = now;
        if (!loaded(now, app.key) && now.trios[app.key]?.done) { refreshList(false); open(now, app.key); return; }
      }
      arrived(count() > before);
    } catch (e) {
      $('#live').checked = false;
      $('#source').textContent = `Suivi en direct arrêté. ${e.message}`;
      if (e.auth) askFflogs(e.message);
    } finally { app.busy = false; }
  }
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
  function showReport(report) {
    const { title, pulls, ref } = report;
    stop();
    app.handle = null; $('#live').checked = false; $('#refresh').hidden = $('#liveWrap').hidden = false;
    app.report = report; app.all = false; app.asked = Date.now(); app.parser = { pulls }; app.name = `FFLogs « ${title} »`; app.pull = null; app.cache.clear();
    const asked = ref.fight === 'last' ? pulls.at(-1) : pulls.find((p) => p.n === ref.fight);
    if (asked && ready(asked)) {
      if (!shown().includes(asked)) { $('#reach').value = ''; if (!shown().includes(asked)) $('#minLen').value = 0; }
      refreshList(false);
      return done(asked).includes(ref.mech) ? open(asked, ref.mech, ref.t) : open(asked);
    }
    refreshList(true);
    if (asked) showEmpty(`Le pull ${asked.n} s’arrête trop tôt`, `Il s’arrête en ${TOP.PHASES[asked.rank][0]}, sans mécanique terminée. Choisis un autre pull dans la liste.`);
    else if (ref.fight && pulls.length) $('#source').textContent += ` Le pull ${ref.fight} du lien n’est pas un pull de TOP.`;
  }
  app.showReport = showReport;

  // --- Lien direct : l'adresse de la page désigne le pull, la mécanique et l'instant ---
  function address(hash) { try { history.replaceState(null, '', hash || location.pathname + location.search); } catch { /* sans effet hors d'un site */ } }
  const linkNow = () => TOP.fflogs.linkTo(location.protocol === 'https:' ? location.href : 'https://yeoji-i.github.io/top-p5-analyzer/', app.pull, app.key, replay.t);
  async function fromAddress() {
    if (!location.hash.startsWith('#report=') || !TOP.fflogs.parseUrl(location.hash)) return;
    $('#fflUrl').value = location.href;
    if (!TOP.fflogs.ready()) return askFflogs('Ce lien ouvre un pull d’un rapport FFLogs. Entre ta clé une première fois pour le voir.');
    showEmpty('Ouverture du lien…', 'Lecture du rapport sur FFLogs.');
    try { showReport(await TOP.fflogs.open(location.href)); } catch (e) { showEmpty('Ouverture impossible', e.message); if (e.auth) askFflogs(e.message); }
  }
  addEventListener('hashchange', fromAddress);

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
    const all = app.parser?.pulls || [], min = (+$('#minLen').value || 0) * 60000, want = wanted(), far = (p) => trios(p).some((k) => M[k].phase !== 'P1'), any = $('#reach').value !== '' && all.some(far);
    return all.filter((p) => (want ? p.trios[want] : !any || far(p)) && (p.end ?? p.last) - p.start >= min);
  }
  const target = (p) => { const k = wanted(); return k && p.trios[k]?.done ? k : done(p).at(-1); };
  function refreshList(pick) {
    const all = app.parser?.pulls || [], list = shown();
    const best = all.reduce((m, p) => Math.max(m, p.rank), 0);
    $('#recap').hidden = !all.length; $('#recap').setAttribute('aria-pressed', app.view === 'recap');
    $('#source').textContent = !app.parser ? '' : !all.length ? `${app.name} : aucun pull de TOP.`
      : `${app.name} : ${all.length} pull${all.length > 1 ? 's' : ''}, ${PHASE.map((f) => [all.filter((p) => Object.keys(M).some((k) => M[k].phase === f && p.trios[k])).length, f]).filter(([n]) => n).map(([n, f]) => `${n} avec ${f}`).join(', ') || 'aucune mécanique analysée'}, progression max. ${TOP.PHASES[best][0]}.`;
    $('#pulls').replaceChildren(...list.map((p) => {
      const ok = ready(p);
      const key = target(p), live = ok ? key : trios(p).at(-1);
      let st = null;
      try { if (ok) st = loaded(p, key) ? analysis(p, key).verdict : app.sums.get(p.trios[key]) ?? null; } catch { st = { status: 'fail', title: 'analyse impossible' }; }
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
  $('#minLen').oninput = () => { refreshList(false); if (app.view === 'recap') showRecap(); };
  // Choisir une mécanique filtre la liste et ouvre son onglet dans le pull affiché.
  $('#reach').onchange = () => { const k = wanted(); refreshList(false); if (k && app.pull?.trios[k]?.done && app.key !== k) open(app.pull, k); };

  function showEmpty(title, body) {
    stop(); app.pull = app.view = null;
    $('#main').replaceChildren(el('div', { className: 'empty' }, el('h2', { textContent: title }), el('p', { textContent: body })));
  }

  // --- Bilan ---
  const RECAP_AT_ONCE = 3; // mécaniques demandées en même temps à FFLogs
  // Résumé d'une mécanique, ou null si elle n'a pas encore été chargée ou analysée.
  const summed = (p, k) => app.sums.get(p.trios[k]) ?? null;
  const sumUp = (p, k) => {
    if (summed(p, k)) return;
    let s;
    try { s = TOP.summary(app.cache.get(p)?.[k] ?? M[k].analyze(p)); } catch { s = { status: 'stopped', title: 'analyse impossible', error: null, t: 0 }; }
    app.sums.set(p.trios[k], s);
  };
  const inRecap = () => { const min = (+$('#minLen').value || 0) * 60000; return app.parser.pulls.filter((p) => (p.end ?? p.last) - p.start >= min); };
  let job = null; // chargement du bilan en cours : { stop, n, of }
  async function gather(remote) {
    if (job) return;
    const me = job = { stop: false, n: 0, of: 0, error: '' }, source = app.parser, todo = TOP.recap(inRecap(), summed).missing.filter((x) => remote || loaded(x.pull, x.key));
    me.of = todo.length;
    const alive = () => !me.stop && app.parser === source && app.view === 'recap';
    const one = async () => {
      while (todo.length && alive()) {
        const { pull, key } = todo.shift(), had = loaded(pull, key);
        if (!had) await TOP.fflogs.load(pull, key);
        sumUp(pull, key);
        // Le détail de tout un rapport ne tiendrait pas en mémoire : on ne garde que le résumé.
        if (!had && app.pull !== pull) pull.trios[key].raw = null;
        me.n++;
        if (me.n % 8 === 0 || !had) { await new Promise((f) => setTimeout(f)); progress(); }
      }
    };
    const progress = () => { const e = $('#gather'); if (e) e.textContent = `${me.n} mécaniques lues sur ${me.of}…`; };
    try { await Promise.all(Array.from({ length: remote ? RECAP_AT_ONCE : 1 }, one)); } catch (e) { me.stop = true; me.error = e.message; if (e.auth) askFflogs(e.message); }
    job = null;
    if (app.view === 'recap' && app.parser) showRecap(me.error);
  }
  $('#recap').onclick = () => { stop(); app.pull = null; app.view = 'recap'; refreshList(false); showRecap(); };
  const span = (ms) => { const m = Math.round(ms / 60000); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`; };
  const plural = (n, w) => `${n} ${w}${n > 1 ? 's' : ''}`;
  function showRecap(error = '') {
    app.view = 'recap'; app.pull = null;
    const pulls = inRecap(), r = TOP.recap(pulls, summed), local = r.missing.filter((x) => loaded(x.pull, x.key)), far = r.missing.length - local.length;
    // En direct, une fois la soirée chargée, les nouvelles mécaniques suivent toutes seules.
    if (!job && !error) { if (far && app.all && $('#live').checked) gather(true); else if (local.length) gather(false); }
    const chips = (list) => el('p', { className: 'chips' }, ...list.map((x) => {
      const p = x.pull || x, b = el('button', { textContent: p.n, title: x.title || `Pull ${p.n}`, disabled: !ready(p) });
      b.onclick = () => open(p, x.key);
      return b;
    }));
    const bar = (n, of, cls = '') => el('span', { className: `bar ${cls}` }, el('i', { style: `width:${of ? n / of * 100 : 0}%` }));
    const box = el('div', { className: 'recap' }, el('h2', { textContent: 'Bilan' }));
    box.append(el('p', { textContent: `${plural(r.n, 'pull')}, ${span(r.time)} de combat. ${r.kills ? `TOP vaincu ${r.kills} fois. ` : `Phase la plus loin atteinte : ${TOP.PHASES[r.best][0]}. `}${r.longest ? `Pull le plus long : n° ${r.longest.n}, ${clock((r.longest.end ?? r.longest.last) - r.longest.start)}.` : ''}` }));
    if (error) box.append(el('p', { className: 'err', textContent: error }));
    if (job) {
      const b = el('button', { textContent: 'Arrêter' }); b.onclick = () => { if (job) job.stop = true; b.disabled = true; };
      box.append(el('p', { className: 'todo' }, el('span', { id: 'gather', textContent: `${job.n} mécaniques lues sur ${job.of}…` }), b));
    } else if (far) {
      const b = el('button', { className: 'primary', textContent: 'Charger la soirée' }); b.onclick = () => { app.all = true; gather(true); showRecap(); };
      box.append(el('p', { className: 'todo' }, b, el('span', { textContent: `${plural(far, 'mécanique')} à charger depuis FFLogs. Un long rapport peut atteindre la limite horaire de ta clé : la suite se charge alors une heure plus tard.` })));
    }
    const top = Math.max(1, ...r.ends.map((x) => x.pulls.length)), total = r.ends.reduce((n, x) => n + x.pulls.length, 0);
    if (total) box.append(el('h3', { textContent: 'Où s’arrêtent les pulls' }), ...r.ends.map((x) => el('details', {}, el('summary', {}, el('b', { textContent: x.name }), bar(x.pulls.length, top), el('span', { className: 'num', textContent: `${x.pulls.length} (${Math.round(x.pulls.length / total * 100)} %)` })), chips(x.pulls))));
    if (r.mechs.length) box.append(el('h3', { textContent: 'Réussite de chaque mécanique' }), ...r.mechs.map((x) => {
      const rate = x.judged ? x.passed / x.judged : 0, cut = x.runs.length - x.judged, worst = x.errors[0];
      return el('details', {}, el('summary', {}, el('b', { textContent: `${M[x.key].phase} ${M[x.key].name}` }), bar(x.passed, x.judged, rate >= .8 ? 'ok' : rate >= .5 ? 'warn' : 'fail'),
        el('span', { className: 'num', textContent: x.judged ? `${x.passed} sur ${x.judged}` : '–' }), el('span', { className: 'muted', textContent: worst ? `Erreur la plus fréquente : ${worst.title} (${worst.runs.length})` : x.judged ? 'Aucune erreur' : 'Aucun passage complet' })),
        ...x.errors.flatMap((e) => [el('p', { className: 'why', textContent: `${e.title}, ${plural(e.runs.length, 'pull')}` }), chips(e.runs)]),
        ...(x.passed ? [el('p', { className: 'why', textContent: `Réussie, ${plural(x.passed, 'pull')}` }), chips(x.runs.filter((q) => q.status !== 'stopped' && q.status !== 'fail'))] : []),
        ...(cut ? [el('p', { className: 'why', textContent: `Arrêtée sans erreur relevée, ${plural(cut, 'pull')}` }), chips(x.runs.filter((q) => q.status === 'stopped'))] : []));
    }));
    box.append(...(TOP.recapMore?.(r, { el, bar }) || []));
    $('#main').replaceChildren(box);
  }

  // --- Marqueurs au sol de l'utilisateur ---
  const way = $('#way');
  const wayList = (m) => (m ? Object.keys(m).map((i) => 'ABCD1234'[i]).join(' ') : '');
  function askWay(message = '') {
    const r = app.pull && loaded(app.pull, app.key) ? analysis(app.pull, app.key) : null, here = r && Object.keys(r.marks || {}).length ? r.marks : null, mine = TOP.marks.mine();
    $('#wayNow').textContent = mine ? `Disposition utilisée pour les pulls FFLogs : la tienne (${wayList(mine)}).` : 'Disposition utilisée pour les pulls FFLogs : celle par défaut (A au nord, 1 au nord-est).';
    $('#wayTake').hidden = !here; $('#wayTake').onclick = () => { TOP.marks.save(here); closeWay(); };
    $('#wayReset').hidden = !mine;
    $('#wayErr').textContent = message; $('#wayErr').hidden = !message;
    if (!way.open) way.showModal();
  }
  const closeWay = () => { $('#wayText').value = ''; way.close(); if (app.pull && replay && loaded(app.pull, app.key)) render(analysis(app.pull, app.key), replay.t); };
  $('#wayCancel').onclick = () => way.close();
  $('#wayReset').onclick = () => { TOP.marks.save(null); closeWay(); };
  $('#wayForm').onsubmit = (e) => { e.preventDefault(); try { TOP.marks.save(TOP.marks.parse($('#wayText').value)); closeWay(); } catch (err) { askWay(err.message); } };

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
  async function open(p, key = target(p), at) {
    stop();
    app.pull = p; app.key = key; app.view = null; opts.sel = null;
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
    try { const r = analysis(p, key); app.sums.set(p.trios[key], TOP.summary(r)); render(r, at); if (p.remote) address(linkNow().slice(linkNow().indexOf('#'))); } catch (e) {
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
    const wayBtn = el('button', { textContent: 'Mes marqueurs au sol…' }); wayBtn.onclick = () => askWay();
    const linkBtn = el('button', { textContent: 'Copier le lien' });
    linkBtn.onclick = async () => {
      const link = linkNow();
      try { await navigator.clipboard.writeText(link); linkBtn.textContent = 'Lien copié'; setTimeout(() => { linkBtn.textContent = 'Copier le lien'; }, 2000); } catch { prompt('Lien vers ce moment :', link); }
    };
    const stage = el('section', { className: 'stage' }, cv, steps, marks, range,
      el('div', { className: 'play' }, btn, out, sp, tog('expected', 'Placement LPDU'), m.north ? tog('rotate', m.north) : '', tog('names', 'Pseudos', true), ground ? tog('ground', 'Marqueurs au sol') : '', r.signed ? tog('signs', 'Marqueurs des joueurs') : '', ground ? wayBtn : '', opts.remote ? linkBtn : ''),
      el('p', { className: 'legend', textContent: `Une zone devient vive quand le jeu juge qui est dedans. L’anneau rouge montre l’arrivée des dégâts, 0,3 à 1 s plus tard comme en jeu. Cercles pointillés vides : placement de la strat LPDU. Joueur pâle à contour pointillé : position estimée${app.parser?.feed ? '' : '. FFLogs n’en donne une que lorsqu’un joueur agit ou est touché'}.${r.other ? ' Placement LPDU masqué : ce groupe se place autrement.' : ''}${ground && !Object.keys(r.marks).length ? (TOP.marks.mine() ? ' Marqueurs au sol : ta disposition, car FFLogs ne donne pas celle du pull.' : ' Marqueurs au sol : disposition par défaut (A au nord, 1 au nord-est), car FFLogs ne donne pas celle du pull. « Mes marqueurs au sol… » permet de mettre la tienne.') : ''}` + (r.signed ? ' En haut à gauche d’un joueur, son marqueur en jeu : hexagone pour Attack, maillon pour Bind (chain), rond barré pour Ignore.' : app.pull.remote ? ' Les marqueurs en jeu (Attack, Bind…) ne sont pas affichés : FFLogs ne les enregistre pas, il faut le log ACT.' : '') }));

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

  showEmpty('Où est-ce que le pull a cassé ?', 'Ouvre un log réseau ACT (dossier %APPDATA%\\Advanced Combat Tracker\\FFXIVLogs) ou dépose-le ici. L’outil trouve tes pulls de TOP, vérifie chaque étape de Program Loop et Pantokrator (P1), Party Synergy (P2), Hello, World et des moniteurs (P3), Wave Cannon (P4), Delta, Sigma et Omega (P5) et de toute la P6, puis rejoue la mécanique vue de dessus. Le fichier n’est envoyé nulle part. Tu peux aussi importer un rapport FFLogs. Pour essayer sans log, choisis un pull simulé en haut.');
  fromAddress();
  // Ajouts personnels, hors du dépôt (dossier local/ ignoré par git) : seulement quand la page est ouverte depuis le PC.
  if (location.protocol === 'file:' || location.hostname === '127.0.0.1') document.head.append(el('script', { src: 'local/perso.js' }));
})();
