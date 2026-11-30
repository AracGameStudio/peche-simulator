import adapter from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	preprocess: vitePreprocess(),
	kit: {
		// Jeu 100 % navigateur : build statique, aucune partie serveur.
		adapter: adapter()
	}
};

export default config;
