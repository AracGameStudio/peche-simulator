import { RARITIES, RARITY_INFO, ZONES, ZONE_IDS, type Rarity, type ZoneId } from './data';
import { REFERENCE } from './measures';
import type { BodyArchetype } from './fishModel';

/**
 * Les 160 poissons du jeu : 20 par zone, choisis pour coller au bateau
 * (petits poissons de ruisseau pour la barque, poissons de lac pour le bateau
 * à moteur, gros poissons de fleuve pour la péniche, poissons côtiers pour le
 * cargo, poissons du large et des abysses pour le chalutier).
 *
 * Dans chaque rareté, le premier poisson de la liste est le plus fréquent et
 * le moins cher, le dernier le plus rare et le plus cher.
 */

/** Silhouette de l'espèce : elle décide de son archétype 3D (fishModel.ts). */
export type Shape = 'classique' | 'long' | 'rond' | 'plat' | 'serpent' | 'rostre' | 'requin' | 'grosse-tete';
export type Pattern = 'aucun' | 'rayures' | 'taches' | 'ligne' | 'degrade';

export interface Look {
	shape: Shape;
	body: string;
	belly: string;
	fin: string;
	pattern: Pattern;
	patternColor: string;
	/** Barbillons (silure, barbeau, esturgeon...). */
	whiskers?: boolean;
	/** Silhouette 3D, quand celle de la forme ne suffit pas (voir MODEL_ARCHETYPES). */
	archetype?: BodyArchetype;
}

export interface Species {
	id: string;
	zone: ZoneId;
	rarity: Rarity;
	name: string;
	value: number;
	/** Poids relatif dans sa rareté. */
	weight: number;
	/** Adulte typique : longueur en cm, poids en kg. */
	reference: { length: number; weight: number };
	look: Look;
}

type Entry = [name: string, shape: Shape, body: string, belly: string, fin: string, pattern?: Pattern, patternColor?: string, whiskers?: boolean];

/** 6 communs, 5 peu communs, 4 rares, 3 épiques, 2 légendaires par zone. */
export const PER_RARITY: Record<Rarity, number> = {
	commun: 6,
	'peu-commun': 5,
	rare: 4,
	epique: 3,
	legendaire: 2
};

