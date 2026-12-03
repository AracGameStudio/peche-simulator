import { loadFromStorage, newGame, writeToStorage, clearStorage, type SaveData } from './save';
import { PORT_RADIUS, SHIP_BOUNCE, SHIP_STOP_SPEED, ZONE_BOATS, boatCanEnter, type ZoneId } from './data';
import { portNear, type Port } from './map';
import { stepShip, type Motion } from './navigation';
import { playBump } from './audio';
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

	readonly speed = $derived(Math.hypot(this.motion.vx, this.motion.vz));
	readonly moving = $derived(this.speed > SHIP_STOP_SPEED);
	/** Port à portée du bateau, s'il y en a un. */
	readonly port = $derived<Port | null>(portNear(this.data.ship, PORT_RADIUS));

	load() {
		this.data = loadFromStorage();
		this.motion = { vx: 0, vz: 0 };
		this.lastSavedAt = this.data.savedAt || null;
	}

	save() {
		if (writeToStorage($state.snapshot(this.data))) this.lastSavedAt = Date.now();
	}

	reset() {
		clearStorage();
		this.data = newGame();
		this.motion = { vx: 0, vz: 0 };
		this.lastSavedAt = null;
	}

	/** Avance le bateau d'un pas de temps selon les touches. */
	sail(input: MoveInput, delta: number) {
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

	/** Arrêt net (pour lancer la ligne ou entrer au port). */
	stop() {
		this.motion = { vx: 0, vz: 0 };
	}

	startAutosave() {
		this.stopAutosave();
		this.#timer = setInterval(() => this.save(), AUTOSAVE_MS);
	}

	stopAutosave() {
		clearInterval(this.#timer);
	}
}
