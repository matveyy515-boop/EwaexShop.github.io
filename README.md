# Ewawx.Fun.Shop — витрина (GitHub Pages)

Это только **файлы сайта**. Заказы, оплата, база и админка живут на сервере
в папке `../server/` — полная инструкция в `../README.md`.

## Что загрузить на GitHub

`index.html`, `styles.css`, `script.js`, `config.js`, `admin.html`, `.nojekyll`.

## Подключение к серверу

1. Задеплоить `server/` (инструкция в `../README.md`).
2. В `config.js` вписать адрес сервера:
   ```js
   window.SHOP_CONFIG = {
     API_BASE: 'https://ewawx-shop.onrender.com',
     TELEGRAM_FALLBACK: true,
   };
   ```
3. Загрузить `config.js` на GitHub.

До подключения сайт работает в старом демо-режиме: кнопка оформления
открывает чат Telegram с готовым заказом.