/** Une zone sans poissons ici doit être marquée « bientôt disponible » (comingSoon) dans data.ts. */
const CATALOG: Partial<Record<ZoneId, Record<Rarity, Entry[]>>> = {
	riviere: {
		commun: [
			['Goujon', 'classique', '#9a8f6e', '#e6dcc0', '#b5a77e', 'taches', '#5c5440', true],
			['Vairon', 'classique', '#6f7f5a', '#e8d8b0', '#8a9a6a', 'rayures', '#3f4a30'],
			['Ablette', 'long', '#a9bcc8', '#f2f6f8', '#c8d4dc', 'ligne', '#7d93a3'],
			['Chevesne', 'classique', '#5f6f78', '#e4e8e6', '#d07a4a', 'aucun', '#000'],
			['Gardon', 'classique', '#7d8f9c', '#eef0ec', '#d0503a', 'aucun', '#000'],
			['Loche franche', 'serpent', '#8a7a52', '#d8c89a', '#9a8a62', 'taches', '#4a3f28', true]
		],
		'peu-commun': [
			['Hotu', 'long', '#6a7a80', '#e6e6e0', '#c86a4a', 'aucun', '#000'],
			['Vandoise', 'long', '#8fa0ac', '#f0f2ee', '#b8c4cc', 'ligne', '#5f7080'],
			['Chabot', 'grosse-tete', '#7a6a4a', '#c8b88a', '#8a7a5a', 'taches', '#3f3424'],
			['Barbeau', 'long', '#8a7a52', '#e8dcb8', '#c08a52', 'taches', '#5a4a30', true],
			['Perche soleil', 'rond', '#3f8f7a', '#f0a030', '#2f7f6a', 'taches', '#e8c040']
		],
		rare: [
			['Truite fario', 'classique', '#8a7a4a', '#f0e6c8', '#a08a52', 'taches', '#c0302a'],
			['Truite arc-en-ciel', 'classique', '#5f8a7a', '#f2ece0', '#7a9a8a', 'ligne', '#e06080'],
			['Ombre commun', 'classique', '#7a8090', '#e8e4dc', '#8a5aa0', 'taches', '#3a3a4a'],
			['Lamproie de Planer', 'serpent', '#7a6a5a', '#c8b8a0', '#8a7a6a', 'aucun', '#000']
		],
		epique: [
			['Anguille argentée', 'serpent', '#4a5a5a', '#d8e0e0', '#5a6a6a', 'degrade', '#c0c8c8'],
			['Truite marbrée', 'classique', '#6a7a5a', '#e8e0c8', '#7a8a6a', 'rayures', '#3a4a2a'],
			['Omble de fontaine', 'classique', '#4a6a5a', '#f08040', '#e05a30', 'taches', '#f0d060']
		],
		legendaire: [
			['Saumon royal', 'classique', '#5a7a9a', '#f2c8b8', '#4a6a8a', 'taches', '#2a3a4a'],
			['Truite lune', 'classique', '#c8d0e8', '#ffffff', '#a8b8e0', 'degrade', '#f0e8a0']
		]
	},
	lac: {
		commun: [
			['Perche', 'classique', '#7a9a4a', '#f0e6c0', '#e06030', 'rayures', '#2f3f1f'],
			['Rotengle', 'classique', '#8a9a7a', '#f0e8d0', '#e04a30', 'aucun', '#000'],
			['Gremille', 'classique', '#8a8a5a', '#e8e0c0', '#9a9a6a', 'taches', '#4a4a2a'],
			['Poisson-chat', 'grosse-tete', '#4a4030', '#b8a888', '#3a3428', 'aucun', '#000', true],
			['Brème bordelière', 'rond', '#a0a8a0', '#f0f0ea', '#c87a5a', 'aucun', '#000'],
			['Ablette de lac', 'long', '#b8c8d0', '#f8fafa', '#d0dce0', 'ligne', '#8aa0b0']
		],
		'peu-commun': [
			['Tanche', 'classique', '#5a6a2a', '#c8b860', '#4a5a20', 'aucun', '#000', true],
			['Black-bass', 'classique', '#5a7a3a', '#e8e4c0', '#4a6a2a', 'ligne', '#2a3a1a'],
			['Lavaret', 'long', '#8aa0b8', '#f4f6f8', '#a0b4c8', 'aucun', '#000'],
			['Carassin doré', 'rond', '#e0a030', '#f8e0a0', '#e8b040', 'aucun', '#000'],
			['Vengeron', 'classique', '#9aa8b0', '#f0f0ea', '#d06040', 'aucun', '#000']
		],
		rare: [
			['Brochet', 'long', '#5a7a3a', '#e8e4b8', '#7a8a4a', 'taches', '#d0d080'],
			['Omble chevalier', 'classique', '#4a5a6a', '#f07040', '#e05030', 'taches', '#f0e0c0'],
			['Féra', 'long', '#7a90a8', '#f2f4f6', '#90a4b8', 'ligne', '#5a7088'],
			['Truite de lac', 'classique', '#6a7a8a', '#eeeae0', '#7a8a9a', 'taches', '#2a2a3a']
		],
		epique: [
			['Lotte de rivière', 'serpent', '#6a5a3a', '#d8c8a0', '#5a4a30', 'taches', '#3a2f1f', true],
			['Carpe koï', 'rond', '#f0f0ea', '#ffffff', '#f06030', 'taches', '#e04020', true],
			['Brochet géant', 'long', '#3f6a3a', '#e0dcb0', '#5a7a3a', 'taches', '#c8c870']
		],
		legendaire: [
			['Omble de cristal', 'classique', '#b8e0f0', '#ffffff', '#90d0e8', 'degrade', '#e8f8ff'],
			['Brochet albinos', 'long', '#f4ece8', '#ffffff', '#f0c8c8', 'aucun', '#000']
		]
	},
	fleuve: {
		commun: [
			['Brème', 'rond', '#8a8a70', '#e8e4d0', '#6a6a58', 'aucun', '#000'],
			['Ide mélanote', 'classique', '#7a8a9a', '#ece8e0', '#d07040', 'aucun', '#000'],
			['Carassin argenté', 'rond', '#a8b0b0', '#f0f2f0', '#9aa0a0', 'aucun', '#000'],
			['Spirlin', 'classique', '#8a9aa0', '#f0f0ea', '#c08a5a', 'ligne', '#3a3a3a'],
			['Bouvière', 'rond', '#9aa0b8', '#f0e0e8', '#e06a8a', 'ligne', '#4a8ac0'],
			['Mulet porc', 'long', '#7a8a90', '#eef0f0', '#8a9aa0', 'rayures', '#5a6a70']
		],
		'peu-commun': [
			['Carpe commune', 'rond', '#8a7a3a', '#e8d8a0', '#a07a3a', 'aucun', '#000', true],
			['Carpe miroir', 'rond', '#9a8a4a', '#e8dcb0', '#b08a4a', 'taches', '#c8b070', true],
			['Aspe', 'long', '#7a8a9a', '#f0f0ec', '#a0aab4', 'aucun', '#000'],
			['Barbeau fluviatile', 'long', '#8a7a4a', '#e8dcb0', '#c08040', 'aucun', '#000', true],
			['Alose feinte', 'classique', '#5a7a90', '#eef2f4', '#7a90a0', 'taches', '#2a3a4a']
		],
		rare: [
			['Sandre', 'long', '#7a8a6a', '#ece8d8', '#8a9a7a', 'rayures', '#3a4030'],
			['Grande alose', 'classique', '#4a6a8a', '#f0f4f6', '#6a8aa0', 'degrade', '#a0c0d8'],
			['Carpe cuir', 'rond', '#6a5a30', '#d8c890', '#7a6a3a', 'aucun', '#000', true],
			['Lamproie marine', 'serpent', '#6a6a50', '#c8c0a0', '#7a7a60', 'taches', '#3a3a28']
		],
		epique: [
			['Amour blanc', 'long', '#8a9a7a', '#ece8d8', '#7a8a6a', 'aucun', '#000'],
			['Huchon', 'long', '#8a6a5a', '#f0e0d0', '#9a7a6a', 'taches', '#3a2a20'],
			['Silure glane', 'grosse-tete', '#3a3a30', '#c8c0a8', '#2a2a24', 'taches', '#5a5a48', true]
		],
		legendaire: [
			['Esturgeon européen', 'requin', '#5a6a70', '#e0e4e4', '#4a5a60', 'taches', '#d8dcdc', true],
			['Silure titan', 'grosse-tete', '#1f2428', '#a8a090', '#141820', 'degrade', '#4a5a6a', true]
		]
	},
	mer: {
		commun: [
			['Sardine', 'long', '#3a6a9a', '#f2f6f8', '#5a8ab0', 'taches', '#1f3a5a'],
			['Anchois', 'long', '#5a8aa0', '#f0f4f4', '#7aa0b4', 'ligne', '#c0d0d8'],
			['Sprat', 'classique', '#4a7a90', '#eef2f4', '#6a90a4', 'aucun', '#000'],
			['Chinchard', 'classique', '#5a7a8a', '#eef0f0', '#e0c050', 'ligne', '#2a3a40'],
			['Orphie', 'rostre', '#3a7a6a', '#e8f4f0', '#4a8a7a', 'ligne', '#2a5a4a'],
			['Mulet doré', 'long', '#7a8a98', '#f0f2f2', '#d0b050', 'rayures', '#5a6a78']
		],
		'peu-commun': [
			['Maquereau', 'classique', '#2f7a6a', '#eef4f2', '#3a6a5a', 'rayures', '#14302a'],
			['Lieu jaune', 'long', '#6a7a4a', '#f0ecc8', '#8a8a4a', 'ligne', '#c0b040'],
			['Rouget barbet', 'classique', '#d05a4a', '#f8e0d0', '#e07a5a', 'ligne', '#f0d050', true],
			['Sar commun', 'rond', '#a0a8b0', '#f0f2f4', '#8a9098', 'rayures', '#3a3a40'],
			['Vieille commune', 'rond', '#3a8a5a', '#e0c080', '#d06030', 'taches', '#e0e070']
		],
		rare: [
			['Bar', 'classique', '#7a8a9a', '#f2f4f6', '#8a9aaa', 'ligne', '#4a5a6a'],
			['Dorade royale', 'rond', '#a0a8b0', '#f4f4f2', '#8a90a0', 'ligne', '#e0b030'],
			['Sole', 'plat', '#8a7a5a', '#d8c8a8', '#7a6a4a', 'taches', '#5a4a32'],
			['Turbot', 'plat', '#7a6a50', '#d0c0a0', '#6a5a40', 'taches', '#4a3a28']
		],
		epique: [
			['Congre', 'serpent', '#4a5050', '#c8ccc8', '#3a4040', 'aucun', '#000'],
			['Saint-Pierre', 'rond', '#a09070', '#e8e0c8', '#8a7a5a', 'taches', '#2a2418'],
			['Mérou brun', 'grosse-tete', '#6a4a30', '#c8a880', '#5a3a24', 'taches', '#d8c8a0']
		],
		legendaire: [
			['Poisson-lune', 'rond', '#8a9aa8', '#e8ecf0', '#7a8a98', 'degrade', '#c8d4dc'],
			['Mérou géant', 'grosse-tete', '#4a3a28', '#b89870', '#3a2a1c', 'taches', '#e0c890']
		]
	},
	ocean: {
		commun: [
			['Hareng', 'long', '#3a5a8a', '#f0f4f8', '#5a7aa0', 'degrade', '#9ab8d8'],
			['Capelan', 'long', '#5a7a6a', '#eef4f0', '#6a8a7a', 'aucun', '#000'],
			['Merlan bleu', 'long', '#4a6a9a', '#eef2f6', '#6a8ab0', 'aucun', '#000'],
			['Tacaud', 'classique', '#a08a5a', '#f0e8d0', '#8a7a50', 'rayures', '#6a5a38', true],
			['Églefin', 'classique', '#6a6a70', '#eeeeec', '#5a5a60', 'ligne', '#1f1f24', true],
			['Lieu noir', 'long', '#3a4048', '#d8dce0', '#2f343a', 'ligne', '#c8ccd0']
		],
		'peu-commun': [
			['Cabillaud', 'classique', '#8a8060', '#f0ecd8', '#7a7050', 'taches', '#4a4430', true],
			['Bonite', 'classique', '#2a4a7a', '#eef2f6', '#3a5a8a', 'rayures', '#1a2a4a'],
			['Germon', 'classique', '#2a3a6a', '#e8eef4', '#e0d060', 'degrade', '#5a7ab0'],
			['Sébaste', 'grosse-tete', '#d04a30', '#f0c0a0', '#c03a24', 'taches', '#8a2a1a'],
			['Lingue', 'serpent', '#6a6a50', '#d8d4c0', '#5a5a42', 'taches', '#3a3a2a', true]
		],
		rare: [
			['Thon rouge', 'classique', '#1f2f5a', '#e8eef4', '#e0c040', 'degrade', '#4a6a9a'],
			['Coryphène', 'classique', '#2a9a6a', '#f0e050', '#3a8ac0', 'taches', '#1a5a8a'],
			['Flétan', 'plat', '#5a5a48', '#e8e8e0', '#4a4a3a', 'taches', '#3a3a2a'],
			['Baudroie', 'grosse-tete', '#6a5a40', '#c8b898', '#5a4a34', 'taches', '#3a2f20']
		],
		epique: [
			['Thon obèse', 'rond', '#1a2a4a', '#e8eef4', '#e8c840', 'degrade', '#3a5a8a'],
			['Requin mako', 'requin', '#3a5a8a', '#f0f2f4', '#2f4a74', 'degrade', '#6a8ab8'],
			['Espadon', 'rostre', '#3a4a6a', '#d8dce4', '#2a3a5a', 'degrade', '#6a7a9a']
		],
		legendaire: [
			['Cœlacanthe', 'classique', '#2a3a5a', '#4a5a7a', '#3a4a6a', 'taches', '#e8eef8'],
			['Marlin bleu', 'rostre', '#1a3a8a', '#e8f0f8', '#2a5ab0', 'rayures', '#6ab0f0']
		]
	},
	marecage: {
		commun: [
			['Gambusie', 'classique', '#8a8a6a', '#e0dcc0', '#9a9a7a', 'aucun', '#000'],
			['Épinoche', 'classique', '#6a7a4a', '#e05a3a', '#7a8a5a', 'rayures', '#3a4a2a'],
			['Pseudorasbora', 'classique', '#9aa08a', '#eceee0', '#a8ae98', 'ligne', '#4a4a3a'],
			["Loche d'étang", 'serpent', '#7a6a42', '#d8c890', '#8a7a52', 'rayures', '#3f3420', true],
			['Carassin commun', 'rond', '#a08a3a', '#e8d8a0', '#b09a4a', 'aucun', '#000'],
			['Umbre pygmée', 'classique', '#5a5a3a', '#c8c098', '#6a6a4a', 'rayures', '#2f2f1f']
		],
		'peu-commun': [
			['Tanche dorée', 'classique', '#d8a830', '#f4e0a0', '#c89820', 'taches', '#3a2a10'],
			['Poisson-chat tacheté', 'grosse-tete', '#5a6a72', '#e4e8e6', '#4a5a62', 'taches', '#2a3238', true],
			['Brochet vermiculé', 'long', '#5f7a3a', '#e8e4c0', '#6f8a4a', 'rayures', '#2f3f1a'],
			['Anguille des marais', 'serpent', '#5a4a2a', '#b8a070', '#6a5a3a', 'taches', '#2a2010'],
			['Poisson-castor', 'long', '#6a6a3a', '#d8d4a8', '#4a8a3a', 'taches', '#2a2a14']
		],
		rare: [
			['Polyptère', 'serpent', '#6a7040', '#d8d0a0', '#7a8050', 'taches', '#30341a'],
			['Lépisosté osseux', 'rostre', '#7a7a50', '#e0dcc0', '#8a8a5a', 'taches', '#3a3a20'],
			['Dipneuste africain', 'serpent', '#6a5a4a', '#c8b8a0', '#7a6a5a', 'taches', '#3a3028'],
			['Poisson-chat bleu', 'grosse-tete', '#3a5a7a', '#dce4ec', '#2f4a68', 'degrade', '#6a8aa8', true]
		],
		epique: [
			['Lépisosté alligator', 'rostre', '#5a6a3a', '#d8d8b0', '#4a5a2a', 'taches', '#2a3214'],
			['Anguille électrique', 'serpent', '#3a3a3a', '#e08a3a', '#4a4a4a', 'degrade', '#f0c040'],
			['Arapaïma', 'long', '#4a5a4a', '#c8504a', '#b8403a', 'degrade', '#d86a5a']
		],
		legendaire: [
			['Brochet des brumes', 'long', '#a8b8b0', '#eef4f0', '#c8d8d0', 'degrade', '#ffffff'],
			['Lépisosté fantôme', 'rostre', '#d8dcd0', '#ffffff', '#c0c8bc', 'degrade', '#a0e0c0']
		]
	},
	tropiques: {
		commun: [
			['Demoiselle bleue', 'rond', '#2a6ae0', '#4a8af0', '#1a5ad0', 'aucun', '#000'],
			['Poisson-clown', 'classique', '#f07020', '#f8a050', '#f07020', 'rayures', '#ffffff'],
			['Gobie néon', 'long', '#2a2a3a', '#4a4a5a', '#3a3a4a', 'ligne', '#40d0f0'],
			['Sergent-major', 'rond', '#c8d040', '#f0f0d8', '#b8c030', 'rayures', '#2a2a2a'],
			['Poisson-papillon', 'rond', '#f0e050', '#fff8d0', '#f0c030', 'rayures', '#2a2a2a'],
			['Poisson-chirurgien bleu', 'rond', '#2a4ad0', '#3a5ae0', '#f0d030', 'degrade', '#1a1a4a']
		],
		'peu-commun': [
			['Poisson-ange royal', 'rond', '#f0a030', '#3a5ad0', '#2a4ab0', 'rayures', '#f0f0ff'],
			['Baliste picasso', 'rond', '#d8d0b0', '#f4f0e0', '#3a6ad0', 'rayures', '#2a2a2a'],
			['Poisson-lion', 'classique', '#c04a30', '#f0e0d0', '#d06a50', 'rayures', '#ffffff'],
			['Vivaneau rouge', 'classique', '#d03a3a', '#f8c0b0', '#c03030', 'aucun', '#000'],
			['Poisson-perroquet', 'classique', '#30b090', '#a0e0d0', '#e060a0', 'degrade', '#f0d040']
		],
		rare: [
			['Poisson-coffre jaune', 'rond', '#f0d020', '#fff0a0', '#e0c010', 'taches', '#2a2a2a'],
			['Carangue bleue', 'classique', '#5a7aa0', '#e0e8f0', '#3a6ad0', 'taches', '#2a4a8a'],
			['Barracuda', 'long', '#7a8a98', '#eef0f2', '#6a7a88', 'rayures', '#3a4450'],
			['Murène javanaise', 'serpent', '#8a8a4a', '#d8d8a0', '#7a7a3a', 'taches', '#2a2a14']
		],
		epique: [
			['Requin pointe noire', 'requin', '#8a8a80', '#f0f0ec', '#2a2a2a', 'degrade', '#5a5a54'],
			['Voilier', 'rostre', '#2a3a8a', '#e8eef8', '#3a5ad0', 'taches', '#6ab0f0'],
			['Napoléon', 'grosse-tete', '#3a8a8a', '#a0d8d0', '#2a7a7a', 'rayures', '#1a4a5a']
		],
		legendaire: [
			['Raie manta', 'plat', '#2a2a3a', '#f0f0f4', '#3a3a4a', 'degrade', '#5a5a6a'],
			['Napoléon doré', 'grosse-tete', '#e0b030', '#fff0b0', '#d0a020', 'rayures', '#f8e080']
		]
	},
	pole: {
		commun: [
			['Morue polaire', 'classique', '#8a8a7a', '#eceee8', '#9a9a8a', 'taches', '#4a4a40'],
			['Lançon', 'long', '#a8b8c0', '#f4f8fa', '#b8c8d0', 'ligne', '#6a7a88'],
			['Éperlan', 'long', '#b0c8c0', '#f0f8f4', '#c0d0c8', 'ligne', '#5a7a70'],
			['Liparis', 'rond', '#c8a8a0', '#f4e8e4', '#d0b0a8', 'aucun', '#000'],
			['Chaboisseau arctique', 'grosse-tete', '#6a6a5a', '#d8d4c0', '#7a7a6a', 'taches', '#2a2a20'],
			['Lycode', 'serpent', '#7a6a5a', '#d8c8b8', '#8a7a6a', 'rayures', '#3a3028']
		],
		'peu-commun': [
			['Morue ogac', 'classique', '#6a6a5a', '#e0ded4', '#7a7a6a', 'taches', '#3a3a30'],
			['Lompe', 'rond', '#5a7a5a', '#e0a050', '#4a6a4a', 'taches', '#2a3a2a'],
			['Raie arctique', 'plat', '#7a7064', '#ece8e0', '#6a6054', 'taches', '#3a3024'],
			['Omble arctique', 'classique', '#4a6a7a', '#e86a40', '#d85a30', 'taches', '#f0e0c0'],
			['Flétan du Groenland', 'plat', '#3a3a3a', '#d8d8d8', '#2a2a2a', 'aucun', '#000']
		],
		rare: [
			['Poisson des glaces', 'long', '#d8e4ea', '#f8fcff', '#c8d8e0', 'degrade', '#ffffff'],
			['Grenadier de roche', 'long', '#7a7a80', '#d8d8dc', '#6a6a70', 'aucun', '#000'],
			['Chimère', 'long', '#a0a8b0', '#e8ecf0', '#8a929a', 'taches', '#5a626a'],
			['Loup atlantique', 'grosse-tete', '#6a7280', '#d8dce0', '#5a6270', 'rayures', '#2a3240']
		],
		epique: [
			['Légine australe', 'classique', '#5a5a5a', '#d8d8d4', '#4a4a4a', 'degrade', '#8a8a8a'],
			['Requin dormeur du Pacifique', 'requin', '#5a5a52', '#c8c8c0', '#4a4a44', 'aucun', '#000'],
			['Requin du Groenland', 'requin', '#4a5058', '#b8bcc0', '#3a4048', 'taches', '#2a3038']
		],
		legendaire: [
			['Esturgeon des glaces', 'long', '#c8d8e4', '#f4f8fc', '#b0c4d4', 'degrade', '#ffffff', true],
			['Requin aurore', 'requin', '#2a5a6a', '#e8f4f0', '#3ad0a0', 'degrade', '#a060e0']
		]
	}
};

