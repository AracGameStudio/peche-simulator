import type { MoveInput } from './movement';

/**
 * On lit `event.code` (position physique de la touche) : ZQSD sur AZERTY
 * et WASD sur QWERTY donnent le même code, les flèches marchent aussi.
 */
const BINDINGS: Record<string, keyof MoveInput> = {
	KeyW: 'up',
	ArrowUp: 'up',
	KeyS: 'down',
	ArrowDown: 'down',
	KeyA: 'left',
	ArrowLeft: 'left',
	KeyD: 'right',
	ArrowRight: 'right'
};

export class Keyboard {
	state = $state<MoveInput>({ up: false, down: false, left: false, right: false });

	handle(event: KeyboardEvent, pressed: boolean) {
		const action = BINDINGS[event.code];
		if (!action) return;
		event.preventDefault();
		this.state[action] = pressed;
	}

	reset() {
		this.state = { up: false, down: false, left: false, right: false };
	}
}
