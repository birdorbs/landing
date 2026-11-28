<script lang="ts">
	import { mountSky, type SkyLink } from './mount';

	let { links = [] }: { links?: SkyLink[] } = $props();
	let canvas: HTMLCanvasElement;
	const anchors: HTMLAnchorElement[] = $state([]);

	$effect(() =>
		mountSky(
			canvas,
			'birdorbs',
			links.map(({ text, mark }, i) => ({ text, mark, anchor: anchors[i] }))
		)
	);
</script>

<canvas bind:this={canvas} aria-hidden="true"></canvas>
{#each links as { text, href }, i (href)}
	<a bind:this={anchors[i]} {href} target="_blank" rel="noopener">{text}</a>
{/each}

<style>
	canvas {
		display: block;
		width: 100%;
		height: 100%;
		touch-action: none;
	}

	/* The sky draws each link's words, so the anchor keeps its own as a name and shows none. */
	a {
		position: absolute;
		font-size: 0;
	}
</style>
