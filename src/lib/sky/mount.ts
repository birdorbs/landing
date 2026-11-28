import { CONTRAST_MARK } from './marks';
import { DUSK_PAPER, TWILIGHT } from './palette';
import { Sky, type LinkSpec } from './sky';

const MAX_PIXEL_RATIO = 2;
const MAX_STEP = 0.05;
const THEME_KEY = 'theme';
/** How long a link stays lit after a touch lifts off it, so a tap shows the whole swell. */
const TOUCH_LINGER = 450;
/** A touch that travels further than this is no tap to the browser, which then sends no click. */
const TAP_SLOP = 8;
/** A touch held longer than this may be a long press to the browser, which then sends no click either. */
const TAP_HOLD = 350;
/** How long an opened link stays lit when its page never takes the screen, as when the new tab is blocked. */
const OPEN_LINGER = 1500;
/** How long the browser's own click is ignored after one is sent for it. */
const CLICK_MUTE = 700;

type Theme = 'light' | 'dark';

function storedTheme(): Theme | null {
	try {
		const theme = localStorage.getItem(THEME_KEY);
		return theme === 'light' || theme === 'dark' ? theme : null;
	} catch {
		return null;
	}
}

export interface SkyLink extends Omit<LinkSpec, 'corner'> {
	href: string;
}

/** A link with the anchor the page already holds for it. */
export interface LaidLink extends Omit<LinkSpec, 'corner'> {
	anchor: HTMLAnchorElement;
}

/**
 * Runs the sky on `canvas` until the returned function is called. Each link is drawn in the sky with its own
 * anchor laid over it, and so is a button that switches between light and dark, added to the canvas's parent. A touch
 * has no hover, so a tapped link stays lit for a moment after the finger lifts, and one that is opening its page
 * stays lit until the page is hidden. A finger lights only the link it went down on. One that moves or rests on
 * a link and lifts inside it still opens it, as a mouse would. The birds make way for every finger on the page.
 * The palette follows the system color scheme until that button is pressed; the choice is kept in `localStorage`
 * and mirrored to `data-theme` on the root element.
 */
