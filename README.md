# Catalogue FR — Horreur à Arkham (JCE)

Site statique (HTML/CSS/JS pur, aucun build) qui présente **toutes les cartes françaises** d'Horreur à Arkham JCE :

- classées par **boîte / cycle**, par **classe** (Gardien, Chercheur, Truand, Mystique, Survivant, Neutre, Mythe) et par **type** (Investigateur, Soutien, Événement, Compétence, Traîtrise, Ennemi, Lieu, Acte, Agenda…) ;
- **recto / verso** affiché pour chaque carte double face (investigateurs, actes/agendas et cartes liées) ;
- **nombre d'exemplaires de chaque carte dans l'édition vendue** (badge ×N sur chaque carte + total par boîte) ;
- recherche (nom FR ou EN, texte, traits, code), filtres (classe, type, coût, niveau XP, joueur vs rencontre, possédées, recto-verso), tris ;
- **suivi de collection** local (étoile ★, stocké dans `localStorage`) ;
- **export imprimable** de la sélection courante : liste *texte* (sans images de cartes) via le bouton « Exporter la sélection en PDF » puis « Enregistrer en PDF » du navigateur.

## Lancement

```
cd horreur-arkham-catalogue
python3 -m http.server 8000
```
puis ouvrir <http://127.0.0.1:8000>.

Une connexion Internet est nécessaire : les données (textes FR) sont servies en direct par l'API publique d'ArkhamDB sur l'hôte français `https://fr.arkhamdb.com/api/public/...` (CORS ouvert). Les **images des cartes en français** sont servies par le CDN du projet ArkhamHorror : `https://assets.arkhamhorror.app/img/arkham/fr/cards/<code>.avif` (ArkhamDB ne propose que des visuels anglais, même sur `fr.arkhamdb.com`) ; en cas d'indisponibilité, l'image anglaise d'ArkhamDB est utilisée en repli. Recharger la page suffit à mettre à jour (aucun cache embarqué).

## Source des données et droits

Textes et images © Fantasy Flight Games, servis par [ArkhamDB](https://fr.arkhamdb.com) (fr.arkhamdb.com), base de données communautaire autorisée pour les outils de fans. Site de fan non commercial, non affilié à FFG/Asmodee.

**Note importante** : ce site ne génère volontairement **aucune planche PDF prête à découper** des cartes d'une boîte — imprimer les cartes du jeu constituerait une reproduction non autorisée du contenu protégé (contrefaçon). À la place, le bouton d'export produit une liste texte de la sélection / de la collection, et chaque carte pointe vers sa page officielle sur fr.arkhamdb.com. Pour jouer, achetez les boîtes officielles (Asmodee / boutiques spécialisées).

## Fichiers

- `index.html` — structure de la page
- `styles.css` — thème sombre + styles d'impression
- `app.js` — logique (chargement API, filtres, groupes, fiche carte recto/verso, collection, export)
- `test/smoke.cjs` — test rapide des fonctions pures : `node test/smoke.cjs`
