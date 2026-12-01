/** Rows 0-1 are ascenders, 2-6 the x-height, and 7-8 descenders; a glyph lists only the rows it reaches. */
const GLYPHS: Record<string, string[]> = {
	a: ['.....', '.....', '.XXX.', '....X', '.XXXX', 'X...X', '.XXXX'],
	b: ['X....', 'X....', 'XXXX.', 'X...X', 'X...X', 'X...X', 'XXXX.'],
	d: ['....X', '....X', '.XXXX', 'X...X', 'X...X', 'X...X', '.XXXX'],
	g: ['.....', '.....', '.XXXX', 'X...X', 'X...X', 'X...X', '.XXXX', '....X', '.XXX.'],
	h: ['X....', 'X....', 'XXXX.', 'X...X', 'X...X', 'X...X', 'X...X'],
	i: ['X', '.', 'X', 'X', 'X', 'X', 'X'],
	k: ['X...', 'X...', 'X..X', 'X.X.', 'XX..', 'X.X.', 'X..X'],
	l: ['X', 'X', 'X', 'X', 'X', 'X', 'X'],
	m: ['.....', '.....', 'XX.X.', 'X.X.X', 'X.X.X', 'X.X.X', 'X.X.X'],
	o: ['.....', '.....', '.XXX.', 'X...X', 'X...X', 'X...X', '.XXX.'],
	q: ['.....', '.....', '.XXXX', 'X...X', 'X...X', 'X...X', '.XXXX', '....X', '....X'],
	r: ['....', '....', 'X.XX', 'XX..', 'X...', 'X...', 'X...'],
	s: ['.....', '.....', '.XXXX', 'X....', '.XXX.', '....X', 'XXXX.'],
	t: ['.X.', '.X.', 'XXX', '.X.', '.X.', '.X.', '..X'],
	u: ['.....', '.....', 'X...X', 'X...X', 'X...X', 'X...X', '.XXXX']
};

export const BASELINE_ROWS = 7;
export const ROWS = 9;
const X_HEIGHT_MIDDLE = 4;
const MAX_CELL = 22;
/** The wordmark's counterclockwise tilt, in degrees. */
const TILT = 24;

export interface Point {
	x: number;
	y: number;
}

export interface WordLayout {
	cell: number;
	homes: Point[];
	/** The middle of each letter's x-height box. */
	letters: Point[];
}

const glyphsOf = (word: string) => [...word].map((ch) => GLYPHS[ch]);

/** Width of `word` in dot columns. */
export function columnsOf(word: string): number {
	const glyphs = glyphsOf(word);
	return glyphs.reduce((n, g) => n + g[0].length, 0) + glyphs.length - 1;
}

/** Dot positions for `word` with its first column at `left` and row 0 at `top`, in column order. */
export function placeWord(word: string, left: number, top: number, cell: number): Point[] {
	const homes: Point[] = [];
	let column = 0;
	for (const glyph of glyphsOf(word)) {
		for (let c = 0; c < glyph[0].length; c++) {
			for (let r = 0; r < glyph.length; r++) {
				if (glyph[r][c] === 'X') homes.push({ x: left + (column + c) * cell, y: top + r * cell });
			}
		}
		column += glyph[0].length + 1;
	}
	return homes;
}

/** The wordmark, centred across the top of the page and tilted by `TILT`, in column order so a reveal can sweep left to right. */
export function layoutWord(word: string, width: number, height: number): WordLayout {
	const columns = columnsOf(word);
	const cell = Math.min((width * 0.88) / columns, (height * 0.2) / BASELINE_ROWS, MAX_CELL);
	const left = (width - (columns - 1) * cell) / 2;
	const top = Math.max(56, height * 0.15) + cell / 2;
	let column = 0;
	const letters = glyphsOf(word).map((glyph) => {
		const centre = { x: left + (column + (glyph[0].length - 1) / 2) * cell, y: top + X_HEIGHT_MIDDLE * cell };
		column += glyph[0].length + 1;
		return centre;
	});
	const homes = placeWord(word, left, top, cell);
	const centre = { x: width / 2, y: top + ((BASELINE_ROWS - 1) / 2) * cell };
	const turn = (p: Point): Point => {
		const a = (TILT * Math.PI) / 180;
		const dx = p.x - centre.x;
		const dy = p.y - centre.y;
		return { x: centre.x + dx * Math.cos(a) + dy * Math.sin(a), y: centre.y - dx * Math.sin(a) + dy * Math.cos(a) };
	};
	const tilted = homes.map(turn);
	const drop = Math.max(0, Math.max(56, height * 0.15) + cell / 2 - Math.min(...tilted.map((p) => p.y)));
	const lower = (p: Point): Point => ({ x: p.x, y: p.y + drop });
	return { cell, homes: tilted.map(lower), letters: letters.map(turn).map(lower) };
}
