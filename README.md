# TOP Analyzer

Analyse et rejoue The Omega Protocol (Ultimate) à partir d'un log réseau ACT ou d'un rapport FFLogs. Couvre :

- **P1** : Program Loop et Pantokrator ;
- **P2** : Party Synergy, avec la forme et le partenaire de chaque joueur ;
- **P3** : Hello, World, puis les moniteurs (Oversampled Wave Cannon) ;
- **P4** : Wave Cannon, avec Blue Screen ;
- **P5** : Run: Dynamis Delta, Sigma et Omega ;
- **P6** : Cosmo Arrow 1, Wave Cannon 1, Cosmo Arrow 2, Wave Cannon 2, Cosmo Meteor, Magic Number.

Inspiré du principe d'analyzer.wtfdig.info.

## Utilisation

Ouvrir `index.html` dans Chrome ou Edge, puis « Ouvrir un log ACT » (`%APPDATA%\Advanced Combat Tracker\FFXIVLogs`). Le fichier est lu dans le navigateur, il n'est jamais envoyé. « Suivi en direct » relit la fin du log toutes les 5 s et ouvre la dernière mécanique terminée. Un pull a un onglet par mécanique atteinte. « Afficher » filtre les pulls selon la mécanique atteinte ; par défaut, ceux arrêtés en P1 sont cachés dès qu'un pull va plus loin.

« Importer de FFLogs » prend le lien d'un rapport ou d'un pull (`?fight=12`, `?fight=last`). Au premier import, il faut une clé gratuite : créer un client sur fflogs.com/api/clients, puis copier le Client ID et le Client Secret. Le secret n'est pas enregistré, seul le jeton rendu par FFLogs peut l'être (`localStorage`). Un pull n'est téléchargé qu'à son ouverture. Le rapport doit être public ou « unlisted ».

« Placement LPDU » dessine en pointillés où chacun devrait être. « Marqueurs » affiche les marqueurs en jeu portés par les joueurs (Attack, Bind, Ignore, formes). Ils viennent du log ACT : FFLogs ne les enregistre pas, et un marqueur qu'un plugin n'affiche que localement n'est dans aucun log.

« Bilan de la soirée » résume tous les pulls du log : phase d'arrêt, réussite de chaque mécanique, erreurs les plus fréquentes. Il compte des pulls, jamais des joueurs. Avec FFLogs, chaque mécanique doit d'abord être téléchargée (« Charger la soirée », trois demandes à la fois, arrêtable) ; seul le résumé reste en mémoire.

« Suivi en direct » marche aussi avec un rapport FFLogs en cours d'envoi : il est relu toutes les 45 s tant que la page est visible, et seuls les pulls nouveaux ou en cours sont redemandés.

« Copier le lien » donne l'adresse du pull, de la mécanique et de l'instant affichés (`#report=…&fight=…&mech=…&t=…`), pour un rapport FFLogs. Chaque lecteur utilise sa propre clé.

« Mes marqueurs au sol… » remplace la disposition par défaut des pulls FFLogs : coller l'export JSON du plugin Waymark Preset, ou prendre les marqueurs d'un pull ACT affiché. Elle reste dans le navigateur.

Clavier : espace pour lire ou mettre en pause, flèches pour avancer de 0,25 s (2 s avec Maj).

## Fichiers

- `js/data.js` : ID de casts, statuts, tethers, acteurs, et `TOP.MECHS`, la liste des mécaniques avec leur phase et leurs étapes.
- `js/parser.js` : découpe le log en pulls, garde les lignes brutes de chaque mécanique (75 s à partir du cast en P5, la durée de la mécanique plus 14 s ailleurs) et les stacks de Dynamis.
- `js/core.js` : commun aux mécaniques (lecture des lignes, joueurs, zones, malus de Glitch, Hello, World de P5, verdict).
- `js/p1.js`, `js/synergy.js` (P2), `js/hello3.js` et `js/monitors.js` (P3), `js/p4.js`, `js/delta.js`, `js/sigma.js`, `js/omega.js` (P5), `js/p6.js` : assignations, vérifications, placement de la strat LPDU, dessin et colonnes du tableau. Une nouvelle mécanique = une entrée dans `TOP.MECHS` et un fichier de ce type.
- `js/fflogs.js` : client de l'API v2 de FFLogs, et conversion des événements en lignes ACT pour que l'analyse soit la même.
- `js/recap.js` : calcul du bilan. `js/waymarks.js` : marqueurs au sol de l'utilisateur.
- `js/replay.js` : dessin. `js/app.js` : interface.
- `js/demo.js` (P5), `js/demo2.js` (P2, P3, P6) et `js/demo3.js` (P1, P4) : pulls simulés, produits au format ACT. `tests.html` : à ouvrir pour lancer les tests.

