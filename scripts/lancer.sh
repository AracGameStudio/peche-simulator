#!/usr/bin/env bash
# Installe les dépendances si besoin et lance le jeu sur http://localhost:5173
# Usage : ./scripts/lancer.sh   (Ctrl+C pour arrêter)
set -e
cd "$(dirname "$0")/.."

if [ ! -d node_modules ]; then
	echo "📦 Première installation des dépendances (une minute environ)..."
	npm install
fi
echo "🎣 Le jeu va s'ouvrir sur http://localhost:5173 (Ctrl+C pour arrêter)"
npm run dev -- --open
