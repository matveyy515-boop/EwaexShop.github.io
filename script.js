/* ============================================================
   Ewawx.Fun.Shop — витрина, корзина, оформление и оплата
   ============================================================ */

// ⚙️ Резервный Telegram-логин продавца (если сервер недоступен)
const SELLER_USERNAME = 'ewawx';

// Каталог по умолчанию — используется, если API не ответил
const PRODUCTS = [
  { id: 'stars-50',   stars: 50,   price: 79,   per: '1.58 ₽ / звезда' },
  { id: 'stars-100',  stars: 100,  price: 149,  per: '1.49 ₽ / звезда' },
  { id: 'stars-250',  stars: 250,  price: 349,  per: '1.40 ₽ / звезда', popular: true },
  { id: 'stars-500',  stars: 500,  price: 649,  per: '1.30 ₽ / звезда' },
  { id: 'stars-1000', stars: 1000, price: 1249, per: '1.25 ₽ / звезда' },
  { id: 'stars-2500', stars: 2500, price: 2999, per: '1.20 ₽ / звезда', popular: true },
];

const METHOD_INFO = {
  yookassa: { title: '💳 ЮKassa', note: 'Картой или СБП — сразу после нажатия' },
  crypto:   { title: '₿ Криптовалюта', note: 'USDT через Crypto Pay' },
  manual:   { title: '🏦 Перевод на карту / СБП', note: 'Подтверждаем оплату вручную' },
  demo:     { title: '🧪 Демо-оплата', note: 'Без реальных денег — для проверки магазина' },
};

const METHOD_PRIORITY = ['yookassa', 'crypto', 'manual', 'demo'];

// --- Состояние ---
const cart = new Map(); // id -> количество
let apiConfig = null;
let apiProducts = null;
let apiAvailable = false;

const API_BASE = String(window.SHOP_CONFIG?.API_BASE || '').replace(/\/$/, '');

// --- DOM ---
const els = {
  productsGrid: document.getElementById('productsGrid'),
  cartButton: document.getElementById('cartButton'),
  cartCount: document.getElementById('cartCount'),
  cartOverlay: document.getElementById('cartOverlay'),
  cartDrawer: document.getElementById('cartDrawer'),
  cartBody: document.getElementById('cartBody'),
  cartTotal: document.getElementById('cartTotal'),
  closeCart: document.getElementById('closeCart'),
  checkoutButton: document.getElementById('checkoutButton'),
  checkoutModal: document.getElementById('checkoutModal'),
  modalBackdrop: document.getElementById('modalBackdrop'),
  closeModal: document.getElementById('closeModal'),
  modalSummary: document.getElementById('modalSummary'),
  usernameInput: document.getElementById('usernameInput'),
  usernameError: document.getElementById('usernameError'),
  sendOrderButton: document.getElementById('sendOrderButton'),
  modalNote: document.getElementById('modalNote'),
  modalDesc: document.getElementById('modalDesc'),
  paymentMethods: document.getElementById('paymentMethods'),
  telegramLink: document.getElementById('telegramLink'),
  toast: document.getElementById('toast'),
};

// --- Утилиты ---
const formatPrice = (value) => `${Number(value).toLocaleString('ru-RU')} ₽`;

function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.add('is-visible');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => els.toast.classList.remove('is-visible'), 2600);
}

async function api(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.ok === false) throw new Error(data.error || `Ошибка ${res.status}`);
  return data;
}

function getProduct(id) {
  return (apiProducts || PRODUCTS).find((p) => p.id === id);
}

function getCartItems() {
  return [...cart.entries()]
    .map(([id, qty]) => ({ product: getProduct(id), qty }))
    .filter((item) => item.product);
}

function getCartTotal() {
  return getCartItems().reduce((sum, item) => sum + item.product.price * item.qty, 0);
}

function getCartCount() {
  return [...cart.values()].reduce((sum, qty) => sum + qty, 0);
}

