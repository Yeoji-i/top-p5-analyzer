// Rendu du replay sur canvas.
(() => {
  const { D, dir, sub } = TOP.geo;
  const COL = { green: '#57cf8c', blue: '#64adff', circle: '#ff9068', cross: '#64adff', triangle: '#57cf8c', square: '#e08bd8', two: '#e08bd8', one: '#64adff', none: '#c3ccd3', danger: '#ff6b62', amber: '#ffb547', A: '#ffd75e', B: '#7fd4ff', red: '#ff7b73', tank: '#64adff', heal: '#57cf8c', dps: '#ff9068' };
  const MARK = { 0: ['A', '#ff7b73'], 1: ['B', '#ffd75e'], 2: ['C', '#64adff'], 3: ['D', '#c58bff'], 4: ['1', '#ff7b73'], 5: ['2', '#ffd75e'], 6: ['3', '#64adff'], 7: ['4', '#c58bff'] };

  // Forme PlayStation d'un joueur, au trait, comme dans le jeu
  const drawShape = (g, kind, x, y, r) => {
    const trace = () => {
      g.beginPath();
      if (kind === 'circle') g.arc(x, y, r, 0, 7);
      else if (kind === 'square') g.rect(x - r * 0.9, y - r * 0.9, r * 1.8, r * 1.8);
      else if (kind === 'triangle') { g.moveTo(x, y - r * 1.1); g.lineTo(x + r * 1.05, y + r * 0.8); g.lineTo(x - r * 1.05, y + r * 0.8); g.closePath(); }
      else { const k = r * 0.85; g.moveTo(x - k, y - k); g.lineTo(x + k, y + k); g.moveTo(x + k, y - k); g.lineTo(x - k, y + k); }
    };
    g.save(); g.lineJoin = g.lineCap = 'round';
    trace(); g.lineWidth = 6.5; g.strokeStyle = '#10151b'; g.stroke();
    trace(); g.lineWidth = 3; g.strokeStyle = COL[kind]; g.stroke();
    g.restore();
  };

  const SIGN = { attack: '#ff6b62', bind: '#c58bff', ignore: '#aab6bf', square: '#e08bd8', circle: '#ff9068', cross: '#64adff', triangle: '#57cf8c' };
  // Marqueur en jeu : hexagone pour Attack, anneau de chaîne pour Bind, sens interdit pour Ignore, sinon la forme elle-même.
  const drawSign = (g, text, [kind, n], x, y, r) => {
    const poly = (k, a0, q = r) => { g.beginPath(); for (let i = 0; i < k; i++) { const a = a0 + i * 2 * Math.PI / k; g.lineTo(x + q * Math.cos(a), y + q * Math.sin(a)); } g.closePath(); };
    g.save(); g.lineWidth = 2; g.strokeStyle = '#10151b'; g.fillStyle = SIGN[kind];
    if (kind === 'attack') poly(6, Math.PI / 6);
    else if (kind === 'triangle') poly(3, -Math.PI / 2, r * 1.1);
    else if (kind === 'square') poly(4, Math.PI / 4, r * 1.1);
    else if (kind === 'cross') { const w = r * 0.38; g.beginPath(); g.rect(x - r, y - w, 2 * r, 2 * w); g.rect(x - w, y - r, 2 * w, 2 * r); }
    else if (kind === 'bind') { g.beginPath(); g.roundRect(x - r * 1.25, y - r * 0.85, r * 2.5, r * 1.7, r * 0.85); }
    else { g.beginPath(); g.arc(x, y, r, 0, 7); }
    if (kind !== 'cross') g.stroke();
    g.fill();
    if (kind === 'ignore') { g.beginPath(); g.moveTo(x - r * 0.7, y + r * 0.7); g.lineTo(x + r * 0.7, y - r * 0.7); g.strokeStyle = '#ff6b62'; g.stroke(); }
    g.restore();
    if (n) text(String(n), x, y + 0.5, '#0d1217', Math.max(10, r * 1.35), 800);
  };

  TOP.Replay = class {
    constructor(canvas, r, opts) {
      this.cv = canvas; this.r = r; this.opts = opts; this.t = 0;
      this.blows = r.d.hits.filter((h) => h.dmg > 0 && r.P[h.tgt] && (TOP.ABILITY_NAMES[h.ab] || 'auto-attaque') !== 'auto-attaque');
      this.ro = new ResizeObserver(() => this.draw());
      this.ro.observe(canvas);
    }
    destroy() { this.ro.disconnect(); }

    draw() {
      const { cv, r, opts, t } = this, M = TOP.MECHS[r.key];
      const w = cv.clientWidth, dpr = window.devicePixelRatio || 1;
      if (!w) return;
      if (cv.width !== Math.round(w * dpr)) { cv.width = cv.height = Math.round(w * dpr); }
      const g = cv.getContext('2d');
      const paint = (p) => COL[M.color ? M.color(r, p, t) : p.color] || COL.none;
      const F = opts.rotate && M.north ? (M.frameAt ? M.frameAt(r, t) : r.F) : null;
      const s = w / 48;
      const pt = (p) => {
        if (F) { const l = F.loc(p); return [w / 2 + l.x * s, w / 2 + l.z * s]; }
        return [w / 2 + (p.x - 100) * s, w / 2 + (p.y - 100) * s];
      };
      // angle canvas d'un cap FFXIV
      const ca = (h) => { const o = pt({ x: 100, y: 100 }), v = dir(h), q = pt({ x: 100 + v.x, y: 100 + v.y }); return Math.atan2(q[1] - o[1], q[0] - o[0]); };
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, w);
      const circle = (p, rad, fill, stroke, lw = 1.5) => {
        const [x, y] = pt(p); g.beginPath(); g.arc(x, y, rad * s, 0, 7);
        if (fill) { g.fillStyle = fill; g.fill(); }
        if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
      };
      const text = (str, x, y, col, size = 12, weight = 600) => { g.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(str, x, y); };
      const ray = (o, h, half, len, fill) => {
        const [x, y] = pt(o); g.save(); g.translate(x, y); g.rotate(ca(h)); g.fillStyle = fill; g.fillRect(0, -half * s, len * s, half * 2 * s); g.restore();
      };
      const cone = (o, h, half, len, fill) => {
        const [x, y] = pt(o), a = ca(h); g.beginPath(); g.moveTo(x, y); g.arc(x, y, len * s, a - half, a + half); g.closePath(); g.fillStyle = fill; g.fill();
      };

      // Sol
      circle(TOP.C, 20, '#1d2731', '#46545f', 2);
      g.save();
      { const [x, y] = pt(TOP.C); g.beginPath(); g.arc(x, y, 20 * s, 0, 7); g.clip(); }
      g.strokeStyle = '#2b3742'; g.lineWidth = 1;
      for (const rad of [6.7, 13.3]) circle(TOP.C, rad, null, '#2b3742', 1);
      for (let a = 0; a < 180; a += 45) { const v = dir(a * D); g.beginPath(); g.moveTo(...pt({ x: 100 + v.x * 20, y: 100 + v.y * 20 })); g.lineTo(...pt({ x: 100 - v.x * 20, y: 100 - v.y * 20 })); g.stroke(); }

      // AoE
      const hot = (a, b) => t >= a && t <= b;
      const npcOn = (u, a, b, lab) => { if (!u || !hot(a, b)) return; const v = sub(u, TOP.C), n = Math.hypot(v.x, v.y) || 1; const [x, y] = pt({ x: 100 + v.x / n * 21.8, y: 100 + v.y / n * 21.8 }); text(lab, x, y, COL.amber, 13); };
      const G = { g, s, pt, hot, circle, text, ray, cone, npcOn, COL };
      M.under(r, t, G);
      for (const [c, col] of [[r.near, '255,120,190'], [r.far, '150,130,255']]) c.forEach((st) => { if (hot(st.t - 0.5, st.t + 0.7)) st.ids.slice(0, 1).forEach((id) => circle(r.at(id, st.t), st.k ? 4 : 8, `rgba(${col},.4)`)); });
      g.restore();

      // Repères au sol
      // Comme en jeu : disque pour une lettre, carré pour un chiffre
      const marks = opts.ground ? TOP.waymarks(r, opts.remote) : {};
      for (const k in marks) {
        const [name, col] = MARK[k] || [k, '#fff'], [x, y] = pt(marks[k]), q = Math.max(9, 1.25 * s);
        g.beginPath(); if (k < 4) g.arc(x, y, q, 0, 7); else g.rect(x - q * 0.9, y - q * 0.9, q * 1.8, q * 1.8);
        g.globalAlpha = 0.22; g.fillStyle = col; g.fill();
        g.globalAlpha = 0.85; g.lineWidth = 1.5; g.strokeStyle = col; g.stroke();
        text(name, x, y + 0.5, col, q * 1.35, 700); g.globalAlpha = 1;
      }

      M.over(r, t, G);

      // Tethers
      for (const q of r.pairs) {
        const line = M.pairLine(r, q, t);
        if (!line) continue;
        const [a, b] = q.ids.map((id) => r.at(id, t));
        if (!a || !b) continue;
        g.beginPath(); g.moveTo(...pt(a)); g.lineTo(...pt(b)); g.strokeStyle = line.bad ? COL.danger : COL[q.color]; g.lineWidth = line.solid ? 3 : 1.5;
        g.setLineDash(line.solid ? [] : [5, 5]); g.stroke(); g.setLineDash([]);
      }

      // Placement attendu
      if (opts.expected) for (const id of r.ids) {
        if (opts.sel && opts.sel !== id) continue;
        const e = M.expected(r, id, t); if (!e) continue;
        const [x, y] = pt(e); g.beginPath(); g.arc(x, y, 0.95 * s, 0, 7); g.setLineDash([3, 3]); g.lineWidth = 1.5; g.strokeStyle = paint(r.P[id]); g.stroke(); g.setLineDash([]);
        const q = r.at(id, t);
        if (opts.sel && q) { g.beginPath(); g.moveTo(...pt(q)); g.lineTo(x, y); g.lineWidth = 1; g.stroke(); }
      }

      // Joueurs
      const R = Math.max(10, s * 0.95);
      const order = [...r.ids].sort((a, b) => (a === opts.sel) - (b === opts.sel));
      for (const id of order) {
        const p = r.P[id], q = r.at(id, t); if (!q) continue;
        const [x, y] = pt(q), live = r.alive(id, t), col = paint(p);
        g.globalAlpha = !live ? 0.35 : q.est ? 0.6 : 1;
        if (Number.isFinite(q.h) && live) { const a = ca(q.h); g.beginPath(); g.moveTo(x + Math.cos(a) * (R + 6), y + Math.sin(a) * (R + 6)); g.lineTo(x + Math.cos(a + 0.5) * R, y + Math.sin(a + 0.5) * R); g.lineTo(x + Math.cos(a - 0.5) * R, y + Math.sin(a - 0.5) * R); g.fillStyle = col; g.fill(); }
        g.beginPath(); g.arc(x, y, R, 0, 7); g.fillStyle = id === opts.sel ? '#fff' : col; g.fill();
        if (q.est) { g.setLineDash([3, 3]); g.lineWidth = 2; g.strokeStyle = '#ffffff'; g.stroke(); g.setLineDash([]); }
        text(live ? p.tag : '✕', x, y, '#0d1217', Math.max(9, R * 0.72) * (p.tag.length > 3 ? 0.82 : 1), 700);
        const shape = M.shape?.(r, p, t);
        if (shape) drawShape(g, shape, x, y - R - 9, 6.5);
        const badge = M.badge(r, p, t);
        if (badge) { g.beginPath(); g.arc(x + R * 0.9, y - R * 0.9, R * 0.5, 0, 7); g.fillStyle = COL[badge[1]]; g.fill(); text(badge[0], x + R * 0.9, y - R * 0.9, '#0d1217', Math.max(8, R * 0.6), 700); }
        const tags = M.tags(r, p, t).filter(Boolean);
        if (tags.length) text(tags.join(' '), x, y + R + 9, '#fff', 11);
        g.globalAlpha = 1;
      }
      // Arrivée des dégâts, comme à l'écran en jeu : plus tard que le jugement, que montrent les zones
      for (const h of this.blows) if (hot(h.land, h.land + 0.45)) {
        const q = r.at(h.tgt, t), k = (t - h.land) / 0.45;
        if (q) { const [x, y] = pt(q); g.globalAlpha = 1 - k * 0.8; g.beginPath(); g.arc(x, y, R + 3 + 9 * k, 0, 7); g.lineWidth = 3; g.strokeStyle = COL.danger; g.stroke(); g.globalAlpha = 1; }
      }
      // Marqueurs en jeu, par-dessus tout le monde
      if (opts.signs) for (const id of order) {
        const sign = r.alive(id, t) && r.signAt(id, t), q = sign && r.at(id, t);
        if (q) { const [x, y] = pt(q); drawSign(g, text, sign, x - R * 1.1, y - R * 1.1, 7); }
      }
    }
  };
})();
