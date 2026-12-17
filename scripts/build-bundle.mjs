import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { build } from 'vite';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BUNDLE_DIR = resolve(ROOT, 'bundle');
const STAGING_DIR = resolve(ROOT, 'node_modules/.tmp/bundle-staging');

const ENTRIES = [
  { name: 'hub', html: 'index.html', out: 'index.html', useTailwind: false },
  {
    name: 'zeebe-drill',
    html: 'zeebe-drill/index.html',
    out: 'zeebe-drill/index.html',
    useTailwind: true,
  },
  {
    name: 'c8-trainer',
    html: 'c8-trainer/index.html',
    out: 'c8-trainer/index.html',
    useTailwind: false,
  },
];

function escapeInlineScript(js) {
  return js.replace(/<\/script/gi, '<\\/script');
}

function escapeInlineStyle(css) {
  return css.replace(/<\/style/gi, '<\\/style');
}

async function inlineHtmlAssets(htmlPath) {
  const htmlDir = dirname(htmlPath);
  let html = await readFile(htmlPath, 'utf8');

  // Inline all local stylesheet links
  const cssRe = /<link\b[^>]*rel=["']stylesheet["'][^>]*href=["']([^"']+)["'][^>]*\/?>/gi;
  const cssMatches = [...html.matchAll(cssRe)];
  for (const match of cssMatches) {
    const [fullTag, href] = match;
    if (!href || /^(?:https?:)?\/\//i.test(href) || href.startsWith('data:')) continue;
    const cssPath = resolve(htmlDir, href);
    const css = await readFile(cssPath, 'utf8');
    html = html.replace(fullTag, () => `<style>${escapeInlineStyle(css)}</style>`);
  }

  // Inline all local module scripts
  const scriptRe = /<script\b[^>]*type=["']module["'][^>]*src=["']([^"']+)["'][^>]*>\s*<\/script>/gi;
  const scriptMatches = [...html.matchAll(scriptRe)];
  for (const match of scriptMatches) {
    const [fullTag, src] = match;
    if (!src || /^(?:https?:)?\/\//i.test(src) || src.startsWith('data:')) continue;
    const jsPath = resolve(htmlDir, src);
    const js = await readFile(jsPath, 'utf8');
    // Place inline module script cleanly (no src, no crossorigin -> works on file://)
    html = html.replace(
      fullTag,
      () => `<script type="module">\n${escapeInlineScript(js)}\n</script>`,
    );
  }

  // Guard: ensure no external script/stylesheet links remain
  if (/<script\b[^>]*\bsrc=/i.test(html)) {
    throw new Error(`External <script src=...> still present in ${htmlPath}`);
  }
  if (/<link\b[^>]*rel=["']stylesheet["']/i.test(html)) {
    throw new Error(`External stylesheet <link> still present in ${htmlPath}`);
  }

  return html;
}

async function main() {
  await rm(BUNDLE_DIR, { recursive: true, force: true });
  await mkdir(BUNDLE_DIR, { recursive: true });

  const results = [];

  try {
    for (const entry of ENTRIES) {
      const stageOut = resolve(STAGING_DIR, entry.name);
      await rm(stageOut, { recursive: true, force: true });

      await build({
        configFile: false,
        root: ROOT,
        base: './',
        publicDir: false,
        logLevel: 'warn',
        define: {
          __OFFLINE_BUNDLE__: 'true',
        },
        plugins: entry.useTailwind ? [react(), tailwindcss()] : [react()],
        build: {
          outDir: stageOut,
          emptyOutDir: true,
          cssCodeSplit: false,
          assetsInlineLimit: 100_000_000,
          modulePreload: false,
          chunkSizeWarningLimit: 1200,
          rolldownOptions: {
            input: resolve(ROOT, entry.html),
            output: {
              codeSplitting: false,
            },
          },
        },
      });

      const stagedHtmlPath = resolve(stageOut, entry.html);
      const inlinedHtml = await inlineHtmlAssets(stagedHtmlPath);

      const finalPath = resolve(BUNDLE_DIR, entry.out);
      await mkdir(dirname(finalPath), { recursive: true });
      await writeFile(finalPath, inlinedHtml, 'utf8');

      results.push({
        out: `bundle/${entry.out}`,
        kb: (Buffer.byteLength(inlinedHtml, 'utf8') / 1024).toFixed(1),
      });
    }
  } finally {
    await rm(STAGING_DIR, { recursive: true, force: true });
  }

  console.log('\nPortable offline bundle built successfully:');
  for (const r of results) {
    console.log(`  - ${r.out} (${r.kb} kB)`);
  }
  console.log('\nOpen bundle/index.html directly in any browser (no server or Node.js required).');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