// --- Каталог ---
function renderProducts() {
  const products = apiProducts || PRODUCTS;
  els.productsGrid.innerHTML = products.map((product) => `
    <article class="product ${product.popular ? 'product--popular' : ''}">
      ${product.popular ? '<span class="product__badge">Хит</span>' : ''}
      <div class="product__stars">⭐</div>
      <div class="product__name">${product.stars} <span>звёзд</span></div>
      <div class="product__price">${formatPrice(product.price)}</div>
      <div class="product__per">${product.per || ''}</div>
      <button class="product__add" type="button" data-id="${product.id}">Добавить в корзину</button>
    </article>
  `).join('');

  els.productsGrid.querySelectorAll('.product__add').forEach((btn) => {
    btn.addEventListener('click', () => addToCart(btn.dataset.id, btn));
  });
}

async function loadFromServer() {
  try {
    const [cfgRes, prodRes] = await Promise.all([api('/api/config'), api('/api/products')]);
    apiConfig = cfgRes.config;
    apiProducts = prodRes.products;
    apiAvailable = true;

    if (apiConfig.shopName) document.title = `${apiConfig.shopName} — звёзды Telegram`;
    const seller = apiConfig.sellerUsername || SELLER_USERNAME;
    els.telegramLink.href = apiConfig.supportUrl || `https://t.me/${seller}`;
  } catch (err) {
    apiAvailable = false;
    console.warn('Сервер недоступен, работаем через Telegram:', err.message);
  }
  renderProducts();
}

function addToCart(id, button) {
  cart.set(id, (cart.get(id) || 0) + 1);
  updateUI();
  showToast('⭐ Добавлено в корзину');

  if (button) {
    button.textContent = '✓ Добавлено';
    button.classList.add('is-added');
    clearTimeout(button.timer);
    button.timer = setTimeout(() => {
      button.textContent = 'Добавить в корзину';
      button.classList.remove('is-added');
    }, 1200);
  }
}

// --- Корзина ---
function updateUI() {
  const count = getCartCount();
  els.cartCount.textContent = count;
  els.cartTotal.textContent = formatPrice(getCartTotal());
  els.checkoutButton.disabled = count === 0;
  renderCart();
}

function renderCart() {
  const items = getCartItems();

  if (items.length === 0) {
    els.cartBody.innerHTML = `
      <div class="cart__empty">
        <span>🛒</span>
        Корзина пуста.<br />Выберите пакет звёзд в каталоге.
      </div>`;
    return;
  }

  els.cartBody.innerHTML = items.map(({ product, qty }) => `
    <div class="cart__item">
      <div>
        <div class="cart__item-name">⭐ ${product.stars} звёзд</div>
        <div class="cart__item-price">${formatPrice(product.price)} / шт.</div>
        <div class="cart__qty">
          <button type="button" data-action="dec" data-id="${product.id}" aria-label="Уменьшить">−</button>
          <span>${qty}</span>
          <button type="button" data-action="inc" data-id="${product.id}" aria-label="Увеличить">+</button>
        </div>
      </div>
      <div>
        <div class="cart__item-total">${formatPrice(product.price * qty)}</div>
        <button class="cart__remove" type="button" data-action="remove" data-id="${product.id}">Удалить</button>
      </div>
    </div>
  `).join('');

  els.cartBody.querySelectorAll('button[data-action]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const { action, id } = btn.dataset;
      if (action === 'inc') cart.set(id, cart.get(id) + 1);
      if (action === 'dec') {
        const next = cart.get(id) - 1;
        if (next <= 0) cart.delete(id);
        else cart.set(id, next);
      }
      if (action === 'remove') cart.delete(id);
      updateUI();
    });
  });
}

function openCart() {
  els.cartOverlay.hidden = false;
  els.cartDrawer.classList.add('is-open');
  els.cartDrawer.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
}

function closeCart() {
  els.cartOverlay.hidden = true;
  els.cartDrawer.classList.remove('is-open');
  els.cartDrawer.setAttribute('aria-hidden', 'true');
  if (els.checkoutModal.hidden) document.body.style.overflow = '';
}

