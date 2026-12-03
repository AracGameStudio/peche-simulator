import type { Rarity, ZoneId } from './data';

/**
 * Sons synthétisés avec Web Audio (aucun fichier) : un « plouf » quand le
 * poisson sort de l'eau, puis une petite fanfare de découverte originale :
 * des notes qui montent, puis un accord qui scintille. Plus le poisson est
 * rare, plus la montée est longue.
 */

let context: AudioContext | null = null;
/** Bus de sortie : tout passe par master (coupé par le bouton son), la musique a son propre réglage. */
let master: GainNode | null = null;
let musicBus: GainNode | null = null;
let muted = readFlag('peche-simulator:muet');
let musicOff = readFlag('peche-simulator:musique-off');

function readFlag(key: string): boolean {
	try {
		return globalThis.localStorage?.getItem(key) === '1';
	} catch {
		return false; // stockage indisponible : son activé par défaut
	}
}

function writeFlag(key: string, value: boolean) {
	try {
		globalThis.localStorage?.setItem(key, value ? '1' : '0');
	} catch {
		// pas grave
	}
}

export function isMuted() {
	return muted;
}

export function setMuted(value: boolean) {
	muted = value;
	writeFlag('peche-simulator:muet', value);
	if (master && context) master.gain.setTargetAtTime(value ? 0 : 1, context.currentTime, 0.05);
}

export function isMusicOff() {
	return musicOff;
}

export function setMusicOff(value: boolean) {
	musicOff = value;
	writeFlag('peche-simulator:musique-off', value);
	if (musicBus && context) musicBus.gain.setTargetAtTime(value ? 0 : MUSIC_VOLUME, context.currentTime, 0.3);
}

/** À appeler pendant un clic ou une touche : les navigateurs exigent un geste pour démarrer le son. */
export function unlockAudio() {
	if (typeof AudioContext === 'undefined') return;
	if (!context) {
		context = new AudioContext();
		master = context.createGain();
		master.gain.value = muted ? 0 : 1;
		master.connect(context.destination);
		musicBus = context.createGain();
		musicBus.gain.value = musicOff ? 0 : MUSIC_VOLUME;
		musicBus.connect(master);
	}
	if (context.state === 'suspended') void context.resume();
}

const midiToHz = (note: number) => 440 * Math.pow(2, (note - 69) / 12);

function tone(
	ctx: AudioContext,
	note: number,
	start: number,
	duration: number,
	volume: number,
	type: OscillatorType,
	out: AudioNode = master!
) {
	const osc = ctx.createOscillator();
	const gain = ctx.createGain();
	osc.type = type;
	osc.frequency.value = midiToHz(note);
	gain.gain.setValueAtTime(0, start);
	gain.gain.linearRampToValueAtTime(volume, start + 0.015);
	gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
	osc.connect(gain).connect(out);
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
	if (!context || !master) return;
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
	noise.connect(filter).connect(gain).connect(master);
	noise.start(now);
}

/**
 * Choc doux de la coque contre la rive : un « bonk » de bois grave et un petit
 * clapotis. `intensity` va de 0 (frôlement) à 1 (choc à pleine vitesse).
 */
export function playBump(intensity: number) {
	if (!context || !master) return;
	const ctx = context;
	const now = ctx.currentTime;
	const volume = 0.1 + 0.15 * Math.min(1, Math.max(0, intensity));
	tone(ctx, 43, now, 0.25, volume, 'triangle');
	tone(ctx, 50, now + 0.01, 0.12, volume * 0.5, 'sine');
	const length = Math.floor(ctx.sampleRate * 0.25);
	const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
	const data = buffer.getChannelData(0);
	for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 3);
	const noise = ctx.createBufferSource();
	noise.buffer = buffer;
	const filter = ctx.createBiquadFilter();
	filter.type = 'lowpass';
	filter.frequency.value = 900;
	const gain = ctx.createGain();
	gain.gain.value = volume * 0.8;
	noise.connect(filter).connect(gain).connect(master);
	noise.start(now + 0.02);
}

