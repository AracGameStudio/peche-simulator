import { describe, expect, it } from 'vitest';
import { formatLength, formatWeight, recordsBroken, rollMeasure, updateStats } from './measures';
import { SPECIES } from './species';
import { newGame } from './save';
import { recordCatch } from './progression';
import { fish } from './dice';

describe('reference sizes', () => {
	it('every species has a realistic reference length and weight', () => {
		for (const s of SPECIES) {
			expect(s.reference.length).toBeGreaterThan(0);
			expect(s.reference.weight).toBeGreaterThan(0);
		}
	});
});

describe('rollMeasure', () => {
	it('stays realistic around the reference', () => {
		for (let i = 0; i < 2000; i++) {
			const m = rollMeasure([50, 2]);
			expect(m.length).toBeGreaterThanOrEqual(50 * 0.45 - 0.1);
			expect(m.length).toBeLessThanOrEqual(50 * 1.75 + 0.1);
			expect(['male', 'femelle']).toContain(m.sex);
		}
	});

	it('averages close to the reference and makes longer fish heavier', () => {
		const rolls = Array.from({ length: 4000 }, () => rollMeasure([40, 1]));
		const avg = rolls.reduce((s, m) => s + m.length, 0) / rolls.length;
		expect(avg).toBeGreaterThan(38);
		expect(avg).toBeLessThan(42);
		const long = rolls.filter((m) => m.length > 48);
		const short = rolls.filter((m) => m.length < 32);
		const mean = (xs: typeof rolls) => xs.reduce((s, m) => s + m.weight, 0) / xs.length;
		expect(mean(long)).toBeGreaterThan(mean(short));
	});

	it('gives roughly as many males as females', () => {
		const females = Array.from({ length: 4000 }, () => rollMeasure([40, 1])).filter((m) => m.sex === 'femelle').length;
		expect(females).toBeGreaterThan(1800);
		expect(females).toBeLessThan(2200);
	});
});

describe('records', () => {
	const m = (length: number, weight: number) => ({ length, weight, sex: 'male' as const });

	it('first catch is a discovery, not a record', () => {
		expect(recordsBroken(undefined, m(30, 1))).toEqual([]);
	});

	it('detects longest, shortest, heaviest and lightest', () => {
		const stats = updateStats(updateStats(undefined, m(30, 1)), m(40, 2));
		expect(recordsBroken(stats, m(45, 1.5))).toEqual(['plus-long']);
		expect(recordsBroken(stats, m(25, 0.5))).toEqual(['plus-court', 'plus-leger']);
		expect(recordsBroken(stats, m(35, 3))).toEqual(['plus-lourd']);
		expect(recordsBroken(stats, m(35, 1.5))).toEqual([]);
	});

	it('recordCatch stores the measure and reports records', () => {
		const state = newGame();
		const first = fish(state, 'riviere', () => 0.3);
		expect(recordCatch(state, first, 1).isNew).toBe(true);
		const bigger = { ...first, measure: { ...first.measure, length: first.measure.length + 10, weight: first.measure.weight * 2 } };
		const outcome = recordCatch(state, bigger, 2);
		expect(outcome.isNew).toBe(false);
		expect(outcome.records).toEqual(['plus-long', 'plus-lourd']);
		expect(state.log[first.fishId]).toHaveLength(2);
		expect(state.stats[first.fishId].maxLength).toBe(bigger.measure.length);
	});
});

describe('formatting', () => {
	it('switches units', () => {
		expect(formatLength(35)).toBe('35 cm');
		expect(formatLength(220)).toBe('2,2 m');
		expect(formatWeight(0.25)).toBe('250 g');
		expect(formatWeight(2.5)).toBe('2,5 kg');
	});
});
