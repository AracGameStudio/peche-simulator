import type { Deck } from './world';
import { FISHING_REACH } from './world';

export interface Vec2 {
	x: number;
	z: number;
}

export interface MoveInput {
	up: boolean;
	down: boolean;
	left: boolean;
	right: boolean;
}

/** Direction normalisée (x, z) à partir des touches. Vue du dessus : haut = -z. */
export function inputDirection(input: MoveInput): Vec2 {
	const x = (input.right ? 1 : 0) - (input.left ? 1 : 0);
	const z = (input.down ? 1 : 0) - (input.up ? 1 : 0);
	const length = Math.hypot(x, z);
	if (length === 0) return { x: 0, z: 0 };
	return { x: x / length, z: z / length };
}

export function onDeck(p: Vec2, deck: Deck): boolean {
	return p.x >= deck.xMin && p.x <= deck.xMax && p.z >= deck.zMin && p.z <= deck.zMax;
}

/** Ramène un point sur le pont. Le long d'un bord, le perso glisse naturellement. */
export function clampToDeck(p: Vec2, deck: Deck): Vec2 {
	return {
		x: Math.min(deck.xMax, Math.max(deck.xMin, p.x)),
		z: Math.min(deck.zMax, Math.max(deck.zMin, p.z))
	};
}

/** Avance le perso d'un pas de temps sans quitter le pont. */
export function step(position: Vec2, input: MoveInput, speed: number, deltaSeconds: number, deck: Deck): Vec2 {
	const direction = inputDirection(input);
	if (direction.x === 0 && direction.z === 0) return clampToDeck(position, deck);
	return clampToDeck(
		{ x: position.x + direction.x * speed * deltaSeconds, z: position.z + direction.z * speed * deltaSeconds },
		deck
	);
}

/** On pêche depuis le bastingage côté +z (face à la caméra). */
export function canFishFrom(p: Vec2, deck: Deck): boolean {
	return onDeck(p, deck) && deck.zMax - p.z <= FISHING_REACH;
}

/** Angle (rotation Y) pour que le perso regarde dans la direction du mouvement. */
export function facingAngle(direction: Vec2): number | null {
	if (direction.x === 0 && direction.z === 0) return null;
	return Math.atan2(direction.x, direction.z);
}
