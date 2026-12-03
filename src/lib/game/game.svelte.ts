import { loadFromStorage, newGame, writeToStorage, clearStorage, type SaveData } from './save';
import { SHIP_BOUNCE, SHIP_STOP_SPEED, ZONE_BOATS, boatCanEnter, type ZoneId } from './data';
import { PORTS, type Port } from './map';
import { stepShip, type Motion } from './navigation';
import { playBump, playKnot, playRopeThrow } from './audio';
import {
	FREE,
	dockInReach,
	holdsShip,
	mooredAt,
	mooringShip,
	portOpenAt,
	startMooring,
	startUnmooring,
	stepMooring,
	type MooringState
} from './mooring';
import { teleport } from './progression';
import { HOUSES, boardingSpot, doorOf, houseNear, nearBoat, stepWalker, type House, type HouseKind, type Walker } from './village';
import { activeSchools, nearestSchool, schoolAt, schoolEpoch, type School } from './schools';
import type { Vec2 } from './map';
import type { MoveInput } from './movement';
import { fishingSpot } from './world';

const AUTOSAVE_MS = 5000;
/** Durée d'affichage du message « il te faut tel bateau » après avoir buté. */
const BLOCKED_MESSAGE_MS = 2500;

/** État global de la partie, chargé depuis le localStorage au démarrage. */
export class Game {
	data = $state<SaveData>(newGame());
	lastSavedAt = $state<number | null>(null);
	/** Vitesse du bateau (pas sauvegardée : on recharge toujours à l'arrêt). */
	motion = $state<Motion>({ vx: 0, vz: 0 });
	/** Dernière zone fermée contre laquelle on a buté, et quand. */
	blocked = $state<{ zone: ZoneId; at: number } | null>(null);
	/** Dernier choc contre la terre (pour l'animation : tangage, écume). */
	bump = $state<{ id: number; time: number; strength: number; normal: Vec2; at: Vec2 } | null>(null);
	#timer: ReturnType<typeof setInterval> | undefined;
	#clockTimer: ReturnType<typeof setInterval> | undefined;

	readonly speed = $derived(Math.hypot(this.motion.vx, this.motion.vz));
	readonly moving = $derived(this.speed > SHIP_STOP_SPEED);
	/** Amarrage (mooring.ts) : libre, approche, attache, amarré ou largage. */
	mooring = $state<MooringState>(mooredAt('riviere'));
	/** Port utilisable : seulement quand on est amarré à son ponton. */
	readonly port = $derived<Port | null>(portOpenAt(this.mooring) ? PORTS[portOpenAt(this.mooring)!] : null);
	/** Ponton où l'on peut s'amarrer maintenant (bateau libre, à portée), sinon null. */
	readonly dockNear = $derived<ZoneId | null>(this.mooring.phase === 'free' ? dockInReach(this.data.ship, this.data.zone) : null);
	readonly moored = $derived(this.mooring.phase === 'moored');

	/**
	 * Le pingouin à pied (ville des castors), ou null quand il est à bord.
	 * Pas sauvegardé : au rechargement, on se retrouve à bord, amarré.
	 */
	walker = $state<Walker | null>(null);
	/** On peut descendre à terre : amarré au ponton de la ville de départ. */
	readonly canDisembark = $derived(this.mooring.phase === 'moored' && this.mooring.dock === 'riviere' && !this.walker);
	/** La maison devant laquelle se tient le pingouin. */
	readonly house = $derived<House | null>(this.walker ? houseNear(this.walker) : null);
	/** Le pingouin est revenu au bout du ponton : il peut remonter à bord. */
	readonly atBoat = $derived(this.walker ? nearBoat(this.walker) : false);

	/** La maison où l'on est entré (on ne voit plus que son intérieur), ou null. */
	interior = $state<HouseKind | null>(null);
	/** Salle de l'aquarium affichée (une par zone). */
	aquariumRoom = $state(0);

	/** Entrer dans la maison devant laquelle on se tient. */
	enter(): boolean {
		if (!this.walker || !this.house || this.interior) return false;
		this.interior = this.house.kind;
		this.aquariumRoom = 0;
		return true;
	}

	/** Ressortir : le pingouin réapparaît devant la porte, dos à la maison. */
	leave(): boolean {
		if (!this.interior) return false;
		const house = HOUSES.find((h) => h.kind === this.interior)!;
		const door = doorOf(house);
		this.walker = { x: door.x, z: door.z, heading: house.angle, moving: false };
		this.interior = null;
		return true;
	}

	disembark(): boolean {
		if (!this.canDisembark) return false;
		this.stop();
		const spot = boardingSpot();
		// Il regarde vers la terre (le nord) en posant le pied sur le ponton.
		this.walker = { x: spot.x, z: spot.z, heading: Math.PI, moving: false };
		return true;
	}

	embark(): boolean {
		if (!this.walker || !this.atBoat) return false;
		this.walker = null;
		return true;
	}

	walk(input: MoveInput, delta: number) {
		if (!this.walker) return;
		const next = stepWalker(this.walker, input, delta);
		if (next !== this.walker) this.walker = next;
	}

	/** Horloge des bancs de poissons (ms), avancée chaque seconde. */
	clock = $state(Date.now());
	/** Poissons déjà pris dans chaque banc (en mémoire : les bancs bougent de toute façon). */
	schoolCatches = $state<Record<string, number>>({});
	readonly epoch = $derived(schoolEpoch(this.clock));
	/** Bancs de la zone, visibles seulement avec une boussole. */
	readonly schools = $derived<School[]>(this.data.compass > 0 ? activeSchools(this.data.zone, this.epoch, this.schoolCatches) : []);
	/** Le banc où se trouve le bateau. */
	readonly school = $derived<School | null>(schoolAt(this.schools, this.data.ship));
	readonly nearest = $derived(nearestSchool(this.schools, this.data.ship));

