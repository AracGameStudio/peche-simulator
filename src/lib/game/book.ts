/**
 * Ce que le carnet montre d'une espèce. Le Labo peut tout dévoiler pour
 * observer les poissons sans les avoir pêchés : c'est un simple affichage,
 * la sauvegarde (prises, records, runiques) ne change pas.
 */
export interface BookEntry {
	/** Nom et modèle 3D visibles (sinon : silhouette et « ??? »). */
	visible: boolean;
	/** On peut voir la version runique dans la fiche. */
	runicVisible: boolean;
	/** Espèce montrée seulement grâce au mode Labo (pas encore pêchée). */
	revealedByLabo: boolean;
}

export function bookEntry(
	id: string,
	journal: Record<string, number>,
	runics: Record<string, number>,
	revealAll = false
): BookEntry {
	const caught = (journal[id] ?? 0) > 0;
	return {
		visible: caught || revealAll,
		runicVisible: (runics[id] ?? 0) > 0 || revealAll,
		revealedByLabo: revealAll && !caught
	};
}
