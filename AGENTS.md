# top-analyzer

Page statique sans dépendance ni build, qui doit continuer à s'ouvrir en `file://` : scripts classiques, pas de modules ES. `fetch` ne sert qu'à l'API FFLogs, dans `js/fflogs.js`. Le README décrit l'architecture.

- Interface en français, noms officiels des mécaniques en anglais.
- Les logs contiennent les noms d'autres joueurs : ne jamais les envoyer, les copier dans le projet ou les citer dans la doc.
- Aucun suivi ni classement des erreurs par joueur ou par job dans le dépôt ni sur le site. `local/` est ignoré par git : ne jamais le publier.
- La clé FFLogs est celle de l'utilisateur : ne jamais l'écrire dans le projet, ni enregistrer le Client Secret.
- Un verdict se fonde sur un fait du log. Le placement d'une strat ne doit jamais produire d'erreur à lui seul.
- Après toute modification d'un fichier de `js/`, sauf `app.js` et `replay.js`, ouvrir `tests.html`.
- Avant chaque publication, augmenter le numéro `?v=` des scripts et du style dans `index.html` et `tests.html` : sinon un navigateur peut mélanger deux versions en cache.
