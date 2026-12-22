// Identifiants de The Omega Protocol (Ultimate), P5 Run: Dynamis.
// Sources : BossMod (TOPEnums.cs), cactbot (the_omega_protocol), logs ACT et FFLogs réels.
window.TOP = window.TOP || {};

TOP.ZONE = '462';
TOP.C = { x: 100, y: 100, r: 20 };

TOP.A = {
  DELTA: '7B88', SIGMA: '8014', OMEGA: '8015',
  SPAWN_FISTS: '7B8C', SPAWN_ARMS: '7F76',
  LASER: '7B21', FIST_OK: '7AFA', FIST_WIPE: '7AFB',
  PATCH: '7B63', TETHER_FAIL: '7EF9',
  BEYOND_CAST: '7B27', BEYOND: '7B28', PILE: '7B29',
  PULSE1: '7B70', PULSE: '7B71',
  MON_R: '7B96', MON_L: '7B97', MON_HIT: '7B6D',
  SWIVEL_R: '7B94', SWIVEL_L: '7B95',
  NEAR1: '7B89', NEAR2: '7B8A', FAR1: '8110', FAR2: '8111', HW_WIPE: '7B8B',
  // Sigma
  SIM_F: '7F2F', PULSE_S: '7B72', WAVE_CAST: '7B73', WAVE: '7B74', PUSH: '7B2E',
  TOWER1: '7B04', TOWER2: '7B05', TOWER_WIPE: '7B06', REAR1: '7B8F', REAR: '7B90',
  STEEL: '7B2A', STEEL_L: '7B2B', STEEL_R: '7B2C', BLIZZARD: '7B2D',
  // Omega
  STRENGTH: '7B25', BLADEWORK: '7B26', DIFFUSE: '7B79', DIFFUSE_NS: '7B9B', DIFFUSE_EW: '7B9C',
  BLASTER_CAST: '7E76', BLASTER: '7E75',
};

TOP.S = {
  // Deux ID existent pour chaque pré-tether selon la phase, on accepte les deux.
  PRE_GREEN: ['D70', 'DAF'], PRE_BLUE: ['D71', 'DB0'],
  GREEN: 'DC9', BLUE: 'DCA',
  NEAR: 'D72', FAR: 'D73', DYNAMIS: 'D74',
  MON_R: 'D7C', MON_L: 'D7D',
  TWICE_RUIN: '9E6',
  LINE1: 'BBC', LINE2: 'BBD', DOWN: 'B5F',
  MID: 'D63', REMOTE: 'D64', VULN: 'D26', // D26 est posé tant que l'écart de paire n'est pas respecté
};

// Statuts posés à tout le groupe en début de trio, pour retrouver les joueurs.
TOP.ROSTER_STATUS = [...TOP.S.PRE_GREEN, ...TOP.S.PRE_BLUE, TOP.S.NEAR, TOP.S.FAR, TOP.S.MID, TOP.S.REMOTE];

TOP.TETHER = { '00C8': 'green', '00C9': 'blue', '00E0': 'green', '00E1': 'blue' };
TOP.ICON = { '009C': -1, '009D': 1 }; // sens horaire / antihoraire
TOP.PAIR = { '01A0': 'circle', '01A3': 'cross', '01A1': 'triangle', '01A2': 'square' };
TOP.PREY = '00F4';

// Marqueurs en jeu posés sur les joueurs (ligne 29 d'ACT) : forme, numéro, nom.
TOP.SIGN = Object.fromEntries([
  ...[0, 1, 2, 3, 4, 14, 15, 16].map((k, i) => [k, ['attack', i + 1, `Attack ${i + 1}`]]),
  ...[5, 6, 7].map((k, i) => [k, ['bind', i + 1, `Bind ${i + 1}`]]),
  ...[8, 9].map((k, i) => [k, ['ignore', i + 1, `Ignore ${i + 1}`]]),
  ...['Square', 'Circle', 'Cross', 'Triangle'].map((n, i) => [10 + i, [n.toLowerCase(), '', n]]),
]);
// Un marqueur ne va qu'à une cible, et une cible n'en porte qu'un. held : marqueur -> cible.
TOP.trackSign = (f, held) => {
  const k = f[3], id = f[6];
  if (f[2] === 'Delete') { if (held[k] === id) delete held[k]; return; }
  for (const j in held) if (held[j] === id) delete held[j];
  held[k] = id;
};

// BaseID des acteurs (décimal, champ 10 des lignes 03)
TOP.N = { FIST_A: 15709, FIST_B: 15710, EYE: 15716, ARM_L: 15718, ARM_R: 15719,
          BEETLE: 15724, FINAL: 14669, BOSS: 15720, M_CLONE: 15714,
          REAR: 15723, OMEGA_M: 15721, OMEGA_F: 15722, TOWER1: 0x1EB83D, TOWER2: 0x1EB83E };

