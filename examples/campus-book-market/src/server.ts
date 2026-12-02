import { createServer as createHttpServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { BookMarket, MarketError, type AddBookInput, type PlaceOrderInput } from './market.js';

const publicDirCandidates = [
  fileURLToPath(new URL('./public/', import.meta.url)),
  fileURLToPath(new URL('../public/', import.meta.url)),
];
const defaultPublicDir =
  publicDirCandidates.find((candidate) => existsSync(candidate)) ??
  fileURLToPath(new URL('./public/', import.meta.url));
const MAX_BODY_BYTES = 64 * 1024;

const CONTENT_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
};

function sendJson(response: ServerResponse, status: number, body: unknown): void {
  const text = JSON.stringify(body);
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(text),
  });
  response.end(text);
}

async function readJson(request: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buffer.length;
    if (total > MAX_BODY_BYTES) {
      throw new MarketError('invalid_book_id', 'request body is too large');
    }
    chunks.push(buffer);
  }
  if (total === 0) {
    return {};
  }
  try {
    const parsed: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return {};
    }
    return parsed as Record<string, unknown>;
  } catch {
    return {};
  }
}

function errorStatus(error: MarketError): number {
  if (error.code === 'book_not_found') return 404;
  if (error.code === 'book_sold') return 409;
  return 400;
}

async function serveStatic(
  response: ServerResponse,
  pathname: string,
  publicDir: string,
): Promise<boolean> {
  const requested = pathname === '/' ? '/index.html' : pathname;
  let decoded: string;
  try {
    decoded = decodeURIComponent(requested);
  } catch {
    return false;
  }
  const normalized = normalize(decoded).replace(/^[\\/]+/, '');
  if (normalized.includes('..')) {
    return false;
  }
  const filePath = join(publicDir, normalized);
  try {
    const content = await readFile(filePath);
    response.writeHead(200, {
      'content-type': CONTENT_TYPES[extname(filePath)] ?? 'application/octet-stream',
      'content-length': content.length,
      'cache-control': 'no-store',
    });
    response.end(content);
    return true;
  } catch {
    return false;
  }
}

export function createServer(
  market = new BookMarket(),
  options: { publicDir?: string } = {},
): Server {
  const publicDir = options.publicDir ?? defaultPublicDir;
  return createHttpServer(async (request, response) => {
    try {
      const url = new URL(request.url ?? '/', 'http://127.0.0.1');

      if (request.method === 'GET' && url.pathname === '/health') {
        sendJson(response, 200, {
          status: 'ok',
          service: 'campus-book-market',
          books: market.listBooks().length,
          orders: market.listOrders().length,
        });
        return;
      }

      if (request.method === 'GET' && url.pathname === '/api/books') {
        sendJson(response, 200, { items: market.listBooks(url.searchParams.get('q') ?? '') });
        return;
      }

      if (request.method === 'GET' && url.pathname === '/api/orders') {
        sendJson(response, 200, { items: market.listOrders() });
        return;
      }

      if (request.method === 'POST' && url.pathname === '/api/books') {
        const body = await readJson(request);
        const book = market.addBook(body as unknown as AddBookInput);
        sendJson(response, 201, { book });
        return;
      }

      if (request.method === 'POST' && url.pathname === '/api/orders') {
        const body = await readJson(request);
        const order = market.placeOrder(body as unknown as PlaceOrderInput);
        sendJson(response, 201, { order });
        return;
      }

      if (request.method === 'GET' && (await serveStatic(response, url.pathname, publicDir))) {
        return;
      }

      sendJson(response, 404, { error: 'not_found' });
    } catch (error) {
      if (error instanceof MarketError) {
        sendJson(response, errorStatus(error), { error: error.code, message: error.message });
        return;
      }
      sendJson(response, 500, { error: 'internal_error' });
    }
  });
}

const isEntryPoint =
  typeof process.argv[1] === 'string' &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isEntryPoint) {
  const port = Number(process.env.PORT ?? 8787);
  const server = createServer();
  server.listen(port, '127.0.0.1', () => {
    const address = server.address();
    const actualPort = typeof address === 'object' && address ? address.port : port;
    console.log(`campus-book-market listening on http://127.0.0.1:${actualPort}`);
  });
}
