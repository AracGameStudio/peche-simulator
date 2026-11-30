#!/usr/bin/env bash
# Enregistre tes modifications (commit) et les envoie sur GitHub (push).
# Usage : ./scripts/enregistrer.sh "Ce que j'ai changé"
set -e
cd "$(dirname "$0")/.."

if [ -z "$1" ]; then
	echo "Donne un message qui décrit ta modification, par exemple :"
	echo "  ./scripts/enregistrer.sh \"Le saumon vaut plus cher\""
	exit 1
fi

branche="$(git branch --show-current)"
if [ "$branche" = "main" ]; then
	echo "⚠️  Tu es sur main. Crée d'abord ta propre branche :"
	echo "  git switch -c ma-modif"
	exit 1
fi

git add -A
git commit -m "$1"
git push -u origin "$branche"
echo "✅ Envoyé sur GitHub. Ouvre le dépôt dans ton navigateur pour créer la Pull Request."
