import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Der Build ist genau eine HTML-Datei, die ohne Server und Internet per Doppelklick läuft.
export default defineConfig({
    plugins: [viteSingleFile()],
    build: { chunkSizeWarningLimit: 2000 },
});
