const bookList = document.querySelector('#book-list');
const resultCount = document.querySelector('#result-count');
const statusLine = document.querySelector('#status');
const searchInput = document.querySelector('#search');
const listingForm = document.querySelector('#listing-form');
const submitButton = listingForm.querySelector('button[type="submit"]');

const CONDITION_LABELS = {
  new: '全新',
  good: '良好',
  fair: '一般',
};

let query = '';
let searchTimer = null;

function setStatus(message, tone = 'normal') {
  statusLine.textContent = message;
  statusLine.dataset.tone = tone;
}

async function api(path, options = {}) {
  const response = await fetch(path, {
    headers: { 'content-type': 'application/json', ...(options.headers ?? {}) },
    ...options,
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(body.message || body.error || `请求失败（${response.status}）`);
  }
  return body;
}

function bookCard(book) {
  const card = document.createElement('article');
  card.className = 'book-card';

  const top = document.createElement('div');
  top.className = 'book-card-top';

  const heading = document.createElement('div');
  const title = document.createElement('h3');
  title.textContent = book.title;
  const author = document.createElement('p');
  author.className = 'book-author';
  author.textContent = book.author;
  heading.append(title, author);

  const condition = document.createElement('span');
  condition.className = 'condition';
  condition.textContent = CONDITION_LABELS[book.condition] ?? book.condition;

  top.append(heading, condition);

  const meta = document.createElement('div');
  meta.className = 'book-meta';

  const priceBlock = document.createElement('div');
  const price = document.createElement('div');
  price.className = 'price';
  price.textContent = `¥${(book.priceCents / 100).toFixed(2)}`;
  const seller = document.createElement('div');
  seller.className = 'seller';
  seller.textContent = `卖家：${book.seller}`;
  priceBlock.append(price, seller);

  const orderButton = document.createElement('button');
  orderButton.type = 'button';
  orderButton.className = 'order-button';
  orderButton.textContent = '预订';
  orderButton.addEventListener('click', () => orderBook(book));

  meta.append(priceBlock, orderButton);
  card.append(top, meta);
  return card;
}

function renderBooks(books) {
  bookList.replaceChildren();
  resultCount.textContent = `${books.length} 本在售`;
  if (books.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'empty-state';
    empty.textContent = query ? '没有找到匹配的书目。' : '还没有人发布书目，来挂第一本吧。';
    bookList.append(empty);
    return;
  }
  for (const book of books) {
    bookList.append(bookCard(book));
  }
}

async function loadBooks() {
  try {
    const body = await api(`/api/books?q=${encodeURIComponent(query)}`);
    renderBooks(Array.isArray(body.items) ? body.items : []);
  } catch (error) {
    resultCount.textContent = '加载失败';
    setStatus(error.message, 'error');
    bookList.replaceChildren();
    const empty = document.createElement('p');
    empty.className = 'empty-state';
    empty.textContent = '无法加载书目，请稍后重试。';
    bookList.append(empty);
  }
}

async function orderBook(book) {
  const buyer = window.prompt(`预订《${book.title}》\n请输入你的昵称：`, '');
  if (buyer === null) return;
  const normalized = buyer.trim();
  if (!normalized) {
    setStatus('昵称不能为空。', 'error');
    return;
  }
  try {
    await api('/api/orders', {
      method: 'POST',
      body: JSON.stringify({ bookId: book.id, buyer: normalized }),
    });
    setStatus(`已为 ${normalized} 预订《${book.title}》。`);
    await loadBooks();
  } catch (error) {
    setStatus(error.message, 'error');
  }
}

listingForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = new FormData(listingForm);
  const priceYuan = Number(form.get('price'));
  if (!Number.isFinite(priceYuan) || priceYuan <= 0) {
    setStatus('价格必须是大于 0 的数字。', 'error');
    return;
  }
  submitButton.disabled = true;
  try {
    await api('/api/books', {
      method: 'POST',
      body: JSON.stringify({
        title: form.get('title'),
        author: form.get('author'),
        priceCents: Math.round(priceYuan * 100),
        seller: form.get('seller'),
        condition: form.get('condition'),
      }),
    });
    listingForm.reset();
    setStatus('发布成功，书目已更新。');
    await loadBooks();
  } catch (error) {
    setStatus(error.message, 'error');
  } finally {
    submitButton.disabled = false;
  }
});

searchInput.addEventListener('input', () => {
  query = searchInput.value.trim();
  window.clearTimeout(searchTimer);
  searchTimer = window.setTimeout(() => {
    void loadBooks();
  }, 180);
});

setStatus('正在加载书目…');
void loadBooks();
