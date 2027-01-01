// Lecture incrémentale des logs réseau ACT. Seuls les pulls de TOP sont conservés,
// et les lignes brutes ne sont gardées que pour la fenêtre de chaque mécanique (nommée « trio » dans le code).
(() => {
  const dayCache = {};
  TOP.time = (s) => {
    const d = s.slice(0, 10);
    const base = dayCache[d] ?? (dayCache[d] = Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)));
    return base + (+s.slice(11, 13)) * 3600000 + (+s.slice(14, 16)) * 60000 + parseFloat(s.slice(17, 27)) * 1000;
  };

  // Compte les stacks de Dynamis. Un nouveau saut retire le statut posé par le précédent, parfois après
  // l'ajout du nouveau : seule la perte du dernier statut posé remet le compte à zéro.
  TOP.trackDynamis = (f, count, from) => {
    const id = f[7];
    if (f[0] === '30') { if (from[id] === f[5]) delete count[id]; return; }
    count[id] = parseInt(f[9], 16) || (count[id] || 0) + 1;
    from[id] = f[5];
  };

  // Seuls types de lignes que lit l'analyse : le reste n'est pas gardé en mémoire.
  const KEEP = new Set(['03', '04', '20', '21', '22', '24', '25', '26', '27', '29', '30', '35', '37', '38', '39', '261', '263', '270', '271']);

  TOP.LogParser = class {
    constructor() {
      this.pulls = [];
      this.zone = null;
      this.npcs = {};
      this.players = {};
      this.marks = {};
      this.signs = {}; // le jeu les garde d'un pull à l'autre
      this.me = null; // joueur qui enregistre le log
      this.armed = true;
      this.cur = null;
      this.cap = null;
    }

    feed(line) {
      const bar = line.indexOf('|');
      if (bar < 2 || bar > 3) return;
      const k = line.slice(0, bar);
      if (k === '01') return this.changeZone(line.split('|'));
      if (k === '02') { this.me = line.split('|', 3)[2]; return; }
      if (this.zone !== TOP.ZONE) return;

      const p = this.cur;
      if (this.cap) {
        const t = TOP.time(line.slice(bar + 1, bar + 34));
        if (t - this.cap.cast > this.cap.window) this.close(this.cap.cast + this.cap.window);
        else if (KEEP.has(k)) this.cap.raw.push(line);
      }

      switch (k) {
        case '03': {
          const f = line.split('|');
          if (f[2][0] === '1') this.players[f[2]] = { name: f[3], job: parseInt(f[4], 16) };
          else this.npcs[f[2]] = { name: f[3], base: +f[10] };
          break;
        }
        case '38': {
          if (line[bar + 35] !== '1') break;
          const f = line.split('|', 5);
          const job = parseInt(f[4].slice(-2), 16);
          this.players[f[2]] = { name: f[3], job };
          if (p) p.players[f[2]] = this.players[f[2]];
          break;
        }
        case '28': {
          const f = line.split('|');
          if (f[2] === 'Add') this.marks[f[3]] = { x: +f[6], y: +f[7] };
          else delete this.marks[f[3]];
          break;
        }
        case '29': TOP.trackSign(line.split('|'), this.signs); break;
        case '20': case '21': case '22': this.action(k, line); break;
        case '26': case '30': {
          if (!p || line.slice(bar + 35, bar + 39) !== `${TOP.S.DYNAMIS}|`) break;
          const f = line.split('|', 10);
          TOP.trackDynamis(f, p.dynamis, p.dynFrom);
          break;
        }
        case '25': {
          const f = line.split('|');
          if (p && f[2][0] === '1') p.deaths.push({ t: TOP.time(f[1]), id: f[2], name: f[3] });
          break;
        }
        case '33': {
          const f = line.split('|', 4);
          if (f[3] === '40000005') this.end(TOP.time(f[1]), 'wipe');
          else if (f[3] === '40000003') this.end(TOP.time(f[1]), 'kill');
          else if (f[3] === '40000006' || f[3] === '40000001' || f[3] === '4000000F') this.armed = true;
          break;
        }
      }
    }

    action(k, line) {
      const f = line.split('|', 8);
      const t = TOP.time(f[1]);
      const foe = f[2][0] === '4';
      if (!this.cur) {
        if (!this.armed) return;
        if (!(foe ? f[4] === '7B03' : f[6][0] === '4' && this.npcs[f[6]]?.name?.length)) return;
        this.armed = false;
        this.cur = { n: this.pulls.length + 1, start: t, end: null, result: 'cours', rank: 0,
                     players: {}, deaths: [], dynamis: {}, dynFrom: {}, trios: {} };
        this.pulls.push(this.cur);
      }
      const p = this.cur;
      p.last = t;
      if (!foe) return;
      const key = TOP.opens(f[4], t, p.trios), rank = key ? TOP.RANK[key] : TOP.PHASE_OF[f[4]];
      if (rank !== undefined && rank > p.rank) p.rank = rank;
      if (key) {
        if (this.cap) this.close(t);
        this.cap = p.trios[key] = { cast: t, window: TOP.MECHS[key].window, until: null, done: false, raw: [line], me: this.me, marks: { ...this.marks }, signs: { ...this.signs }, npcs: { ...this.npcs }, dynamis: { ...p.dynamis } };
      }
    }

    // Ferme la capture en cours ; until = fin de la fenêtre si le pull continue.
    close(until = null) {
      if (!this.cap) return;
      this.cap.until = until;
      this.cap.done = true;
      this.cap = null;
    }

    end(t, result) {
      const p = this.cur;
      if (!p) return;
      p.end = t;
      p.result = result;
      this.close();
      this.cur = null;
    }

    changeZone(f) {
      if (this.cur) this.end(TOP.time(f[1]), 'quitté');
      this.zone = f[2].toUpperCase();
      this.npcs = {};
      this.armed = true;
    }
  };

  // Lit un Blob/File depuis un offset, sans charger le fichier entier en mémoire.
  // Retourne l'offset du dernier retour à la ligne traité, pour reprendre plus tard.
  TOP.readLog = async (blob, parser, from, onProgress) => {
    const CHUNK = 8 << 20;
    const dec = new TextDecoder('utf-8');
    let pos = from;
    while (pos < blob.size) {
      const buf = new Uint8Array(await blob.slice(pos, pos + CHUNK).arrayBuffer());
      const nl = buf.lastIndexOf(10);
      if (nl < 0) {
        if (pos + buf.length >= blob.size) break; // ligne encore en cours d'écriture
        throw new Error('Ligne anormalement longue : est-ce bien un log réseau ACT ?');
      }
      const text = dec.decode(buf.subarray(0, nl));
      let a = 0;
      while (a <= text.length) {
        let b = text.indexOf('\n', a);
        if (b < 0) b = text.length;
        const e = text.charCodeAt(b - 1) === 13 ? b - 1 : b;
        if (e > a) parser.feed(text.slice(a, e));
        a = b + 1;
      }
      pos += nl + 1;
      onProgress?.(pos / blob.size);
      await new Promise((r) => setTimeout(r));
    }
    return pos;
  };
})();