// --- Оформление ---
function renderPaymentMethods() {
  const methods = apiConfig?.methods || { manual: true };
  const available = METHOD_PRIORITY.filter((m) => methods[m]);
  if (available.length === 0) available.push('manual');

  els.paymentMethods.innerHTML = available.map((key, index) => `
    <label class="payment">
      <input type="radio" name="paymentMethod" value="${key}" ${index === 0 ? 'checked' : ''} />
      <span class="payment__body">
        <strong>${METHOD_INFO[key]?.title || key}</strong>
        <small>${METHOD_INFO[key]?.note || ''}</small>
      </span>
    </label>
  `).join('');
}

function openCheckout() {
  if (getCartCount() === 0) return;

  const lines = getCartItems().map(({ product, qty }) =>
    `<div class="modal__summary-row"><span>⭐ ${product.stars} звёзд × ${qty}</span><span>${formatPrice(product.price * qty)}</span></div>`
  ).join('');

  els.modalSummary.innerHTML = `
    ${lines}
    <div class="modal__summary-total"><span>Итого</span><span>${formatPrice(getCartTotal())}</span></div>
  `;

  els.usernameInput.value = '';
  els.usernameInput.classList.remove('is-invalid');
  els.usernameError.textContent = '';
  renderPaymentMethods();

  els.sendOrderButton.innerHTML = apiAvailable
    ? 'Перейти к оплате <span>→</span>'
    : 'Открыть чат и отправить заказ <span>→</span>';
  els.modalDesc.textContent = apiAvailable
    ? 'Укажите Telegram-логин и выберите способ оплаты.'
    : 'Укажите ваш Telegram-логин — добавим его в сообщение продавцу.';
  els.modalNote.textContent = apiAvailable
    ? 'После оплаты откроется страница заказа — там будет статус и инструкция.'
    : 'Откроется чат с продавцом. Сообщение будет вставлено в поле ввода — просто нажмите «Отправить».';

  els.checkoutModal.hidden = false;
  document.body.style.overflow = 'hidden';
  setTimeout(() => els.usernameInput.focus(), 100);
}

function closeCheckout() {
  els.checkoutModal.hidden = true;
  if (!els.cartDrawer.classList.contains('is-open')) document.body.style.overflow = '';
}

function getUsername() {
  const username = els.usernameInput.value.trim().replace(/^@/, '');
  if (!/^[A-Za-z0-9_]{4,32}$/.test(username)) {
    els.usernameInput.classList.add('is-invalid');
    els.usernameError.textContent = 'Укажите корректный Telegram-логин (от 4 до 32 символов)';
    els.usernameInput.focus();
    return null;
  }
  return username;
}

function clearCartAndClose() {
  cart.clear();
  updateUI();
  closeCheckout();
  closeCart();
}

function sendOrderTelegram(username) {
  const orderText = getCartItems().map(({ product, qty }) => `• ${product.stars} звёзд × ${qty}`).join('\n');
  const message =
    `Здравствуйте! Хочу заказать звёзды Telegram.\n\n` +
    `${orderText}\n\n` +
    `Итого: ${formatPrice(getCartTotal())}\n` +
    `Мой Telegram: @${username}\n\n` +
    `Подскажите, пожалуйста, как оплатить и когда будет доставка?`;

  const url = `https://t.me/${SELLER_USERNAME}?text=${encodeURIComponent(message)}`;
  clearCartAndClose();
  showToast('Заказ готов — отправьте сообщение в Telegram');
  window.open(url, '_blank', 'noopener,noreferrer');
}

async function sendOrder() {
  const username = getUsername();
  if (!username) return;

  const paymentMethod = els.paymentMethods.querySelector('input[name="paymentMethod"]:checked')?.value || 'manual';

  if (!apiAvailable) {
    sendOrderTelegram(username);
    return;
  }

  const button = els.sendOrderButton;
  button.disabled = true;
  button.textContent = 'Создаём заказ…';

  try {
    const items = getCartItems().map(({ product, qty }) => ({ id: product.id, qty }));
    const data = await api('/api/orders', {
      method: 'POST',
      body: JSON.stringify({ items, username, paymentMethod }),
    });
    let token = '';
    try {
      token = new URL(data.url, location.href).searchParams.get('token') || '';
    } catch (_) {}
    saveLocalOrder({ id: data.id, token, username, total: data.total, date: new Date().toISOString() });
    clearCartAndClose();
    showToast(`Заказ ${data.number} создан`);
    renderLocalOrders();
    window.location.href = data.url;
  } catch (err) {
    button.disabled = false;
    button.innerHTML = 'Перейти к оплате <span>→</span>';
    showToast('Не удалось оформить заказ: ' + err.message);
  }
}

