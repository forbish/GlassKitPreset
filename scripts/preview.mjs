import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const basePath = process.env.PREVIEW_BASE_PATH ?? '/';
if (!/^\/(?:[A-Za-z0-9_-]+\/)*$/.test(basePath)) {
  throw new Error('PREVIEW_BASE_PATH must start and end with a slash.');
}

const files = new Map([
  ['/', ['dist/index.html', 'text/html']],
  ['/showcase.css', ['showcase/showcase.css', 'text/css']],
  ['/showcase.js', ['showcase/showcase.js', 'text/javascript']],
  ['/compare.html', ['showcase/compare.html', 'text/html']],
  ['/configurator.js', ['showcase/configurator.js', 'text/javascript']],
  ['/fields.mjs', ['showcase/fields.mjs', 'text/javascript']],
  ['/controls.mjs', ['showcase/controls.mjs', 'text/javascript']],
  ['/tuning.js', ['showcase/tuning.js', 'text/javascript']],
  ['/gradient-ribbons/gradient-ribbons.css', ['showcase/gradient-ribbons/gradient-ribbons.css', 'text/css']],
  ['/gradient-ribbons/background.js', ['showcase/gradient-ribbons/background.js', 'text/javascript']],
  ['/gradient-ribbons/gradient-ribbons.js', ['showcase/gradient-ribbons/gradient-ribbons.js', 'text/javascript']],
  ['/canyon-flow/canyon-flow.css', ['showcase/canyon-flow/canyon-flow.css', 'text/css']],
  ['/canyon-flow/canyon-flow.js', ['showcase/canyon-flow/canyon-flow.js', 'text/javascript']],
  ['/dist/glasskit-preset.css', ['dist/glasskit-preset.css', 'text/css']],
  ['/dist/stock.css', ['dist/stock.css', 'text/css']],
  ['/dist/configurator.css', ['dist/configurator.css', 'text/css']],
]);
createServer(async (request, response) => {
  const [pathname] = request.url.split('?', 1);
  const file = pathname.startsWith(basePath) && files.get(pathname.slice(basePath.length - 1));
  if (!file) return response.writeHead(404).end();
  try {
    const body = await readFile(new URL(`../${file[0]}`, import.meta.url));
    response.writeHead(200, { 'Content-Type': file[1] }).end(body);
  } catch {
    response.writeHead(503).end('Run npm run build before starting the preview.');
  }
}).listen(Number(process.env.PORT ?? 4173), '127.0.0.1', () => {
  console.log(`GlassKitPreset is available at http://127.0.0.1:${process.env.PORT ?? 4173}${basePath}`);
});