/**
 * Silhouettes 3D particulières. Par défaut, l'archétype vient de la forme
 * (fishModel.ts) ; les raies, rangées avec les poissons plats, sont des disques à plat.
 */
const MODEL_ARCHETYPES: Record<string, BodyArchetype> = {
	'Raie manta': 'raie',
	'Raie arctique': 'raie'
};

function slug(name: string): string {
	return name
		.normalize('NFD')
		.replace(/[̀-ͯ]/g, '')
		.replace(/œ/g, 'oe')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '');
}

function build(): Species[] {
	const list: Species[] = [];
	for (const zone of ZONE_IDS) {
		const catalog = CATALOG[zone];
		if (!catalog) continue;
		for (const rarity of RARITIES) {
			const entries = catalog[rarity];
			entries.forEach(([name, shape, body, belly, fin, pattern = 'aucun', patternColor = '#000', whiskers], i) => {
				// Valeur : de ×0,8 (le plus courant) à ×1,4 (le plus rare) de la valeur de la rareté.
				const spread = entries.length > 1 ? i / (entries.length - 1) : 0;
				const value = Math.round(RARITY_INFO[rarity].baseValue * ZONES[zone].valueMultiplier * (0.8 + 0.6 * spread));
				list.push({
					id: `${zone}:${slug(name)}`,
					zone,
					rarity,
					name,
					value,
					weight: 1 / (1 + 0.5 * i),
					reference: { length: REFERENCE[name][0], weight: REFERENCE[name][1] },
					look: { shape, body, belly, fin, pattern, patternColor, whiskers, archetype: MODEL_ARCHETYPES[name] }
				});
			});
		}
	}
	return list;
}

