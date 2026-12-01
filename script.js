/* ============================================================
   Ewawx.Fun.Shop — логика витрины, корзины и заказа в Telegram
   ============================================================ */

// ⚙️ НАСТРОЙКИ: замените на свой Telegram-логин продавца (без @)
const SELLER_USERNAME = 'ewawx';

// Каталог товаров: изменяйте пакеты и цены здесь
const PRODUCTS = [
  { id: 'stars-50',   stars: 50,   price: 79,   per: '1.58 ₽ / звезда' },
  { id: 'stars-100',  stars: 100,  price: 149,  per: '1.49 ₽ / звезда' },
  { id: 'stars-250',  stars: 250,  price: 349,  per: '1.40 ₽ / звезда', popular: true },
  { id: 'stars-500',  stars: 500,  price: 649,  per: '1.30 ₽ / звезда' },
  { id: 'stars-1000', stars: 1000, price: 1249, per: '1.25 ₽ / звезда' },
  { id: 'stars-2500', stars: 2500, price: 2999, per: '1.20 ₽ / звезда', popular: true },
];

// --- Состояние ---
const cart = new Map(); // id -> количество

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
  telegramLink: document.getElementById('telegramLink'),
  toast: document.getElementById('toast'),
};

// --- Утилиты ---
const formatPrice = (value) => `${value.toLocaleString('ru-RU')} ₽`;

function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.add('is-visible');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => els.toast.classList.remove('is-visible'), 2200);
}

function getProduct(id) {
  return PRODUCTS.find((p) => p.id === id);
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
  els.productsGrid.innerHTML = PRODUCTS.map((product) => `
    <article class="product ${product.popular ? 'product--popular' : ''}">
      ${product.popular ? '<span class="product__badge">Хит</span>' : ''}
      <div class="product__stars">⭐</div>
      <div class="product__name">${product.stars} <span>звёзд</span></div>
      <div class="product__price">${formatPrice(product.price)}</div>
      <div class="product__per">${product.per}</div>
      <button class="product__add" type="button" data-id="${product.id}">Добавить в корзину</button>
    </article>
  `).join('');

  els.productsGrid.querySelectorAll('.product__add').forEach((btn) => {
    btn.addEventListener('click', () => addToCart(btn.dataset.id, btn));
  });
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

// --- Оформление заказа ---
function openCheckout() {
  if (getCartCount() === 0) return;

  const items = getCartItems();
  const lines = items.map(({ product, qty }) =>
    `<div class="modal__summary-row"><span>⭐ ${product.stars} звёзд × ${qty}</span><span>${formatPrice(product.price * qty)}</span></div>`
  ).join('');

  els.modalSummary.innerHTML = `
    ${lines}
    <div class="modal__summary-total"><span>Итого</span><span>${formatPrice(getCartTotal())}</span></div>
  `;

  els.usernameInput.value = '';
  els.usernameInput.classList.remove('is-invalid');
  els.usernameError.textContent = '';

  els.checkoutModal.hidden = false;
  document.body.style.overflow = 'hidden';
  setTimeout(() => els.usernameInput.focus(), 100);
}

function closeCheckout() {
  els.checkoutModal.hidden = true;
  if (!els.cartDrawer.classList.contains('is-open')) document.body.style.overflow = '';
}

function sendOrder() {
  const raw = els.usernameInput.value.trim();
  const username = raw.replace(/^@/, '');

  if (!/^[A-Za-z0-9_]{4,32}$/.test(username)) {
    els.usernameInput.classList.add('is-invalid');
    els.usernameError.textContent = 'Укажите корректный Telegram-логин (от 4 до 32 символов)';
    els.usernameInput.focus();
    return;
  }

  const items = getCartItems();
  const orderText = items.map(({ product, qty }) => `• ${product.stars} звёзд × ${qty}`).join('\n');
  const message =
    `Здравствуйте! Хочу заказать звёзды Telegram.\n\n` +
    `${orderText}\n\n` +
    `Итого: ${formatPrice(getCartTotal())}\n` +
    `Мой Telegram: @${username}\n\n` +
    `Подскажите, пожалуйста, как оплатить и когда будет доставка?`;

  const url = `https://t.me/${SELLER_USERNAME}?text=${encodeURIComponent(message)}`;

  cart.clear();
  updateUI();
  closeCheckout();
  closeCart();
  showToast('Заказ готов — отправьте сообщение в Telegram');

  window.open(url, '_blank', 'noopener,noreferrer');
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

// --- Инициализация ---
renderProducts();
updateUI();
