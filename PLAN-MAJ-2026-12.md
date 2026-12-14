# GABC-Tools-Web : audit et plan de mise à jour (décembre 2026)

- **Date** : 12 décembre 2026
- **Commit audité** : `1456094` (branche `main`, arbre propre). Le dernier commit date du 5 décembre 2026.
- **Référence bureau** : `gabc-tools` à `d3e3489`. Il contient les lots d'audit 0 à 5, les modèles d'en-tête (étapes A à E) et les changements de la palette.
- **Méthode** : trois revues parallèles, toutes en lecture seule.
  1. Écart avec le bureau.
  2. Bugs, logique et sécurité.
  3. Interface et mobile.
- **Vérifications par exécution** :
  - Edge headless, 4 pages en 390, 768 et 1440 px, puis l'éditeur avec ses panneaux ouverts.
  - Le nettoyeur JS sur les références `tests/golden/cleaner` du bureau.
  - Les tests XSS et la suppression d'attributs SVG, dans Node.
  - `node tests/smoke.mjs`, qui passe.

Certitude : **C** = confirmé, **P** = probable, **V** = à vérifier. Taille : **S** < ½ j, **M** ≈ 1 à 2 j, **L** > 2 j.

---

## 1. Résumé

**Ce qui fonctionne.**
- Le rendu est protégé contre les appels concurrents : sérialisation, file d'attente et `__renderSeq`.
- Les paroles GABC et les résultats GregoBase sont échappés.
- Une confirmation est demandée avant de quitter avec des modifications non enregistrées (`guardDirty`, `beforeunload`).
- Le serveur local est protégé contre la traversée de chemin.
- La lecture croisée de Typo.json (plat ou groupé) entre le web et le bureau fonctionne.
- Le bug C1 du bureau (règle appliquée aux 2 premières occurrences seulement) n'existe pas côté web.

**Principaux risques.**
1. **Le format d'export par défaut (« Score seul ») perd une partie du dessin** : barres, épisèmes, traits des neumes, petites capitales. C'est le même bug que celui corrigé au lot 5 du bureau, noté « à reporter côté web » dans `CORRECTIONS.md`.
2. **Les paramètres peuvent être perdus ou écrasés** :
   - après un enregistrement, ils reprennent leurs anciennes valeurs ;
   - les modifications passent d'un dossier à l'autre ;
   - le site peut écrire dans un JSON quelconque ;
   - un Typo.json mal formé est remplacé par les valeurs par défaut ;
   - un brouillon peut s'appliquer au fichier d'un autre dossier.
3. **Faille XSS** : un Typo.json piégé exécute du JavaScript, par une valeur de police ou de couleur.
4. **L'éditeur ne s'utilise pas sur mobile** : avec l'aperçu et la palette ouverts, la zone de code fait **0 px** de large en 390 px. S'y ajoutent le zoom automatique d'iOS, `100vh` et des cibles tactiles trop petites.
5. **Le web est en retard sur le bureau** :
   - TexSurge diffère : les dimensions sont rendues environ 15 % trop grandes ;
   - le nettoyeur ne corrige pas E4, l'annulation et la conservation des en-têtes ;
   - les modèles d'en-tête manquent ;
   - les bugs de paramètres E5 et M2 sont toujours présents.

---

## 2. Décisions à prendre avant de coder

