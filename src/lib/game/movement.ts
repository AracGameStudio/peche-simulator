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

/** Direction normalisée (x, z) à partir des touches. Vue du dessus : haut = -z (le nord de la carte). */
export function inputDirection(input: MoveInput): Vec2 {
	const x = (input.right ? 1 : 0) - (input.left ? 1 : 0);
	const z = (input.down ? 1 : 0) - (input.up ? 1 : 0);
	const length = Math.hypot(x, z);
	if (length === 0) return { x: 0, z: 0 };
	return { x: x / length, z: z / length };
}

/** Angle (rotation Y) pour que le perso regarde dans la direction du mouvement. */
export function facingAngle(direction: Vec2): number | null {
	if (direction.x === 0 && direction.z === 0) return null;
	return Math.atan2(direction.x, direction.z);
}
