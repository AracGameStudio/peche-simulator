/**
 * Toutes les valeurs d'équilibrage du jeu sont ici, pour pouvoir les ajuster
 * sans toucher à la logique. Les tests vérifient seulement la cohérence.
 */

export const RARITIES = ['commun', 'peu-commun', 'rare', 'epique', 'legendaire'] as const;
export type Rarity = (typeof RARITIES)[number];

export interface RarityInfo {
	label: string;
	/** Score effectif minimum (score - difficulté de la zone) pour obtenir cette rareté. */
	minScore: number;
	/** Valeur de base d'un poisson de cette rareté, multipliée par la zone. */
	baseValue: number;
	color: string;
}

export const RARITY_INFO: Record<Rarity, RarityInfo> = {
	commun: { label: 'Commun', minScore: 0, baseValue: 2, color: '#b0b7bd' },
	'peu-commun': { label: 'Peu commun', minScore: 7, baseValue: 5, color: '#5cb85c' },
	rare: { label: 'Rare', minScore: 11, baseValue: 15, color: '#3a8fd6' },
	epique: { label: 'Épique', minScore: 16, baseValue: 50, color: '#a35cd6' },
	legendaire: { label: 'Légendaire', minScore: 22, baseValue: 100, color: '#f0a020' }
};

/** Ordre de progression : c'est aussi l'ordre d'affichage (carnet, labo). */
export const ZONE_IDS = ['riviere', 'lac', 'fleuve', 'mer', 'marecage', 'ocean', 'tropiques', 'pole'] as const;
export type ZoneId = (typeof ZONE_IDS)[number];

export interface Zone {
	id: ZoneId;
	label: string;
	/** Niveau de bateau nécessaire pour y entrer. */
	requiredBoat: number;
	/** Retirée du score : plus la zone est profonde, plus c'est dur d'avoir du rare. */
	difficulty: number;
	/** Multiplie la valeur des poissons pêchés ici. */
	valueMultiplier: number;
	/** Zone posée sur la carte mais pas encore jouable (pas encore de poissons). */
	comingSoon?: boolean;
}

export const ZONES: Record<ZoneId, Zone> = {
	riviere: { id: 'riviere', label: 'Rivière', requiredBoat: 0, difficulty: 0, valueMultiplier: 1 },
	lac: { id: 'lac', label: 'Lac', requiredBoat: 1, difficulty: 3, valueMultiplier: 2 },
	fleuve: { id: 'fleuve', label: 'Fleuve', requiredBoat: 2, difficulty: 6, valueMultiplier: 3.5 },
	mer: { id: 'mer', label: 'Mer', requiredBoat: 3, difficulty: 10, valueMultiplier: 6 },
	marecage: { id: 'marecage', label: 'Marécage', requiredBoat: 3, difficulty: 8, valueMultiplier: 5 },
	ocean: { id: 'ocean', label: 'Océan', requiredBoat: 4, difficulty: 15, valueMultiplier: 10 },
	tropiques: { id: 'tropiques', label: 'Tropiques', requiredBoat: 4, difficulty: 26, valueMultiplier: 12 },
	pole: { id: 'pole', label: 'Pôle', requiredBoat: 4, difficulty: 36, valueMultiplier: 14 }
};

/** Zones où l'on peut déjà pêcher (les autres sont sur la carte mais fermées). */
export const OPEN_ZONE_IDS: ZoneId[] = ZONE_IDS.filter((z) => !ZONES[z].comingSoon);

/** Règle d'accès : le bon niveau de bateau, et une zone ouverte. */
export function boatCanEnter(boat: number, zone: ZoneId): boolean {
	return !ZONES[zone].comingSoon && boat >= ZONES[zone].requiredBoat;
}

/**
 * Le bateau dans lequel on se trouve dépend de la zone où l'on navigue :
 * il se transforme en entrant dans une autre zone. Vitesse en unités par seconde.
 */
export const ZONE_BOATS: Record<ZoneId, { label: string; maxSpeed: number }> = {
	riviere: { label: 'Barque', maxSpeed: 5 },
	lac: { label: 'Bateau à moteur', maxSpeed: 9 },
	fleuve: { label: 'Péniche', maxSpeed: 7 },
	mer: { label: 'Cargo', maxSpeed: 11 },
	marecage: { label: 'Hydroglisseur', maxSpeed: 9 },
	ocean: { label: 'Chalutier hauturier', maxSpeed: 12 },
	tropiques: { label: 'Catamaran', maxSpeed: 11 },
	pole: { label: 'Brise-glace', maxSpeed: 8 }
};

