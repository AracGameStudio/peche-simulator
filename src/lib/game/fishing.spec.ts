import { describe, expect, it } from 'vitest';
import { CAST_TIME, DIE_STOP_INTERVAL, JUMP_TIME, MAX_WAIT, MIN_WAIT, RESULT_TIME, catchPose, isBusy, reelDuration, secondsSinceReveal, timelineAt } from './fishing';
import { CATCH_ANIMATION, RARITIES } from './data';
import { catchLength, displayLength } from './fishModel';

describe('timelineAt', () => {
	const wait = 1;

	it('casts, waits, reels then shows the result', () => {
		expect(timelineAt(0.1, wait, 3).phase).toBe('casting');
		expect(timelineAt(CAST_TIME + 0.5, wait, 3).phase).toBe('waiting');
		expect(timelineAt(CAST_TIME + wait + 0.01, wait, 3).phase).toBe('reeling');
		expect(timelineAt(CAST_TIME + wait + reelDuration(3) + 0.01, wait, 3).phase).toBe('result');
		expect(timelineAt(CAST_TIME + wait + reelDuration(3) + RESULT_TIME + 0.01, wait, 3).phase).toBe('idle');
	});

	it('keeps all dice rolling until the fish bites, then stops them one by one', () => {
		expect(timelineAt(CAST_TIME + 0.5, wait, 3).stoppedDice).toBe(0);
		const start = CAST_TIME + wait;
		expect(timelineAt(start + 0.01, wait, 3).stoppedDice).toBe(1);
		expect(timelineAt(start + DIE_STOP_INTERVAL + 0.01, wait, 3).stoppedDice).toBe(2);
		expect(timelineAt(start + 2 * DIE_STOP_INTERVAL + 0.01, wait, 3).stoppedDice).toBe(3);
	});

	it('stays fast: a cast with 6 dice resolves in under 3 seconds', () => {
		expect(CAST_TIME + 1.4 + reelDuration(6)).toBeLessThan(3);
	});
});

describe('isBusy', () => {
	it('lets the player move again once the result is shown', () => {
		expect(isBusy('waiting')).toBe(true);
		expect(isBusy('result')).toBe(false);
	});
});

describe('catch animation', () => {
	const a = CATCH_ANIMATION;
	const step = 1 / 60;
	const frames = (from: number, to: number) => Array.from({ length: Math.ceil((to - from) / step) }, (_, i) => from + i * step);

	it('lasts the time set in data.ts, the bubble showing at the end of the jump', () => {
		expect(JUMP_TIME).toBe(a.entry);
		expect(RESULT_TIME).toBe(a.duration);
		const reveal = CAST_TIME + 1 + reelDuration(2);
		expect(secondsSinceReveal(timelineAt(reveal + a.duration - 0.01, 1, 2))).toBeCloseTo(a.duration - 0.01, 2);
		expect(timelineAt(reveal + a.duration + 0.01, 1, 2).phase).toBe('idle');
	});

	it('goes jump → show → exit → gone', () => {
		expect(catchPose(0.1, 'commun').stage).toBe('jump');
		expect(catchPose(a.entry + 0.1, 'commun').stage).toBe('show');
		expect(catchPose(a.duration - a.exit / 2, 'commun').stage).toBe('exit');
		expect(catchPose(a.duration, 'commun').stage).toBe('gone');
		expect(catchPose(-0.1, 'commun').stage).toBe('gone');
	});

	it('jumps up steadily, rises a little then floats around a fixed height', () => {
		let previous = -1;
		for (const t of frames(0, a.entry)) {
			const pose = catchPose(t, 'commun');
			expect(pose.jump).toBeGreaterThan(previous);
			previous = pose.jump;
		}
		for (const t of frames(a.entry + a.riseTime, a.duration - a.exit)) {
			const { lift } = catchPose(t, 'commun');
			expect(lift).toBeGreaterThanOrEqual(a.rise - a.floatAmplitude - 1e-9);
			expect(lift).toBeLessThanOrEqual(a.rise + a.floatAmplitude + 1e-9);
		}
	});

	it('spins continuously and smoothly, slower for the rarest fish', () => {
		for (const rarity of RARITIES) {
			let previous = catchPose(0, rarity).spin;
			for (const t of frames(step, a.duration)) {
				const { spin } = catchPose(t, rarity);
				expect(spin).toBeGreaterThan(previous);
				expect(spin - previous).toBeLessThan(0.1); // pas de saut d'une image à l'autre
				previous = spin;
			}
		}
		expect(catchPose(2, 'legendaire').spin).toBeLessThan(catchPose(2, 'commun').spin);
	});

	it('shrinks the fish away and lowers the arms at the end', () => {
		expect(catchPose(a.entry + 1, 'rare').scale).toBeCloseTo(1, 5);
		let previous = Infinity;
		for (const t of frames(a.duration - a.exit, a.duration)) {
			const { scale } = catchPose(t, 'rare');
			expect(scale).toBeLessThanOrEqual(previous);
			previous = scale;
		}
		expect(catchPose(a.duration - 1e-6, 'rare').scale).toBeLessThan(0.01);
		expect(catchPose(a.duration - 1e-6, 'rare').arms).toBeLessThan(0.01);
	});

	it('raises the arms smoothly to present the catch', () => {
		expect(catchPose(0.05, 'commun').arms).toBe(0);
		expect(catchPose(a.entry + a.armsTime, 'commun').arms).toBe(1);
		let previous = 0;
		for (const t of frames(0, a.entry + a.armsTime)) {
			const { arms } = catchPose(t, 'commun');
			expect(arms).toBeGreaterThanOrEqual(previous);
			expect(arms - previous).toBeLessThan(0.1);
			previous = arms;
		}
	});

	it('keeps the size of the fish coherent with its measure, within bounds', () => {
		for (const cm of [2, 5, 30, 90, 300, 1000]) {
			expect(catchLength(cm)).toBeGreaterThanOrEqual(a.minLength);
			expect(catchLength(cm)).toBeLessThanOrEqual(a.maxLength);
		}
		expect(catchLength(90)).toBeCloseTo(displayLength(90) * a.sizeFactor, 9);
		expect(catchLength(120)).toBeGreaterThan(catchLength(60));
	});

	it('does not change the fishing pace: the busy part of a cast is the same', () => {
		expect(isBusy('result')).toBe(false);
		expect(CAST_TIME + MAX_WAIT + reelDuration(6)).toBeLessThan(3);
		expect(MIN_WAIT).toBe(0.7);
	});
});
