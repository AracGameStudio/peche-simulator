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

/** Garde un point à l'intérieur d'un disque centré sur l'origine. */
export function clampToDisc(position: Vec2, radius: number): Vec2 {
	const distance = Math.hypot(position.x, position.z);
	if (distance <= radius) return position;
	const scale = radius / distance;
	return { x: position.x * scale, z: position.z * scale };
}

/** Avance le perso d'un pas de temps, sans sortir de la zone marchable. */
export function step(
	position: Vec2,
	input: MoveInput,
	speed: number,
	deltaSeconds: number,
	walkableRadius: number
): Vec2 {
	const direction = inputDirection(input);
	const next = {
		x: position.x + direction.x * speed * deltaSeconds,
		z: position.z + direction.z * speed * deltaSeconds
	};
	return clampToDisc(next, walkableRadius);
}

/** Angle (rotation Y) pour que le perso regarde dans la direction du mouvement. */
export function facingAngle(direction: Vec2): number | null {
	if (direction.x === 0 && direction.z === 0) return null;
	return Math.atan2(direction.x, direction.z);
}
