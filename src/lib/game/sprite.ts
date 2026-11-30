import type { Look, Species } from './species';

/**
 * Sprites de poissons dessinés en SVG à partir de leur apparence : formes
 * rondes, contour foncé épais, gros œil brillant. Un seul code pour les 100
 * poissons, et aucun fichier image à maintenir.
 */

export const SPRITE_WIDTH = 160;
export const SPRITE_HEIGHT = 96;

const OUTLINE = '#2b2b38';

interface Frame {
	cx: number;
	cy: number;
	rx: number;
	ry: number;
}

const FRAMES: Record<Look['shape'], Frame> = {
	classique: { cx: 86, cy: 48, rx: 46, ry: 22 },
	long: { cx: 88, cy: 48, rx: 54, ry: 15 },
	rond: { cx: 88, cy: 48, rx: 38, ry: 30 },
	plat: { cx: 84, cy: 48, rx: 50, ry: 32 },
	serpent: { cx: 84, cy: 48, rx: 66, ry: 10 },
	rostre: { cx: 72, cy: 48, rx: 42, ry: 18 },
	requin: { cx: 84, cy: 50, rx: 50, ry: 17 },
	'grosse-tete': { cx: 86, cy: 50, rx: 42, ry: 26 }
};

function tail(look: Look, f: Frame): string {
	const x = f.cx - f.rx + 4;
	const y = f.cy;
	switch (look.shape) {
		case 'serpent':
			return `<path d="M${x + 6} ${y - 6} Q${x - 10} ${y} ${x + 6} ${y + 6} Z" />`;
		case 'plat':
			return `<path d="M${x + 4} ${y - 10} L${x - 12} ${y - 14} Q${x - 18} ${y} ${x - 12} ${y + 14} L${x + 4} ${y + 10} Z" />`;
		case 'requin':
			return `<path d="M${x + 6} ${y - 4} L${x - 20} ${y - 32} Q${x - 14} ${y} ${x - 14} ${y + 4} L${x - 16} ${y + 20} L${x + 6} ${y + 6} Z" />`;
		case 'rond':
			return `<path d="M${x + 6} ${y} L${x - 16} ${y - 20} Q${x - 8} ${y} ${x - 16} ${y + 20} Z" />`;
		default:
			// Queue fourchue arrondie.
			return `<path d="M${x + 6} ${y} L${x - 20} ${y - f.ry - 2} Q${x - 10} ${y} ${x - 20} ${y + f.ry + 2} Z" />`;
	}
}

function fins(look: Look, f: Frame): string {
	const top = f.cy - f.ry;
	const bottom = f.cy + f.ry;
	if (look.shape === 'serpent') {
		return `<path d="M${f.cx - 40} ${top + 2} Q${f.cx} ${top - 8} ${f.cx + 40} ${top + 2} Z" />`;
	}
	if (look.shape === 'plat') {
		// Nageoires tout autour du corps (sole, turbot, flétan).
		return `<ellipse cx="${f.cx}" cy="${f.cy}" rx="${f.rx + 6}" ry="${f.ry + 6}" />`;
	}
	if (look.shape === 'requin') {
		return `<path d="M${f.cx - 6} ${top + 2} L${f.cx + 6} ${top - 22} L${f.cx + 18} ${top + 2} Z" />
			<path d="M${f.cx + 10} ${bottom - 2} L${f.cx} ${bottom + 14} L${f.cx + 22} ${bottom - 2} Z" />`;
	}
	const dorsal = look.shape === 'rond' ? 16 : 12;
	return `<path d="M${f.cx - f.rx * 0.45} ${top + 3} Q${f.cx - 4} ${top - dorsal * 1.6} ${f.cx + f.rx * 0.3} ${top + 2} Z" />
		<path d="M${f.cx - 6} ${bottom - 3} Q${f.cx - 2} ${bottom + 12} ${f.cx + 12} ${bottom - 2} Z" />`;
}

function pattern(look: Look, f: Frame, hash: number): string {
	const c = look.patternColor;
	switch (look.pattern) {
		case 'rayures': {
			let out = '';
			for (let i = -2; i <= 2; i++) {
				out += `<rect x="${f.cx + i * f.rx * 0.32 - 4}" y="${f.cy - f.ry}" width="7" height="${f.ry * 2}" rx="3" fill="${c}" opacity="0.75" />`;
			}
			return out;
		}
		case 'taches': {
			let out = '';
			for (let i = 0; i < 9; i++) {
				// Positions pseudo-aléatoires mais fixes pour chaque poisson.
				const a = ((hash >> (i * 3)) & 7) / 7;
				const b = ((hash >> (i * 2 + 5)) & 7) / 7;
				const x = f.cx - f.rx * 0.7 + (i / 8) * f.rx * 1.3;
				const y = f.cy - f.ry * 0.6 + a * f.ry * 1.0;
				out += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(2.2 + b * 2.4).toFixed(1)}" fill="${c}" opacity="0.8" />`;
			}
			return out;
		}
		case 'ligne':
			return `<path d="M${f.cx - f.rx + 6} ${f.cy + 1} Q${f.cx} ${f.cy - 4} ${f.cx + f.rx - 8} ${f.cy - 2}" stroke="${c}" stroke-width="4" fill="none" stroke-linecap="round" opacity="0.85" />`;
		case 'degrade':
			return `<rect x="${f.cx - f.rx}" y="${f.cy - f.ry}" width="${f.rx * 2}" height="${f.ry}" fill="url(#shine)" />`;
		default:
			return '';
	}
}