export const SPECIES: Species[] = build();
export const SPECIES_BY_ID: Record<string, Species> = Object.fromEntries(SPECIES.map((s) => [s.id, s]));

export function speciesIn(zone: ZoneId, rarity?: Rarity): Species[] {
	return SPECIES.filter((s) => s.zone === zone && (!rarity || s.rarity === rarity));
}

/** Tire un poisson dans une rareté, les premiers de la liste sortant plus souvent. */
export function pickSpecies(zone: ZoneId, rarity: Rarity, rng: () => number = Math.random): Species {
	const pool = speciesIn(zone, rarity);
	const total = pool.reduce((sum, s) => sum + s.weight, 0);
	let roll = rng() * total;
	for (const species of pool) {
		roll -= species.weight;
		if (roll < 0) return species;
	}
	return pool[pool.length - 1];
}

/**
 * Les anciennes sauvegardes notaient un poisson par rareté (« riviere:rare »).
 * On les convertit vers le premier poisson de cette rareté dans la zone.
 */
export function migrateFishId(id: string): string | null {
	if (SPECIES_BY_ID[id]) return id;
	const [zone, rarity] = id.split(':') as [ZoneId, Rarity];
	if (ZONE_IDS.includes(zone) && RARITIES.includes(rarity)) return speciesIn(zone, rarity)[0]?.id ?? null;
	return null;
}
