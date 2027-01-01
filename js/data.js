// Identifiants de The Omega Protocol (Ultimate).
// Sources : BossMod (TOPEnums.cs), cactbot (the_omega_protocol), logs ACT et FFLogs réels.
window.TOP = window.TOP || {};

TOP.ZONE = '462';
// Marqueurs de terrain par défaut : A au nord, 1 au nord-est. L'API FFLogs ne donne pas ceux du pull.
TOP.WAYMARKS = { 0: { x: 100, y: 86 }, 1: { x: 114, y: 100 }, 2: { x: 100, y: 114 }, 3: { x: 86, y: 100 }, 4: { x: 110, y: 90 }, 5: { x: 110, y: 110 }, 6: { x: 90, y: 110 }, 7: { x: 90, y: 90 } };
TOP.C = { x: 100, y: 100, r: 20 };
// Retard des positions de joueurs notées par ACT, en secondes, face à ce que juge le serveur. Mesuré sur trois soirées
// de deux façons : qui est touché face à qui est dedans, et le lieu des flaques face au joueur visé. net : lignes réseau ; mem : lignes 261, lues dans la mémoire du jeu, en avance.
// own : le joueur qui enregistre le log. Un pull simulé a des positions exactes : son joueur est TOP.SIM.
TOP.LATE = { net: 0.15, mem: -0.3, own: { net: 0, mem: -0.45 } };
TOP.SIM = '00000000';
TOP.LAND = 0.65; // entre le jugement d'une attaque et l'arrivée des dégâts, quand le log ne le dit pas

TOP.A = {
  // P1
  LOOP: '7B03', LOOP_BLAST: '7B0A', PANTO: '7B0B', PUDDLE1: '7B0C', FLAME1: '7B0D', FLAME: '7E70', MISSILE: '7B0E', LINE_P1: '7B0F', DIFFUSE_P1: '7B10', KYRIOS: '7B11',
  // P4
  WAVE4: '7B81', TARGET4: '5779', PROTEAN4: '7B7E', STACK4: '7B7F', ECHO4: '7B80', RING4_1: '7B4F', RING4_2: '7B50', RING4_3: '7B51', RING4_4: '7B52', BLUE_OK: '7B7C', BLUE_FAIL: '7B7D',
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
  // P2 Party Synergy
  SYNERGY: '7B3E', FIRE: '7B2F', SPOTLIGHT: '7B30',
  // P3 Hello, World
  HELLO3: '7B55', STACK3: '7B56', DEFAM3: '7B57', STACK3_FAIL: '7B58', DEFAM3_FAIL: '7B59', ROT_R: '7B5A', ROT_B: '7B5B',
  ROT_R_WIPE: '7B5D', ROT_B_WIPE: '7B5E', TOWER_R: '7B5F', TOWER_B: '7B60', TOWER_R_WIPE: '7B61', TOWER_B_WIPE: '7B62',
  CRITICAL: '7B64', MON3_R: '7B6B', MON3_L: '7B6C',
  // P6
  MEMORY: '7BA1', ARROW: '7BA2', ARROW1: '7BA3', ARROW2: '7BA4', DIVE: '7BA6', DIVE_TANK: '7BA7', DIVE_STACK: '7BA8',
  WC_CAST: '7BA9', WC_CHARGE: '7BAA', WC_PROTEAN: '7BAB', UNLIMITED: '7BAC', EXA1: '7BAD', EXA: '7BAE', PUDDLE6: '7BAF',
  METEOR: '7BB0', METEOR_PUDDLE: '7BB2', METEOR_STACK: '7BB3', METEOR_FLARE: '7BB4', COMET_WIPE: '7BB5', METEOR_SPREAD: '7FBB',
  MAGIC: '7BB6', ENRAGE6: '7BA0', GALE: '7DDF',
};

TOP.S = {
  // Deux ID existent pour chaque pré-tether selon la phase, on accepte les deux.
  PRE_GREEN: ['D70', 'DAF'], PRE_BLUE: ['D71', 'DB0'],
  GREEN: 'DC9', BLUE: 'DCA',
  NEAR: 'D72', FAR: 'D73', DYNAMIS: 'D74',
  MON_R: 'D7C', MON_L: 'D7D',
  TWICE_RUIN: '9E6',
  LINE1: 'BBC', LINE2: 'BBD', DOWN: 'B5F',
  // P3 Hello, World : debuffs actifs, puis ceux que laissent les tours
  STACK3: 'DC4', DEFAM3: 'DC5', ROT_R: 'DC6', ROT_B: 'D65', TOWER_R: 'DC8', TOWER_B: 'D6B',
  MID: 'D63', REMOTE: 'D64', VULN: 'D26', // D26 est posé tant que l'écart de paire n'est pas respecté
};