/** Petit roulement de cloches pour un record battu. */
export function playRecord() {
	if (!context || !master) return;
	const ctx = context;
	const start = ctx.currentTime + 0.02;
	[84, 88, 91, 96, 91, 96].forEach((note, i) => tone(ctx, note, start + i * 0.07, 0.35, 0.05, 'sine'));
	for (const note of [72, 76, 79]) tone(ctx, note, start + 0.42, 0.9, 0.05, 'triangle');
}

export function playCatchJingle(rarity: Rarity) {
	if (!context || !master) return;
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

/**
 * Fanfare du poisson runique (composée pour le jeu) : un souffle magique qui
 * monte, une cascade lydienne (la quarte augmentée donne la couleur
 * « enchantée »), un petit motif joyeux sautillant, puis un grand accord
 * majeur 7 qui tient sous une pluie de clochettes. Environ 2,5 s.
 */
export function playRunicJingle() {
	if (!context || !master) return;
	const ctx = context;
	const start = ctx.currentTime + 0.05;

	// Souffle qui monte : bruit filtré dont la fréquence grimpe.
	const noise = ctx.createBufferSource();
	noise.buffer = noiseBuffer(ctx, 1);
	const sweep = ctx.createBiquadFilter();
	sweep.type = 'bandpass';
	sweep.Q.value = 6;
	sweep.frequency.setValueAtTime(400, start);
	sweep.frequency.exponentialRampToValueAtTime(6000, start + 0.55);
	const swoosh = ctx.createGain();
	swoosh.gain.setValueAtTime(0.0001, start);
	swoosh.gain.exponentialRampToValueAtTime(0.25, start + 0.35);
	swoosh.gain.exponentialRampToValueAtTime(0.0001, start + 0.7);
	noise.connect(sweep).connect(swoosh).connect(master);
	noise.start(start);
	noise.stop(start + 0.75);

	// Cascade lydienne (do ré mi fa# sol la si do), très rapide.
	const LYDIAN = [0, 2, 4, 6, 7, 9, 11, 12, 14, 16];
	LYDIAN.forEach((step, i) => {
		tone(ctx, 72 + step, start + i * 0.045, 0.2, 0.07, 'triangle');
		tone(ctx, 84 + step, start + i * 0.045, 0.12, 0.025, 'sine');
	});

	// Motif sautillant : sol, si, ré... et un grand mi en haut.
	const motif = start + LYDIAN.length * 0.045 + 0.06;
	const MOTIF: [number, number, number][] = [
		[79, 0, 0.12],
		[83, 0.13, 0.12],
		[86, 0.26, 0.1],
		[83, 0.38, 0.08],
		[86, 0.47, 0.1],
		[88, 0.6, 0.7]
	];
	for (const [note, at, length] of MOTIF) {
		tone(ctx, note, motif + at, length, 0.05, 'square');
		tone(ctx, note - 12, motif + at, length, 0.09, 'triangle');
	}

	// Grand accord do majeur 7 (avec la quarte augmentée) qui tient.
	const chord = motif + 0.6;
	for (const note of [48, 60, 64, 67, 71, 78]) tone(ctx, note, chord, 1.5, 0.055, 'triangle');
	tone(ctx, 88 + 12, chord, 1.2, 0.02, 'sine');

	// Pluie de clochettes (motif fixe : toujours la même fanfare).
	const BELLS = [96, 100, 103, 98, 102, 107, 100, 105, 103, 108, 101, 106];
	BELLS.forEach((note, i) => tone(ctx, note, chord + 0.08 + i * 0.09, 0.25, 0.022, 'sine'));
}

/** Corde lancée : un souffle court qui file (on lance ou on récupère les amarres). */
export function playRopeThrow() {
	if (!context || !master) return;
	const ctx = context;
	const start = ctx.currentTime + 0.02;
	const noise = ctx.createBufferSource();
	noise.buffer = noiseBuffer(ctx, 0.6);
	const filter = ctx.createBiquadFilter();
	filter.type = 'bandpass';
	filter.Q.value = 2.5;
	filter.frequency.setValueAtTime(1800, start);
	filter.frequency.exponentialRampToValueAtTime(700, start + 0.45);
	const gain = ctx.createGain();
	gain.gain.setValueAtTime(0.0001, start);
	gain.gain.exponentialRampToValueAtTime(0.18, start + 0.08);
	gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.5);
	noise.connect(filter).connect(gain).connect(master);
	noise.start(start);
	noise.stop(start + 0.55);
}

