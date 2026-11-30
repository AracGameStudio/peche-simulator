#!/usr/bin/env bash
# Récupère une Pull Request (par exemple une PR ouverte par Claude) pour la tester.
# Usage : ./scripts/tester-pr.sh 8
set -e
cd "$(dirname "$0")/.."

if [ -z "$1" ]; then
	echo "Donne le numéro de la PR, par exemple : ./scripts/tester-pr.sh 8"
	exit 1
fi

if [ -n "$(git status --porcelain)" ]; then
	echo "⚠️  Tu as des modifications pas encore enregistrées :"
	git status --short
	echo "Enregistre-les ou annule-les avant de tester une PR."
	exit 1
fi

echo "📥 Récupération de la PR n°$1..."
git fetch origin "pull/$1/head:pr-$1" --force
git switch "pr-$1"
npm install
echo "✅ Tu es sur la PR n°$1 (branche locale « pr-$1 »)."
echo "   Lance le jeu avec ./scripts/lancer.sh"
echo "   Pour revenir : ./scripts/branche.sh main"