## Ce qui est vérifié, et sur quoi

- Les verdicts reposent sur les faits du log (qui a été touché par quoi), pas sur l'écart au placement LPDU. Le placement n'est qu'un repère visuel.
- ACT écrit une mort environ 2 s après la chute des PV à zéro : elle est ramenée à cet instant. FFLogs contient des morts fausses ou en double (un joueur qui agit encore après) : elles sont ignorées.

### Marqueurs au sol

- Log ACT : les marqueurs A, B, C, D, 1, 2, 3, 4 sont ceux du pull (lignes 28). Contrôlé sur 96 pulls réels.
- FFLogs : l'API ne les donne pas (contrôlé en décembre 2026, seule la page de replay du site les a). Le replay montre une disposition par défaut et le dit sous le schéma.
- FFLogs compte la limit break parmi les joueurs d'un combat : elle est écartée à l'import.

### Instants et lieux

- Une zone devient vive au moment où le serveur juge qui est dedans. Les dégâts arrivent 0,3 à 1 s plus tard (ligne 37 d'ACT, 0,65 s par défaut) : l'anneau rouge autour du joueur le montre, comme à l'écran en jeu.
- Les positions des joueurs dans un log ACT ne sont pas toutes au même instant : les lignes 261 ont environ 0,45 s d'avance sur les autres. Elles sont recalées (`TOP.LATE`), avec un réglage à part pour celui qui enregistre, connu par la ligne 02. Mesuré sur trois soirées. FFLogs ne dit pas qui enregistre : ce joueur y garde un écart d'environ 0,15 s.
- Une flaque visée est dessinée au lieu donné par la ligne 263. La position du lanceur peut être ancienne : un poing de Delta reste noté là où il est apparu, parfois à 20 y de son explosion. Avec FFLogs, ce lieu est celui du porteur, retrouvé par le point d'apparition.
- Poings de Delta : au plus 1,4 y entre les deux poings de 64 paires réussies, au moins 2,1 y pour 8 paires ratées.

### Positions estimées

- FFLogs ne donne une position que lorsqu'un joueur agit ou est touché. Boss inciblable, l'écart entre deux positions dépasse souvent 4 s (Party Synergy, Sigma). Le trajet entre les deux est une supposition.
- Quand cette supposition contredit le log (joueur dessiné dans une zone sans être touché, ou l'inverse), il est déplacé à l'endroit cohérent le plus proche. Une position mesurée ne bouge jamais, et une position estimée ne change aucun verdict. Le replay montre ces joueurs pâles, à contour pointillé.
- Contrôle sur les pulls publics : zones de toutes les phases d'accord avec les positions mesurées, hors quelques cas isolés près des bords. Aucun joueur touché n'est hors de la zone.
- Lignes de Cosmo Arrow et cercles d'exaflares : le log prête parfois aux unités leur place d'avant. Le motif étant fixe, il est redessiné à partir des premiers tirs.
- Placement LPDU des moniteurs (P3) et de la P6 : masqué quand le groupe se place autrement (écart médian de plus de 5,5 y), par exemple 18 pulls sur 42 pour les moniteurs.

### P5

- Timings et enchaînement calés sur un kill réel vu sur FFLogs (décembre 2026) : tethers +3,1 s, activation +21 s, moniteurs +33,6 s, Hello, World +47,2 s après le cast. Sigma : paires +3,1 s, Wave Cannon +22,4 s, Discharger +30,9 s, tours +34,9 s, Steel ou Blizzard +52 s, Hello, World +59,2 s. Omega : esquives +18,4 s et +22,5 s, Hello, World +35,1 s et +53,2 s, moniteurs +35,7 s, Blaster +51,5 s.
- Lecture des tethers, moniteurs, dégâts et positions contrôlée sur la P3 de logs ACT réels.
- Glitch de Sigma : le verdict suit Vulnerability Up, que le jeu pose tant que l'écart de paire est mauvais. Contrôlé sur 44 Party Synergy (P2) réels : concorde avec 20 à 26 y (Mid) et 34 y ou plus (Remote) dans environ 96 % des relevés.
- **P5 réelle** : les trois trios d'un kill public FFLogs (décembre 2026) ressortent sans erreur, avec les huit joueurs, les paires, les tours, les liens de Blaster et les stacks attendus. Confirmés sur ce kill : bras et Swivel Cannon de Delta, distance d'Omega-F et sens des Rear Lasers de Sigma, cônes, côté des moniteurs et position de Beetle d'Omega. La place sûre calculée est celle où se tient le groupe.
- **50 pulls publics européens** (données de replay FFLogs, décembre 2026), réussis et ratés : 50 Delta dont 38 propres, 39 Sigma dont 20, 21 Omega dont 12. Chaque erreur annoncée correspond à un coup, un malus ou une mort du log. L'import par l'API avec une vraie clé marche aussi.
- **Strat LPDU** : placement tiré de la toolbox LPDU, puis réglé sur les phases réussies de ces pulls. Une fois les positions prises, l'écart médian va de 0,3 à 1,4 y. Exception voulue : la ligne de départ de Delta, avant et pendant l'apparition des poings, suit la toolbox telle quelle (paires intérieures à 4 y de l'axe), alors que ces groupes se tiennent plus écartés (8 à 10 y), soit environ 5 y d'écart médian. Sigma et Omega suivent aussi la toolbox (étapes 25 à 60). Seules les deux places qui prennent les sauts Near sont resserrées d'environ 1 y, sinon le deuxième saut pourrait revenir sur le porteur. En Remote Glitch, les places de tour de la toolbox sont celles des 7 passages réussis, à moins de 1 y. Ligne de Sigma croix, carré, rond, triangle dans 38 cas sur 39. Cible de Beyond Defense écartée vers Final dans 37 cas sur 38, alors que la toolbox la montre côté Beetle quand elle n'a pas le moniteur.
- Tethers de Delta sur FFLogs : la perte du statut n'y est pas, la rupture est lue sur Patch (ses deux origines sont les deux joueurs liés). Un tether explose aussi à la mort d'un des deux joueurs, ce qui n'est qu'une conséquence.
- Marqueurs en jeu : lecture contrôlée sur 12 pulls ACT réels de P3 (huit joueurs marqués à chaque fois).
- **Pas encore contrôlé** : une vraie P5 dans un log ACT, dont l'apparition des poings, la ligne des tours et les marqueurs.
- Le demi-angle de Wave Cannon (22,5°) n'est qu'un dessin, aucun verdict n'en dépend.
- Formes des clones d'Omega : contrôlées sur 88 casts réels de P2 (374 positions de joueurs, 2 mal classées). La place sûre affichée est calculée à partir de ces formes et des cônes.
- Blaster d'Omega : le log ne marque pas la fin d'un lien. Vérifié sur la P1 réelle : prendre les deux derniers porteurs ne donne la bonne paire que dans 88 % des cas. Le verdict part donc des joueurs touchés et ne désigne personne quand c'est ambigu.
- Limites de FFLogs : pas de porteur de poing dans Delta, position des tours de Sigma déduite des joueurs touchés (une tour ratée n'est pas située, mais les joueurs hors des tours réussies sont nommés), moins de positions qu'un log ACT quand le boss est inciblable.
- Tours de Sigma : la correspondance repère au sol → tour suit la macro LPDU. Elle sert à dire qui était attendu, jamais à décider d'une erreur.

### P1 et P4

| Mécanique | FFLogs, propres / ratés ou arrêtés | ACT, propres / ratés ou arrêtés | Écart médian au placement |
|---|---|---|---|
| Program Loop | 25 / 11 | 64 / 24 | 2 y |
| Pantokrator | 9 / 20 | 35 / 32 | 1,5 à 3,7 y |
| Wave Cannon | 23 / 8 | 0 / 4 | 0,5 à 0,9 y |

- Program Loop : le numéro n prend la tour de la série n et le lien deux séries plus loin. Une tour ne compte qu'un joueur, un second occupant n'a rien. Le log ne dit pas à qui un lien est pris : entre deux explosions, le porteur dessiné est déduit (juste dans 98 % des explosions contrôlées), à l'explosion c'est celui que le coup désigne.
- Pantokrator : partage un peu en avance sur le cône, missile en retard. La place du missile varie selon les groupes, elle n'est qu'indicative.
- Wave Cannon : places mesurées depuis le sud, lasers à 116, 90, 67 et 45° de chaque côté, partages à 19°.
- Atomic Ray et la fin de P1 ne sont pas analysés.

### P2 et P3

Contrôlées sur des pulls publics FFLogs, réussis et ratés, et sur des logs ACT réels.

| Mécanique | FFLogs, propres / ratés ou arrêtés | ACT, propres / ratés ou arrêtés | Écart médian au placement LPDU |
|---|---|---|---|
| Party Synergy | 41 / 24 | 19 / 25 | 0,5 à 1,4 y |
| Hello, World | 41 / 18 | 7 / 11 | 0,6 à 1,3 y |
| Moniteurs | 34 / 8 | 3 / 6 | 1,1 à 1,4 y |

- Chaque raté a une cause visible dans le log (coup, malus, debuff expiré ou mort).
- Hello, World : un rot dure 27 s. Pris plus de 4,5 s environ après les tours, il explose après le debuff de la tour suivante et ne le retire plus. C'est la cause de trois wipes ACT et d'un wipe FFLogs.
- Moniteurs : une partie des groupes joue une variante, premier porteur au sud. Le placement affiché ne leur correspond pas, le verdict reste bon.

### P6

168 blocs réels venus de FFLogs. Aucun log ACT réel de P6 n'a été contrôlé.

- Écart médian au placement LPDU : 1,3 y pour Wave Cannon 1, 0,8 y pour la charge, 2 y pour Cosmo Meteor, 2 à 3 y pour Cosmo Arrow 2 (5 groupes propres sur 13 y ont un autre arrangement).
- Pas de placement affiché pour Cosmo Arrow 1, Wave Cannon 2, les flares et Magic Number : la strat n'y fixe pas de place par joueur.
- Destruction des comètes : seulement contrôlée sur un pull simulé, les données FFLogs utilisées ne contiennent pas les dégâts des joueurs.
- Magic Number : le tank qui lance le limit break meurt en général sur le coup, ce n'est pas compté comme une erreur.

## Sources

ID et strat : BossMod (`TOPEnums.cs`, `P5Delta.cs`, `P5Sigma.cs`, `P5Omega.cs`), cactbot (`the_omega_protocol`), guides Icy Veins et Tuufless. Strat LPDU : [toolbox P5](https://ff14.toolboxgaming.space/?id=955389449416761&preview=1), [guide Thaliak](https://thaliak.com/ultimates/top/), [macro des tours de Sigma](https://pastebin.com/BYFnuLd6). Marqueurs en jeu : LogGuide de cactbot. LPDU P2, P3 et P6 : toolbox [Party Synergy](https://ff14.toolboxgaming.space/?id=502396712985961&preview=1), [Hello, World](https://ff14.toolboxgaming.space/?id=702399575985961&preview=1), [moniteurs](https://ff14.toolboxgaming.space/?id=736282987145761&preview=1), [raidplan P6](https://raidplan.io/plan/mh3bX4KJ9d8rT9nk).
