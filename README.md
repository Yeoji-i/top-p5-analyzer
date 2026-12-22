# TOP P5 Analyzer

Analyse et rejoue la P5 de The Omega Protocol (Ultimate) à partir d'un log réseau ACT ou d'un rapport FFLogs. Couvre les trois trios : **Run: Dynamis Delta, Sigma et Omega**. Inspiré du principe d'analyzer.wtfdig.info.

## Utilisation

Ouvrir `index.html` dans Chrome ou Edge, puis « Ouvrir un log ACT » (`%APPDATA%\Advanced Combat Tracker\FFXIVLogs`). Le fichier est lu dans le navigateur, il n'est jamais envoyé. « Suivi en direct » relit la fin du log toutes les 5 s et ouvre le dernier trio terminé. Un pull qui contient plusieurs trios a un onglet pour chacun.

« Importer de FFLogs » prend le lien d'un rapport ou d'un pull (`?fight=12`, `?fight=last`). Au premier import, il faut une clé gratuite : créer un client sur fflogs.com/api/clients, puis copier le Client ID et le Client Secret. Le secret n'est pas enregistré, seul le jeton rendu par FFLogs peut l'être (`localStorage`). Un pull n'est téléchargé qu'à son ouverture. Le rapport doit être public ou « unlisted ».

« Placement LPDU » dessine en pointillés où chacun devrait être. « Marqueurs » affiche les marqueurs en jeu portés par les joueurs (Attack, Bind, Ignore, formes). Ils viennent du log ACT : FFLogs ne les enregistre pas, et un marqueur qu'un plugin n'affiche que localement n'est dans aucun log.

Clavier : espace pour lire ou mettre en pause, flèches pour avancer de 0,25 s (2 s avec Maj).

## Fichiers

- `js/data.js` : ID de casts, statuts, tethers, acteurs, et `TOP.MECHS`, la liste des trios avec leurs étapes.
- `js/parser.js` : découpe le log en pulls, garde les lignes brutes de chaque trio (75 s à partir du cast) et les stacks de Dynamis.
- `js/core.js` : commun aux trios (lecture des lignes, joueurs, Hello, World, verdict).
- `js/delta.js`, `js/sigma.js`, `js/omega.js` : assignations, vérifications, placement de la strat LPDU, dessin et colonnes du tableau. Un nouveau trio = une entrée dans `TOP.MECHS` et un fichier de ce type.
- `js/fflogs.js` : client de l'API v2 de FFLogs, et conversion des événements en lignes ACT pour que l'analyse soit la même.
- `js/replay.js` : dessin. `js/app.js` : interface.
- `js/demo.js` : pulls simulés, produits au format ACT. `tests.html` : à ouvrir pour lancer les tests.

## Ce qui est vérifié, et sur quoi

- Les verdicts reposent sur les faits du log (qui a été touché par quoi), pas sur l'écart au placement LPDU. Le placement n'est qu'un repère visuel.
- Timings et enchaînement calés sur un kill réel vu sur FFLogs (décembre 2026) : tethers +3,1 s, activation +21 s, moniteurs +33,6 s, Hello, World +47,2 s après le cast. Sigma : paires +3,1 s, Wave Cannon +22,4 s, Discharger +30,9 s, tours +34,9 s, Steel ou Blizzard +52 s, Hello, World +59,2 s. Omega : esquives +18,4 s et +22,5 s, Hello, World +35,1 s et +53,2 s, moniteurs +35,7 s, Blaster +51,5 s.
- Lecture des tethers, moniteurs, dégâts et positions contrôlée sur la P3 de logs ACT réels.
- Glitch de Sigma : le verdict suit Vulnerability Up, que le jeu pose tant que l'écart de paire est mauvais. Contrôlé sur 44 Party Synergy (P2) réels : concorde avec 20 à 26 y (Mid) et 34 y ou plus (Remote) dans environ 96 % des relevés.
- **P5 réelle** : les trois trios d'un kill public FFLogs (décembre 2026) ressortent sans erreur, avec les huit joueurs, les paires, les tours, les liens de Blaster et les stacks attendus. Confirmés sur ce kill : bras et Swivel Cannon de Delta, distance d'Omega-F et sens des Rear Lasers de Sigma, cônes, côté des moniteurs et position de Beetle d'Omega. La place sûre calculée est celle où se tient le groupe.
- **50 pulls publics européens** (données de replay FFLogs, décembre 2026), réussis et ratés : 50 Delta dont 38 propres, 39 Sigma dont 20, 21 Omega dont 12. Chaque erreur annoncée correspond à un coup, un malus ou une mort du log. L'import par l'API avec une vraie clé marche aussi.
- **Strat LPDU** : placement tiré de la toolbox LPDU, puis réglé sur les phases réussies de ces pulls. Une fois les positions prises, l'écart médian va de 0,3 à 1,4 y. Ligne de Sigma croix, carré, rond, triangle dans 38 cas sur 39. Cible de Beyond Defense écartée vers Final dans 37 cas sur 38, alors que la toolbox la montre côté Beetle quand elle n'a pas le moniteur.
- Tethers de Delta sur FFLogs : la perte du statut n'y est pas, la rupture est lue sur Patch (ses deux origines sont les deux joueurs liés). Un tether explose aussi à la mort d'un des deux joueurs, ce qui n'est qu'une conséquence.
- Marqueurs en jeu : lecture contrôlée sur 12 pulls ACT réels de P3 (huit joueurs marqués à chaque fois).
- **Pas encore contrôlé** : une vraie P5 dans un log ACT, dont l'apparition des poings, la ligne des tours et les marqueurs.
- Le demi-angle de Wave Cannon (22,5°) n'est qu'un dessin, aucun verdict n'en dépend.
- Formes des clones d'Omega : contrôlées sur 88 casts réels de P2 (374 positions de joueurs, 2 mal classées). La place sûre affichée est calculée à partir de ces formes et des cônes.
- Blaster d'Omega : le log ne marque pas la fin d'un lien. Vérifié sur la P1 réelle : prendre les deux derniers porteurs ne donne la bonne paire que dans 88 % des cas. Le verdict part donc des joueurs touchés et ne désigne personne quand c'est ambigu.
- Limites de FFLogs : pas de porteur de poing dans Delta, position des tours de Sigma déduite des joueurs touchés (une tour ratée n'est pas située, mais les joueurs hors des tours réussies sont nommés), moins de positions qu'un log ACT quand le boss est inciblable.
- Tours de Sigma : la correspondance repère au sol → tour suit la macro LPDU. Elle sert à dire qui était attendu, jamais à décider d'une erreur.

## Sources

ID et strat : BossMod (`TOPEnums.cs`, `P5Delta.cs`, `P5Sigma.cs`, `P5Omega.cs`), cactbot (`the_omega_protocol`), guides Icy Veins et Tuufless. Strat LPDU : [toolbox P5](https://ff14.toolboxgaming.space/?id=955389449416761&preview=1), [guide Thaliak](https://thaliak.com/ultimates/top/), [macro des tours de Sigma](https://pastebin.com/BYFnuLd6). Marqueurs en jeu : LogGuide de cactbot.
