/**
 * Mensurations : taille et poids de référence de chaque espèce (adulte
 * typique), tirage d'une taille et d'un poids réalistes à chaque prise,
 * sexe du poisson, et détection des records personnels.
 */

/** [longueur en cm, poids en kg] d'un adulte typique. */
export const REFERENCE: Record<string, [number, number]> = {
	// Rivière
	Goujon: [12, 0.03], Vairon: [8, 0.01], Ablette: [15, 0.03], Chevesne: [40, 1], Gardon: [25, 0.25],
	'Loche franche': [10, 0.01], Hotu: [35, 0.5], Vandoise: [25, 0.2], Chabot: [12, 0.03], Barbeau: [50, 1.5],
	'Perche soleil': [15, 0.1], 'Truite fario': [35, 0.6], 'Truite arc-en-ciel': [40, 0.9], 'Ombre commun': [35, 0.5],
	'Lamproie de Planer': [14, 0.005], 'Anguille argentée': [70, 1.2], 'Truite marbrée': [70, 4],
	'Omble de fontaine': [30, 0.4], 'Saumon royal': [90, 9], 'Truite lune': [60, 3],
	// Lac
	Perche: [25, 0.25], Rotengle: [25, 0.25], Gremille: [15, 0.05], 'Poisson-chat': [25, 0.3],
	'Brème bordelière': [25, 0.25], 'Ablette de lac': [15, 0.03], Tanche: [35, 0.8], 'Black-bass': [40, 1.2],
	Lavaret: [40, 0.8], 'Carassin doré': [20, 0.3], Vengeron: [22, 0.2], Brochet: [70, 3], 'Omble chevalier': [40, 0.8],
	Féra: [40, 0.7], 'Truite de lac': [60, 2.5], 'Lotte de rivière': [45, 1], 'Carpe koï': [60, 4],
	'Brochet géant': [115, 15], 'Omble de cristal': [50, 1.5], 'Brochet albinos': [90, 7],
	// Fleuve
	Brème: [45, 1.5], 'Ide mélanote': [40, 1], 'Carassin argenté': [30, 0.6], Spirlin: [10, 0.015], Bouvière: [7, 0.008],
	'Mulet porc': [45, 1.2], 'Carpe commune': [60, 5], 'Carpe miroir': [65, 6], Aspe: [60, 2.5],
	'Barbeau fluviatile': [55, 2], 'Alose feinte': [35, 0.5], Sandre: [60, 2.5], 'Grande alose': [55, 2],
	'Carpe cuir': [70, 8], 'Lamproie marine': [80, 1.5], 'Amour blanc': [90, 10], Huchon: [100, 10],
	'Silure glane': [150, 25], 'Esturgeon européen': [200, 80], 'Silure titan': [250, 120],
	// Mer
	Sardine: [18, 0.06], Anchois: [13, 0.02], Sprat: [12, 0.015], Chinchard: [30, 0.3], Orphie: [60, 0.6],
	'Mulet doré': [40, 0.8], Maquereau: [33, 0.4], 'Lieu jaune': [60, 2.5], 'Rouget barbet': [22, 0.15],
	'Sar commun': [30, 0.5], 'Vieille commune': [40, 1.2], Bar: [55, 2], 'Dorade royale': [40, 1.2], Sole: [35, 0.4],
	Turbot: [55, 3.5], Congre: [130, 10], 'Saint-Pierre': [45, 1.5], 'Mérou brun': [90, 12],
	'Poisson-lune': [180, 500], 'Mérou géant': [200, 250],
	// Océan
	Hareng: [30, 0.25], Capelan: [16, 0.04], 'Merlan bleu': [30, 0.2], Tacaud: [30, 0.3], Églefin: [55, 1.8],
	'Lieu noir': [75, 4], Cabillaud: [90, 8], Bonite: [60, 4], Germon: [100, 20], Sébaste: [40, 1.2], Lingue: [120, 10],
	'Thon rouge': [220, 250], Coryphène: [100, 12], Flétan: [150, 50], Baudroie: [90, 15], 'Thon obèse': [160, 90],
	'Requin mako': [300, 150], Espadon: [250, 200], Cœlacanthe: [180, 90], 'Marlin bleu': [330, 400],
	// Marécage
	Gambusie: [5, 0.002], Épinoche: [6, 0.003], Pseudorasbora: [8, 0.008], "Loche d'étang": [20, 0.08],
	'Carassin commun': [25, 0.3], 'Umbre pygmée': [10, 0.01], 'Tanche dorée': [35, 0.9], 'Poisson-chat tacheté': [50, 2],
	'Brochet vermiculé': [35, 0.5], 'Anguille des marais': [60, 0.5], 'Poisson-castor': [60, 2.5], Polyptère: [40, 0.6],
	'Lépisosté osseux': [100, 4], 'Dipneuste africain': [100, 10], 'Poisson-chat bleu': [100, 20],
	'Lépisosté alligator': [200, 60], 'Anguille électrique': [200, 20], Arapaïma: [250, 150],
	'Brochet des brumes': [110, 12], 'Lépisosté fantôme': [250, 90],
	// Tropiques
	'Demoiselle bleue': [7, 0.01], 'Poisson-clown': [10, 0.02], 'Gobie néon': [5, 0.002], 'Sergent-major': [18, 0.15],
	'Poisson-papillon': [18, 0.2], 'Poisson-chirurgien bleu': [25, 0.6], 'Poisson-ange royal': [25, 0.5],
	'Baliste picasso': [25, 0.5], 'Poisson-lion': [35, 1], 'Vivaneau rouge': [60, 4], 'Poisson-perroquet': [50, 2.5],
	'Poisson-coffre jaune': [40, 1], 'Carangue bleue': [80, 10], Barracuda: [140, 20], 'Murène javanaise': [250, 30],
	'Requin pointe noire': [160, 25], Voilier: [300, 90], Napoléon: [180, 190], 'Raie manta': [500, 1400],
	'Napoléon doré': [200, 220],
	// Pôle
	'Morue polaire': [25, 0.15], Lançon: [20, 0.02], Éperlan: [20, 0.05], Liparis: [12, 0.02],
	'Chaboisseau arctique': [15, 0.05], Lycode: [30, 0.2], 'Morue ogac': [50, 1.5], Lompe: [40, 2],
	'Raie arctique': [80, 5], 'Omble arctique': [60, 4], 'Flétan du Groenland': [80, 8], 'Poisson des glaces': [50, 1],
	'Grenadier de roche': [80, 2], Chimère: [80, 2.5], 'Loup atlantique': [100, 15], 'Légine australe': [150, 60],
	'Requin dormeur du Pacifique': [400, 500], 'Requin du Groenland': [500, 800], 'Esturgeon des glaces': [300, 250],
	'Requin aurore': [450, 700]
};

