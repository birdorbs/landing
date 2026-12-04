<script lang="ts">
	import { page } from '$app/state';
	import { GITHUB_MARK } from '$lib/sky/marks';
	import Sky from '$lib/sky/Sky.svelte';

	const name = 'birdorbs';
	const title = 'birdorbs, the open source home of Quillmark';
	const quillmark = 'a document framework that maps content to layout, rendering validated PDF, SVG, PNG and Word';
	const description = `birdorbs is an open source organization and the home of Quillmark, ${quillmark}.`;
	const github = 'https://github.com/birdorbs';
	const home = `${page.url.origin}${page.url.pathname.replace(/\/?$/, '/')}`;
	const card = { src: `${home}og.png`, width: 1200, height: 630, alt: 'The birdorbs wordmark in dots, with flocks of small birds flying around it.' };
	/** `<` is escaped so no text in the data can close the script element it is written into. */
	const structured = JSON.stringify({
		'@context': 'https://schema.org',
		'@graph': [
			{
				'@type': 'Organization',
				'@id': `${home}#organization`,
				name,
				description,
				url: home,
				logo: `${home}icon-512.png`,
				sameAs: [github]
			},
			{
				'@type': 'SoftwareSourceCode',
				name: 'Quillmark',
				description: `Quillmark is ${quillmark}.`,
				url: 'https://quillmark.dev/',
				codeRepository: `${github}/quillmark`,
				programmingLanguage: 'Rust',
				license: 'https://www.apache.org/licenses/LICENSE-2.0',
				maintainer: { '@id': `${home}#organization` }
			}
		]
	}).replace(/</g, '\\u003c');

	const links = [
		{ text: 'quillmark', href: 'https://quillmark.dev/' },
		{ text: 'birdorbs on GitHub', href: github, mark: GITHUB_MARK }
	];
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={description} />
	<link rel="canonical" href={home} />
	<meta property="og:type" content="website" />
	<meta property="og:site_name" content={name} />
	<meta property="og:title" content={title} />
	<meta property="og:description" content={description} />
	<meta property="og:url" content={home} />
	<meta property="og:image" content={card.src} />
	<meta property="og:image:width" content={String(card.width)} />
	<meta property="og:image:height" content={String(card.height)} />
	<meta property="og:image:alt" content={card.alt} />
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:image:alt" content={card.alt} />
	{@html `<script type="application/ld+json">${structured}</` + `script>`}
</svelte:head>

<main>
	<div class="about">
		<h1>{name}</h1>
		<p>{description}</p>
		<p>
			With Quillmark you define a document format once, as a schema for its fields and a layout for its pages, either a Typst plate or an existing PDF form. Authors then write plain Markdown, and Quillmark validates each document and renders it. It ships as a Rust crate, a Python package, an npm package and a command-line tool, under the Apache 2.0 license.
		</p>
	</div>
	<Sky {links} />
</main>

<style>
	main {
		position: fixed;
		inset: 0;
		user-select: none;
		-webkit-user-select: none;
		-webkit-touch-callout: none;
	}

	/* The sky shows the name and links; this text is what screen readers and crawlers get. */
	.about {
		position: absolute;
		width: 1px;
		height: 1px;
		margin: -1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}
</style>
