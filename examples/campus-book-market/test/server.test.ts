import type { Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createServer } from '../src/server.js';

let server: Server;
let baseUrl = '';

beforeAll(async () => {
  server = createServer();
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  if (typeof address !== 'object' || address === null) {
    throw new Error('server did not expose a TCP address');
  }
  baseUrl = `http://127.0.0.1:${address.port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

describe('campus book market HTTP API', () => {
  it('serves health and the static storefront', async () => {
    const health = await fetch(`${baseUrl}/health`);
    expect(health.status).toBe(200);
    await expect(health.json()).resolves.toMatchObject({
      status: 'ok',
      service: 'campus-book-market',
    });

    const page = await fetch(`${baseUrl}/`);
    expect(page.status).toBe(200);
    expect(await page.text()).toContain('校园二手书交易平台');
  });

  it('creates, filters and orders a book end to end', async () => {
    const create = await fetch(`${baseUrl}/api/books`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        title: '深入理解计算机系统',
        author: 'Randal E. Bryant',
        priceCents: 4800,
        seller: '图书馆三楼',
        condition: 'good',
      }),
    });
    expect(create.status).toBe(201);
    const created = (await create.json()) as { book: { id: string } };
    expect(created.book.id).toBe('book-1');

    const list = await fetch(`${baseUrl}/api/books?q=计算机`);
    expect(list.status).toBe(200);
    await expect(list.json()).resolves.toMatchObject({
      items: [{ id: 'book-1', title: '深入理解计算机系统' }],
    });

    const order = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ bookId: 'book-1', buyer: '小明' }),
    });
    expect(order.status).toBe(201);
    await expect(order.json()).resolves.toMatchObject({
      order: { id: 'order-1', bookId: 'book-1', totalCents: 4800 },
    });

    const soldOut = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ bookId: 'book-1', buyer: '小红' }),
    });
    expect(soldOut.status).toBe(409);

    const after = await fetch(`${baseUrl}/api/books`);
    await expect(after.json()).resolves.toMatchObject({ items: [] });
  });

  it('returns 400 for invalid input and 404 for unknown routes', async () => {
    const invalid = await fetch(`${baseUrl}/api/books`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        title: '',
        author: 'Author',
        priceCents: 100,
        seller: 'Seller',
        condition: 'good',
      }),
    });
    expect(invalid.status).toBe(400);

    const missing = await fetch(`${baseUrl}/missing`);
    expect(missing.status).toBe(404);
  });
});
