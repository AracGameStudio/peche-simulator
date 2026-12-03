/**
 * Réglages de test du Labo. Ils vivent en mémoire seulement : jamais
 * sauvegardés, ils retombent à zéro au rechargement de la page. Ils restent
 * actifs quand on revient au jeu par le lien « Retour au jeu » du Labo.
 */
class LaboSettings {
	/** Toutes les prises sont runiques (pour vérifier l'effet sans attendre 1/256). */
	forceRunic = $state(false);
	/** Le carnet montre tous les poissons (et leur version runique) comme s'ils étaient pêchés. Affichage seulement. */
	revealBook = $state(false);
}

export const labo = new LaboSettings();
