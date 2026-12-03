import { COMPASSES, RARITIES, SCHOOLS, ZONE_IDS, type Rarity, type ZoneId } from './data';
import { fish, type Loadout, type Rng } from './dice';
import { DOCKS } from './docks';
import { WORLD_DEPTH, WORLD_WIDTH, isWater, zonesAt, type Vec2 } from './map';
import { speciesIn, SPECIES_BY_ID, type Species } from './species';

/**
 * Bancs de poissons. Leur place et leur poisson sont une fonction pure de la
 * zone et de l'« époque » (le temps découpé en tranches de SCHOOLS.lifetime
 * secondes) : pas besoin de les sauvegarder, et tout le monde les voit au même
 * endroit pendant une époque. Seuls les poissons déjà pris dans un banc sont
 * comptés à part (en mémoire), pour qu'il se disperse une fois vidé.
 */

export interface School {
	/** Unique pour une zone et une époque. */
	id: string;
	zone: ZoneId;
	x: number;
	z: number;
	radius: number;
	speciesId: string;
	rarity: Rarity;
	/** Poissons du banc avant qu'il se disperse. */
	size: number;
}

/** Ce que la boussole dit d'un banc, selon son niveau. */
export interface SchoolInfo {
	rarity: Rarity | null;
	species: Species | null;
	remaining: number | null;
	/** Probabilité de pêcher le poisson du banc à chaque lancer (0 à 1). */
	chance: number | null;
}

export const schoolEpoch = (nowMs: number) => Math.floor(nowMs / (SCHOOLS.lifetime * 1000));

/** Secondes avant que les bancs changent de place. */
export const secondsToNextEpoch = (nowMs: number) => SCHOOLS.lifetime - (nowMs / 1000) % SCHOOLS.lifetime;