// Statuts posés à tout le groupe en début de trio, pour retrouver les joueurs.
TOP.ROSTER_STATUS = [...TOP.S.PRE_GREEN, ...TOP.S.PRE_BLUE, TOP.S.NEAR, TOP.S.FAR, TOP.S.MID, TOP.S.REMOTE];

TOP.TETHER = { '00C8': 'green', '00C9': 'blue', '00E0': 'green', '00E1': 'blue' };
TOP.ICON = { '009C': -1, '009D': 1 }; // sens horaire / antihoraire
TOP.PAIR = { '01A0': 'circle', '01A3': 'cross', '01A1': 'triangle', '01A2': 'square' };
TOP.PREY = '00F4';
TOP.SPOTLIGHT = '0064';
TOP.FLARE = '015A';
// Limit break de tank : statut posé sur le groupe
TOP.TANK_LB = { C4: 'Last Bastion', '35F': 'Land Waker', 360: 'Dark Force', '78B': 'Gunmetal Soul' };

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
          REAR: 15723, OMEGA_M: 15721, OMEGA_F: 15722, TOWER1: 0x1EB83D, TOWER2: 0x1EB83E,
          METEOR: 15726, COMET: 15727 };

// Repères de phase dans l'ordre du combat : nom, casts, et la mécanique analysée qu'ils ouvrent.
TOP.PHASES = [
  ['P1 Program Loop', [], 'loop'],
  ['P1 Pantokrator', [], 'panto'],
  ['P2', ['7B40']],
  ['P2 Party Synergy', [], 'synergy'],
  ['P2 Limitless Synergy', ['7B38']],
  ['P3', ['7B45']],
  ['P3 Hello, World', [], 'hello3'],
  ['P3 Moniteurs', [], 'monitors'],
  ['P4', ['7B7A']],
  ['P4 Wave Cannon', [], 'wave4'],
  ['P4 Blue Screen', ['7B7B']],
  ['P5', ['7B85', '81AC']],
  ['P5 Delta', [], 'delta'],
  ['P5 Sigma', [], 'sigma'],
  ['P5 Omega', [], 'omega'],
  ['P5 enrage', ['7B87']],
  ['P6 Cosmo Arrow 1', [], 'arrow1'],
  ['P6 Unlimited Wave Cannon 1', [], 'cannon1'],
  ['P6 Cosmo Arrow 2', [], 'arrow2'],
  ['P6 Unlimited Wave Cannon 2', [], 'cannon2'],
  ['P6 Cosmo Meteor', [], 'meteor'],
  ['P6 Magic Number', [], 'magic'],
];
TOP.PHASE_OF = {};
TOP.RANK = {};
TOP.PHASES.forEach(([, ids, key], i) => { ids.forEach((id) => { TOP.PHASE_OF[id] = i; }); if (key) TOP.RANK[key] = i; });

TOP.JOBS = {
  19: ['PLD', 'tank'], 20: ['MNK', 'dps'], 21: ['WAR', 'tank'], 22: ['DRG', 'dps'], 23: ['BRD', 'dps'],
  24: ['WHM', 'heal'], 25: ['BLM', 'dps'], 27: ['SMN', 'dps'], 28: ['SCH', 'heal'], 30: ['NIN', 'dps'],
  31: ['MCH', 'dps'], 32: ['DRK', 'tank'], 33: ['AST', 'heal'], 34: ['SAM', 'dps'], 35: ['RDM', 'dps'],
  36: ['BLU', 'dps'], 37: ['GNB', 'tank'], 38: ['DNC', 'dps'], 39: ['RPR', 'dps'], 40: ['SGE', 'heal'],
  41: ['VPR', 'dps'], 42: ['PCT', 'dps'],
};
TOP.job = (n) => TOP.JOBS[n] || ['?', 'dps'];

