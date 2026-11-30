import type { Rarity } from './data';

/** Petites phrases du pingouin quand il brandit sa prise. */
const LINES: Record<Rarity, string[]> = {
	commun: [
		'Pas mal pour commencer !',
		'Il a l’air aussi surpris que moi.',
		'Un de plus pour le seau !',
		'Ça frétille, ça frétille !'
	],
	'peu-commun': [
		'Oh, joli reflet !',
		'Celui-là a du caractère.',
		'Mes palmes ont senti la différence.'
	],
	rare: [
		'Waouh ! On va en parler au port.',
		'Je le savais, ce coin est bon !',
		'Quelle prise ! Mon ciré en tremble.'
	],
	epique: [
		'IN-CROY-ABLE ! Mes palmes tremblent !',
		'Une prise pareille, ça s’encadre.',
		'Le bateau entier va être jaloux !'
	],
	legendaire: [
		'LÉGENDAIRE ! Personne ne va me croire…',
		'C’est le poisson de toute une vie !',
		'Les anciens du port en parlaient… il existe !'
	]
};

export function captionFor(rarity: Rarity, seed: number): string {
	const lines = LINES[rarity];
	return lines[Math.abs(Math.floor(seed)) % lines.length];
}