/** Petit générateur pseudo-aléatoire reproductible (mulberry32). */
export function seededRng(seed: number): Rng {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function hash(text: string): number {
	let h = 2166136261;
	for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
	return h >>> 0;
}

const GRID = 2;
let spots: Map<ZoneId, Vec2[]> | null = null;

/**
 * Endroits où un banc peut se poser dans chaque zone : dans l'eau de la zone
 * (qui en est la zone principale), loin de la terre sur tout le cercle, et loin
 * des pontons. Calculé une seule fois.
 */
export function schoolSpots(zone: ZoneId): Vec2[] {
	if (!spots) {
		spots = new Map(ZONE_IDS.map((z) => [z, [] as Vec2[]]));
		for (let x = GRID / 2; x < WORLD_WIDTH; x += GRID) {
			for (let z = GRID / 2; z < WORLD_DEPTH; z += GRID) {
				const here = zonesAt({ x, z })[0];
				if (!here) continue;
				const r = SCHOOLS.radius[here] + 0.5;
				const dock = DOCKS[here].start;
				if (Math.hypot(dock.x - x, dock.z - z) < SCHOOLS.dockClearance + r) continue;
				let open = true;
				for (let k = 0; k < 8 && open; k++) {
					const a = (k / 8) * Math.PI * 2;
					const q = { x: x + Math.cos(a) * r, z: z + Math.sin(a) * r };
					open = isWater(q) && zonesAt(q).includes(here);
				}
				if (open) spots.get(here)!.push({ x, z });
			}
		}
	}
	return spots.get(zone)!;
}

function pickWeighted<T>(items: T[], weight: (item: T) => number, rng: Rng): T {
	const total = items.reduce((s, i) => s + weight(i), 0);
	let roll = rng() * total;
	for (const item of items) {
		roll -= weight(item);
		if (roll < 0) return item;
	}
	return items[items.length - 1];
}

const cache = new Map<string, School[]>();

/** Les bancs d'une zone pendant une époque. */
export function schoolsFor(zone: ZoneId, epoch: number): School[] {
	const key = `${zone}:${epoch}`;
	const known = cache.get(key);
	if (known) return known;
	const rng = seededRng(hash(key));
	const places = schoolSpots(zone);
	const radius = SCHOOLS.radius[zone];
	const schools: School[] = [];
	for (let attempt = 0; schools.length < SCHOOLS.perZone && attempt < 60 && places.length; attempt++) {
		const at = places[Math.floor(rng() * places.length)];
		// Les bancs d'une zone ne se touchent pas.
		if (schools.some((s) => Math.hypot(s.x - at.x, s.z - at.z) < radius * 2.5)) continue;
		const rarity = pickWeighted([...RARITIES], (r) => SCHOOLS.rarityWeight[r], rng);
		const species = pickWeighted(speciesIn(zone, rarity), (s) => s.weight, rng);
		schools.push({
			id: `${key}:${schools.length}`,
			zone,
			x: at.x,
			z: at.z,
			radius,
			speciesId: species.id,
			rarity,
			size: SCHOOLS.size[rarity]
		});
	}
	if (cache.size > 64) cache.clear();
	cache.set(key, schools);
	return schools;
}

/** Bancs encore là (pas vidés). `caught` : poissons déjà pris par banc. */
export function activeSchools(zone: ZoneId, epoch: number, caught: Record<string, number>): School[] {
	return schoolsFor(zone, epoch).filter((s) => (caught[s.id] ?? 0) < s.size);
}

/** Le banc dans lequel on se trouve (le bateau doit être dans son cercle). */
export function schoolAt(schools: School[], q: Vec2): School | null {
	return schools.find((s) => Math.hypot(s.x - q.x, s.z - q.z) <= s.radius) ?? null;
}

export function nearestSchool(schools: School[], q: Vec2): { school: School; distance: number } | null {
	let best: { school: School; distance: number } | null = null;
	for (const school of schools) {
		const distance = Math.max(0, Math.hypot(school.x - q.x, school.z - q.z) - school.radius);
		if (!best || distance < best.distance) best = { school, distance };
	}
	return best;
}

/** Attirance du banc : probabilité que son poisson morde quand la rareté tombe juste. */
export function schoolFocus(school: Pick<School, 'rarity'>, compass: number): number {
	if (compass <= 0) return 0;
	return Math.min(0.95, SCHOOLS.focus[school.rarity] + COMPASSES[compass].focusBonus);
}

const chanceCache = new Map<string, number>();

/**
 * Probabilité de pêcher le poisson du banc à un lancer, avec cet équipement.
 * Estimée sur un grand nombre de lancers simulés (toujours les mêmes, pour un
 * chiffre stable), puis gardée en cache.
 */
export function schoolChance(loadout: Loadout, school: School, compass: number, samples = 6000): number {
	const key = `${loadout.dice.join(',')}|${loadout.rod}|${loadout.bait}|${school.zone}|${school.speciesId}|${compass}`;
	const known = chanceCache.get(key);
	if (known !== undefined) return known;
	const focus = { speciesId: school.speciesId, focus: schoolFocus(school, compass) };
	const rng = seededRng(hash(key));
	let hits = 0;
	for (let i = 0; i < samples; i++) if (fish(loadout, school.zone, rng, { school: focus }).fishId === school.speciesId) hits++;
	const chance = hits / samples;
	if (chanceCache.size > 200) chanceCache.clear();
	chanceCache.set(key, chance);
	return chance;
}

/** Ce que la boussole révèle d'un banc. */
export function schoolInfo(school: School, compass: number, loadout: Loadout, caught: number): SchoolInfo {
	return {
		rarity: compass >= 2 ? school.rarity : null,
		species: compass >= 3 ? SPECIES_BY_ID[school.speciesId] : null,
		remaining: compass >= 3 ? Math.max(0, school.size - caught) : null,
		chance: compass >= 4 ? schoolChance(loadout, school, compass) : null
	};
}
