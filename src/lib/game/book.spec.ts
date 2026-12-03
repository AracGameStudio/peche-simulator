import { describe, expect, it } from 'vitest';
import { bookEntry } from './book';
import { castLine } from './progression';
import { newGame } from './save';
import { SPECIES } from './species';

describe('carnet', () => {
	it('cache les poissons pas encore pêchés', () => {
		expect(bookEntry('riviere:goujon', {}, {})).toEqual({ visible: false, runicVisible: false, revealedByLabo: false });
	});

	it('montre les poissons pêchés, et leur version runique seulement si on en a pêché un', () => {
		expect(bookEntry('riviere:goujon', { 'riviere:goujon': 2 }, {})).toEqual({ visible: true, runicVisible: false, revealedByLabo: false });
		expect(bookEntry('riviere:goujon', { 'riviere:goujon': 2 }, { 'riviere:goujon': 1 }).runicVisible).toBe(true);
	});

	it('le mode Labo dévoile les 160 espèces, versions runiques comprises', () => {
		for (const s of SPECIES) {
			expect(bookEntry(s.id, {}, {}, true)).toEqual({ visible: true, runicVisible: true, revealedByLabo: true });
		}
		// Une espèce déjà pêchée n'est pas « dévoilée par le Labo ».
		expect(bookEntry('riviere:goujon', { 'riviere:goujon': 1 }, {}, true).revealedByLabo).toBe(false);
	});

	it('le mode Labo ne touche pas à la sauvegarde', () => {
		const state = newGame();
		castLine(state, () => 0.5);
		const before = JSON.stringify(state);
		for (const s of SPECIES) bookEntry(s.id, state.journal, state.runics, true);
		expect(JSON.stringify(state)).toBe(before);
	});
});