/** Navigation : accélération (unités/s²), vitesse de virage (radians/s). */
export const SHIP_ACCELERATION = 8;
export const SHIP_TURN_RATE = 2.6;
/** En dessous de cette vitesse, le bateau est à l'arrêt (on peut pêcher). */
export const SHIP_STOP_SPEED = 0.4;
/**
 * Rebond contre la terre (berge, île, rochers, banquise). Le bateau repart à
 * l'opposé du choc avec une partie de sa vitesse. Contre une zone fermée, il
 * s'arrête simplement (message « il te faut tel bateau »).
 */
export const SHIP_BOUNCE = {
	/** Part de la vitesse d'impact renvoyée vers le large (0 = s'arrête, 1 = rebond parfait). */
	restitution: 0.55,
	/** Vitesse minimale de recul après un choc (unités/s), pour toujours se décoller de la rive. */
	minSpeed: 1.5,
	/** La vitesse le long de la rive est un peu freinée par le frottement. */
	friction: 0.8,
	/** Vitesse d'impact à partir de laquelle on joue l'animation et le son (unités/s). */
	minImpact: 1.2,
	/** Pas deux animations de choc à moins de ce délai (secondes). */
	cooldown: 0.35,
	/** Durée de l'animation de choc (secondes) et inclinaison maximale du bateau (radians). */
	animTime: 0.6,
	tilt: 0.14
};
/** Taille du monde : une unité de jeu vaut 1 / WORLD_SCALE pixel du dessin de la carte. */
export const WORLD_SCALE = 0.5;
/** Distance (unités) à laquelle on peut entrer dans un port. */

/**
 * Inventaire : chaque poisson pêché prend une place. Inventaire plein = on ne
 * peut plus pêcher avant d'avoir vendu.
 */
export const INVENTORY = {
	/** Nombre de places au départ. */
	capacity: 20
};

/**
 * Boussole : elle révèle les bancs de poissons, puis, à chaque amélioration,
 * en dit plus sur ce qu'ils contiennent. Niveau 0 = pas de boussole.
 * `focus` s'ajoute à l'attirance du banc (voir SCHOOLS.focus).
 */
export const COMPASSES: (EquipmentTier & { reveals: string; focusBonus: number })[] = [
	{ label: 'Pas de boussole', cost: 0, reveals: '', focusBonus: 0 },
	{ label: 'Boussole', cost: 250, reveals: 'Montre les bancs de poissons et indique le plus proche.', focusBonus: 0 },
	{ label: 'Boussole graduée', cost: 2500, reveals: 'Dit la rareté du poisson de chaque banc.', focusBonus: 0.05 },
	{ label: 'Boussole de navigateur', cost: 15000, reveals: "Dit l'espèce du banc et combien il en reste.", focusBonus: 0.1 },
	{ label: "Boussole d'astronome", cost: 80000, reveals: 'Donne ta chance exacte de le pêcher à chaque lancer.', focusBonus: 0.15 }
];

/**
 * Bancs de poissons : sans boussole, on ne les voit pas et ils n'ont aucun effet.
 * Dans un banc, quand le lancer tombe sur la rareté du poisson du banc, c'est lui
 * qui mord avec la probabilité `focus` (+ bonus de la boussole) ; sinon, tirage normal.
 * Un banc se disperse après `size` prises de son poisson, et tous les bancs
 * changent de place toutes les `lifetime` secondes.
 */
export const SCHOOLS = {
	perZone: 3,
	lifetime: 240,
	/** Rayon d'un banc selon la zone (les rivières sont étroites). */
	radius: { riviere: 3, lac: 6, fleuve: 4.5, mer: 8, marecage: 5, ocean: 9, tropiques: 5.5, pole: 6 } as Record<ZoneId, number>,
	/** Chance de chaque rareté d'avoir son banc (pas de banc de poissons communs). */
	rarityWeight: { commun: 0, 'peu-commun': 40, rare: 34, epique: 20, legendaire: 6 } as Record<Rarity, number>,
	/** Attirance de base : les poissons rares se laissent moins guider. */
	focus: { commun: 0.8, 'peu-commun': 0.75, rare: 0.65, epique: 0.55, legendaire: 0.45 } as Record<Rarity, number>,
	/** Nombre de poissons du banc avant qu'il se disperse. */
	size: { commun: 8, 'peu-commun': 6, rare: 5, epique: 4, legendaire: 3 } as Record<Rarity, number>,
	/** Distance minimale entre un banc et un ponton. */
	dockClearance: 14
};

