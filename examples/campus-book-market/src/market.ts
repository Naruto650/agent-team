export type BookCondition = 'new' | 'good' | 'fair';
export type BookStatus = 'available' | 'sold';

export interface Book {
  id: string;
  title: string;
  author: string;
  priceCents: number;
  seller: string;
  condition: BookCondition;
  status: BookStatus;
  createdAt: string;
}

export interface Order {
  id: string;
  bookId: string;
  buyer: string;
  totalCents: number;
  createdAt: string;
}

export interface AddBookInput {
  title: unknown;
  author: unknown;
  priceCents: unknown;
  seller: unknown;
  condition: unknown;
}

export interface PlaceOrderInput {
  bookId: unknown;
  buyer: unknown;
}

export class MarketError extends Error {
  constructor(
    public readonly code:
      | 'invalid_title'
      | 'invalid_author'
      | 'invalid_price'
      | 'invalid_seller'
      | 'invalid_condition'
      | 'invalid_buyer'
      | 'invalid_book_id'
      | 'book_not_found'
      | 'book_sold',
    message: string,
  ) {
    super(message);
    this.name = 'MarketError';
  }
}

const CONDITIONS: ReadonlySet<BookCondition> = new Set(['new', 'good', 'fair']);

function text(value: unknown, code: MarketError['code'], label: string, maxLength: number): string {
  if (typeof value !== 'string') {
    throw new MarketError(code, `${label} must be a string`);
  }
  const normalized = value.trim();
  if (!normalized || normalized.length > maxLength) {
    throw new MarketError(code, `${label} must be between 1 and ${maxLength} characters`);
  }
  return normalized;
}

export class BookMarket {
  private readonly books = new Map<string, Book>();
  private readonly orders = new Map<string, Order>();
  private readonly now: () => string;
  private bookSequence = 0;
  private orderSequence = 0;

  constructor(options: { now?: () => string } = {}) {
    this.now = options.now ?? (() => new Date().toISOString());
  }

  addBook(input: AddBookInput): Book {
    const title = text(input.title, 'invalid_title', 'title', 120);
    const author = text(input.author, 'invalid_author', 'author', 80);
    const seller = text(input.seller, 'invalid_seller', 'seller', 60);
    const condition = text(
      input.condition,
      'invalid_condition',
      'condition',
      10,
    ) as BookCondition;
    if (!CONDITIONS.has(condition)) {
      throw new MarketError('invalid_condition', 'condition must be new, good or fair');
    }
    if (
      typeof input.priceCents !== 'number' ||
      !Number.isInteger(input.priceCents) ||
      input.priceCents <= 0 ||
      input.priceCents > 10_000_000
    ) {
      throw new MarketError(
        'invalid_price',
        'priceCents must be a positive integer no greater than 10000000',
      );
    }

    const book: Book = {
      id: `book-${++this.bookSequence}`,
      title,
      author,
      priceCents: input.priceCents,
      seller,
      condition,
      status: 'available',
      createdAt: this.now(),
    };
    this.books.set(book.id, book);
    return { ...book };
  }

  listBooks(query = ''): Book[] {
    const normalized = query.trim().toLowerCase();
    return [...this.books.values()]
      .filter((book) => book.status === 'available')
      .filter(
        (book) =>
          !normalized ||
          book.title.toLowerCase().includes(normalized) ||
          book.author.toLowerCase().includes(normalized),
      )
      .sort(
        (left, right) =>
          left.createdAt.localeCompare(right.createdAt) ||
          left.id.localeCompare(right.id),
      )
      .map((book) => ({ ...book }));
  }

  placeOrder(input: PlaceOrderInput): Order {
    const bookId = text(input.bookId, 'invalid_book_id', 'bookId', 40);
    const buyer = text(input.buyer, 'invalid_buyer', 'buyer', 60);
    const book = this.books.get(bookId);
    if (!book) {
      throw new MarketError('book_not_found', 'book does not exist');
    }
    if (book.status !== 'available') {
      throw new MarketError('book_sold', 'book is no longer available');
    }

    book.status = 'sold';
    const order: Order = {
      id: `order-${++this.orderSequence}`,
      bookId,
      buyer,
      totalCents: book.priceCents,
      createdAt: this.now(),
    };
    this.orders.set(order.id, order);
    return { ...order };
  }

  listOrders(): Order[] {
    return [...this.orders.values()]
      .sort(
        (left, right) =>
          left.createdAt.localeCompare(right.createdAt) ||
          left.id.localeCompare(right.id),
      )
      .map((order) => ({ ...order }));
  }
}
