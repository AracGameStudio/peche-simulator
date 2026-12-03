# Guide du grand débutant : de zéro au jeu dans ton navigateur

Ce guide t'emmène pas à pas, sous **Windows**, de la création d'un compte GitHub jusqu'au jeu qui tourne dans ton navigateur. Tu n'as besoin d'aucune connaissance en programmation. Compte environ 30 minutes la première fois.

Si tu es sur Mac, tout marche pareil : remplace « Git Bash » par l'application **Terminal**, et installe Git et Node.js depuis les mêmes sites.

## Sommaire

1. [Le vocabulaire en 2 minutes](#1-le-vocabulaire-en-2-minutes)
2. [Créer ton compte GitHub](#2-créer-ton-compte-github)
3. [Avoir ta copie du dépôt](#3-avoir-ta-copie-du-dépôt)
4. [Installer Git (et Git Bash)](#4-installer-git-et-git-bash)
5. [Installer Node.js](#5-installer-nodejs)
6. [Télécharger le projet sur ton ordinateur](#6-télécharger-le-projet-sur-ton-ordinateur)
7. [Lancer le jeu et le tester](#7-lancer-le-jeu-et-le-tester)
8. [Le quotidien : les scripts du projet](#8-le-quotidien--les-scripts-du-projet)
9. [Travailler avec Claude](#9-travailler-avec-claude)
10. [En cas de problème](#10-en-cas-de-problème)

---

## 1. Le vocabulaire en 2 minutes

- **Git** : un logiciel qui garde l'historique de toutes les modifications d'un projet. On peut revenir en arrière à tout moment.
- **GitHub** : un site qui héberge des projets Git en ligne, pour les partager et travailler à plusieurs.
- **Dépôt** (ou *repository*, *repo*) : un projet sur GitHub. Le nôtre est `peche-simulator`.
- **Cloner** : télécharger un dépôt sur ton ordinateur.
- **Commit** : un « point de sauvegarde » de tes modifications, avec un message qui dit ce que tu as changé.
- **Push** : envoyer tes commits sur GitHub. **Pull** : récupérer ceux des autres.
- **Branche** : une version parallèle du projet pour essayer une modification sans casser la version principale, qui s'appelle `main`.
- **Pull Request** (PR) : une demande pour intégrer une branche dans `main`. On la relit, on la teste, puis on la **fusionne** (*merge*).
- **Terminal** : une fenêtre où on tape des commandes. Sous Windows, on utilisera **Git Bash**.
- **Node.js** et **npm** : ce qui permet d'installer les outils du jeu et de le lancer.

## 2. Créer ton compte GitHub

1. Va sur https://github.com/signup
2. Entre ton adresse e-mail, choisis un mot de passe et un nom d'utilisateur (par exemple `MonPseudo`). Ce nom sera visible publiquement.
3. Résous la petite vérification, puis entre le code reçu par e-mail.
4. Quand GitHub te pose des questions sur ton usage, tu peux cliquer sur « Skip personalization ».
5. Conseillé : active la double authentification (photo de profil en haut à droite, **Settings**, **Password and authentication**).

## 3. Avoir ta copie du dépôt

Il y a deux façons, choisis-en une.

**Option A : être invité comme collaborateur (le plus simple).**
Le propriétaire du dépôt (AtaRox30) t'invite : sur la page du dépôt, **Settings**, **Collaborators**, **Add people**, puis ton nom d'utilisateur. Tu reçois un e-mail, tu cliques sur **Accept invitation**. Tu travailles alors directement sur https://github.com/AtaRox30/peche-simulator

**Option B : faire ta propre copie (un « fork »).**
1. Ouvre https://github.com/AtaRox30/peche-simulator (connecté à ton compte).
2. Clique sur **Fork** en haut à droite, puis **Create fork**.
3. Tu as maintenant `https://github.com/MonPseudo/peche-simulator`, rien qu'à toi. Dans la suite du guide, utilise cette adresse.

> Si le dépôt est privé, seule l'option A marche : demande l'invitation.

**Partir d'un dépôt vide à toi** (pour un autre projet plus tard) : bouton **+** en haut à droite de GitHub, **New repository**, donne un nom, coche **Add a README file**, puis **Create repository**. Le reste du guide s'applique pareil.

## 4. Installer Git (et Git Bash)

1. Va sur https://git-scm.com/downloads/win et télécharge **Git for Windows** (« Click here to download »).
2. Lance l'installateur. **Garde tous les choix par défaut** en cliquant sur **Next**, sauf un :
   - à l'écran « Choosing the default editor used by Git », choisis **Use Notepad as Git's default editor** (plus simple que l'éditeur proposé).
3. Termine avec **Install** puis **Finish**.
4. Ouvre le menu Démarrer et lance **Git Bash**. Une fenêtre noire s'ouvre : c'est ton terminal.
5. Présente-toi à Git (une seule fois). Tape ces deux lignes, chacune suivie d'Entrée, avec tes informations :

```bash
git config --global user.name "MonPseudo"
git config --global user.email "mon-adresse@exemple.com"
```

Utilise la même adresse e-mail que sur GitHub.

> Astuce Git Bash : pour **coller**, fais clic droit puis **Paste**, ou `Shift + Inser`. `Ctrl + V` ne marche pas toujours. Pour **copier**, sélectionne simplement le texte.

## 5. Installer Node.js

1. Va sur https://nodejs.org et télécharge la version **LTS** (le gros bouton, version 22 ou plus récente).
2. Lance l'installateur et garde les choix par défaut. Tu peux laisser décochée la case « Tools for Native Modules ».
3. **Ferme Git Bash et rouvre-le** (sinon il ne connaît pas encore Node).
4. Vérifie l'installation :

```bash
node --version
npm --version
```

Tu dois voir deux numéros de version, par exemple `v22.12.0` et `10.9.0`. Si tu vois « command not found », redémarre ton ordinateur et réessaie.

## 6. Télécharger le projet sur ton ordinateur

Dans Git Bash :

```bash
cd ~/Documents
git clone https://github.com/AtaRox30/peche-simulator.git
cd peche-simulator
```

- `cd` veut dire « aller dans le dossier ». `~/Documents` est ton dossier Documents.
- Si tu as fait un fork (option B), remplace `AtaRox30` par ton nom d'utilisateur.
- La première fois, une fenêtre GitHub peut s'ouvrir pour te connecter : clique sur **Sign in with your browser** et autorise.

Le projet est maintenant dans `Documents\peche-simulator`. Tu peux l'ouvrir dans l'Explorateur Windows.

> À chaque fois que tu rouvres Git Bash, retourne dans le projet avec `cd ~/Documents/peche-simulator`.

## 7. Lancer le jeu et le tester

Dans Git Bash, dans le dossier du projet :

```bash
./scripts/lancer.sh
```

La première fois, le script installe les outils du jeu (`npm install`), ce qui prend une minute environ. Ensuite ton navigateur s'ouvre sur **http://localhost:5173** avec le jeu. S'il ne s'ouvre pas, copie cette adresse dans Chrome, Edge ou Firefox.

Pour tester :

- Clique sur **Jouer**.
- Déplace le pingouin avec **ZQSD**, **WASD** ou les **flèches**, jusqu'au bord du bateau.
- Clique sur **Pêcher** (ou E, ou Espace). Les dés roulent au-dessus de sa tête, puis le poisson sort de l'eau.
- Ouvre le **carnet des poissons** avec 📖 ou la touche C.
- Amarré au ponton de départ, appuie sur **T** pour descendre à terre et aller à pied à la **ville des castors**. Devant une porte, **E** pour entrer : on y achète bateaux, dés, cannes et appâts, et on donne ses poissons à l'aquarium.
- Ouvre l'**inventaire** avec 🎒 ou la touche I : vends tes poissons (il faut de la place pour pêcher), change de canne, d'appât, de dés et d'habits.
- Achète une **boussole** au Labo : elle montre les bancs de poissons, où ton poisson préféré mord plus souvent.
- Le lien **Labo (boutique)** en bas permet d'acheter des améliorations.
- La partie est sauvegardée dans ton navigateur.

Tant que le jeu tourne, **laisse Git Bash ouvert**. Si tu modifies un fichier, le jeu se met à jour tout seul dans le navigateur. Pour arrêter le jeu, clique dans Git Bash et fais **Ctrl + C**.

Pour vérifier que rien n'est cassé (ouvre un deuxième Git Bash, ou arrête le jeu d'abord) :

```bash
npm test
npm run check
```

`npm test` doit afficher tous les tests en vert (« passed »), et `npm run check` doit finir par « 0 ERRORS ».

## 8. Le quotidien : les scripts du projet

Le dossier `scripts/` contient des raccourcis pour ne pas avoir à retenir les commandes Git. Lance-les depuis Git Bash, dans le dossier du projet.

| Je veux... | Commande |
|---|---|
| Lancer le jeu | `./scripts/lancer.sh` |
| Récupérer les dernières modifications | `./scripts/recuperer.sh` |
| Voir les branches | `./scripts/branche.sh` |
| Aller sur une branche (par exemple `main`) | `./scripts/branche.sh main` |
| Tester une Pull Request (par exemple la n°8) | `./scripts/tester-pr.sh 8` |
| Enregistrer et envoyer mes modifications | `./scripts/enregistrer.sh "Ce que j'ai changé"` |

### Tester une PR, la méthode complète

1. Sur GitHub, onglet **Pull requests**, repère le numéro de la PR (par exemple « #8 »).
2. Dans Git Bash : `./scripts/tester-pr.sh 8`
3. Lance le jeu : `./scripts/lancer.sh` et teste dans le navigateur.
4. Si c'est bon, sur la page de la PR sur GitHub, clique sur **Merge pull request** puis **Confirm merge**.
5. Reviens sur la version principale à jour : `./scripts/branche.sh main`

### Faire ta propre modification

1. Pars de `main` à jour : `./scripts/branche.sh main`
2. Crée ta branche : `git switch -c ma-modif` (remplace `ma-modif` par un nom court, sans espace ni accent).
3. Modifie les fichiers. Par exemple, les prix et les chiffres du jeu sont dans `src/lib/game/data.ts`. Un bon éditeur gratuit est **Visual Studio Code** (https://code.visualstudio.com) : **Fichier**, **Ouvrir le dossier**, puis `Documents\peche-simulator`.
4. Teste avec `./scripts/lancer.sh`.
5. Envoie : `./scripts/enregistrer.sh "Le saumon vaut plus cher"`
6. Sur la page du dépôt GitHub, un bandeau jaune propose **Compare & pull request** : clique, puis **Create pull request**.

### Les commandes Git utiles, si tu es curieux

```bash
git status            # qu'est-ce que j'ai modifié ?
git log --oneline     # l'historique des commits
git switch main       # aller sur la branche main
git pull              # récupérer les modifications
git restore .         # ⚠️ annuler toutes mes modifications pas encore enregistrées
```

## 9. Travailler avec Claude

Le fichier [`CLAUDE.md`](../CLAUDE.md), à la racine du projet, contient tout le contexte du jeu : l'idée, les règles, les choix déjà faits et la prochaine étape. Claude le lit automatiquement, donc il sait où on en est.

Pour faire travailler Claude sur le projet depuis ton compte :

1. Va sur https://claude.ai/code et connecte-toi.
2. Connecte ton compte GitHub quand c'est demandé, et autorise l'accès au dépôt `peche-simulator` (le tien si tu as fait un fork, ou celui d'AtaRox30 si tu es collaborateur).
3. Choisis le dépôt et décris ce que tu veux en français, par exemple : « Ajoute une boutique dans le jeu, sur le bateau. »
4. Claude crée une branche et ouvre une **Pull Request**. Teste-la avec `./scripts/tester-pr.sh NUMÉRO`, puis fusionne-la sur GitHub si elle te plaît.

Conseil : demande une seule chose à la fois, et teste chaque PR dans le navigateur avant de la fusionner.

## 10. En cas de problème

| Message ou souci | Solution |
|---|---|
| `node: command not found` ou `npm: command not found` | Ferme et rouvre Git Bash. Sinon redémarre l'ordinateur. Sinon réinstalle Node.js (étape 5). |
| `bash: ./scripts/lancer.sh: No such file or directory` | Tu n'es pas dans le dossier du projet : `cd ~/Documents/peche-simulator` |
| `Permission denied` en lançant un script | Lance-le avec `bash scripts/lancer.sh` |
| `Tu as des modifications pas encore enregistrées` | Enregistre-les (`./scripts/enregistrer.sh "message"`) ou annule-les (`git restore .`). |
| `Port 5173 is in use` | Le jeu tourne déjà dans une autre fenêtre Git Bash. Ferme-la ou utilise l'adresse affichée. |
| `Authentication failed` au push | Reconnecte-toi : une fenêtre GitHub doit s'ouvrir. Vérifie aussi que tu as bien accepté l'invitation (étape 3). |
| `CONFLICT` lors d'un pull | Deux personnes ont modifié la même ligne. Ne panique pas : demande de l'aide à Claude ou à AtaRox en copiant le message. |
| Le jeu est une page blanche | Regarde le message dans Git Bash. Fais `npm install` puis relance. |
| Je veux recommencer une partie de zéro | Dans le jeu, bouton **Nouvelle partie**. |

Quand tu bloques, copie le message d'erreur complet de Git Bash et colle-le à Claude : c'est souvent la façon la plus rapide de comprendre.
