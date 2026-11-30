import type { Rarity } from './data';

/**
 * Sons synthétisés avec Web Audio (aucun fichier) : un « plouf » quand le
 * poisson sort de l'eau, puis une petite fanfare de découverte originale :
 * des notes qui montent, puis un accord qui scintille. Plus le poisson est
 * rare, plus la montée est longue.
 */

let context: AudioContext | null = null;
let muted = false;

try {
	muted = globalThis.localStorage?.getItem('peche-simulator:muet') === '1';
} catch {
	// stockage indisponible : son activé par défaut
}

export function isMuted() {
	return muted;
}

export function setMuted(value: boolean) {
	muted = value;
	try {
		globalThis.localStorage?.setItem('peche-simulator:muet', value ? '1' : '0');
	} catch {
		// pas grave
	}
}

/** À appeler pendant un clic ou une touche : les navigateurs exigent un geste pour démarrer le son. */
export function unlockAudio() {
	if (typeof AudioContext === 'undefined') return;
	context ??= new AudioContext();
	if (context.state === 'suspended') void context.resume();
}

const midiToHz = (note: number) => 440 * Math.pow(2, (note - 69) / 12);

function tone(ctx: AudioContext, note: number, start: number, duration: number, volume: number, type: OscillatorType) {
	const osc = ctx.createOscillator();
	const gain = ctx.createGain();
	osc.type = type;
	osc.frequency.value = midiToHz(note);
	gain.gain.setValueAtTime(0, start);
	gain.gain.linearRampToValueAtTime(volume, start + 0.015);
	gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
	osc.connect(gain).connect(ctx.destination);
	osc.start(start);
	osc.stop(start + duration + 0.05);
}

/** Nombre de notes montantes selon la rareté. */
const RUN_LENGTH: Record<Rarity, number> = {
	commun: 3,
	'peu-commun': 4,
	rare: 5,
	epique: 6,
	legendaire: 8
};

/** Gamme pentatonique majeure en demi-tons, sur deux octaves. */
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const BASE = 67; // sol

export function playSplash() {
	if (muted || !context) return;
	const ctx = context;
	const now = ctx.currentTime;
	const length = Math.floor(ctx.sampleRate * 0.35);
	const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
	const data = buffer.getChannelData(0);
	for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 2);
	const noise = ctx.createBufferSource();
	noise.buffer = buffer;
	const filter = ctx.createBiquadFilter();
	filter.type = 'bandpass';
	filter.frequency.setValueAtTime(1800, now);
	filter.frequency.exponentialRampToValueAtTime(400, now + 0.3);
	const gain = ctx.createGain();
	gain.gain.value = 0.35;
	noise.connect(filter).connect(gain).connect(ctx.destination);
	noise.start(now);
}

export function playCatchJingle(rarity: Rarity) {
	if (muted || !context) return;
	const ctx = context;
	const start = ctx.currentTime + 0.05;
	const run = RUN_LENGTH[rarity];
	const step = 0.075;

	// Montée rapide.
	for (let i = 0; i < run; i++) {
		tone(ctx, BASE + SCALE[i + (rarity === 'legendaire' ? 1 : 0)], start + i * step, 0.18, 0.12, 'triangle');
	}

	// Accord final qui tient, avec un scintillement aigu.
	const chordStart = start + run * step + 0.04;
	const top = BASE + SCALE[run];
	const hold = 0.5 + run * 0.08;
	for (const offset of [-12, -5, 0, 4]) tone(ctx, top + offset, chordStart, hold, 0.08, 'triangle');
	tone(ctx, top + 12, chordStart, hold * 0.8, 0.04, 'sine');
	for (let i = 0; i < Math.min(run, 6); i++) {
		tone(ctx, top + 12 + SCALE[i % 5], chordStart + 0.05 + i * 0.06, 0.12, 0.025, 'sine');
	}
}
