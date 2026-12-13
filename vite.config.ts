import { existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { defaultClientConditions, defineConfig, type Plugin } from 'vite';
import { episodeCondition, scopeLevelGlob } from './scripts/episodeScope.ts';

const VIRTUAL_VO_FILES = 'virtual:vo-files';
const RESOLVED_VO_FILES = `\0${VIRTUAL_VO_FILES}`;

/**
 * Leaves `artShot` out of the production build's episode manifests. Only `scripts/capture-episode-art.mjs` reads it, from the
 * files on disk, and every manifest is bundled into the entry chunk, which has a hard budget (startup-bundle spec).
 */
function stripArtShotPlugin(): Plugin {
  return {
    name: 'thalassa-strip-art-shot',
    apply: 'build',
    enforce: 'pre',
    transform(code, id) {
      if (!/\/data\/episodes\/[^/]+\/episode\.json$/.test(id.replace(/\\/g, '/'))) return null;
      const { artShot: _artShot, ...manifest } = JSON.parse(code) as Record<string, unknown>;
      return JSON.stringify(manifest);
    },
  };
}

/** Dev/debug manifest of every MP3 in public/assets/vo/ and public/assets/audio/zombies/ for voices.html. */
function voManifestPlugin(): Plugin {
  const readMp3s = (relDir: string): string[] => {
    const dir = resolve(process.cwd(), 'public', relDir);
    if (!existsSync(dir)) return [];
    return readdirSync(dir)
      .filter((f) => f.endsWith('.mp3'))
      .sort()
      .map((f) => `${relDir}/${f}`);
  };
  return {
    name: 'thalassa-vo-files',
    resolveId(id) {
      if (id === VIRTUAL_VO_FILES) return RESOLVED_VO_FILES;
      return null;
    },
    load(id) {
      if (id !== RESOLVED_VO_FILES) return null;
      const voFiles = readMp3s('assets/vo');
      const zombieFiles = readMp3s('assets/audio/zombies');
      return `export const voFiles = ${JSON.stringify(voFiles)};\nexport const zombieFiles = ${JSON.stringify(zombieFiles)};\n`;
    },
    configureServer(server) {
      const invalidate = (file: string): void => {
        const norm = file.replace(/\\/g, '/');
        if (!norm.includes('/public/assets/vo/') && !norm.includes('/public/assets/audio/zombies/')) return;
        const mod = server.moduleGraph.getModuleById(RESOLVED_VO_FILES);
        if (mod) server.moduleGraph.invalidateModule(mod);
      };
      server.watcher.on('add', invalidate);
      server.watcher.on('unlink', invalidate);
    },
  };
}

/** Chunk-size limits, minified kB unless named gzip (startup-bundle spec; trim-startup-bundle D6). This plugin is the one place they live. */
const CHUNK_LIMITS = {
  /** The entry chunk fails the build above this: the title screen loads only the shell (session-loading spec). */
  entry: 250,
  /** The build fails above this gzip total for the entry chunk plus its static imports (defer-session-code D2, D3). */
  startupGzip: 280,
  /** Any other chunk warns above this; the lazy chunks load behind the loading screen. */
  chunk: 1500,
  /** The physics engine embeds its WebAssembly as text until Rapier ships a Node-loadable package (design D3). */
  named: { physics: 4500 } as Readonly<Record<string, number>>,
};

/** Report the entry chunk and startup path sizes, fail the build when either is over budget, and warn about oversized chunks. */
function chunkBudgets(limits: typeof CHUNK_LIMITS): Plugin {
  return {
    name: 'thalassa-chunk-budgets',
    apply: 'build',
    generateBundle(_options, bundle) {
      const chunks = Object.values(bundle).filter((output) => output.type === 'chunk');
      const byFile = new Map(chunks.map((chunk) => [chunk.fileName, chunk]));
      for (const chunk of chunks) {
        const kb = Buffer.byteLength(chunk.code) / 1000;
        if (chunk.isEntry) {
          const gzipKb = gzipSync(chunk.code).byteLength / 1000;
          this.info(`entry chunk ${chunk.fileName}: ${kb.toFixed(1)} kB (gzip ${gzipKb.toFixed(1)} kB), budget ${limits.entry} kB`);
          if (kb > limits.entry) this.error(`entry chunk ${chunk.fileName} is ${kb.toFixed(1)} kB, over its ${limits.entry} kB budget (startup-bundle spec)`);
          // The startup path: the entry and everything it imports statically. A Set also visits what is added while iterating.
          const path = new Set([chunk.fileName]);
          for (const file of path) for (const imported of byFile.get(file)?.imports ?? []) path.add(imported);
          const sizes = [...path]
            .flatMap((file) => {
              const code = byFile.get(file)?.code;
              return code === undefined ? [] : [{ file, gzipKb: gzipSync(code).byteLength / 1000 }];
            })
            .sort((a, b) => b.gzipKb - a.gzipKb);
          const total = sizes.reduce((sum, size) => sum + size.gzipKb, 0);
          this.info(`startup path: ${sizes.length} chunks, gzip ${total.toFixed(1)} kB, budget ${limits.startupGzip} kB`);
          if (total > limits.startupGzip) {
            const largest = sizes.slice(0, 3).map((size) => `${size.file} ${size.gzipKb.toFixed(1)} kB`).join(', ');
            this.error(`startup path is ${total.toFixed(1)} kB gzip, over its ${limits.startupGzip} kB budget (startup-bundle spec). Largest chunks: ${largest}`);
          }
          continue;
        }
        const limit = limits.named[chunk.name] ?? limits.chunk;
        if (kb > limit) this.warn(`chunk ${chunk.fileName} is ${kb.toFixed(1)} kB, over its ${limit} kB limit (startup-bundle spec)`);
      }
    },
  };
}

function scopedPlaytest(mode: string): Plugin | undefined {
  if (!mode.startsWith('playtest-')) return;
  const episode = mode.slice('playtest-'.length);
  const condition = episodeCondition(episode);
  return {
    name: 'thalassa-playtest-levels',
    enforce: 'pre',
    config: () => ({ resolve: { conditions: [condition, ...defaultClientConditions] } }),
    transform(source, id) {
      if (id.endsWith('/src/app/levelFiles.ts')) return scopeLevelGlob(source, episode);
    },
  };
}

export default defineConfig(({ mode }) => ({
  ...(mode.startsWith('playtest') && {
    // Also inherited by Vite preview. Chromium enforces this even if the test never installs a page stub.
    server: { headers: { 'Content-Security-Policy': 'sandbox allow-scripts allow-same-origin' } },
  }),
  plugins: [scopedPlaytest(mode), chunkBudgets(CHUNK_LIMITS), stripArtShotPlugin(), voManifestPlugin()],
  optimizeDeps: {
    // Recast's `./wasm` build finds its `.wasm` with `new URL(..., import.meta.url)`; pre-bundling would move the script
    // away from the file (Vite docs: optimizeDeps.exclude), so the dev server serves it from the package as is.
    exclude: ['@recast-navigation/wasm'],
  },
  worker: {
    format: 'es',
  },
  build: {
    // The chunk-budgets plugin owns size warnings; Vite's own stays above its largest limit so it never repeats one.
    chunkSizeWarningLimit: Math.max(CHUNK_LIMITS.chunk, ...Object.values(CHUNK_LIMITS.named)) + 1,
    rollupOptions: {
      output: {
        onlyExplicitManualChunks: true,
        manualChunks(id) {
          // The campaign registry loads behind the session screen. Keep the research
          // wing kit separate and leave shared station art available in every scope.
          if (/\/src\/world\/kit\/ep02\/(arrival-art|containment-art|decon|rail-art|service)\//.test(id)) {
            return 'research-kit';
          }
          if (id.includes('node_modules/three/build/')) {
            return 'three';
          }
          // Keep the ambient occlusion shaders cacheable across episode and session changes.
          if (id.includes('node_modules/n8ao/')) {
            return 'n8ao';
          }
          // The physics engine (adopt-physics-engine D10): its own chunk, fetched only when a physics feature is on.
          if (id.includes('node_modules/@dimforge/')) {
            return 'physics';
          }
        },
      },
    },
  },
}));