function hashString(text: string): number {
	let h = 2166136261;
	for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
	return h >>> 0;
}

export function fishSvg(species: Pick<Species, 'id' | 'look'>): string {
	const look = species.look;
	const f = FRAMES[look.shape];
	const hash = hashString(species.id);
	const headX = f.cx + f.rx;
	const eyeX = headX - (look.shape === 'grosse-tete' ? 16 : 13);
	const eyeY = f.cy - f.ry * (look.shape === 'plat' ? 0.35 : 0.25);
	const eyeR = look.shape === 'serpent' ? 3.5 : look.shape === 'grosse-tete' ? 7 : 5.5;

	const extras: string[] = [];
	if (look.shape === 'rostre') {
		extras.push(`<path d="M${headX - 4} ${f.cy - 3} L${SPRITE_WIDTH - 2} ${f.cy - 1} L${headX - 4} ${f.cy + 3} Z" fill="${look.fin}" />`);
	}
	if (look.whiskers) {
		extras.push(
			`<path d="M${headX - 4} ${f.cy + 4} q8 6 4 16 M${headX - 8} ${f.cy + 6} q4 8 -2 16" stroke="${OUTLINE}" stroke-width="2.5" fill="none" stroke-linecap="round" />`
		);
	}
	const mouth =
		look.shape === 'grosse-tete'
			? `<path d="M${headX - 2} ${f.cy + 2} Q${headX - 12} ${f.cy + 12} ${headX - 22} ${f.cy + 8}" stroke="${OUTLINE}" stroke-width="3" fill="none" stroke-linecap="round" />`
			: `<path d="M${headX - 1} ${f.cy + 3} q-4 3 -8 1" stroke="${OUTLINE}" stroke-width="2.5" fill="none" stroke-linecap="round" />`;

	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SPRITE_WIDTH} ${SPRITE_HEIGHT}" width="${SPRITE_WIDTH}" height="${SPRITE_HEIGHT}">
<defs>
	<linearGradient id="body" x1="0" y1="0" x2="0" y2="1">
		<stop offset="0" stop-color="${look.body}" />
		<stop offset="0.55" stop-color="${look.body}" />
		<stop offset="1" stop-color="${look.belly}" />
	</linearGradient>
	<linearGradient id="shine" x1="0" y1="0" x2="0" y2="1">
		<stop offset="0" stop-color="${look.patternColor}" stop-opacity="0.9" />
		<stop offset="1" stop-color="${look.patternColor}" stop-opacity="0" />
	</linearGradient>
	<clipPath id="clip"><ellipse cx="${f.cx}" cy="${f.cy}" rx="${f.rx}" ry="${f.ry}" /></clipPath>
</defs>
<g stroke="${OUTLINE}" stroke-width="3.5" stroke-linejoin="round" fill="${look.fin}">
	${tail(look, f)}
	${fins(look, f)}
</g>
${extras[0] && look.shape === 'rostre' ? `<g stroke="${OUTLINE}" stroke-width="3" stroke-linejoin="round">${extras[0]}</g>` : ''}
<ellipse cx="${f.cx}" cy="${f.cy}" rx="${f.rx}" ry="${f.ry}" fill="url(#body)" />
<g clip-path="url(#clip)">
	${pattern(look, f, hash)}
	<ellipse cx="${f.cx + f.rx * 0.15}" cy="${f.cy - f.ry * 0.55}" rx="${f.rx * 0.55}" ry="${Math.max(2, f.ry * 0.18)}" fill="#ffffff" opacity="0.35" />
</g>
<ellipse cx="${f.cx}" cy="${f.cy}" rx="${f.rx}" ry="${f.ry}" fill="none" stroke="${OUTLINE}" stroke-width="3.5" />
${look.shape !== 'serpent' && look.shape !== 'plat' ? `<path d="M${headX - f.rx * 0.38} ${f.cy - f.ry * 0.75} Q${headX - f.rx * 0.48} ${f.cy} ${headX - f.rx * 0.38} ${f.cy + f.ry * 0.75}" stroke="${OUTLINE}" stroke-width="2.5" fill="none" opacity="0.6" stroke-linecap="round" />` : ''}
<circle cx="${eyeX}" cy="${eyeY}" r="${eyeR}" fill="#ffffff" stroke="${OUTLINE}" stroke-width="2.5" />
<circle cx="${eyeX + eyeR * 0.2}" cy="${eyeY}" r="${eyeR * 0.55}" fill="${OUTLINE}" />
<circle cx="${eyeX + eyeR * 0.4}" cy="${eyeY - eyeR * 0.3}" r="${Math.max(1, eyeR * 0.22)}" fill="#ffffff" />
${mouth}
${look.whiskers ? extras[extras.length - 1] : ''}
</svg>`;
}

const cache = new Map<string, string>();

/** URL utilisable directement dans un <img> ou comme texture Three.js. */
export function fishSpriteUrl(species: Pick<Species, 'id' | 'look'>): string {
	let url = cache.get(species.id);
	if (!url) {
		url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(fishSvg(species))}`;
		cache.set(species.id, url);
	}
	return url;
}
