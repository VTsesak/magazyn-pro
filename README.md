# Магазин Pro (Magazyn Pro) — v2.0.1

![Platform](https://img.shields.io/badge/Platform-Windows%2010%2F11%20x64-0078D6?style=flat-square&logo=windows)
![Tech](https://img.shields.io/badge/Stack-Electron%20%2B%20React%20%2B%20SQLite-2563EB?style=flat-square)
![Offline](https://img.shields.io/badge/Mode-100%25%20Offline-10B981?style=flat-square)
![License](https://img.shields.io/badge/Price-Free%20%7C%20No%20Subscriptions-7C3AED?style=flat-square)
![Version](https://img.shields.io/badge/Release-v2.0.1-F59E0B?style=flat-square)

> **Платиш за CRM щомісяця?** **Магазин Pro** — безкоштовна локальна офлайн-CRM для одного чи кількох магазинів, шоурумів, точок на ринку та Instagram-продавців. Без підписок, без хмари, без втрати даних.

---

## 🇺🇦 Українська версія

### Що це за програма?
**Магазин Pro** — швидкий настільний Windows-застосунок, який поєднує все необхідне для щоденної роботи магазину в одному вікні:
- працює **100% офлайн** (база SQLite лежить локально на вашому комп'ютері);
- **автоматично оптимізується під слабкі ПК** (логіка `Переоблік PRO` — на Intel Celeron / 8 GB RAM вимикає важкі ефекти);
- **немає щомісячної оплати** — завантажили один раз, користуєтеся назавжди;
- **повна локалізація UA / EN** з миттєвим перемиканням без перезапуску.

### Галерея інтерфейсу

| Розгорнуте замовлення (поділена оплата + Нова Пошта) | Kanban-воронки продажів + SLA |
|---|---|
| ![Orders Expanded](docs/screenshots/orders-expanded.png) | ![Funnels Kanban](docs/screenshots/funnels-kanban.png) |

| Картка товару (фото, габарити, варіанти) | Вбудований «Переоблік Pro» |
|---|---|
| ![Product Card](docs/screenshots/product-card.png) | ![Pereoblik Pro](docs/screenshots/pereoblik-pro.png) |

| Друк чеків на термопринтер (48/52/58/80 мм) | Налаштування → Фінанси |
|---|---|
| ![Thermal Receipt 48mm](docs/screenshots/thermal-receipt-48mm.png) | ![Settings Finance](docs/screenshots/settings-finance.png) |

### Основні можливості
- **Продажі та Замовлення:**
  - Створення і повне редагування замовлень, «разові» товари, окремий Одержувач.
  - **Поділені та часткові оплати** (передоплата, часткова, повна, післяплата, не оплачено).
  - **Способи оплати:** Готівка, Картка (термінал), Рахунок ФОП (IBAN), Кредит / Частинами, Подарунковий сертифікат.
  - **Локальні логотипи доставки:** Самовивіз (Магазин), **Нова Пошта**, **Укрпошта**, **Meest Express**, Власний курʼєр + ТТН із кнопкою копіювання.
  - **Instagram-фіча:** кнопка **«Скопіювати текст для клієнта»** генерує готове повідомлення з товарами, сумою, залишком, IBAN і ТТН для вставки в Direct / Telegram.
  - **Чистий прибуток прямо в замовленні** (видимий виключно для Адміністратора).
  - Компактний **Журнал платежів** із миттєвим переходом у замовлення по кліку.
- **Воронки продажів (Kanban):**
  - 6 етапів (`Новий` → `Перший контакт` → `Другий контакт` → `Дотискання` → `Успішно` → `Втрачено`), Drag-and-Drop, контроль **SLA**, перевірка дублів, обовʼязкова причина втрати, створення замовлення в 1 клік.
- **Склад і вбудовані PRO-модулі:**
  - Фотографії товарів із швидким переглядом (Lightbox), багатоскладовість (`Основний склад` / `Магазин`), переміщення між точками, списання з обовʼязковим коментарем.
  - **`Переоблік Pro`:** сканування штрихкодів зі звуками, `*N` / `F4` множник, останні 5 піків + `Ctrl+Z`, сліпий режим для продавця, індикатор чесності та затвердження адміністратором.
  - **`Лояльність Pro`:** баланс бонусів, кешбек, списання прямо у чеку.
  - **`Імпорт / Експорт`:** розділені блоки з вибором колонок, зіставленням полів та 3-кроковим майстром (`.xlsx`, `.csv`).
- **Друковані форми та термопринтери:**
  - Готові профілі ширини **`48 мм`**, **`52 мм`**, **`58 мм`**, **`80 мм`**, **`A5`**, **`A4`** з `@page { margin: 0 }` та живим превʼю.
  - Редактор **власних HTML-шаблонів** із плейсхолдерами (`{{shop_name}}`, `{{items_table}}`, `{{total}}` тощо).
- **Ролі та безпека даних:**
  - **Адміністратор / Продавець / Гість** (пароль + PIN, хешування `scrypt`, захист останнього активного Адміністратора).
  - Продавець **не отримує** закупівельні ціни, собівартість, маржу та чистий прибуток.
  - **Майстер першого запуску** (вибір мови → налаштування магазину → створення власника → додавання персоналу).
  - **Усі дані зберігаються поза папкою програми:** `%APPDATA%\MagazynPro\data\` (автобекапи, `PRAGMA integrity_check`, NSIS-деінсталятор **не видаляє** дані користувача).

### Кому підійде?
- Офлайн-магазинам і шоурумам
- Точкам на ринку (працює без інтернету!)
- Instagram / Telegram продавцям
- Малому бізнесу, якому набридли щомісячні платежі за SaaS CRM

### Встановлення
1. Завантажте **`MagazynPro-Setup-2.0.1.exe`** зі сторінки [Releases](https://github.com/VTsesak/magazyn-pro/releases/latest).
2. Запустіть інсталятор та оберіть папку встановлення.
3. При першому запуску відкриється **Майстер першого запуску** — оберіть мову, назву магазину та створіть власний акаунт Адміністратора.

### Безпека даних
- База SQLite, фото товарів, логотип і щоденні автобекапи зберігаються у `%APPDATA%\MagazynPro\data\`.
- При оновленні або перевстановленні програми ваші дані **залишаються недоторканими**.
- Підтримується автоматична міграція зі старих версій (`UniversalStoreCRM` → `MagazynPro`).

---

## 🇬🇧 English Summary

**Magazyn Pro v2.0.1** is a free, 100% offline Windows desktop CRM for retail stores, market stalls, showrooms, and Instagram sellers — built with Electron, React, TypeScript, Tailwind CSS, and SQLite.

- **Zero subscriptions** — install once, own your data forever.
- **Role-based security** — Admin sees cost/margin/profit/analytics; Staff only sees retail prices and operational tasks.
- **Built-in modules** — **Stocktake Pro** (barcode scanning + blind mode), **Loyalty Pro** (bonus points & cashback), **Kanban Funnels** with SLA alerts, **Thermal receipt printing** (`48mm` / `52mm` / `58mm` / `80mm` / `A5` / `A4`), custom **HTML document templates**, and **UA / EN** instant switching.
- **Safe local storage** — all data stays outside the install folder in `%APPDATA%\MagazynPro\data\` with automatic daily backups and `PRAGMA integrity_check`.

### Development
```bash
npm install
npm run electron:dev   # Dev mode
npm run dist:win       # Build Windows NSIS installer
```