	/** Un poisson attiré par ce banc a été pêché. */
	schoolCatch(id: string) {
		this.schoolCatches = { ...this.schoolCatches, [id]: (this.schoolCatches[id] ?? 0) + 1 };
	}

	load() {
		this.walker = null;
		this.interior = null;
		this.data = loadFromStorage();
		this.motion = { vx: 0, vz: 0 };
		this.mooring = this.data.moored ? mooredAt(this.data.moored, this.data.ship) : FREE;
		this.lastSavedAt = this.data.savedAt || null;
	}

	/** S'amarrer au ponton à portée : le bateau glisse à sa place, puis les cordes sont lancées. */
	moor(): boolean {
		const next = startMooring(this.mooring, this.data.ship, this.data.zone);
		if (next === this.mooring) return false;
		this.mooring = next;
		this.stop();
		return true;
	}

	/** Larguer les amarres : les cordes reviennent à bord, puis on peut repartir. */
	unmoor(): boolean {
		const next = startUnmooring(this.mooring);
		if (next === this.mooring) return false;
		this.mooring = next;
		this.data.moored = null;
		playRopeThrow();
		return true;
	}

	/** Voyager vers le port d'une autre zone : on y arrive déjà amarré. */
	travel(zone: ZoneId): boolean {
		if (!teleport(this.data, zone)) return false;
		// On voyage toujours depuis le bateau : on y remonte d'abord.
		this.walker = null;
		this.interior = null;
		this.mooring = mooredAt(zone);
		this.stop();
		this.save();
		return true;
	}

	save() {
		if (writeToStorage($state.snapshot(this.data))) this.lastSavedAt = Date.now();
	}

	reset() {
		this.walker = null;
		this.interior = null;
		clearStorage();
		this.data = newGame();
		this.motion = { vx: 0, vz: 0 };
		this.mooring = mooredAt(this.data.zone);
		this.lastSavedAt = null;
	}

	/** Avance le bateau d'un pas de temps selon les touches (ou l'amarrage, qui le tient). */
	sail(input: MoveInput, delta: number) {
		if (holdsShip(this.mooring)) {
			this.#holdAtDock(delta);
			return;
		}
		const result = stepShip({
			ship: this.data.ship,
			motion: this.motion,
			input,
			delta,
			zone: this.data.zone,
			canEnter: (zone) => boatCanEnter(this.data.boat, zone)
		});
		const { ship } = this.data;
		if (result.ship.x !== ship.x || result.ship.z !== ship.z || result.ship.heading !== ship.heading) {
			this.data.ship = result.ship;
		}
		if (result.motion.vx !== this.motion.vx || result.motion.vz !== this.motion.vz) this.motion = result.motion;
		if (result.zone !== this.data.zone) {
			// Nouvelle zone : le bateau se transforme, le pingouin reprend sa place au bastingage.
			this.data.zone = result.zone;
			this.data.player = fishingSpot(result.zone);
		}
		// Choc assez fort contre la terre : animation et son (pas plus d'un toutes les `cooldown` s).
		if (result.bump && result.bump.strength >= SHIP_BOUNCE.minImpact) {
			const now = performance.now();
			if (!this.bump || now - this.bump.time > SHIP_BOUNCE.cooldown * 1000) {
				const intensity = result.bump.strength / ZONE_BOATS[this.data.zone].maxSpeed;
				this.bump = { id: (this.bump?.id ?? 0) + 1, time: now, ...result.bump, strength: intensity };
				playBump(intensity);
			}
		}
		if (result.blocked) {
			const now = performance.now();
			if (this.blocked?.zone !== result.blocked || now - this.blocked.at > 500) {
				this.blocked = { zone: result.blocked, at: now };
			}
		} else if (this.blocked && performance.now() - this.blocked.at > BLOCKED_MESSAGE_MS) {
			this.blocked = null;
		}
	}

	/** Pendant l'amarrage, le bateau suit sa trajectoire vers le ponton ; amarré, il ne bouge plus. */
	#holdAtDock(delta: number) {
		const before = this.mooring.phase;
		const next = stepMooring(this.mooring, delta);
		if (next !== this.mooring) this.mooring = next;
		if (before === 'approach' && next.phase === 'tying') playRopeThrow();
		if (before === 'tying' && next.phase === 'moored') {
			playKnot();
			this.data.moored = next.dock;
			this.save();
		}
		const ship = mooringShip(next);
		const current = this.data.ship;
		if (ship && (ship.x !== current.x || ship.z !== current.z || ship.heading !== current.heading)) this.data.ship = ship;
		if (this.motion.vx !== 0 || this.motion.vz !== 0) this.motion = { vx: 0, vz: 0 };
	}

	/** Arrêt net (pour lancer la ligne ou entrer au port). */
	stop() {
		this.motion = { vx: 0, vz: 0 };
	}

	startAutosave() {
		this.stopAutosave();
		this.#timer = setInterval(() => this.save(), AUTOSAVE_MS);
		this.#clockTimer = setInterval(() => (this.clock = Date.now()), 1000);
	}

	stopAutosave() {
		clearInterval(this.#timer);
		clearInterval(this.#clockTimer);
	}
}