// --- События ---
els.cartButton.addEventListener('click', openCart);
els.closeCart.addEventListener('click', closeCart);
els.cartOverlay.addEventListener('click', closeCart);
els.checkoutButton.addEventListener('click', openCheckout);
els.closeModal.addEventListener('click', closeCheckout);
els.modalBackdrop.addEventListener('click', closeCheckout);
els.sendOrderButton.addEventListener('click', sendOrder);
els.usernameInput.addEventListener('input', () => {
  els.usernameInput.classList.remove('is-invalid');
  els.usernameError.textContent = '';
});
els.usernameInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') sendOrder();
});
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  if (!els.checkoutModal.hidden) closeCheckout();
  else if (els.cartDrawer.classList.contains('is-open')) closeCart();
});

els.telegramLink.href = `https://t.me/${SELLER_USERNAME}`;

/* ============================================================
   Проверка статуса заказа
   ============================================================ */

const LOCAL_KEY = 'ewawx_orders';

function getLocalOrders() {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_KEY) || '[]');
  } catch {
    return [];
  }
}

function saveLocalOrder(order) {
  const list = getLocalOrders().filter((o) => o.id !== order.id);
  list.unshift(order);
  localStorage.setItem(LOCAL_KEY, JSON.stringify(list.slice(0, 20)));
}

function renderLocalOrders() {
  const box = document.getElementById('localOrders');
  if (!box) return;
  const list = getLocalOrders();
  if (list.length === 0) {
    box.innerHTML = '<p class="muted">Здесь появятся ваши заказы с этого устройства.</p>';
    return;
  }
  box.innerHTML = list.map((o) => `
    <button class="order-card" type="button" data-order="${escAttr(o.id)}" data-contact="${escAttr(o.username)}">
      <div><strong>#${escAttr(o.id)}</strong><span>@${escAttr(o.username)}</span></div>
      <div><b>${formatPrice(o.total)}</b><span class="order-card__status">Открыть →</span></div>
    </button>
  `).join('');
  box.querySelectorAll('[data-order]').forEach((btn) => {
    btn.onclick = () => {
      document.getElementById('orderIdInput').value = btn.dataset.order;
      document.getElementById('orderContactInput').value = btn.dataset.contact;
      lookupOrder(btn.dataset.order, btn.dataset.contact);
      document.getElementById('orders').scrollIntoView({ behavior: 'smooth' });
    };
  });
}

