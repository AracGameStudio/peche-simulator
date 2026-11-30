import { describe, expect, it } from 'vitest';
import { CAST_TIME, DIE_STOP_INTERVAL, RESULT_TIME, isBusy, reelDuration, timelineAt } from './fishing';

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
