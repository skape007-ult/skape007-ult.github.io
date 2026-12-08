// Serves the built site (dist/) in the foreground for the tests and helper scripts.
// Build first with `npm run build`. Run directly with: node tests/server.mjs [port]
import { fileURLToPath } from 'node:url';
import { preview } from 'astro';

export async function serve(port = 4322) {
  const server = await preview({
    root: fileURLToPath(new URL('..', import.meta.url)),
    logLevel: 'error',
    server: { port, host: '127.0.0.1' },
  });
  return { url: `http://127.0.0.1:${server.port}`, stop: () => server.stop() };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { url } = await serve(Number(process.argv[2] ?? 4321));
  console.log(`Serving dist/ at ${url}`);
}