/** Corde attachée : deux petits coups de bois sur la bitte et un grincement de corde qui se tend. */
export function playKnot() {
	if (!context || !master) return;
	const ctx = context;
	const start = ctx.currentTime + 0.02;
	tone(ctx, 58, start, 0.09, 0.14, 'triangle');
	tone(ctx, 61, start + 0.12, 0.09, 0.12, 'triangle');
	const creak = ctx.createOscillator();
	creak.type = 'sawtooth';
	creak.frequency.setValueAtTime(140, start + 0.25);
	creak.frequency.linearRampToValueAtTime(95, start + 0.6);
	const filter = ctx.createBiquadFilter();
	filter.type = 'bandpass';
	filter.frequency.value = 900;
	filter.Q.value = 4;
	const gain = ctx.createGain();
	gain.gain.setValueAtTime(0.0001, start + 0.25);
	gain.gain.exponentialRampToValueAtTime(0.05, start + 0.32);
	gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.62);
	creak.connect(filter).connect(gain).connect(master);
	creak.start(start + 0.25);
	creak.stop(start + 0.65);
}

/* ------------------------------------------------------------------ */
/* Ambiance : eau et mouettes selon la zone                            */
/* ------------------------------------------------------------------ */


interface WaterSound {
	filter: BiquadFilterType;
	frequency: number;
	/** Volume moyen et amplitude de la houle. */
	level: number;
	swell: number;
	/** Rythme de la houle, en Hz. */
	rate: number;
	/** Secondes entre deux cris de mouette (min, max). */
	gulls: [number, number];
}

const WATER_SOUNDS: Record<ZoneId, WaterSound> = {
	riviere: { filter: 'bandpass', frequency: 1400, level: 0.05, swell: 0.02, rate: 0.9, gulls: [18, 30] },
	lac: { filter: 'lowpass', frequency: 450, level: 0.05, swell: 0.025, rate: 0.15, gulls: [16, 28] },
	fleuve: { filter: 'lowpass', frequency: 800, level: 0.07, swell: 0.03, rate: 0.35, gulls: [10, 20] },
	mer: { filter: 'lowpass', frequency: 900, level: 0.1, swell: 0.08, rate: 0.12, gulls: [4, 9] },
	ocean: { filter: 'lowpass', frequency: 650, level: 0.13, swell: 0.1, rate: 0.08, gulls: [7, 14] },
	marecage: { filter: 'lowpass', frequency: 600, level: 0.05, swell: 0.02, rate: 0.2, gulls: [25, 40] },
	tropiques: { filter: 'lowpass', frequency: 1000, level: 0.09, swell: 0.07, rate: 0.14, gulls: [6, 12] },
	pole: { filter: 'lowpass', frequency: 500, level: 0.11, swell: 0.08, rate: 0.1, gulls: [12, 22] }
};

let water: { source: AudioBufferSourceNode; filter: BiquadFilterNode; gain: GainNode; lfo: OscillatorNode; depth: GainNode } | null = null;
let gullTimer: ReturnType<typeof setTimeout> | undefined;
let currentZone: ZoneId = 'riviere';

function noiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
	const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
	const data = buffer.getChannelData(0);
	// Bruit « brun » : plus doux que le bruit blanc, proche du ressac.
	let last = 0;
	for (let i = 0; i < data.length; i++) {
		last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
		data[i] = last * 3.5;
	}
	return buffer;
}

function startWater() {
	if (!context || !master || water) return;
	const ctx = context;
	const source = ctx.createBufferSource();
	source.buffer = noiseBuffer(ctx, 4);
	source.loop = true;
	const filter = ctx.createBiquadFilter();
	const gain = ctx.createGain();
	const lfo = ctx.createOscillator();
	const depth = ctx.createGain();
	lfo.connect(depth).connect(gain.gain);
	source.connect(filter).connect(gain).connect(master);
	source.start();
	lfo.start();
	water = { source, filter, gain, lfo, depth };
}

function applyZone(zone: ZoneId) {
	if (!context || !water) return;
	const sound = WATER_SOUNDS[zone];
	const now = context.currentTime;
	water.filter.type = sound.filter;
	water.filter.frequency.setTargetAtTime(sound.frequency, now, 0.5);
	water.gain.gain.setTargetAtTime(sound.level, now, 0.8);
	water.depth.gain.setTargetAtTime(sound.swell, now, 0.8);
	water.lfo.frequency.setTargetAtTime(sound.rate, now, 0.5);
}

/** Cri de mouette : deux ou trois « kiaou » qui glissent vers le grave. */
export function playGull() {
	if (!context || !master) return;
	const ctx = context;
	const calls = 2 + Math.floor(Math.random() * 2);
	const pitch = 0.9 + Math.random() * 0.25;
	for (let i = 0; i < calls; i++) {
		const start = ctx.currentTime + 0.05 + i * 0.32;
		const osc = ctx.createOscillator();
		const vibrato = ctx.createOscillator();
		const vibratoDepth = ctx.createGain();
		const filter = ctx.createBiquadFilter();
		const gain = ctx.createGain();
		osc.type = 'triangle';
		osc.frequency.setValueAtTime(1900 * pitch, start);
		osc.frequency.exponentialRampToValueAtTime(1050 * pitch, start + 0.26);
		vibrato.frequency.value = 28;
		vibratoDepth.gain.value = 40;
		vibrato.connect(vibratoDepth).connect(osc.frequency);
		filter.type = 'bandpass';
		filter.frequency.value = 1500;
		filter.Q.value = 1.2;
		gain.gain.setValueAtTime(0, start);
		gain.gain.linearRampToValueAtTime(0.035, start + 0.03);
		gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.28);
		osc.connect(filter).connect(gain).connect(master);
		osc.start(start);
		vibrato.start(start);
		osc.stop(start + 0.3);
		vibrato.stop(start + 0.3);
	}
}

function scheduleGull() {
	clearTimeout(gullTimer);
	const [min, max] = WATER_SOUNDS[currentZone].gulls;
	gullTimer = setTimeout(() => {
		playGull();
		scheduleGull();
	}, (min + Math.random() * (max - min)) * 1000);
}

/* ------------------------------------------------------------------ */
/* Musique : petite mélodie douce et nostalgique, composée pour le jeu */
/* ------------------------------------------------------------------ */

const MUSIC_VOLUME = 0.55;
const BPM = 68;
const BEAT = 60 / BPM;

/** Accords (notes MIDI) : une mesure chacun, huit mesures en boucle. */
const CHORDS = [
	[50, 57, 61, 66], // Ré maj7
	[47, 54, 57, 62], // Si m7
	[43, 50, 54, 59], // Sol maj7
	[45, 52, 57, 61], // La
	[50, 57, 61, 66], // Ré maj7
	[42, 49, 54, 57], // Fa# m7
	[43, 50, 54, 59], // Sol maj7
	[45, 52, 55, 61] // La 7
];