export function mountSky(canvas: HTMLCanvasElement, word = 'birdorbs', links: LaidLink[] = []): () => void {
	const ctx = canvas.getContext('2d', { alpha: false })!;
	const root = document.documentElement;
	const light = matchMedia('(prefers-color-scheme: light)');
	let chosen = storedTheme();
	if (chosen) root.dataset.theme = chosen;
	const theme = (): Theme => chosen ?? (light.matches ? 'light' : 'dark');
	const palette = () => (theme() === 'light' ? DUSK_PAPER : TWILIGHT);
	const sky = new Sky(word, palette(), [
		...links.map(({ text, mark }) => ({ text, mark })),
		{ text: 'theme', mark: CONTRAST_MARK, corner: 'bottom-left' }
	]);
	let pointed = -1;
	let focused = -1;
	let held = -1;
	let linger = 0;
	const letGo = () => {
		clearTimeout(linger);
		if (held >= 0 && held !== focused) sky.hover(held, false);
		held = -1;
	};
	const listeners = new AbortController();
	const { signal } = listeners;
	const overlay = <T extends HTMLElement>(control: T, i: number): T => {
		control.draggable = false;
		control.style.cssText =
			'position:absolute;padding:0;border:0;background:none;border-radius:8px;cursor:pointer;touch-action:none;-webkit-tap-highlight-color:transparent;-webkit-touch-callout:none;-webkit-user-drag:none';
		control.addEventListener(
			'focus',
			() => {
				if (!control.matches(':focus-visible')) return;
				focused = i;
				sky.hover(i, true);
			},
			{ signal }
		);
		control.addEventListener(
			'blur',
			() => {
				if (focused !== i) return;
				focused = -1;
				if (pointed !== i && held !== i) sky.hover(i, false);
			},
			{ signal }
		);
		control.addEventListener('click', () => sky.press(i), { signal });
		return control;
	};
	const anchors: HTMLElement[] = links.map(({ anchor }, i) => {
		anchor.addEventListener(
			'click',
			() => {
				if (held !== i) return;
				clearTimeout(linger);
				linger = window.setTimeout(letGo, OPEN_LINGER);
			},
			{ signal }
		);
		return overlay(anchor, i);
	});
	const toggle = overlay(document.createElement('button'), links.length);
	toggle.type = 'button';
	toggle.setAttribute('aria-label', 'Switch between light and dark');
	canvas.parentElement!.append(toggle);
	toggle.addEventListener('click', () => {
		chosen = theme() === 'light' ? 'dark' : 'light';
		root.dataset.theme = chosen;
		try {
			localStorage.setItem(THEME_KEY, chosen);
		} catch {
			// The choice still holds for this visit.
		}
		onScheme();
	});
	anchors.push(toggle);
	const still = matchMedia('(prefers-reduced-motion: reduce)');
	let frame = 0;
	let last = 0;
	let clear = true;

	const fit = () => {
		const { width, height } = canvas.getBoundingClientRect();
		if (!width || !height) return;
		const ratio = Math.min(devicePixelRatio || 1, MAX_PIXEL_RATIO);
		canvas.width = Math.round(width * ratio);
		canvas.height = Math.round(height * ratio);
		ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
		sky.resize(width, height);
		sky.linkRects.forEach((rect, i) => {
			const { style } = anchors[i];
			style.left = `${canvas.offsetLeft + rect.x}px`;
			style.top = `${canvas.offsetTop + rect.y}px`;
			style.width = `${rect.w}px`;
			style.height = `${rect.h}px`;
		});
		clear = true;
		if (still.matches) {
			sky.settle();
			sky.draw(ctx, 0, true);
		}
	};

	const tick = (now: number) => {
		const dt = Math.min((now - last) / 1000, MAX_STEP);
		last = now;
		sky.step(dt);
		sky.draw(ctx, dt, clear);
		clear = false;
		frame = requestAnimationFrame(tick);
	};

	const run = () => {
		cancelAnimationFrame(frame);
		if (document.hidden || still.matches) return;
		last = performance.now();
		frame = requestAnimationFrame(tick);
	};

	const local = (e: PointerEvent) => {
		const rect = canvas.getBoundingClientRect();
		return { x: e.clientX - rect.left, y: e.clientY - rect.top };
	};
	/** A touch stays captured by the element it began on, so the link under the pointer is found by position. */
	const linkAt = (at: { x: number; y: number }) =>
		sky.linkRects.findIndex((r) => at.x >= r.x && at.x <= r.x + r.w && at.y >= r.y && at.y <= r.y + r.h);
	/** Given `only`, the pointer lights no other link. */
	const point = (cursor: { x: number; y: number } | null, only?: number) => {
		let over = cursor ? linkAt(cursor) : -1;
		if (only !== undefined && over !== only) over = -1;
		if (cursor && held >= 0) {
			clearTimeout(linger);
			if (over === held) pointed = held;
			else if (held !== focused) sky.hover(held, false);
			held = -1;
		}
		if (over === pointed) return;
		if (pointed >= 0 && pointed !== focused) sky.hover(pointed, false);
		if (over >= 0) sky.hover(over, true, cursor!);
		pointed = over;
	};
	let press: { link: number; x: number; y: number; at: number; moved: boolean } | null = null;
	let muted = 0;
	const onMove = (e: PointerEvent) => {
		const at = local(e);
		sky.touch(e.pointerId, at.x, at.y);
		if (!e.isPrimary) return;
		point(at, e.pointerType !== 'mouse' && e.buttons ? (press?.link ?? -1) : undefined);
		if (press && Math.hypot(at.x - press.x, at.y - press.y) > TAP_SLOP) press.moved = true;
	};
	const onDown = (e: PointerEvent) => {
		if (e.isPrimary) {
			const at = local(e);
			const link = e.pointerType === 'mouse' ? -1 : linkAt(at);
			press = link >= 0 ? { link, ...at, at: e.timeStamp, moved: false } : null;
		}
		onMove(e);
	};
	const onClick = (e: MouseEvent) => {
		if (!e.isTrusted || performance.now() > muted || !anchors.includes(e.target as HTMLElement)) return;
		e.preventDefault();
		e.stopImmediatePropagation();
	};
	const onLeave = (e: PointerEvent) => {
		if (e.pointerType === 'touch' && e.type === 'pointerleave') return;
		sky.lift(e.pointerId);
		if (!e.isPrimary) return;
		point(null);
		press = null;
	};
	const onUp = (e: PointerEvent) => {
		if (e.pointerType === 'mouse') return;
		sky.lift(e.pointerId);
		if (!e.isPrimary) return;
		const lifted = pointed;
		const unclicked = press?.link === lifted && (press.moved || e.timeStamp - press.at > TAP_HOLD);
		press = null;
		pointed = -1;
		point(null);
		if (lifted < 0) return;
		held = lifted;
		linger = window.setTimeout(letGo, TOUCH_LINGER);
		if (!unclicked) return;
		muted = performance.now() + CLICK_MUTE;
		anchors[lifted].click();
	};
	const onHide = () => {
		if (document.hidden) letGo();
		run();
	};
	/** Safari keeps the page as it was left for the back swipe, and may restore it without a visibility change. */
	const onShow = () => {
		letGo();
		run();
	};
	const onMotion = () => {
		fit();
		run();
	};
	const onScheme = () => {
		sky.paint(palette());
		onMotion();
	};

	const observer = new ResizeObserver(fit);
	observer.observe(canvas);
	addEventListener('pointermove', onMove);
	document.documentElement.addEventListener('pointerleave', onLeave);
	addEventListener('pointercancel', onLeave);
	addEventListener('pointerdown', onDown);
	addEventListener('click', onClick, true);
	addEventListener('pointerup', onUp);
	document.addEventListener('visibilitychange', onHide);
	addEventListener('pagehide', letGo);
	addEventListener('pageshow', onShow);
	still.addEventListener('change', onMotion);
	light.addEventListener('change', onScheme);
	fit();
	run();

	return () => {
		cancelAnimationFrame(frame);
		clearTimeout(linger);
		observer.disconnect();
		listeners.abort();
		toggle.remove();
		for (const { anchor } of links) anchor.removeAttribute('style');
		removeEventListener('pointermove', onMove);
		document.documentElement.removeEventListener('pointerleave', onLeave);
		removeEventListener('pointercancel', onLeave);
		removeEventListener('pointerdown', onDown);
		removeEventListener('click', onClick, true);
		removeEventListener('pointerup', onUp);
		document.removeEventListener('visibilitychange', onHide);
		removeEventListener('pagehide', letGo);
		removeEventListener('pageshow', onShow);
		still.removeEventListener('change', onMotion);
		light.removeEventListener('change', onScheme);
	};
}