// Repères de phase : ID de cast -> rang
TOP.PHASES = [
  ['P1', ['7B03', '7B0B']],
  ['P2', ['7B40', '7B3E', '7B38']],
  ['P3', ['7B45', '7B55', '7B64']],
  ['P4', ['7B80', '7B81', '7B7B']],
  ['P5', ['7B85', '81AC']],
  ['P5 Delta', ['7B88']],
  ['P5 Sigma', ['8014']],
  ['P5 Omega', ['8015']],
  ['P5 enrage', ['7B87']],
  ['P6', ['7BA1', '7BA2', '7BAC']],
];
TOP.PHASE_OF = {};
TOP.PHASES.forEach(([, ids], i) => ids.forEach((id) => { TOP.PHASE_OF[id] = i; }));

TOP.JOBS = {
  19: ['PLD', 'tank'], 20: ['MNK', 'dps'], 21: ['WAR', 'tank'], 22: ['DRG', 'dps'], 23: ['BRD', 'dps'],
  24: ['WHM', 'heal'], 25: ['BLM', 'dps'], 27: ['SMN', 'dps'], 28: ['SCH', 'heal'], 30: ['NIN', 'dps'],
  31: ['MCH', 'dps'], 32: ['DRK', 'tank'], 33: ['AST', 'heal'], 34: ['SAM', 'dps'], 35: ['RDM', 'dps'],
  36: ['BLU', 'dps'], 37: ['GNB', 'tank'], 38: ['DNC', 'dps'], 39: ['RPR', 'dps'], 40: ['SGE', 'heal'],
  41: ['VPR', 'dps'], 42: ['PCT', 'dps'],
};
TOP.job = (n) => TOP.JOBS[n] || ['?', 'dps'];

TOP.ABILITY_NAMES = {
  '7B88': 'Run: ****mi* (Delta)', '7B21': 'Optical Laser', '7AFA': 'Explosion', '7AFB': 'Unmitigated Explosion',
  '7B63': 'Patch', '7EF9': 'Patch (tether non cassé)', '7B28': 'Beyond Defense', '7B29': 'Pile Pitch',
  '7B70': 'Hyper Pulse', '7B71': 'Hyper Pulse', '7B6D': 'Oversampled Wave Cannon',
  '7B94': 'Swivel Cannon', '7B95': 'Swivel Cannon', '7B89': 'Hello, Near World', '7B8A': 'Hello, Near World',
  '8110': 'Hello, Distant World', '8111': 'Hello, Distant World', '7B8B': 'Hello, World raté',
  '8014': 'Run: ****mi* (Sigma)', '7B72': 'Hyper Pulse', '7B74': 'Wave Cannon', '7B2E': 'Discharger',
  '7B04': 'Storage Violation', '7B05': 'Storage Violation', '7B06': 'Storage Violation (tour ratée)',
  '7B8F': 'Rear Lasers', '7B90': 'Rear Lasers', '7B2B': 'Superliminal Steel', '7B2C': 'Superliminal Steel', '7B2D': 'Optimized Blizzard III',
  '8015': 'Run: ****mi* (Omega)', '7B2A': 'Superliminal Steel', '7B25': 'Beyond Strength', '7B26': 'Efficient Bladework',
  '7B79': 'Diffuse Wave Cannon', '7E75': 'Blaster',
};

// Un trio = une fenêtre du log, une analyse, un dessin. Les fichiers delta.js, sigma.js et omega.js complètent ces entrées.
// steps : secondes après la résolution du cast, mesurées sur un kill réel.
TOP.MECHS = {
  delta: {
    name: 'Delta', cast: TOP.A.DELTA, end: 58,
    steps: [[0, 'Cast'], [3.1, 'Tethers'], [11.4, 'Poings'], [18.4, 'Bras'], [21, 'Stack'],
      [23.6, 'Baits'], [28.8, 'Moniteurs'], [36.3, 'Swivel'], [47.1, 'Hello, World'], [50, 'Fin']],
  },
  sigma: {
    name: 'Sigma', cast: TOP.A.SIGMA, end: 64,
    steps: [[0, 'Cast'], [3.1, 'Colonnes'], [13.4, 'Wave Cannon'], [22.6, 'Tours'], [31, 'Poussée'],
      [35.2, 'Placement'], [49, 'Rear Lasers'], [57, 'Hello, World'], [62, 'Fin']],
  },
  omega: {
    name: 'Omega', cast: TOP.A.OMEGA, end: 58,
    steps: [[0, 'Cast'], [3.1, 'Debuffs'], [9.3, 'Esquive 1'], [18.7, 'Esquive 2'], [25.6, 'Moniteurs et Hello 1'],
      [39.3, 'Blaster'], [51.8, 'Hello 2'], [55.8, 'Fin']],
  },
};
TOP.TRIO_OF = Object.fromEntries(Object.entries(TOP.MECHS).map(([k, m]) => [m.cast, k]));