export type Sex = 'male' | 'femelle';

export interface Measure {
	/** Longueur en cm. */
	length: number;
	/** Poids en kg. */
	weight: number;
	sex: Sex;
}

/** Une prise enregistrée dans le carnet. */
export interface CatchEntry extends Measure {
	/** Date de la prise (ms). */
	at: number;
	/** Présent (et vrai) seulement pour un poisson runique. */
	runic?: true;
}

type Rng = () => number;

/** Loi normale centrée réduite (Box-Muller). */
function gaussian(rng: Rng): number {
	const u = Math.max(1e-9, rng());
	const v = rng();
	return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

const clamp = (x: number, min: number, max: number) => Math.min(max, Math.max(min, x));

/**
 * Taille autour de la référence (±18 %, bornée de 45 % à 175 %), femelles un
 * peu plus grandes ; le poids suit la taille au cube, avec ±8 % d'embonpoint.
 */
export function rollMeasure(reference: [number, number], rng: Rng = Math.random): Measure {
	const [refLength, refWeight] = reference;
	const sex: Sex = rng() < 0.5 ? 'male' : 'femelle';
	const sexFactor = sex === 'femelle' ? 1.04 : 0.97;
	const ratio = clamp((1 + gaussian(rng) * 0.18) * sexFactor, 0.45, 1.75);
	const condition = clamp(1 + gaussian(rng) * 0.08, 0.8, 1.25);
	return {
		length: Math.round(refLength * ratio * 10) / 10,
		weight: Math.round(refWeight * Math.pow(ratio, 3) * condition * 1000) / 1000,
		sex
	};
}

export type RecordKind = 'plus-long' | 'plus-court' | 'plus-lourd' | 'plus-leger';

export const RECORD_LABELS: Record<RecordKind, string> = {
	'plus-long': 'Le plus long',
	'plus-court': 'Le plus court',
	'plus-lourd': 'Le plus lourd',
	'plus-leger': 'Le plus léger'
};

export interface Extremes {
	minLength: number;
	maxLength: number;
	minWeight: number;
	maxWeight: number;
}

export function extremes(entries: Measure[]): Extremes | null {
	if (entries.length === 0) return null;
	return {
		minLength: Math.min(...entries.map((e) => e.length)),
		maxLength: Math.max(...entries.map((e) => e.length)),
		minWeight: Math.min(...entries.map((e) => e.weight)),
		maxWeight: Math.max(...entries.map((e) => e.weight))
	};
}

/** Records battus par une nouvelle prise, comparée aux records de l'espèce. */
export function recordsBroken(old: Extremes | null | undefined, measure: Measure): RecordKind[] {
	if (!old) return []; // première prise : c'est une découverte, pas un record
	const broken: RecordKind[] = [];
	if (measure.length > old.maxLength) broken.push('plus-long');
	if (measure.length < old.minLength) broken.push('plus-court');
	if (measure.weight > old.maxWeight) broken.push('plus-lourd');
	if (measure.weight < old.minWeight) broken.push('plus-leger');
	return broken;
}

export function formatLength(cm: number): string {
	return cm >= 100 ? `${(cm / 100).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} m` : `${cm.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} cm`;
}

export function formatWeight(kg: number): string {
	if (kg < 1) return `${Math.round(kg * 1000).toLocaleString('fr-FR')} g`;
	return `${kg.toLocaleString('fr-FR', { maximumFractionDigits: kg >= 100 ? 0 : 2 })} kg`;
}

export const SEX_SYMBOL: Record<Sex, string> = { male: '♂', femelle: '♀' };
export const SEX_LABEL: Record<Sex, string> = { male: 'Mâle', femelle: 'Femelle' };

/** Ce que le carnet retient pour chaque espèce. */
export interface SpeciesStats extends Extremes {
	males: number;
	females: number;
}

export function updateStats(stats: SpeciesStats | undefined, m: Measure): SpeciesStats {
	if (!stats) {
		return {
			minLength: m.length,
			maxLength: m.length,
			minWeight: m.weight,
			maxWeight: m.weight,
			males: m.sex === 'male' ? 1 : 0,
			females: m.sex === 'femelle' ? 1 : 0
		};
	}
	return {
		minLength: Math.min(stats.minLength, m.length),
		maxLength: Math.max(stats.maxLength, m.length),
		minWeight: Math.min(stats.minWeight, m.weight),
		maxWeight: Math.max(stats.maxWeight, m.weight),
		males: stats.males + (m.sex === 'male' ? 1 : 0),
		females: stats.females + (m.sex === 'femelle' ? 1 : 0)
	};
}

/** Nombre de prises gardées en détail par espèce (les records, eux, sont gardés à vie). */
export const LOG_LIMIT = 50;
