// Bilan de plusieurs pulls : où ils s'arrêtent, réussite de chaque mécanique, erreurs les plus fréquentes. Il compte des pulls, jamais des joueurs.
(() => {
  // Ce que le bilan garde d'une analyse, pour ne pas conserver tout le log en mémoire.
  TOP.summary = (r) => {
    const v = r.verdict;
    return {
      status: v.stopped ? 'stopped' : v.status, title: v.title, error: v.status === 'fail' ? v.error : null, t: v.t,
    };
  };

  const count = (list, key) => {
    const m = new Map();
    for (const x of list) { const k = key(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); }
    return [...m].sort((a, b) => b[1].length - a[1].length);
  };

  // pulls : ceux du bilan. sum(pull, clé) : résumé d'une mécanique, ou null si elle n'est pas encore chargée.
  TOP.recap = (pulls, sum) => {
    const time = (p) => (p.end ?? p.last) - p.start, over = pulls.filter((p) => p.end !== null);
    const rows = [], missing = [];
    for (const key in TOP.MECHS) {
      const runs = [];
      for (const pull of pulls) {
        if (!pull.trios[key]?.done) continue;
        const s = sum(pull, key);
        if (s) runs.push({ pull, key, ...s }); else missing.push({ pull, key });
      }
      // Un pull arrêté en route sans erreur ne dit rien de la réussite.
      const judged = runs.filter((x) => x.status !== 'stopped'), bad = judged.filter((x) => x.status === 'fail');
      if (runs.length) rows.push({ key, runs, judged: judged.length, passed: judged.length - bad.length, errors: count(bad, (x) => x.error).map(([title, l]) => ({ title, runs: l })) });
    }
    return {
      n: pulls.length, time: pulls.reduce((s, p) => s + time(p), 0),
      longest: pulls.reduce((m, p) => (!m || time(p) > time(m) ? p : m), null), best: pulls.reduce((m, p) => Math.max(m, p.rank), 0),
      kills: over.filter((p) => p.result === 'kill').length,
      ends: count(over.filter((p) => p.result !== 'kill'), (p) => p.rank).sort((a, b) => a[0] - b[0]).map(([rank, l]) => ({ rank, name: TOP.PHASES[rank][0], pulls: l })),
      mechs: rows, missing,
    };
  };
})();