/** Mélodie : [note MIDI, temps de départ dans la boucle, durée] en temps. */
const MELODY: [number, number, number][] = [
	[78, 0, 1.5], [76, 1.5, 0.5], [74, 2, 1], [69, 3, 1],
	[71, 4, 1.5], [73, 5.5, 0.5], [74, 6, 1], [78, 7, 1],
	[76, 8, 2], [74, 10, 0.5], [71, 10.5, 0.5], [74, 11, 1],
	[73, 12, 2.5], [69, 14.5, 0.5], [76, 15, 1],
	[78, 16, 1], [81, 17, 1], [78, 18, 1], [76, 19, 1],
	[73, 20, 1.5], [76, 21.5, 0.5], [81, 22, 1], [78, 23, 1],
	[79, 24, 1], [78, 25, 1], [76, 26, 1], [74, 27, 1],
	[76, 28, 2], [73, 30, 1], [69, 31, 1]
];
const LOOP_BEATS = 32;

let musicTimer: ReturnType<typeof setInterval> | undefined;
let nextLoopAt = 0;

/** Nappe douce : deux ondes un peu désaccordées, attaque et relâche lentes. */
function pad(ctx: AudioContext, notes: number[], start: number, duration: number) {
	const filter = ctx.createBiquadFilter();
	filter.type = 'lowpass';
	filter.frequency.value = 900;
	const gain = ctx.createGain();
	gain.gain.setValueAtTime(0, start);
	gain.gain.linearRampToValueAtTime(0.022, start + duration * 0.3);
	gain.gain.linearRampToValueAtTime(0.0, start + duration * 1.05);
	filter.connect(gain).connect(musicBus!);
	for (const note of notes) {
		for (const detune of [-6, 6]) {
			const osc = ctx.createOscillator();
			osc.type = 'triangle';
			osc.frequency.value = midiToHz(note);
			osc.detune.value = detune;
			osc.connect(filter);
			osc.start(start);
			osc.stop(start + duration * 1.1);
		}
	}
}

/** Boîte à musique : son pur qui s'éteint doucement, avec une harmonique. */
function musicBox(ctx: AudioContext, note: number, start: number) {
	tone(ctx, note, start, 1.6, 0.05, 'sine', musicBus!);
	tone(ctx, note + 12, start, 0.6, 0.012, 'sine', musicBus!);
}

function scheduleLoop(start: number) {
	if (!context) return;
	const ctx = context;
	CHORDS.forEach((chord, bar) => {
		const t = start + bar * 4 * BEAT;
		pad(ctx, chord.slice(1), t, 4 * BEAT);
		tone(ctx, chord[0], t, 3.5 * BEAT, 0.05, 'sine', musicBus!); // basse
		tone(ctx, chord[0] + 12, t + 2 * BEAT, 1.5 * BEAT, 0.02, 'sine', musicBus!);
	});
	for (const [note, beat] of MELODY) musicBox(ctx, note, start + beat * BEAT);
}

function startMusic() {
	if (!context || musicTimer) return;
	nextLoopAt = context.currentTime + 0.5;
	const tick = () => {
		if (!context) return;
		// On prépare la boucle suivante un peu avant la fin de la précédente.
		if (context.currentTime > nextLoopAt - 2) {
			scheduleLoop(nextLoopAt);
			nextLoopAt += LOOP_BEATS * BEAT;
		}
	};
	tick();
	musicTimer = setInterval(tick, 500);
}

/** Lance l'ambiance (eau, mouettes, musique). À appeler pendant un clic, par exemple sur « Jouer ». */
export function startAmbience(zone: ZoneId) {
	unlockAudio();
	currentZone = zone;
	startWater();
	applyZone(zone);
	scheduleGull();
	startMusic();
}

export function setAmbienceZone(zone: ZoneId) {
	if (zone === currentZone) return;
	currentZone = zone;
	applyZone(zone);
	scheduleGull();
}