| # | Question | Contexte | Recommandation |
|---|---|---|---|
| D1 | Le nettoyeur doit-il ignorer la casse ? | Le web utilise `'gim'` et le bureau est passé à `MULTILINE` seul. Effet : `ALLELUIA` est traité différemment ([cleaner.js:101-105](site/assets/js/cleaner.js#L101-L105)). | Faire comme le bureau (`'gm'`), et vérifier avec les références. |
| D2 | `*(;)` ou `\*(;)` ? | Python écrit `\*` (référence `in--exsultet…:17`) et le JS écrit `*` ([cleaner.js:32](site/assets/js/cleaner.js#L32)). | Trancher en GABC, puis aligner **les deux** dépôts. |
| D3 | Ligatures `ae→æ` / `oe→œ` | Elles s'appliquent partout : « Raphael » devient « Raphæl » et « poeta » devient « pœta » ([cleaner.js:58](site/assets/js/cleaner.js#L58)). | Les rendre facultatives ou les limiter à une liste de mots, **des deux côtés**. |
| D4 | Mise en page mobile de l'éditeur | Un seul point de rupture (900 px), et la classe `.mobile-open` n'est pas utilisée. | Sous 900 px, barre d'onglets Code / Aperçu / Symboles, avec un seul panneau visible à la fois. |
| D5 | Les modèles d'en-tête sur le web | C'est la plus grosse fonction à porter (≈ 620 lignes Python de logique pure). | Porter d'abord le cœur (analyse de l'en-tête + modèle Classique), puis l'interface plus tard. |
| D6 | Mode hors ligne (PWA) | Pratique pour un outil d'écriture, mais ajoute de la maintenance (versions du cache). | À faire en dernier, si c'est souhaité. |

### Décisions prises (13 décembre 2026)

| # | Décision |
|---|---|
| D1 | **Oui** : faire comme le bureau, avec les drapeaux `'gm'` (la casse n'est plus ignorée). |
| D2 | **Garder tel quel** : `\*` en Python et `*` en JS. La différence est voulue, car TeX et JS ne fonctionnent pas de la même façon. Les tests de comparaison en tiennent compte. |
| D3 | **Rendre facultatif** : une option active les ligatures `ae→æ` / `oe→œ`, désactivées par défaut. |
| D4 | **Oui** : vraie mise en page mobile. Contrainte : **tout doit être lisible** sur téléphone, sinon l'outil est inutilisable. |
| D5 | **D'abord le cœur** (analyse de l'en-tête + modèle Classique). L'interface des modèles vient plus tard. |
| D6 | **Plus tard.** |

---

## 3. Plan par lots

Chaque lot fait l'objet d'un commit, ou d'une PR, et se teste séparément. L'ordre suit celui du bureau : d'abord un filet de tests, puis les bugs graves, puis le reste.

### Lot 0 : filet de sécurité (tests et CI), environ 1 j

> **Fait le 13/12/2026** (branche `lot0-tests`). `npm test` lance 52 tests Node et le test de fumée.
> - **Références du nettoyeur** : `tests/golden/cleaner/`.
> - **Comparaison avec le bureau** : `tests/fixtures/desktop-golden/`. Seul alleluia diffère encore, à cause de D1.
> - **11 bugs connus reproduits** (`tests/known-bugs.test.mjs`) : 1.1, 1.3, 2.6 (×2), 2.10 (D1, D3), 2.11, 2.12, 2.13 et 2.14.
> - **CI** : `tests.yml`, appelé par `pages.yml` avant le déploiement, avec Node 24.
> - **Build GregoBase** : garde-fou sur le nombre de chants ; le parseur SQL est sorti dans `tools/gregobase-sql.mjs`. L'index régénéré est identique octet pour octet.

| Tâche | Où | Taille |
|---|---|---|
| Faire tourner les références `tests/golden/cleaner` du bureau sur `cleaner.js`, avec des fixtures copiées dans `tests/fixtures/cleaner/` | `tests/` | S |
| Ajouter des tests unitaires Node pour `flattenParams`/`orderedParams`, `pageTiles` et le parseur CSV/SQL de GregoBase | `tests/` | M |
| Dans `pages.yml` : lancer les tests avant le déploiement, fixer la version de Node, et faire échouer le build si le nombre de chants est anormal (dump vide) | [.github/workflows/pages.yml](.github/workflows/pages.yml), [tools/build-gregobase-site.mjs](tools/build-gregobase-site.mjs) | S |
| Supprimer la variable inutile `garbageOk` de `smoke.mjs` | [tests/smoke.mjs](tests/smoke.mjs) | S |

### Lot 1 : bugs critiques et rattrapage rapide du bureau, environ 1 j

> **Fait le 13/12/2026** (branche `lot0-tests`). Les 6 points sont corrigés.
> - 1.1 et 1.3 sont passés de `known-bugs.test.mjs` à des tests de non-régression dans `preview.test.mjs`.
> - Vérifié dans Edge headless, sans aucune erreur JavaScript :
>   - l'export « Score seul » garde toutes les dimensions des `<rect>` ;
>   - une police ou une couleur piégée ne s'exécute plus ;
>   - les clés `gabc-preview-width` (px) et `gabc-preview-width-mode` sont séparées.
> - 1.4 (paramètres après enregistrement) n'est pas couvert par un test automatique, car il faut le DOM et l'API Fichiers. À vérifier à la main dans Chrome ou Edge.

| # | Tâche | Où | Cert. | Taille |
|---|---|---|---|---|
| 1.1 | **Export « Score seul »** : retirer `width`/`height`/`style` de l'élément racine **seulement**, comme le fait déjà le chemin paginé (voir `buildAutoSvg` au bureau, `preview.html:1121`) | [preview.js:1210](site/assets/js/preview.js#L1210) | C | S |
| 1.2 | **Mettre à jour TexSurge** : copier `gabc-tools/src/gabc_tools/assets/texsurge.min.js`, identique au build `TexSurge/dist` du 6/12 (correctif 33606bf). Le bureau convertit les longueurs TeX avec l'interligne d'exsurge (308 352 sp), le web avec celui de GregorioTeX (267 750 sp) : environ 15 % trop grand | `site/assets/vendor/texsurge.min.js` | C | S |
| 1.3 | **XSS** : n'accepter que des noms de police simples (`/^[\w \-]+$/`) et des couleurs strictes (hex, rgb, noms connus). Remplacer l'`innerHTML` de `e.stack` par `textContent` | [preview.js:72](site/assets/js/preview.js#L72), [preview.js:313-335](site/assets/js/preview.js#L313-L335), [preview.js:1070](site/assets/js/preview.js#L1070) | C | S |
| 1.4 | **Les paramètres reprennent leurs anciennes valeurs après un enregistrement** : faire `Object.assign(state.paramsCache, data)` avant de vider `paramOverrides`, puis relancer l'aperçu | [editor.js:533-556](site/assets/js/editor.js#L533-L556) | C | S |
| 1.5 | **Clé localStorage `gabc-preview-width` utilisée pour deux réglages** : renommer l'une des deux (par exemple `gabc-preview-pane-px`) | [editor.js:238](site/assets/js/editor.js#L238), [editor.js:262](site/assets/js/editor.js#L262), [preview.js:951-958](site/assets/js/preview.js#L951-L958) | C | S |
| 1.6 | **Lien LICENSE cassé** (404 sur Pages) : pointer vers le fichier sur GitHub | [index.html:227](site/index.html#L227) | C | S |

### Lot 2 : intégrité des données (paramètres, brouillons, nettoyeur, encodage), environ 3 j

> **Fait le 13/12/2026** (branche `lot0-tests`). `npm test` lance 80 tests et le test de fumée.
> - Nouveaux modules :
>   - `gabc-header.js` porte `gabc_header.py` et `header_templates.py` : lecture de l'en-tête, modèle Classique, règles. Il sert de socle au lot 6.
>   - `textfile.js` porte `textfile.py`.
> - Le nettoyeur produit maintenant le même fichier complet que le bureau, en-tête compris, pour 5 des 6 fichiers de référence. Seul `kyriale.gabc` diffère, à cause de la correction 2.14 (voir la section 4).
> - 2.4 : les nombres écrits comme chaînes (`"17"`) suivent la convention du schéma du bureau. Ce n'était pas un défaut. Seule la détection des cases à cocher a été corrigée : elle suit maintenant le schéma.
> - « Ouvrir… » sur un fichier hors du dossier courant quitte désormais ce dossier, pour qu'on n'écrive pas les paramètres au mauvais endroit.
> - Vérifié dans Edge headless : l'éditeur se charge sans erreur JavaScript, l'option æ/œ fonctionne et l'annulation laisse le texte inchangé.
> - À vérifier à la main dans Chrome ou Edge, car ces points demandent l'API Fichiers :
>   - enregistrement de Typo.json et copie `.bak` (2.1, 2.2, 2.5) ;
>   - changement de dossier avec des paramètres non enregistrés (2.3) ;
>   - brouillons (2.8, 2.9) ;
>   - réécriture d'un fichier CRLF, avec BOM ou en Windows-1252 (2.15).

**Paramètres / Typo.json**

| # | Tâche | Où | Cert. | Taille |
|---|---|---|---|---|
| 2.1 | **Ne plus écrire dans un `.json` quelconque** : n'écrire que dans un fichier `*Typo*.json`, sinon créer `Typo.json`, comme le bureau (correction M2 de `params.py:271-280`) | [editor.js:458-459](site/assets/js/editor.js#L458-L459), [editor.js:500-503](site/assets/js/editor.js#L500-L503) | C | S |
| 2.2 | **JSON illisible** : refuser d'écrire et afficher un message, au lieu d'écrire `DEFAULT_PARAM` par-dessus. Créer une copie `.bak` en option (correction E5 du bureau) | [editor.js:539-549](site/assets/js/editor.js#L539-L549) | C | S |
| 2.3 | **Remettre l'état à zéro au changement de contexte** : vider `paramOverrides`, `dirHandle` et `dirFiles` dans `loadParams`, à l'import JSON, dans `openFileHandle` et dans `openFileObject`. Demander confirmation si des paramètres modifiés n'ont pas été enregistrés | [editor.js:474](site/assets/js/editor.js#L474), [editor.js:1305](site/assets/js/editor.js#L1305) | C | M |
| 2.4 | **Types** : déduire le type d'un champ du schéma, pas de sa valeur. Corrige les nombres écrits comme chaînes (`"17"`) et les valeurs `0`/`1` transformées en cases à cocher (`min-syllables-lastline`, `dropcap-lines`…) | [editor.js:636](site/assets/js/editor.js#L636) (`isBoolValue`) | C | S |
| 2.5 | **Écrire seulement les clés modifiées** dans un nouveau Typo.json. Sinon les polices web par défaut (EB Garamond…) sont écrites dans le fichier et la compilation PDF du bureau risque d'échouer (fontspec) | [editor.js:548](site/assets/js/editor.js#L548), [params-data.js:52-86](site/assets/js/params-data.js#L52-L86) | V | S |
| 2.6 | **`flattenParams`** : ignorer les clés `_…` (comme `_comment`) et donner la priorité aux clés de premier niveau. Porter la version de `preview.html:81-100` du bureau | [params-data.js:388-412](site/assets/js/params-data.js#L388-L412) | C | S |
| 2.7 | `beforeunload` doit aussi tenir compte des paramètres modifiés et non enregistrés | [editor.js:1789](site/assets/js/editor.js#L1789) | C | S |

**Brouillons**

| # | Tâche | Où | Cert. | Taille |
|---|---|---|---|---|
| 2.8 | **Clé de brouillon = dossier + nom**, et non le nom seul. « Ignorer » supprime le brouillon. Purger les anciens brouillons et signaler une erreur de quota | [editor.js:108](site/assets/js/editor.js#L108), [editor.js:832](site/assets/js/editor.js#L832) | C | S |
| 2.9 | Comparer brouillon et disque après avoir converti `\r\n` en `\n`, pour éviter qu'un fichier CRLF fasse croire à un brouillon | [editor.js:129](site/assets/js/editor.js#L129) | C | S |

**Nettoyeur**

| # | Tâche | Où | Cert. | Taille |
|---|---|---|---|---|
| 2.10 | D1 : passer à `'gm'`. D3 : ajouter une option pour les ligatures (désactivée par défaut), visible dans l'interface et mémorisée. D2 : ne rien changer | [cleaner.js](site/assets/js/cleaner.js) | C | S |
| 2.11 | **E4 `mode-differentia`** : garder la valeur existante et ne la demander que si elle est vide (`_rule_differentia` au bureau) | [cleaner.js:168-179](site/assets/js/cleaner.js#L168-L179) | C | S |
| 2.12 | **Annulation** : `ask()` renvoie `null` et le nettoyage s'arrête sans `setValue` (équivalent de `CleanCancelled` au bureau) | [editor.js:801-810](site/assets/js/editor.js#L801-L810), [editor.js:1221](site/assets/js/editor.js#L1221) | C | S |
| 2.13 | **Conserver les en-têtes inconnus** : `transcriber`, `occasion`, `user-notes`, les commentaires `%` et la 2e annotation. Porter `gabc_header.py` (`parse_header`, `split_gabc`) et le modèle Classique. C'est aussi le socle du lot 6 | [cleaner.js:214-224](site/assets/js/cleaner.js#L214-L224) | C | M |
| 2.14 | Sauts de ligne après `(;)` : ne pas se fier à la première occurrence. Le défaut existe aussi au bureau : corriger les deux | [cleaner.js:230-247](site/assets/js/cleaner.js#L230-L247) | C | S |

**Encodage**

| # | Tâche | Où | Cert. | Taille |
|---|---|---|---|---|
| 2.15 | Porter `core/textfile.py` : `TextDecoder('utf-8', {fatal:true})`, repli `windows-1252` avec avertissement, BOM et CRLF conservés à l'écriture. Environ 8 400 chants GregoBase sont en CRLF | lecture et écriture des fichiers dans `editor.js` | C | S |

### Lot 3 : mobile et interface, environ 3 à 4 j

> **Fait le 13/12/2026** (branche `lot0-tests`). Les 21 points sont traités.
> - Sous 900 px, les onglets Code / Aperçu / Symboles affichent un seul panneau. La palette s'ouvre en tiroir sous l'éditeur, pour garder le texte visible pendant l'insertion. Sous 600 px, le menu « ⋯ » regroupe Dossier, Nettoyer, æ/œ, Style et JSON.
> - Trois choix faits en cours de route :
>   - 3.10 : « Ouvrir… » sur un `.json` demande confirmation avant d'importer les paramètres. Le dialogue JSON a aussi un bouton « Importer un fichier… ».
>   - 3.8 : dans Chrome et Edge, « Enregistrer » sur un fichier hors dossier (nouveau, GregoBase) ouvre maintenant le sélecteur d'enregistrement au lieu de télécharger. Les enregistrements suivants vont dans le même fichier.
>   - 3.5 : sur écran tactile, les pastilles de couleur font aussi 44 px et passent à la ligne sous leur champ.
> - L'accueil reprend la structure demandée en 3.20 : ce que fait le site, l'absence de PDF, un tableau des navigateurs et une capture de l'éditeur (`assets/img/editeur.png`). Le schéma de la chaîne PDF est passé dans la section bureau.
> - Vérifié dans Edge headless, à 390 px (tactile simulé) et à 1440 px, sur les 4 pages, sans erreur JavaScript :
>   - pas de défilement horizontal, un seul `<h1>` par page et un `aria-current` juste ;
>   - aucune cible tactile sous 44 px dans l'éditeur, et pas de police sous 16 px dans les champs ;
>   - Échap ferme la modale et rend le focus au bouton d'origine ;
>   - la poignée de l'aperçu se règle au clavier ;
>   - la recherche GregoBase expose bien le motif combobox.
> - À vérifier à la main :
>   - sur un vrai iPhone et un vrai téléphone Android : le clavier virtuel (`visualViewport`), le zoom au focus et le bouton « Dossier… » masqué ;
>   - dans Firefox : le mode limité, « Télécharger » et le repli `webkitdirectory` avec des sous-dossiers ;
>   - dans Chrome ou Edge : Ctrl+S et Ctrl+O.

**Mise en page (vérifié sur captures)**

| # | Tâche | Où | Cert. | Taille |
|---|---|---|---|---|
| 3.1 | **Panneaux sur mobile (D4)** : remplacer les `style.display` en ligne par des classes. Sous 900 px, une barre d'onglets Code / Aperçu / Symboles affiche un seul panneau à la fois, en utilisant enfin `.mobile-open` | [editor.js:205](site/assets/js/editor.js#L205), [editor.js:1777-1782](site/assets/js/editor.js#L1777-L1782), [style.css:466-475](site/assets/css/style.css#L466-L475) | C | M |
| 3.2 | **Barre d'outils compacte** sous 600 px : menu « ⋯ » pour Nettoyer, Style, JSON et Dossier. Bandeau bêta refermable (mémorisé). Sous-titre de l'en-tête masqué | [editor.html:13-56](site/editor.html#L13-L56), [style.css:156-171](site/assets/css/style.css#L156-L171) | C | M |
| 3.3 | `height: 100dvh` (avec `100vh` en repli), et `visualViewport` pour s'adapter au clavier virtuel | [style.css:131](site/assets/css/style.css#L131) | P | S |
| 3.4 | **Zoom automatique iOS** : sous `@media (pointer: coarse)`, passer `input`, `select`, `textarea` et `.CodeMirror` à 16 px | [style.css:75](site/assets/css/style.css#L75), [style.css:175](site/assets/css/style.css#L175), [style.css:237](site/assets/css/style.css#L237), [style.css:300](site/assets/css/style.css#L300) | C | S |
| 3.5 | **Cibles tactiles** de 44 px minimum : 33 éléments mesurés en dessous (`nav-prev`/`next` 30×26, ✕ 23×23, pastilles 18×18…) | `style.css` | C | S |
| 3.6 | Poignée de redimensionnement : passer aux Pointer Events (`setPointerCapture`, `touch-action: none`) et la rendre accessible au clavier (`role="separator"`) | [editor.js:242](site/assets/js/editor.js#L242) | C | S |
| 3.7 | Résultats GregoBase : largeur `min(92vw, 420px)` sous 600 px. Palette en grille de 44 px en tiroir | [style.css:179](site/assets/css/style.css#L179) | C | S |

**Logique d'interface et retour à l'utilisateur**

| # | Tâche | Où | Cert. | Taille |
|---|---|---|---|---|
| 3.8 | **Navigateurs sans File System Access** (iOS, Firefox, Safari) : masquer « Dossier… » s'il ne fonctionne pas, renommer « Enregistrer » en « Télécharger », et afficher « Mode limité » | [editor.js:1293](site/assets/js/editor.js#L1293), [editor.js:1340-1360](site/assets/js/editor.js#L1340-L1360), [editor.js:1688-1700](site/assets/js/editor.js#L1688-L1700) | C | S |
| 3.9 | Repli fichier : autoriser `.json`, gérer les sous-dossiers de `webkitdirectory`, et appeler `click()` avant tout `await` (sinon le navigateur bloque l'ouverture) | [editor.js:1324-1380](site/assets/js/editor.js#L1324-L1380) | C | S |
| 3.10 | Un seul point d'entrée pour le JSON (pas d'import silencieux par « Ouvrir… »). Afficher le Typo.json actif dans la barre de statut | [editor.js:1293-1315](site/assets/js/editor.js#L1293-L1315) | C | S |
| 3.11 | Désactiver `nav-files` quand aucun dossier n'est ouvert | [editor.js:1433-1439](site/assets/js/editor.js#L1433-L1439) | C | S |
| 3.12 | Raccourcis **Ctrl/Cmd+S** et **Ctrl/Cmd+O** (`extraKeys` de CodeMirror et `keydown` global) | `editor.js` | C | S |
| 3.13 | Messages temporaires (toasts) et `aria-live="polite"` sur `#status-msg`. Ne pas afficher « Enregistré » quand c'est un téléchargement | [style.css:310](site/assets/css/style.css#L310) | C | S |
| 3.14 | État vide : ouvrir l'aperçu par défaut au-delà de 1200 px, avec un exemple et un court message « Ouvrir / Chercher / Taper » | `editor.js` | C | S |
| 3.15 | Mémoriser dans localStorage l'état ouvert/fermé de la palette et de l'aperçu, et le format d'export | `editor.js` | C | S |

**Accessibilité et cohérence**

| # | Tâche | Où | Cert. | Taille |
|---|---|---|---|---|
| 3.16 | Modales : utiliser `<dialog>` avec `showModal()`, pour avoir Échap, le piège de focus et le retour du focus au bouton d'origine. Limiter `pre-wrap` à `#prompt-body` (grands blancs dans l'aide) | [editor.html:107-138](site/editor.html#L107-L138), [style.css:123](site/assets/css/style.css#L123) | C | M |
| 3.17 | `:focus-visible` bien visible. `aria-label` sur ✕, `<`, `>`, les pastilles et la palette. Motif ARIA combobox pour la recherche GregoBase | [style.css:81](site/assets/css/style.css#L81), [editor.html:21-83](site/editor.html#L21-L83) | C | S/M |
| 3.18 | Un vrai `<h1>` sur l'éditeur, l'aide et la FAQ. Contraste de `#chant .hint` (#999 sur blanc, soit 2,8:1). Barres de défilement visibles sous `(hover: none)` | [style.css:18-36](site/assets/css/style.css#L18-L36) | C | S |
| 3.19 | **En-tête commun** aux 4 pages, avec `aria-current`. Navigation de l'accueil visible dès le chargement (aujourd'hui elle n'apparaît qu'après 120 px de défilement) | [index.html:13](site/index.html#L13), [style.css:430](site/assets/css/style.css#L430) | C | M |
| 3.20 | Accueil : présenter d'abord ce que fait le site (pas de PDF côté web), indiquer la compatibilité des navigateurs (`queryLocalFonts` ne marche que sous Chrome/Edge) et ajouter une capture de l'éditeur web | [index.html](site/index.html) | C | S |
| 3.21 | Accents manquants (« Parametres importes », « Enregistrement annule », « Ecraser ») et coquille « a a m » | [editor.js:489](site/assets/js/editor.js#L489), [editor.js:1310](site/assets/js/editor.js#L1310), [editor.js:1644](site/assets/js/editor.js#L1644), [editor.js:1655](site/assets/js/editor.js#L1655), [editor.html:64](site/editor.html#L64) | C | S |

### Lot 4 : export et rendu, environ 3 j

> **Fait le 13/12/2026** (branche `lot0-tests`). `npm test` lance 90 tests et le test de fumée.
> - 4.1 : l'export rend le texte courant hors écran (`exportScore`), même quand l'aperçu est fermé. Chaque hôte a sa propre séquence de rendu : un export n'annule plus l'aperçu, et l'aperçu n'annule plus un export.
> - 4.2 : les formats de page sont composés à la largeur utile (698 px en A4 portrait), ou à la largeur du JSON si elle est plus petite en mode « Fixe ». Les pages sont coupées au milieu de l'espace entre deux systèmes (`pageSlices`) et le score est calé en haut de la page. **À reporter au bureau** (section 4).
> - 4.3 : les polices Google utilisées (sous-ensembles latin et latin-ext) sont intégrées en data URI dans le SVG avant la conversion en PNG/JPEG. Hors ligne, l'export continue avec la police de repli.
> - 4.4 : l'image est réduite automatiquement au-delà de 32 767 px de côté ou de 16,7 Mpx de surface, et le message de fin le signale.
> - 4.5 : le nom des fichiers vient de `name:`, sinon du nom du fichier, plus `-p1`, `-p2`… pour plusieurs pages.
> - Vérifié dans Edge headless, aperçu fermé, sur un Exsultet répété 8 fois, sans erreur JavaScript :
>   - le SVG et le PNG en A4 donnent 2 pages chacun, coupées entre deux portées ;
>   - les paroles sont bien en EB Garamond dans le PNG ;
>   - le PNG et le JPEG en « Score seul » donnent chacun un fichier ;
>   - l'aperçu fonctionne toujours après l'export.

| # | Tâche | Où | Cert. | Taille |
|---|---|---|---|---|
| 4.1 | **L'export doit porter sur le texte courant** : rendu hors écran à partir de `cm.getValue()`. Aujourd'hui, l'export reprend le SVG affiché, qui peut être celui du fichier précédent si l'aperçu est fermé ou pendant les 400 ms d'attente | [editor.js:186](site/assets/js/editor.js#L186), `doExport` | C | M |
| 4.2 | **Pagination A4/Letter** : refaire la mise en page à la largeur utile de la page (698 px en A4 portrait) et couper entre deux systèmes (`score.lines[i].bounds`), pas tous les 1027 px. Le bureau a la même limite : porter la correction là-bas ensuite | [preview.js:1254](site/assets/js/preview.js#L1254) (`pageTiles`) | C | L |
| 4.3 | Polices intégrées (`@font-face` en data URI) dans le SVG exporté en PNG/JPEG, pour que la police par défaut s'applique | [preview.js:1382](site/assets/js/preview.js#L1382) | P | M |
| 4.4 | Limite de taille des canvas : réduire l'échelle automatiquement (32 767 px, 16,7 Mpx sur iOS), ou proposer le format A4 | [preview.js:1376](site/assets/js/preview.js#L1376) | P | S |
| 4.5 | Nom des fichiers exportés : utiliser `currentStem()`, qui existe mais n'est pas appelé, au lieu de « score » | [editor.js:1734-1745](site/assets/js/editor.js#L1734-L1745) | C | S |

### Lot 5 : GregoBase, environ 1,5 j

> **Fait le 13/12/2026** (branche `lot0-tests`). `npm test` lance 97 tests et le test de fumée.
> - 5.1 : au lieu de fflate, une décompression gzip écrite dans `gregobase.js` (~150 lignes, sans dépendance). Elle est testée contre zlib sur tous les niveaux et tous les types de blocs, et sur les vrais shards. Elle ne sert que si `DecompressionStream` manque.
> - 5.2 : une promesse de shard en échec est retirée du cache.
> - 5.3 : seuls les chants qui ont un `.gabc` sont indexés. Le garde-fou compare maintenant les chants écrits au total du dump.
> - 5.4 : les chaînes normalisées sont calculées une fois au chargement de l'index. Une frappe « a » prend maintenant 65 ms, contre 430 ms avant. `gregobase-meta.json` ne sert plus qu'au repli `csv.php` : il ne peut plus écraser les données de l'index statique.
> - 5.5 : la case « Insérer au curseur » se trouve en bas des résultats ; Maj+Entrée et Maj+clic font la même chose. Comme au bureau, seul le corps est inséré si le document a déjà un `%%`.
> - Vérifié dans Edge headless, `DecompressionStream` supprimé, sans erreur JavaScript :
>   - une partition s'ouvre sans passer par le proxy ;
>   - après une première erreur réseau, le shard se recharge ;
>   - l'insertion au curseur laisse un seul `%%` et un seul `name:` ;
>   - Entrée ouvre toujours la partition comme nouveau document.

| # | Tâche | Où | Cert. | Taille |
|---|---|---|---|---|
| 5.1 | Décompression gzip en JavaScript (fflate, ≈ 8 Ko) quand `DecompressionStream` manque, au lieu du proxy `/api/gregobase` qui n'existe pas sur Pages | [gregobase.js](site/assets/js/gregobase.js) | C | S |
| 5.2 | `shardCache` : retirer du cache une promesse rejetée, sinon une seule erreur réseau bloque le shard | [gregobase.js:226](site/assets/js/gregobase.js#L226) | C | S |
| 5.3 | Ne pas indexer les 26 chants sans GABC (`index.push` vient avant la vérification) | [tools/build-gregobase-site.mjs](tools/build-gregobase-site.mjs) | C | S |
| 5.4 | Performances : précalculer les chaînes normalisées (aujourd'hui 430 ms par frappe pour « a »). Ne plus charger `gregobase-meta.json` quand l'index statique est disponible : il est plus ancien et écrase les données | [gregobase.js](site/assets/js/gregobase.js) | C | S |
| 5.5 | *(Optionnel)* « Insérer le corps au curseur », comme au bureau (commit 9f31338) | [editor.js:1580-1596](site/assets/js/editor.js#L1580-L1596) | C | S |

### Lot 6 : modèles d'en-tête (port de la fonction du bureau), environ 4 à 5 j

> **Fait le 14/12/2026** (branche `lot0-tests`). `npm test` lance 109 tests et le test de fumée.
> - 6.1 : le cœur avait été porté au lot 2. S'y ajoutent l'édition ligne à ligne (`withValue`, `withField`, `without`) et l'export JSON des modèles.
> - 6.2 : `saveStore` copie l'ancienne valeur dans `gabc-header-templates.bak` et refuse d'écraser des modèles illisibles sans confirmation. Le JSON d'exemple de `docs/en-tetes.md` se relit à l'identique.
> - 6.3 : `resolveWithForm`, comme au bureau. Un second formulaire n'apparaît que pour les questions qui dépendent d'une réponse. Le site ne nettoie pas un dossier entier d'un coup : le modèle est donc demandé au premier « Nettoyer » dans un dossier, puis gardé pour tous ses fichiers jusqu'au changement de dossier.
> - 6.4 : « Nouveau » et la page vierge partent du modèle par défaut.
> - 6.5 : le panneau En-tête est une fenêtre (« En-tête… »), lisible aussi sur mobile. La fenêtre « Modèles… » reprend l'onglet En-têtes des Paramètres du bureau : liste, champs, office-part, aperçu, import et export. Les champs deviennent des cartes sur petit écran.
> - 6.6 : bouton `<clear>` ajouté.

À commencer après 2.13. Références au bureau : `docs/en-tetes.md`, `core/header_templates.py`, `core/gabc_header.py`, `views/header_form.py` et `views/settings_dialog.py`.

| # | Tâche | Taille |
|---|---|---|
| 6.1 | Porter en JavaScript `header_templates.py` (champs à conserver, demander, forcer ou calculer, variables `{fichier}`, `{date}`, `{annee}`, `{clé}`, au plus 2 annotations) et le choix du modèle (imposé, selon l'`office-part`, sinon par défaut) | M |
| 6.2 | Stocker les modèles dans localStorage (`gabc-header-templates`, même JSON version 1 que le bureau). Import et export d'un fichier pour l'échange avec le bureau | S |
| 6.3 | Formulaire groupé (une modale pour toutes les valeurs manquantes), avec un choix unique par dossier | M |
| 6.4 | « Nouveau » à partir du modèle par défaut, à la place de `NEW_GABC_TEMPLATE` qui est figé ([editor.js:15](site/assets/js/editor.js#L15)) | S |
| 6.5 | Panneau En-tête dans l'éditeur, et page de réglages des modèles | L |
| 6.6 | Bouton `<clear>` dans la palette, après `<v>` (commit d3e3489) ([palette-data.js:117-128](site/assets/js/palette-data.js#L117-L128)) | S |

### Lot 7 : finitions, serveur, documentation, environ 1,5 j

> **Fait le 14/12/2026** (branche `lot0-tests`), sauf 7.5. `npm test` lance 116 tests et le test de fumée.
> - 7.1 : `server.mjs` écoute sur `127.0.0.1` (variable `HOST` pour changer), abandonne GregoBase après 20 s, réécrit les `Location` de GregoBase vers le proxy, n'envoie plus `Access-Control-Allow-Origin: *` et sert `404.html`.
> - 7.2 : branche « format fixe » de `buildPageSvg` retirée (les formats de page passent par `buildPagedSvgs`). `rasterize`, `state.paramsLoaded` et `dirFilesJson` n'existaient déjà plus. Les trois copies des règles d'icône sont remplacées par `GABCPalette.iconJob`.
> - 7.3 : lookbehind remplacé par un groupe capturé. Un test compare la coloration des barres à l'ancienne expression sur toutes les partitions d'exemple.
> - 7.4 : `meta description` sur l'éditeur, Open Graph, `theme-color`, favicon PNG et `apple-touch-icon` (180 px, sans transparence) sur toutes les pages, page `404.html` (liens corrects à toute profondeur sur GitHub Pages).
> - 7.5 : reporté (décision D6).
> - 7.6 : README corrigé (sécurité, serveur, taille des shards, modules). Le dossier `screenshots/` inutilisé est supprimé. `gregobase-meta.json` reste versionné : il sert au repli `csv.php` du serveur local.

| # | Tâche | Où | Taille |
|---|---|---|---|
| 7.1 | `server.mjs` : écouter sur `127.0.0.1` seulement (aujourd'hui toutes les interfaces, avec un proxy en `ACAO: *`), ajouter un délai d'expiration vers l'amont et relayer l'en-tête `Location` | [server.mjs](server.mjs) | S |
| 7.2 | Supprimer le code mort : `buildPageSvg` en format fixe, `rasterize` avec `fmt.w`, `state.paramsLoaded`, `dirFilesJson`. Regrouper les trois copies de `helpJobFor`/`iconJobFor` (`editor.js` et `aide.html`) | `editor.js`, `preview.js`, `aide.html` | S |
| 7.3 | `gabc-mode.js:67` : supprimer le lookbehind, qui casse la coloration sous Safari < 16.4 | [gabc-mode.js:67](site/assets/js/gabc-mode.js#L67) | S |
| 7.4 | SEO et partage : `meta description` sur toutes les pages, Open Graph, `theme-color`, favicon PNG et `apple-touch-icon`, page `404.html` | `site/*.html` | S |
| 7.5 | *(Selon D6)* PWA : manifest et service worker qui met en cache l'interface (TexSurge, CodeMirror, index GregoBase) | `site/` | M |
| 7.6 | README : corriger la section Sécurité (`innerHTML` et écoute réseau), la taille des shards (≈ 5,2 Mo), les captures non utilisées (`screenshots/`, 245 Ko) et le `gregobase-meta.json` versionné en double | [README.md](README.md) | S |

### Après le lot 7 : simplification et retouches visuelles

> **Fait le 14/12/2026**, à la demande de l'utilisateur, avant la mise en ligne.
> - La gestion par dossier est retirée : plus de bouton « Dossier… », plus de navigation `<` liste `>`, plus de `Typo.json` lu ou écrit à côté des partitions. Elle reste une fonction du bureau. Cela remplace 2.3, 2.8 (clé de brouillon : le nom seul), 3.9 et 3.11 pour la partie dossier, ainsi que le « choix unique par dossier » de 6.3.
> - Les réglages de l'aperçu sont mémorisés dans le navigateur (`gabc-preview-params`) dès qu'on les change. « JSON… » permet de les éditer, d'importer un `Typo.json`, de l'exporter ou de revenir aux valeurs par défaut.
> - « Nettoyer » utilise le modèle choisi dans « En-tête… » (automatique par défaut).
> - L'option des ligatures æ/œ passe dans le panneau Paramètres (rubrique « Nettoyage »). C'est un réglage du navigateur, pas enregistré dans `Typo.json`.
> - Les barres de division restent noires par défaut : `linecolor` ne colore plus que les portées et les lignes de neumes, et `divider-color` reste le seul réglage qui colore les barres.
> - Les liserés de couleur sont remplacés : messages teintés avec ✓ ou ⚠, encadré « Ce que le site ne fait pas » teinté, lien de page actif sur fond seul, tiroir de palette avec une ombre, boutons enfoncés (Aperçu, Symboles, Paramètres) en teinte discrète.

---

## 4. Points à reporter ensuite au bureau

L'audit web a trouvé des défauts qui existent aussi dans `gabc-tools` :
- les sauts de ligne après `(;)` décidés d'après la première occurrence (2.14). Corrigé côté web. Au bureau, `kyriale.gabc` garde en plus une ligne vide après le dernier `(::)` ;
- la pagination d'export qui coupe une portée (4.2). Corrigé côté web : composition à la largeur utile, puis coupure entre deux systèmes (`pageSlices` dans `preview.js`) ;
- les décisions D2 (`\*`) et D3 (ligatures), à appliquer pareil des deux côtés ;
- `tools/build-gregobase-meta.mjs`, qui n'existe que côté web.
- la palette (14/12/2026, côté web) : nouvelle section « Espacement » où les boutons `f g`, `f/g` et `f//g` insèrent seulement le séparateur au curseur, quelles que soient les notes (au lieu des groupes figés `f gh`, `f/gh`, `f//gh` nommés « liaison »). Les noms de la section Groupement sont aussi précisés, et l'icône du punctum mora n'est plus étirée.

## 5. Estimation globale

| Lot | Durée | Gain principal |
|---|---|---|
| 0 Tests et CI | ~1 j | Éviter les régressions |
| 1 Critiques | ~1 j | Exports corrects, XSS fermée, rendu identique au bureau |
| 2 Intégrité | ~3 j | Plus de perte de paramètres ni de partitions |
| 3 Mobile et interface | ~3-4 j | Éditeur utilisable sur téléphone et tablette |
| 4 Export | ~3 j | Pages A4 propres, polices fidèles |
| 5 GregoBase | ~1,5 j | Fiable sur tous les navigateurs, recherche fluide |
| 6 Modèles d'en-tête | ~4-5 j | Même fonctionnalité qu'au bureau |
| 7 Finitions | ~1,5 j | Sécurité locale, SEO, hors ligne |

**Total : environ 18 à 20 jours.** Les lots 0 et 1 (≈ 2 j) corrigent déjà les défauts les plus visibles.

## Annexes

Les éléments de vérification sont dans le dossier temporaire de session : `C:\Users\msergent\AppData\Local\Temp\claude\s\824485832895\scratchpad\`.
- Captures d'écran : sous-dossier `shots\`. Les plus utiles sont `editor-390-panels.png`, `editor-768-panels.png`, `editor-390-help.png` et `index-390.png`.
- Scripts de reproduction : `cmp.js` (nettoyeur JS comparé aux références du bureau), `xss2.cjs`, `strip2.cjs` (export « Score seul »), `perf.cjs` et `clean.cjs`.
