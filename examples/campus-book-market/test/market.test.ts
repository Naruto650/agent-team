import { describe, expect, it } from 'vitest';
import { BookMarket, MarketError } from '../src/market.js';

function market(): BookMarket {
  let tick = 0;
  return new BookMarket({
    now: () => `2026-12-02T00:00:${String(tick++).padStart(2, '0')}.000Z`,
  });
}

describe('BookMarket', () => {
  it('adds a normalized book and lists it as available', () => {
    const store = market();
    const book = store.addBook({
      title: '  数据结构与算法分析  ',
      author: ' Mark Allen Weiss ',
      priceCents: 2500,
      seller: ' 图书馆三楼 ',
      condition: 'good',
    });

    expect(book).toMatchObject({
      id: 'book-1',
      title: '数据结构与算法分析',
      author: 'Mark Allen Weiss',
      priceCents: 2500,
      seller: '图书馆三楼',
      condition: 'good',
      status: 'available',
    });
    expect(store.listBooks()).toHaveLength(1);
    expect(store.listBooks('算法')).toHaveLength(1);
    expect(store.listBooks('不存在的书')).toHaveLength(0);
  });

  it('rejects invalid listing input', () => {
    const store = market();

    expect(() =>
      store.addBook({
        title: '',
        author: 'Author',
        priceCents: 100,
        seller: 'Seller',
        condition: 'good',
      }),
    ).toThrow(MarketError);

    expect(() =>
      store.addBook({
        title: 'Book',
        author: 'Author',
        priceCents: 0,
        seller: 'Seller',
        condition: 'good',
      }),
    ).toThrow(/priceCents/);

    expect(() =>
      store.addBook({
        title: 'Book',
        author: 'Author',
        priceCents: 100,
        seller: 'Seller',
        condition: 'mint',
      }),
    ).toThrow(/condition/);
  });

  it('places one order and removes the book from the available list', () => {
    const store = market();
    const book = store.addBook({
      title: '编译原理',
      author: 'Alfred V. Aho',
      priceCents: 3200,
      seller: '计算机学院',
      condition: 'fair',
    });

    const order = store.placeOrder({ bookId: book.id, buyer: ' 小明 ' });
    expect(order).toMatchObject({
      id: 'order-1',
      bookId: 'book-1',
      buyer: '小明',
      totalCents: 3200,
    });
    expect(store.listBooks()).toHaveLength(0);
    expect(store.listOrders()).toHaveLength(1);
    expect(() => store.placeOrder({ bookId: book.id, buyer: '小红' })).toThrow(
      /no longer available/,
    );
  });

  it('rejects unknown books and empty buyer names', () => {
    const store = market();
    expect(() => store.placeOrder({ bookId: 'missing', buyer: '小明' })).toThrow(
      /does not exist/,
    );

    const book = store.addBook({
      title: '线性代数',
      author: 'Gilbert Strang',
      priceCents: 1800,
      seller: '数学系',
      condition: 'good',
    });
    expect(() => store.placeOrder({ bookId: book.id, buyer: '   ' })).toThrow(
      /buyer/,
    );
  });
});