function escAttr(value) {
  return String(value ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;')
    .replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/'/g, '&#39;');
}

const STATUS_INFO = {
  awaiting_payment: ['Ожидает оплаты', 'orders__status--new'],
  paid: ['Оплачен', 'orders__status--paid'],
  delivered: ['Выдан', 'orders__status--done'],
  cancelled: ['Отменён', 'orders__status--cancelled'],
  refunded: ['Возврат', 'orders__status--cancelled'],
};

function statusBadge(status) {
  const [label, cls] = STATUS_INFO[status] || [status, ''];
  return `<span class="orders__status ${cls}">${escAttr(label)}</span>`;
}

function renderOrderResult(order) {
  const box = document.getElementById('orderResult');
  if (!box) return;
  const cfg = apiConfig || {};
  const items = (order.items || []).map((i) =>
    `<div class="modal__summary-row"><span>⭐ ${i.stars} звёзд × ${i.qty}</span><span>${formatPrice(i.price * i.qty)}</span></div>`
  ).join('');

  const method = order.payment?.method;
  let actions = '';
  if (order.status === 'awaiting_payment' && method === 'manual') {
    const m = cfg.manual || {};
    actions = `
      ${m.card ? `<p class="orders__label">Перевод на карту</p><div class="orders__req">${escAttr(m.card).replace(/\n/g, '<br>')}</div>` : ''}
      ${m.sbp ? `<p class="orders__label">СБП</p><div class="orders__req">${escAttr(m.sbp).replace(/\n/g, '<br>')}</div>` : ''}
      ${m.note ? `<p class="orders__note">${escAttr(m.note)}</p>` : ''}`;
  } else if (order.status === 'awaiting_payment' && method === 'demo') {
    actions = `<button class="btn btn--primary btn--block" id="demoPay" type="button">🧪 Симулировать оплату</button>`;
  } else if (order.status === 'paid') {
    actions = `<div class="orders__ok">✓ Оплата подтверждена. Ожидайте зачисления звёзд.</div>`;
  } else if (order.status === 'delivered') {
    actions = `<div class="orders__ok">🎉 Заказ выполнен. Спасибо!</div>`;
  } else if (order.status === 'cancelled' || order.status === 'refunded') {
    actions = `<div class="orders__note">Заказ закрыт. Напишите в поддержку для уточнения.</div>`;
  }

  box.innerHTML = `
    <div class="orders__head">
      <div><span class="orders__label">Заказ</span><strong>#${escAttr(order.number || order.id)}</strong></div>
      ${statusBadge(order.status)}
    </div>
    <div class="modal__summary" style="margin:14px 0">${items}
      <div class="modal__summary-total"><span>Итого</span><span>${formatPrice(order.total)}</span></div>
    </div>
    <p class="orders__note">Оформлен: ${new Date(order.createdAt).toLocaleString('ru-RU')}</p>
    ${actions}
    <a href="${escAttr(cfg.supportUrl || `https://t.me/${cfg.sellerUsername || SELLER_USERNAME}`)}" target="_blank" rel="noopener" class="btn btn--ghost btn--block" style="margin-top:10px">Написать в поддержку</a>`;

  const demo = document.getElementById('demoPay');
  if (demo) {
    demo.onclick = async () => {
      demo.disabled = true;
      demo.textContent = 'Проверяем…';
      const rec = getLocalOrders().find((o) => o.id === order.id);
      const token = rec?.token || '';
      try {
        await api(`/api/orders/${encodeURIComponent(order.id)}/demo-pay?token=${encodeURIComponent(token)}`, { method: 'POST' });
        await lookupOrder(order.id);
      } catch (err) {
        demo.disabled = false;
        demo.textContent = '🧪 Симулировать оплату';
        showToast(err.message);
      }
    };
  }
}

async function lookupOrder(id) {
  const box = document.getElementById('orderResult');
  if (!box) return;
  if (!apiAvailable) {
    box.innerHTML = '<p class="orders__error">Сервер недоступен. Откройте ссылку на заказ позже.</p>';
    return;
  }
  const rec = getLocalOrders().find((o) => o.id === id);
  if (!rec?.token) {
    box.innerHTML = '<p class="orders__error">Для этого заказа нужен секретный токен из ссылки, выданной при оформлении. Откройте её или найдите заказ в списке на этом устройстве.</p>';
    return;
  }
  box.innerHTML = '<p class="muted">Ищем заказ…</p>';
  try {
    const data = await api(`/api/orders/${encodeURIComponent(id)}?token=${encodeURIComponent(rec.token)}`);
    renderOrderResult(data.order);
    saveLocalOrder({ id: data.order.id, token: rec.token, username: rec.username, total: data.order.total, date: data.order.createdAt });
    renderLocalOrders();
  } catch (err) {
    box.innerHTML = `<p class="orders__error">${escAttr(err.message)}</p>`;
  }
}

document.getElementById('orderForm')?.addEventListener('submit', (event) => {
  event.preventDefault();
  const id = document.getElementById('orderIdInput').value.trim();
  if (!id) return;
  lookupOrder(id);
});

// --- Инициализация ---
renderProducts();
updateUI();
renderLocalOrders();
loadFromServer();
