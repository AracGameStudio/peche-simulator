#!/usr/bin/env bash
# Change de branche. Sans argument, affiche la liste des branches.
# Usage : ./scripts/branche.sh            (liste)
#         ./scripts/branche.sh main       (revenir sur main)
#         ./scripts/branche.sh carnet     (aller sur la branche « carnet »)
set -e
cd "$(dirname "$0")/.."

git fetch --prune origin

if [ -z "$1" ]; then
	echo "Tu es sur : $(git branch --show-current)"
	echo
	echo "Branches disponibles sur GitHub :"
	git branch -r | grep -v HEAD | sed 's|origin/|  |'
	echo
	echo "Pour changer : ./scripts/branche.sh NOM"
	exit 0
fi

if [ -n "$(git status --porcelain)" ]; then
	echo "⚠️  Tu as des modifications pas encore enregistrées :"
	git status --short
	echo "Enregistre-les (./scripts/enregistrer.sh \"message\") ou annule-les avant de changer de branche."
	exit 1
fi

git switch "$1"
git pull
npm install
echo "✅ Tu es maintenant sur « $1 ». Lance le jeu avec ./scripts/lancer.sh"
