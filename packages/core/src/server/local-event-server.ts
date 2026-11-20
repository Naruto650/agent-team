import { createServer, type ServerResponse } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, relative, resolve } from 'node:path';
import { URL } from 'node:url';
import { EventLog } from '../events/event-log.js';

export interface EventServerOptions {
  eventLog: EventLog;
  token: string;
  dashboardDir?: string;
  snapshotProvider?: () => Promise<unknown> | unknown;
}

export interface EventServer {
  port: number;
  url: string;
  close(): Promise<void>;
}

const CONTENT_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
};

function sendJson(response: ServerResponse, status: number, value: unknown): void {
  response.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(value));
}

function isAuthorized(header: string | undefined, queryToken: string | null, token: string): boolean {
  return header === `Bearer ${token}` || queryToken === token;
}

async function serveDashboardFile(
  response: ServerResponse,
  dashboardDir: string,
  pathname: string,
): Promise<boolean> {
  const suffix = pathname === '/dashboard' ? 'index.html' : pathname.slice('/dashboard/'.length);
  const root = resolve(dashboardDir);
  const filePath = resolve(root, suffix);
  const relativePath = relative(root, filePath);

  if (relativePath.startsWith('..')) {
    sendJson(response, 403, { error: 'forbidden' });
    return true;
  }

  try {
    const content = await readFile(filePath);
    response.writeHead(200, {
      'content-type': CONTENT_TYPES[extname(filePath)] ?? 'application/octet-stream',
    });
    response.end(content);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      sendJson(response, 404, { error: 'not_found' });
    } else {
      sendJson(response, 500, { error: 'dashboard_read_failed' });
    }
  }

  return true;
}

export async function startEventServer(options: EventServerOptions): Promise<EventServer> {
  const server = createServer(async (request, response) => {
    const url = new URL(request.url ?? '/', 'http://127.0.0.1');

    if (
      request.method === 'GET' &&
      options.dashboardDir &&
      (url.pathname === '/dashboard' || url.pathname.startsWith('/dashboard/'))
    ) {
      await serveDashboardFile(response, options.dashboardDir, url.pathname);
      return;
    }

    if (!isAuthorized(request.headers.authorization, url.searchParams.get('token'), options.token)) {
      sendJson(response, 401, { error: 'unauthorized' });
      return;
    }

    try {
      if (request.method === 'GET' && url.pathname === '/health') {
        sendJson(response, 200, { status: 'ok' });
        return;
      }


      if (request.method === 'GET' && url.pathname === '/snapshot' && options.snapshotProvider) {
        sendJson(response, 200, { snapshot: await options.snapshotProvider() });
        return;
      }
      if (request.method === 'GET' && url.pathname === '/events') {
        const workflowId = url.searchParams.get('workflowId');
        const events = (await options.eventLog.readAll()).filter(
          (event) => !workflowId || event.workflowId === workflowId,
        );
        sendJson(response, 200, { events });
        return;
      }

      if (request.method === 'GET' && url.pathname === '/events/stream') {
        const workflowId = url.searchParams.get('workflowId');
        const lastEventId = request.headers['last-event-id'];
        let lastSeen =
          typeof lastEventId === 'string' && lastEventId.length > 0 ? lastEventId : undefined;

        response.writeHead(200, {
          'content-type': 'text/event-stream; charset=utf-8',
          'cache-control': 'no-cache',
          connection: 'keep-alive',
        });
        response.flushHeaders();
        response.write(': connected\n\n');

        const sendEvents = async () => {
          const events = (await options.eventLog.readAfter(lastSeen)).filter(
            (event) => !workflowId || event.workflowId === workflowId,
          );
          for (const event of events) {
            response.write(`id: ${event.eventId}\n`);
            response.write(`data: ${JSON.stringify(event)}\n\n`);
            lastSeen = event.eventId;
          }
        };

        await sendEvents();
        const timer = setInterval(() => {
          void sendEvents().catch(() => {
            clearInterval(timer);
            response.end();
          });
        }, 250);

        request.on('close', () => {
          clearInterval(timer);
          response.end();
        });
        return;
      }

      sendJson(response, 404, { error: 'not_found' });
    } catch (error) {
      sendJson(response, 500, { error: error instanceof Error ? error.message : 'internal error' });
    }
  });

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve());
  });

  const address = server.address();
  if (!address || typeof address === 'string') {
    server.close();
    throw new Error('failed to bind local event server');
  }

  return {
    port: address.port,
    url: `http://127.0.0.1:${address.port}`,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      }),
  };
}