TOP.ABILITY_NAMES = {
  '7B06': 'Storage Violation (tour ratée)', '7B0A': 'Blaster (lien)', '7B0C': 'Ballistic Impact', '7B0D': 'Flame Thrower', '7E70': 'Flame Thrower', '7B0E': 'Guided Missile Kyrios',
  '7B0F': 'Condensed Wave Cannon Kyrios (partage)', '7B10': 'Diffuse Wave Cannon Kyrios (tankbuster)', '7B11': 'Wave Cannon Kyrios', '7BFD': 'auto-attaque', '7AE8': 'Atomic Ray (enrage)',
  '7B7E': 'Wave Cannon (laser)', '7B7F': 'Wave Cannon (partage)', '7B80': 'Wave Cannon (écho)', '7B4F': 'Wave Repeater', '7B50': 'Wave Repeater', '7B51': 'Wave Repeater', '7B52': 'Wave Repeater', '7B7C': 'Blue Screen', '7B7D': 'Blue Screen (enrage)',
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
  '7B3E': 'Party Synergy', '7B2F': 'Optimized Fire III', '7B30': 'Spotlight',
  '7B55': 'Hello, World', '7B56': 'Critical Synchronization Bug (stack)', '7B57': 'Critical Overflow Bug (Defamation)', '7B58': 'stack raté', '7B59': 'Defamation ratée',
  '7B5A': 'Critical Performance Bug (rot rouge)', '7B5B': 'Critical Underflow Bug (rot bleu)', '7B5D': 'debuff de tour rouge expiré', '7B5E': 'debuff de tour bleue expiré',
  '7B5F': 'tour rouge', '7B60': 'tour bleue', '7B61': 'tour rouge ratée', '7B62': 'tour bleue ratée', '7B64': 'Critical Error', '7C00': 'auto-attaque',
  '7BA1': 'Cosmo Memory', '7BA3': 'Cosmo Arrow', '7BA4': 'Cosmo Arrow', '7BA7': 'Cosmo Dive (tankbuster)', '7BA8': 'Cosmo Dive (stack)',
  '7BAA': 'Wave Cannon (charge)', '7BAB': 'Wave Cannon', '7BAD': 'Unlimited Wave Cannon', '7BAE': 'Unlimited Wave Cannon', '7BAF': 'Wave Cannon (flaque)',
  '7BB2': 'Cosmo Meteor (flaque)', '7BB3': 'Cosmo Meteor (stack)', '7BB4': 'Cosmo Meteor (flare)', '7BB5': 'Cosmo Comet non détruite', '7FBB': 'Cosmo Meteor (spread)',
  '7BB6': 'Magic Number', '7BA0': 'enrage', '7DDF': 'Flash Gale',
};