/**
 * Amarrage aux pontons. On s'amarre quand le bateau est assez près de sa place
 * le long du ponton ; il y glisse doucement, puis une corde est lancée et
 * attachée à la bitte. On ne peut utiliser le port qu'amarré.
 */
export const MOORING = {
	/** Distance maximale entre le bateau et sa place d'amarrage (en plus de la demi-longueur de la coque). */
	range: 7,
	/** Le bateau glisse jusqu'à sa place (secondes). */
	approachTime: 1.3,
	/** Les cordes volent jusqu'aux bittes et se tendent. */
	tieTime: 1.1,
	/** Larguer les amarres : les cordes reviennent à bord. */
	untieTime: 0.8
};

/** Faces possibles d'un dé, du plus petit au plus gros. Améliorer un dé le fait monter d'un cran. */
/**
 * Faces des dés, du plus petit au plus grand. Le premier « dé » est une pièce
 * (2 faces : 1 ou 2). On commence avec une pièce, chaque dé ajouté est une
 * pièce, et on l'améliore cran par cran jusqu'au d20.
 */
export const DIE_FACES = [2, 4, 6, 8, 10, 12, 20] as const;
export const STARTING_DICE = [2];
export const MAX_DICE = 6;

export interface EquipmentTier {
	label: string;
	/** Prix pour acheter ce niveau (0 pour le niveau de départ). */
	cost: number;
}

/** Canne : bonus fixe ajouté au score. */
export const RODS: (EquipmentTier & { bonus: number })[] = [
	{ label: 'Canne en bambou', cost: 0, bonus: 0 },
	{ label: 'Canne en fibre', cost: 30, bonus: 1 },
	{ label: 'Canne en carbone', cost: 200, bonus: 2 },
	{ label: 'Canne de compétition', cost: 1500, bonus: 4 },
	{ label: 'Canne de maître', cost: 10000, bonus: 6 },
	{ label: 'Canne légendaire', cost: 60000, bonus: 9 }
];

/** Appât : nombre de relances du plus petit dé (on garde le meilleur résultat). */
export const BAITS: (EquipmentTier & { rerolls: number })[] = [
	{ label: 'Pain', cost: 0, rerolls: 0 },
	{ label: 'Asticots', cost: 50, rerolls: 1 },
	{ label: 'Vers de terre', cost: 500, rerolls: 2 },
	{ label: 'Leurre souple', cost: 4000, rerolls: 3 },
	{ label: 'Leurre doré', cost: 30000, rerolls: 4 }
];

/**
 * Bateau : son niveau débloque les zones (voir Zone.requiredBoat).
 * On y va en naviguant, ou en se téléportant depuis un port.
 */
export const BOATS: EquipmentTier[] = [
	{ label: 'Barque', cost: 0 },
	{ label: 'Bateau à moteur', cost: 100 },
	{ label: 'Péniche', cost: 1000 },
	{ label: 'Cargo', cost: 8000 },
	{ label: 'Chalutier hauturier', cost: 60000 }
];

/** Nom d'un bateau avec son article (« la Péniche », « le Cargo »). */
const FEMININE_BOATS = ['Barque', 'Péniche'];
export function boatWithArticle(level: number): string {
	const label = BOATS[level].label;
	return `${FEMININE_BOATS.includes(label) ? 'la' : 'le'} ${label}`;
}

/** Prix pour ajouter un dé (d4) : dépend du nombre de dés déjà possédés. */
/** Prix des dés (réglés avec le joueur automatique du Labo). */
export const DICE_PRICES = {
	/** Prix de la 2e pièce, puis multiplié par `addGrowth` à chaque dé de plus. */
	addBase: 30,
	addGrowth: 5,
	/** Prix du premier cran d'amélioration, puis multiplié par `upgradeGrowth` à chaque cran déjà fait (tous dés confondus). */
	upgradeBase: 6,
	upgradeGrowth: 1.33
};

/** Prix pour ajouter une pièce quand on a déjà `diceCount` dés. */
export function addDieCost(diceCount: number): number {
	return Math.round(DICE_PRICES.addBase * Math.pow(DICE_PRICES.addGrowth, diceCount - STARTING_DICE.length));
}

