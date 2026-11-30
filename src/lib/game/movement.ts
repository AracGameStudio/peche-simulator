import { PIER, WALKABLE_RADIUS } from './world';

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

export function onIsland(p: Vec2, radius = WALKABLE_RADIUS): boolean {
	return Math.hypot(p.x, p.z) <= radius;
}

export function onPier(p: Vec2): boolean {
	return Math.abs(p.x) <= PIER.halfWidth && p.z >= PIER.zStart && p.z <= PIER.zEnd;
}

function clampToPier(p: Vec2): Vec2 {
	return {
		x: Math.min(PIER.halfWidth, Math.max(-PIER.halfWidth, p.x)),
		z: Math.min(PIER.zEnd, Math.max(PIER.zStart, p.z))
	};
}

export function isWalkable(p: Vec2, radius = WALKABLE_RADIUS): boolean {
	return onIsland(p, radius) || onPier(p);
}

/**
 * Avance le perso d'un pas de temps sur l'île ou le ponton. S'il bute contre
 * un bord, il glisse le long (on essaie l'axe x seul, puis z seul).
 */
export function step(
	position: Vec2,
	input: MoveInput,
	speed: number,
	deltaSeconds: number,
	walkableRadius = WALKABLE_RADIUS
): Vec2 {
	const direction = inputDirection(input);
	const dx = direction.x * speed * deltaSeconds;
	const dz = direction.z * speed * deltaSeconds;
	if (dx === 0 && dz === 0) return position;

	const candidates: Vec2[] = [
		{ x: position.x + dx, z: position.z + dz },
		{ x: position.x + dx, z: position.z },
		{ x: position.x, z: position.z + dz }
	];
	for (const candidate of candidates) {
		const moved = candidate.x !== position.x || candidate.z !== position.z;
		if (moved && isWalkable(candidate, walkableRadius)) return candidate;
	}
	// Sur l'île, on se colle au bord plutôt que de rester à quelques centimètres.
	if (onIsland(position, walkableRadius)) return clampToDisc(candidates[0], walkableRadius);
	if (onPier(position)) return clampToPier(candidates[0]);
	return position;
}

/** Angle (rotation Y) pour que le perso regarde dans la direction du mouvement. */
export function facingAngle(direction: Vec2): number | null {
	if (direction.x === 0 && direction.z === 0) return null;
	return Math.atan2(direction.x, direction.z);
}

export function distance(a: Vec2, b: Vec2): number {
	return Math.hypot(a.x - b.x, a.z - b.z);
}
