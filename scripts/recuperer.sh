#!/usr/bin/env bash
# Récupère les dernières modifications de la branche où tu es (ou de main).
# Usage : ./scripts/recuperer.sh
set -e
cd "$(dirname "$0")/.."

if [ -n "$(git status --porcelain)" ]; then
	echo "⚠️  Tu as des modifications pas encore enregistrées (commit) :"
	git status --short
	echo "Enregistre-les (./scripts/enregistrer.sh \"message\") ou annule-les avant de récupérer."
	exit 1
fi

branche="$(git branch --show-current)"
echo "📥 Récupération des modifications de « $branche »..."
git pull
echo "📦 Mise à jour des dépendances..."
npm install
echo "✅ C'est à jour. Lance le jeu avec ./scripts/lancer.sh"
