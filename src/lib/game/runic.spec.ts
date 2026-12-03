import { describe, expect, it } from 'vitest';
import { CATCH_ANIMATION, RUNIC } from './data';
import { fish, fishValue, rollRunic, type Rng } from './dice';
import { castLine, inventoryCount, inventoryValue, recordCatch, sellAll } from './progression';
import { newGame, parseSave, serializeSave } from './save';
import { catchPose, resultDuration, secondsSinceReveal, timelineAt, CAST_TIME, reelDuration } from './fishing';
import { SPECIES_BY_ID } from './species';

/** Générateur pseudo-aléatoire reproductible (mulberry32). */
function seeded(seed: number): Rng {
	let s = seed >>> 0;
	return () => {
		s = (s + 0x6d2b79f5) >>> 0;
		let t = s;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** Rejoue `values` dans l'ordre, puis remplace le n-ième tirage par `replacement`. */
function replay(values: number[], index: number, replacement: number): Rng {
	let i = 0;
	return () => {
		const v = i === index ? replacement : values[i];
		i++;
		return v;
	};
}

/** Enregistre les tirages d'un générateur. */
function recording(rng: Rng): { rng: Rng; values: number[] } {
	const values: number[] = [];
	return { values, rng: () => { const v = rng(); values.push(v); return v; } };
}

describe('tirage runique', () => {
	it('est runique sous la chance, et pas au-dessus', () => {
		expect(rollRunic(() => 0)).toBe(true);
		expect(rollRunic(() => RUNIC.chance * 0.99)).toBe(true);
		expect(rollRunic(() => RUNIC.chance)).toBe(false);
		expect(rollRunic(() => 0.5)).toBe(false);
	});

	it('le mode forcé rend toute prise runique', () => {
		expect(rollRunic(() => 0.99, true)).toBe(true);
	});

	it('est tiré en dernier : il ne change ni la rareté, ni l\'espèce, ni les mensurations', () => {
		const state = newGame();
		state.dice = [20, 20, 12];
		for (let seed = 1; seed <= 30; seed++) {
			const rec = recording(seeded(seed));
			fish(state, 'riviere', rec.rng);
			const last = rec.values.length - 1;
			const runic = fish(state, 'riviere', replay(rec.values, last, 0));
			const normal = fish(state, 'riviere', replay(rec.values, last, 0.99));
			expect(runic.runic).toBe(true);
			expect(normal.runic).toBe(false);
			expect(runic.rarity).toBe(normal.rarity);
			expect(runic.fishId).toBe(normal.fishId);
			expect(runic.measure).toEqual(normal.measure);
			expect(runic.roll).toEqual(normal.roll);
		}
	});

	it('le mode forcé consomme le même tirage : même suite de poissons qu\'en mode normal', () => {
		const state = newGame();
		const a = seeded(7);
		const b = seeded(7);
		for (let i = 0; i < 200; i++) {
			const normal = fish(state, 'riviere', a);
			const forced = fish(state, 'riviere', b, { forceRunic: true });
			expect(forced.runic).toBe(true);
			expect(forced.fishId).toBe(normal.fishId);
			expect(forced.measure).toEqual(normal.measure);
		}
	});

	it('sort environ une fois sur 256', () => {
		const state = newGame();
		const rng = seeded(42);
		const casts = 100_000;
		let runics = 0;
		for (let i = 0; i < casts; i++) if (fish(state, 'riviere', rng).runic) runics++;
		// Attendu : 390,6 ; écart-type ≈ 19,7 : on tolère ±4 écarts-types.
		expect(Math.abs(runics - casts * RUNIC.chance)).toBeLessThan(80);
	});
});

describe('valeur', () => {
	it('un poisson runique vaut RUNIC.valueMultiplier fois plus', () => {
		const state = newGame();
		const rec = recording(seeded(3));
		const normal = fish(state, 'riviere', rec.rng);
		const runic = fish(state, 'riviere', replay(rec.values, rec.values.length - 1, 0));
		expect(normal.value).toBe(normal.species.value);
		expect(runic.value).toBe(normal.species.value * RUNIC.valueMultiplier);
		expect(fishValue(10, true)).toBe(10 * RUNIC.valueMultiplier);
		expect(fishValue(10, false)).toBe(10);
	});

	it('l\'inventaire et la vente comptent les runiques à leur vraie valeur', () => {
		const state = newGame();
		const normal = castLine(state, seeded(1))!;
		const runic = castLine(state, seeded(2), { forceRunic: true })!;
		expect(state.runicInventory[runic.fishId]).toBe(1);
		expect(inventoryCount(state)).toBe(2);
		const expected = normal.value + SPECIES_BY_ID[runic.fishId].value * RUNIC.valueMultiplier;
		expect(runic.value).toBe(SPECIES_BY_ID[runic.fishId].value * RUNIC.valueMultiplier);
		expect(inventoryValue(state.inventory, state.runicInventory)).toBe(expected);
		expect(sellAll(state)).toBe(expected);
		expect(state.money).toBe(expected);
		expect(state.runicInventory).toEqual({});
		expect(inventoryCount(state)).toBe(0);
	});
});

describe('carnet et sauvegarde', () => {
	it('retient par espèce qu\'on a pêché un runique, et marque la prise dans l\'historique', () => {
		const state = newGame();
		const normal = castLine(state, seeded(5))!;
		expect(state.runics).toEqual({});
		expect(state.log[normal.fishId].at(-1)?.runic).toBeUndefined();

		const result = fish(state, state.zone, seeded(5), { forceRunic: true });
		expect(result.fishId).toBe(normal.fishId); // même graine : même poisson, version runique
		recordCatch(state, result, 1234);
		expect(state.runics[result.fishId]).toBe(1);
		// Le runique compte aussi comme une prise de l'espèce.
		expect(state.journal[result.fishId]).toBe(2);
		expect(state.log[result.fishId].at(-1)).toMatchObject({ at: 1234, runic: true });
		// Une espèce jamais pêchée en runique n'a rien.
		expect(Object.keys(state.runics)).toEqual([result.fishId]);
	});

	it('le drapeau runique survit à la sauvegarde', () => {
		const state = newGame();
		const result = castLine(state, seeded(9), { forceRunic: true })!;
		const loaded = parseSave(serializeSave(state));
		expect(loaded.runics).toEqual({ [result.fishId]: 1 });
		expect(loaded.runicInventory).toEqual({ [result.fishId]: 1 });
		expect(loaded.log[result.fishId].at(-1)?.runic).toBe(true);
	});

	it('une ancienne sauvegarde sans champ runique : rien de runique', () => {
		const old = newGame();
		castLine(old, seeded(11));
		const raw = JSON.parse(serializeSave(old));
		delete raw.runics;
		delete raw.runicInventory;
		const loaded = parseSave(JSON.stringify(raw));
		expect(loaded.runics).toEqual({});
		expect(loaded.runicInventory).toEqual({});
		expect(loaded.inventory).toEqual(old.inventory);
		for (const entries of Object.values(loaded.log)) {
			for (const e of entries) expect(e.runic).toBeUndefined();
		}
	});

	it('ignore un faux drapeau runique dans l\'historique', () => {
		const state = newGame();
		const result = castLine(state, seeded(12))!;
		const raw = JSON.parse(serializeSave(state));
		raw.log[result.fishId][0].runic = 'oui';
		expect(parseSave(JSON.stringify(raw)).log[result.fishId][0].runic).toBeUndefined();
	});
});

describe('présentation', () => {
	it('dure RUNIC.extraDuration de plus pour un runique', () => {
		expect(resultDuration(false)).toBe(CATCH_ANIMATION.duration);
		expect(resultDuration(true)).toBe(CATCH_ANIMATION.duration + RUNIC.extraDuration);
		const t = CATCH_ANIMATION.duration + RUNIC.extraDuration / 2;
		expect(catchPose(t, 'rare').stage).toBe('gone');
		expect(catchPose(t, 'rare', true).stage).toBe('show');
		expect(catchPose(resultDuration(true), 'rare', true).stage).toBe('gone');
	});

	it('la phase résultat suit la durée choisie', () => {
		const wait = 1;
		const reveal = CAST_TIME + wait + reelDuration(2);
		const long = resultDuration(true);
		const at = reveal + CATCH_ANIMATION.duration + 0.5;
		expect(timelineAt(at, wait, 2).phase).toBe('idle');
		const timeline = timelineAt(at, wait, 2, long);
		expect(timeline.phase).toBe('result');
		expect(secondsSinceReveal(timeline, long)).toBeCloseTo(CATCH_ANIMATION.duration + 0.5, 5);
	});
});