/** Prix pour faire monter d'un cran le plus petit dé : dépend du total d'améliorations déjà faites. */
export function upgradeDieCost(faceSteps: number): number {
	return Math.round(DICE_PRICES.upgradeBase * Math.pow(DICE_PRICES.upgradeGrowth, faceSteps));
}

/**
 * Animation de prise, en secondes depuis l'instant où le poisson est révélé.
 * Elle ne bloque pas les contrôles : on peut repartir ou relancer à tout
 * moment, ce qui l'interrompt. Le rythme de pêche (temps où l'on est
 * bloqué : lancer, attente, ferrage) ne dépend donc pas de ces durées.
 */
export const CATCH_ANIMATION = {
	/** Saut hors de l'eau jusqu'au-dessus du pingouin ; la bulle de prise apparaît à la fin (avant : 0,6 s). */
	entry: 0.9,
	/** Durée totale de la présentation, sortie comprise ; c'est aussi la durée d'affichage de la bulle (avant : 4 s). */
	duration: 6,
	/** Sortie : le poisson rapetisse jusqu'à disparaître, le pingouin baisse les ailerons. */
	exit: 0.5,
	/** Tours par seconde du poisson sur lui-même. */
	turnsPerSecond: 0.55,
	/** Les poissons rares tournent plus lentement, pour qu'on ait le temps de les admirer. */
	turnsByRarity: { commun: 1, 'peu-commun': 1, rare: 0.9, epique: 0.75, legendaire: 0.6 } satisfies Record<Rarity, number>,
	/** Hauteur du poisson au-dessus du pont, à la fin du saut : juste au-dessus des ailerons levés. */
	height: 1.95,
	/** Petite montée supplémentaire juste après le saut, puis flottement. */
	rise: 0.25,
	/** Durée de cette petite montée. */
	riseTime: 0.4,
	/** Flottement : amplitude (unités) et oscillations par seconde. */
	floatAmplitude: 0.08,
	floatPerSecond: 0.7,
	/** Le poisson présenté est montré un peu plus grand que dans la scène (même proportion entre les tailles)… */
	sizeFactor: 1.3,
	/** … et sa longueur (en unités de jeu) est bornée pour rester à l'écran et visible. */
	minLength: 0.5,
	maxLength: 1.9,
	/** Temps pour lever (ou baisser) les ailerons. */
	armsTime: 0.25
};

/**
 * Poissons runiques : une prise sur 256 est runique, quelle que soit l'espèce,
 * la rareté ou la zone. Même poisson, mais avec un reflet violet magique, une
 * présentation plus longue et plus festive, et une valeur multipliée.
 */
export const RUNIC = {
	/** Chance qu'une prise soit runique (tirée une fois par prise). */
	chance: 1 / 256,
	/**
	 * Valeur d'un poisson runique = valeur normale × ce multiplicateur.
	 * ×10 : un vrai jackpot sur le moment, mais avec ~3 runiques sur les ~750 lancers
	 * qui mènent à l'océan, le revenu moyen ne monte que de 9/256 ≈ +3,5 %.
	 */
	valueMultiplier: 10,
	/** Secondes de présentation en plus (s'ajoutent à CATCH_ANIMATION.duration). */
	extraDuration: 2.5,
	/** Halo lumineux qui pulse autour du poisson pendant la présentation. */
	halo: {
		/** Diamètre du halo en unités de jeu autour du plus grand poisson présenté (1,9)… */
		size: 3.2,
		/** … et autour du plus petit (0,5) : le halo suit la taille du poisson. */
		minSize: 2.1,
		/** Opacité moyenne du halo (0 à 1) ; la pulsation la fait varier autour. */
		intensity: 0.75,
		/** Pulsations par seconde. */
		pulsePerSecond: 1.6,
		/** Amplitude de la pulsation (part de la taille). */
		pulse: 0.22,
		/** Rayons qui tournent derrière le poisson (tours par seconde). */
		raysTurnsPerSecond: 0.12,
		/** Nombre d'étincelles qui montent autour du poisson. */
		sparkles: 40
	},
	/** Reflet violet sur le poisson : couleur et vitesse de défilement des bandes. */
	glint: {
		color: '#a259ff',
		/** Bandes par unité de longueur de poisson. */
		bands: 2.2,
		/** Défilement des bandes (unités de poisson par seconde). */
		speed: 0.55,
		/** Force du reflet : ajout de lumière violette sur le poisson. */
		strength: 1.1
	}
};