// Une mécanique = une fenêtre du log, une analyse, un dessin. Les fichiers synergy.js, hello3.js… complètent ces entrées.
// L'ordre est celui du combat. cast : action qui l'ouvre. Un cast qui revient ouvre la mécanique suivante de la liste.
// steps : secondes après la résolution du cast, mesurées sur un kill réel.
TOP.MECHS = {
  loop: {
    name: 'Program Loop', phase: 'P1', cast: TOP.A.LOOP, end: 44,
    steps: [[0, 'Cast'], [0.8, 'Série 1'], [14.4, 'Série 2'], [23.4, 'Série 3'], [32.4, 'Série 4'], [41.4, 'Fin']],
  },
  panto: {
    name: 'Pantokrator', phase: 'P1', cast: TOP.A.PANTO, end: 50,
    steps: [[0, 'Numéros'], [2.1, 'Série 1'], [12.3, 'Série 2'], [18.3, 'Série 3'], [24.3, 'Série 4'], [30.3, 'Placement'], [38.9, 'Tankbusters'], [48, 'Fin']],
  },
  synergy: {
    name: 'Party Synergy', phase: 'P2', cast: TOP.A.SYNERGY, end: 32,
    steps: [[0, 'Cast'], [3.1, 'Formes'], [9, 'Esquive'], [12, 'Placement'], [16.9, 'Fire et laser'], [18.5, 'Clones'],
      [24.1, 'Poussée'], [28.4, 'Partages'], [30, 'Fin']],
  },
  hello3: {
    name: 'Hello, World', phase: 'P3', cast: TOP.A.HELLO3, end: 101,
    steps: [[0, 'Cast'], [3, 'Debuffs'], [14.2, 'Tours 1'], [25, 'Rots 1'], [35.3, 'Tours 2'], [46, 'Rots 2'],
      [56.3, 'Tours 3'], [67, 'Rots 3'], [77.4, 'Tours 4'], [88, 'Fin des rots']],
  },
  monitors: {
    name: 'Moniteurs', phase: 'P3', cast: TOP.A.CRITICAL, end: 25,
    steps: [[0, 'Critical Error'], [3, 'Ligne'], [11.4, 'Moniteurs'], [21.6, 'Résolution']],
  },
  wave4: {
    name: 'Wave Cannon', phase: 'P4', cast: TOP.A.WAVE4, end: 43,
    steps: [[0, 'Lasers 1'], [0.8, 'Partages 1'], [5.8, 'Lasers 2'], [11, 'Partages 2'], [16, 'Lasers 3'], [21.2, 'Partages 3'], [26.1, 'Blue Screen']],
  },
  delta: {
    name: 'Delta', phase: 'P5', cast: TOP.A.DELTA, end: 58,
    steps: [[0, 'Cast'], [3.1, 'Tethers'], [11.4, 'Poings'], [18.4, 'Bras'], [21, 'Stack'],
      [23.6, 'Baits'], [28.8, 'Moniteurs'], [36.3, 'Swivel'], [47.1, 'Hello, World'], [50, 'Fin']],
  },
  sigma: {
    name: 'Sigma', phase: 'P5', cast: TOP.A.SIGMA, end: 64,
    steps: [[0, 'Cast'], [3.1, 'Colonnes'], [13.4, 'Wave Cannon'], [22.6, 'Tours'], [31, 'Poussée'],
      [35.2, 'Placement'], [49, 'Rear Lasers'], [57, 'Hello, World'], [62, 'Fin']],
  },
  omega: {
    name: 'Omega', phase: 'P5', cast: TOP.A.OMEGA, end: 58,
    steps: [[0, 'Cast'], [3.1, 'Debuffs'], [9.3, 'Esquive 1'], [18.7, 'Esquive 2'], [25.6, 'Moniteurs et Hello 1'],
      [39.3, 'Blaster'], [51.8, 'Hello 2'], [55.8, 'Fin']],
  },
  arrow1: {
    name: 'Cosmo Arrow 1', phase: 'P6', cast: TOP.A.MEMORY, end: 42.5,
    steps: [[0, 'Cosmo Memory'], [4.5, 'Flash Gale'], [8.5, 'Cosmo Arrow'], [29.2, 'Cosmo Dive'], [38, 'Flash Gale']],
  },
  cannon1: {
    name: 'Wave Cannon 1', phase: 'P6', cast: TOP.A.UNLIMITED, end: 38,
    steps: [[0, 'Cast'], [6.5, 'Exaflares'], [18, 'Wave Cannon'], [23.4, 'Charge'], [33, 'Flash Gale']],
  },
  arrow2: {
    // Le premier Cosmo Arrow fait partie du bloc ouvert par Cosmo Memory.
    name: 'Cosmo Arrow 2', phase: 'P6', cast: TOP.A.ARROW, after: 'arrow1', end: 28,
    steps: [[0, 'Cosmo Arrow'], [8.5, 'Wave Cannon'], [14, 'Charge'], [23, 'Flash Gale']],
  },
  cannon2: {
    name: 'Wave Cannon 2', phase: 'P6', cast: TOP.A.UNLIMITED, end: 32.5,
    steps: [[0, 'Cast'], [6.5, 'Exaflares'], [18.7, 'Cosmo Dive'], [27.5, 'Flash Gale']],
  },
  meteor: {
    name: 'Cosmo Meteor', phase: 'P6', cast: TOP.A.METEOR, end: 26,
    steps: [[0, 'Flaques'], [4.3, 'Spreads 1'], [7, 'Comètes'], [11, 'Spreads 2'], [15.1, 'Flares et stack'], [23.8, 'Fin']],
  },
  magic: {
    name: 'Magic Number', phase: 'P6', cast: TOP.A.MAGIC, end: 56,
    steps: [[0, 'Magic Number 1'], [11, 'Magic Number 2'], [18.5, 'Jusqu’à l’enrage']],
  },
};
for (const k in TOP.MECHS) TOP.MECHS[k].window = TOP.MECHS[k].phase === 'P5' ? 75000 : (TOP.MECHS[k].end + 14) * 1000; // ms gardées après le début du cast
TOP.TRIO_OF = {};
for (const k in TOP.MECHS) (TOP.TRIO_OF[TOP.MECHS[k].cast] ??= []).push(k);
// Mécanique ouverte par ce cast au temps t (ms), ou null. trios : celles déjà vues dans le pull.
TOP.opens = (ab, t, trios) => {
  let prev = -Infinity;
  for (const k of TOP.TRIO_OF[ab] || []) {
    const before = trios[TOP.MECHS[k].after];
    if (before && t - before.cast < 60000) return null;
    if (!trios[k]) return t - prev > 30000 ? k : null;
    prev = trios[k].cast;
  }
  return null;
};
