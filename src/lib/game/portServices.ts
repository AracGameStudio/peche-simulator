/**
 * Ce qu'on peut faire dans un port. Tout cela n'est accessible qu'amarré au
 * ponton (Game.port n'existe qu'à ce moment-là) : le menu du port affiche un
 * onglet par service.
 *
 * Pour ajouter une fonctionnalité de port (boutique, poissonnerie, chantier
 * naval...) : ajouter un service ici, puis sa section dans PortMenu.svelte.
 */
export interface PortService {
	id: 'voyage';
	icon: string;
	label: string;
	description: string;
}

export const PORT_SERVICES: PortService[] = [
	{ id: 'voyage', icon: '🧭', label: 'Voyager', description: "Partir vers le port d'une autre zone débloquée. On y arrive amarré, et le bateau devient celui de la zone." }
];
