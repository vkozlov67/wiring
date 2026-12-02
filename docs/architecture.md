# Архитектура WIRING

Краткое описание того, как устроен репозиторий сейчас, и принципы, по которым его развиваем.

## Русский и английский

`locales/en.json` — общий словарь исходных русских фраз и английских переводов. `src/lib/i18n.ts` переводит только строки, явно оформленные через `tr`; `{0}`, `{1}` подставляют значения без повторного перевода. `LanguageSwitch` в общей шапке и чате сохраняет `wiring-language` в localStorage/cookie и приватное `users.language` через `PATCH /api/me/language`. Выбор гостя хранится до следующего входа и применяется к вошедшему аккаунту. Остальные устройства получают предпочтение из `/api/me`. Переключение сайта перезагружает документ: существующее сохранение черновиков и фильтров продолжает работать; запись, отправка и выбранные фото блокируют перезагрузку до завершения действия.

Rust выбирает язык по `X-Wiring-Language`, допустимому `?lang=ru|en`, затем cookie; по умолчанию русский. HTML получает `lang`, а JSON/HTML — `Content-Language` и Vary по источникам предпочтения. При сборке `i18n.py` переводит статические литералы Jinja через `_`; фильтр `localized_html` предназначен исключительно для доверенных редакционных документов и глоссария. В API каталогов переводятся только отображаемые поля, а id, значения стран/городов и пользовательские тексты остаются каноническими. Названия мест переводятся при отображении, не при сохранении фильтра или анкеты.

Генерация подсказок учитывает язык; кеш включает версию, язык и явно указанный пол обоих участников. Новые push/email используют язык получателя. Исторические уведомления переводятся только по известным системным шаблонам; имена и текст сообщений не переводятся. Проверки охватывают полноту словаря, параметры подстановки, документы, API, bearer/cookie, сохранение выбора и черновика при переключении.

В `wiring-mobile` используется копия того же словаря (`scripts/sync_locales.py`), AsyncStorage и подписки React. Смена языка обновляет интерфейс без размонтирования экранов. Кеш справочника разделён по языкам; поздний ответ прежнего запроса не подменяет текущие подписи. Подписанные сборки и приёмка на устройствах выполняются отдельно.

Подсказки начала переписки (`chat_history_http.rs`) получают явно указанный `gender` собеседника и автора отдельно. Скрытый или неизвестный пол передаётся как `hidden`; генератору предписано использовать нейтральные формулировки и не угадывать род по имени или профессии. Внутренний JSON-кеш `chat_openers.lines` хранит версию правил, нормализованные значения gender и список фраз; прежние массивы и записи с изменившимся gender обновляются при следующем обращении. API по-прежнему возвращает массив `openers`.

Админка `/admin` остаётся серверным шаблоном. `src/features/admin/AdminTabs.tsx` в существующем `server-header.js` добавляет восемь вкладок, клавиатурную навигацию, историю браузера и прокрутку таблиц; стили находятся рядом в CSS Module. Переключение сохраняет набранные ответы. Без JavaScript разделы доступны последовательно по якорным ссылкам. Счётчики показывают анкеты с автобаном, обращения в загруженном списке и задачи-кандидаты, а не непрочитанные элементы. В `wiring-mobile` нет соответствующего операторского экрана: изменений пользовательских экранов iOS/Android и `/api/*` не требуется.

## Сайт и приложения — один продукт

iOS и Android — это тот же WIRING, что и сайт. Общий код приложений находится в [wiring-mobile](https://github.com/volodymyrk8/wiring-mobile), ветка `main`; этот репозиторий содержит сайт и backend. Старые ветки `mobile/ios` и `mobile/android` сохранены как история.

Изменение сайта, которое видно человеку (экран, текст, навигация, лента, чат, уведомления, тема), в той же задаче включает минимальный план для приложений: какой экран, какой текст, хватает ли текущего `/api/*`. Если checkout `wiring-mobile` доступен в задаче, правка делается там; иначе фиксируется конкретный follow-up в этом репозитории. Отдельный API «только для приложения» не заводится, пока сайт обходится общим контрактом. См. `docs/mobile-api.md`.

Темы одни на всех клиентах: `pastel` (утро), `mist` (день), `dusk` (сумерки), `night` (ночь), `slate` (полночь). Имена и id — `THEME_LIST` в `src/components/ui/AppHeader.tsx`, цвета шапки браузера — `src/lib/theme.ts`, токены — `public/styles.css` (`html[data-theme]`). Новая, переименованная или перекрашенная тема на сайте появляется в приложениях с теми же id, названиями и палитрой. Свой набор «светлая/тёмная» у приложений не держим.

## Стек

| Слой | Технология | Заметки |
|------|------------|---------|
| Сервер | Rust, **Axum** | Веб-оболочка, весь API и фоновые задачи приложения |
| БД | **PostgreSQL 16** (прод, локальная разработка и тесты) | Rust использует существующую схему; `init-schema` готовит новую базу |
| Прод | **Axum**, nginx | nginx отдаёт статические файлы и передаёт запросы приложения в Rust |
| Клиент | **Preact + TS** (`src/`) + shell (`src/app/`) | Vite → `public/dist/`; постепенная миграция экранов |
| Стили | shell `public/styles.css` + CSS Modules внутри feature bundles | экранные стили не растут в глобальный файл |
| Картинки | **`public/`** | nginx обслуживает обычные файлы, Rust обрабатывает миниатюры |
| Python | см. `requirements.txt` | Сборка каталога и документов, проверки переводов и вспомогательные инструменты |

Фронт использует Vite только для сборки небольших entrypoint-ов и route-level bundles; тяжёлых UI-библиотек и CSS-фреймворков нет.

## Как запрос попадает в интерфейс

Релизные APK обслуживает nginx напрямую: `/downloads/` → `/var/www/wiring-downloads/`.
Этот каталог находится вне checkout и переживает деплой. Кнопка Android на серверном
лендинге `/m` получает адрес файла из `WIRING_ANDROID_APK_URL`; сборка приложения
и ключ подписи остаются в мобильном проекте и защищённом окружении сборки.

```mermaid
flowchart LR
  Browser[Браузер]
  Nginx[nginx]
  Rust[Axum / Rust]
  DB[(PostgreSQL)]
  Browser -->|HTML, JSON, статика| Nginx
  Nginx -->|Оболочка и API| Rust
  Rust --> DB
```

1. Почти все «страницы» (`/`, `/login`, `/feed`, `/chats/...`) — один **`templates/index.html`**: пустой `#app` + подключение собранного shell `public/dist/app.js`. На основном домене его отдаёт Rust; шаблон собирается вместе с релизом.
2. **`src/app/bootstrap.js` — coordinator shell**: ходит в **`/api/*`**, хранит session state в памяти, синхронизирует URL через history API и передаёт typed host bridges в feature bundles. Общий API-клиент вынесен в `src/app/api.ts`, inbox-lifecycle — в `src/app/inbox.ts`, lazy-загрузка feature-бандлов — в `src/app/features.ts`; пользовательские экраны живут в Preact.
3. Отдельные **серверные шаблоны**: `templates/admin.html`, `templates/legal.html` (правила, privacy), `templates/landing.html` (лендинг приложений `/m` со своими `public/landing.css` и `public/landing.js`). Юридические страницы в продакшене отдаёт Rust; HTML собирается из общих шаблонов и переводов. Экраны `/support` и `/notifications` вынесены в отдельные Preact-модули; настройки уведомлений живут рядом с профилем.
4. Рабочая серверная логика находится в модулях `deploy/beta/places/src/`. Локальный Docker Compose запускает тот же Rust-сервис с отдельной PostgreSQL. Web Push добровольный: подписка только с тумблера уведомлений, доставка лайков и сообщений через `/sw.js`, независимо от открытых вкладок и недавнего polling.

## Оценка текущей архитектуры

`src/app/registration-analytics.ts` координирует готовность счётчика и согласие из `public/analytics.js`. Общая серверная точка создания аккаунта атомарно пишет `registration_events` для web/native/email/OAuth. Новые web-клиенты передают только ClientID/согласие по подписанной HttpOnly cookie; цель `registration_success` отправляется серверным Measurement Protocol. Старые клиенты и отсутствие серверной конфигурации сохраняют браузерную отправку без последующей серверной догрузки. OAuth callback ставит одноразовый флаг только для нового аккаунта; `_spa()` потребляет его в некешируемом HTML без секретов в DOM. Персональные поля в аналитику не передаются; подробнее — раздел «Серверный учёт регистраций» ниже.

**Сильные стороны**

- **Мало движущихся частей**: один процесс приложения, одна БД, понятный деплой (`deploy.sh`).
- **Мало зависимостей**: нет ORM, нет node_modules, нет лишних слоёв на фронте.
- **Бэкенд уже модульный**: справочники, почта, премиум, модерация — отдельные файлы, интеграционные тесты Rust по HTTP.
- **Подходит продукту**: dating-SPA с сессиями и PostgreSQL — нормальный масштаб без микросервисов.

**Компромиссы (не баги, а долг)**

- **`src/app/bootstrap.js` всё ещё заметный** — в нём остаются routing, session state, API orchestration и host bridges; экранная разметка туда больше не добавляется.
- **Нет отдельного API-контракта** (OpenAPI) — ок для одной команды и одного клиента.
- **UI-граница** — новые экраны и feature-specific handlers добавляются только в `src/features/*`; `bootstrap.js` остаётся orchestration-слоем.
- **Мигрированы в Preact** — auth, home, profile, notification settings, consents, WIRING+, likes, person, deck, account и chats. Старые screen renderers и связанные global styles удалены.

Итого: архитектура **простая и уместная** для WIRING; главный риск — рост координаторов (`service_http.rs`, `src/app/bootstrap.js`), его гасим **KISS** и точечным выносом, а не новым стеком.

## Принципы разработки (KISS)

1. **KISS** — выбираем самое простое решение, которое закрывает задачу. Не добавляем слой (ORM, Redux, design system на npm), пока боль без него не станет явной.
2. **Минимум зависимостей** — не тянем объёмные библиотеки, плагины и фреймворки, если можно обойтись стандартной библиотекой, Axum, DOM API или небольшим своим модулем.
3. **Новая зависимость — только с причиной** — в PR/задаче коротко: зачем, почему не stdlib/существующий код, что с размером и обновлениями.
4. **Один клиент, один сервер** — API под текущий SPA; отдельный mobile/API-клиент — отдельное решение, не «на будущее» в коде.
5. **PostgreSQL** на проде, в local dev и тестах (`DATABASE_URL`, `docker compose`).
6. **Frontend** — `src/` (app, components/ui, features/*, entries/*), сборка Vite в `public/dist/`. `templates/index.html` загружает `public/dist/app.js`; `public/app.js` — только compatibility shim. Статика продукта: `public/` (css, media).
7. **Тесты** — `python3 -m unittest discover -s tests`; ручной UI — локально, тестовый пользователь из README.

## Куда класть новый код (шпаргалка)

| Что | Куда |
|-----|------|
| HTTP API, сессии | `service_http.rs` и отдельные доменные модули Rust |
| Справочники, тексты каталога | `catalog.py`, `cities.py`, … |
| Разметка нового экрана | `src/features/<name>/` на Preact |
| Shell-стили и server-template compatibility | `public/styles.css` |
| Стили Preact-экрана | рядом с экраном: `src/features/<name>/*.module.css` |
| Админка / legal HTML | `templates/`, `legal_pages.py` |
| Скрипты dev/seed | `scripts/` |
| Документация продукта/деплоя | `README.md`, `docs/` |

## Связанные документы

- [docs/router.md](router.md) — SPA URLs, `src/router/`, тесты
- [docs/frontend-migration.md](frontend-migration.md) — владельцы экранов и порядок удаления legacy
- [README.md](../README.md) — local, тестовые пользователи, деплой
- [docs/telegram-triage.md](telegram-triage.md) — опциональный Telegram-воркер (Telethon)
- [V2.md](../V2.md) — продуктовые/UI-цели v2

Серверные legal/admin-шаблоны подключают общий Preact `AppHeader` через `src/entries/server-header.tsx` → `public/dist/server-header.js`. Auth также использует `AppHeader`; выбор темы сохраняется общим `src/lib/theme.ts`.

### Vertical discovery feed

`src/features/deck/` owns vertical scroll snap, mouse dragging, keyboard navigation, explicit likes and confirmed exclusions. Scrolling never creates a swipe. Previously loaded cards can be revisited within the current SPA session; acted-on cards are removed from that cache, including actions on the person screen. `src/app/feed.ts` requests two cards at a time through the shared API and cancellable requests.

The gesture viewport fills the available feed width and height, including space beside and below each card. A vertical drag that starts on the action row scrolls the same feed; a tap on Скрыть, Профиль or Лайк still clicks. Interactive targets keep their own clicks. Images retain their natural aspect ratio with a 508px width cap and a viewport-dependent height limit; like/exclude sit in a compact separate panel below the card. The scroll container has no focus outline; interactive buttons retain `:focus-visible`. Reduced-motion navigation uses instant scrolling. No visible swipe instruction or reserved instruction row is rendered.

The deck owns vertical touch motion once its axis is locked: it prevents native feed momentum, follows the finger within the adjacent-card bounds, and settles on release. A swipe over 40px moves one card relative to the gesture's starting index; a short or cancelled gesture returns to its starting card. A scrollable card description retains native text scrolling without chaining into the feed. The action row uses the same threshold and one-card step; horizontal gestures remain photo navigation. A new gesture cancels pending snap timers and restoration frames. Resize and card-list alignment cannot move the viewport during an active gesture; release uses the current viewport height. This also applies to «Для тебя», which shares the deck. `npm run test:deck` covers directions, thresholds, axis locking and feed boundaries; the optional `npm run test:deck:browser` exercises the built component with real Chromium touch input and synthetic profiles (see `tests/README.md`).

Mobile follow-up (`mobile/` is absent): apply the same one-card vertical gesture and cancellation/resize ownership on the iOS and Android «Лента» and «Для тебя» screens; horizontal photo navigation, buttons and copy stay the same. Existing `/api/feed`, `/api/recommendations` and `/api/swipe` cover this behavior; no API change is needed.

`src/lib/usePhotoSwipe.ts` locks the first clear pointer axis for both deck and person galleries. Horizontal swipes change only the photo; vertical touch gestures are handled by the deck viewport, while person-page scrolling stays native. Vertical mouse drags on a deck card delegate to feed navigation. Interactive elements are excluded from gesture capture and completed drags suppress accidental clicks. Numbered photo buttons/thumbnails and Left/Right keys provide alternatives; the deck announces the current photo and moves focus out of a card when it becomes inactive. A shared Button link in the external action panel is the only profile-opening control for each card. Person photos also retain their natural proportions; reduced motion disables the gallery entrance animation.

`GET /api/feed` accepts `limit` (1–30, default 30), returns `cards` and `has_more`, and sends `Cache-Control: no-store`. `feed_write.rs` reserves eligible candidates in random order in PostgreSQL `feed_history`, with a unique `(user_id, other_id)` pair. Locking the viewer row serializes concurrent page requests. Mutual «кого ищу» / «кого ищет», deck filters, blocks and privacy checks apply before reservation (viewer-only matching for QA demo emails). The additive `init_db` migration is idempotent and backfills historical passes.

Chat messages can be answered, edited by the sender, or soft-deleted by the sender (`deleted_at`, media file removed). A rightward swipe on a bubble starts a reply; edit and delete open from a long-press or right-click, with reply and copy in that same menu, so they are not shown under every message. Desktop hover and keyboard focus still expose a reply button. Voice transcription stays a visible action. A voice note is an audio file on the message. «Расшифровать» calls OpenAI transcription once when `OPENAI_API_KEY` is set and stores `transcript`. The text is returned only to that request and is not included in the thread, so the other person still sees the voice note until they press the button. Replying switches the chat header to «Ответить».

`/archive` lists only the viewer's own likes, passes and blocks. It opens from the viewer's own profile preview, next to «Редактировать анкету», and is not a tab. When the viewer has at least three likes, «Для тебя» orders candidates by similarity to those likes and to the contrast with passes; otherwise it still uses profile overlap. Unlike and “вернуть в ленту” delete that swipe and the viewer's `feed_history` row so the person can be delivered again. Unblock removes only the viewer's block and leaves the pass. Unmatch still hides the chat and turns the like into a pass. A block made by the other person is not listed.

`delivered_at` is committed before the response. The public feed first returns new reservations, then recovers reservations without `viewed_at` that are absent from the client’s `skip` list. Once a card is acknowledged, unfiltered reloads no longer return it. An active feed filter (city, gender, age, diagnosis, vibe or intent) replays previously delivered profiles only after those new matches run out, until the viewer likes or permanently excludes them; the client sends already listed ids as `skip`. Gender in that filter is a temporary feed narrowing. The profile field «Кого ищешь» applies mutual matching in the feed: the viewer’s choice and the candidate’s «кого ищет» must both fit. QA demo accounts (`qa_accounts.QA_FEED_EMAILS`) skip reciprocal checks for debugging. `hide_empty` defaults to on and drops profiles with no diagnosis; `hide_empty=0` shows them. Publishing a profile still requires at least one diagnosis. Who can find the viewer — age, place, and “don’t show me to people with these tags” — is saved from the feed filters, not from the profile form. Prefetch and responses lost in transit leave an unviewed reservation eligible for recovery. `POST /api/feed/view` idempotently records `viewed_at` for an already delivered card without creating a swipe. Explicit pass persists `excluded_at` independently of swipe rows. History has no TTL and follows the existing account deletion lifecycle. Legacy `/api/deck/restart` returns 410; `/api/rewind` rejects pass with 409. Likes, matches and message soft-deletion retain their existing lifecycle.

### WIRING+ signup gift

Real registrations receive 90 days of WIRING+ while `WIRING_SIGNUP_PLUS` is unset or not `0`. `grant_signup_plus` runs inside `POST /api/register` and stacks on the referral bonus. `ensure_signup_plus_backfill` runs once from `init_db` and raises eligible existing accounts to at least 90 days from that boot without shortening a longer `premium_until`. Guests, seed, and `demo@wiring.app` are excluded. Setting `WIRING_SIGNUP_PLUS=0` stops only future signup grants.

### WIRING+ feed replay

Only the exhausted feed offers “Показать анкеты ещё раз”, with the existing WIRING+ diamond. Free users see the disabled button with an associated short explanation. Premium users confirm in the shared Modal. The feature stays inside the feed; the separate “Проверить новые” action does not reset history. Filters, likes, matches, snoozes, blocks and permanent exclusions keep their existing semantics.

`POST /api/feed/reset` requires a logged-in viewer with a currently active `premium_until`, checked through `is_premium` under the same viewer row lock used for delivery. Its JSON body requires the non-negative integer `generation` returned by `GET /api/feed`. A matching generation deletes only that viewer’s `feed_history` rows whose `excluded_at IS NULL`, then atomically increments `users.feed_generation`. A stale/retried generation returns `reset:false` and the current generation without deleting new deliveries. This additive column is created idempotently in `ensure_feed_history`. No swipes, messages or other viewers’ history are modified. Existing `/api/deck/restart` remains disabled for old clients.

The typed shared API resets and then fetches the first new page. Cancel does not call the API; successful reset clears only the local feed cache and view acknowledgements. Layout restoration prevents the browser’s old end-of-feed snap target from consuming the new pages.

### Personalized recommendations

`/for-you` uses `src/features/recommendations/RecommendationsScreen.tsx`, sharing the Preact deck cards, gestures and explicit actions. `bootstrap.js` coordinates the typed host and conditional navigation. Any real account may redeem `WIRINGFORYOU` via the existing `POST /api/premium/redeem`, then opt in with persisted `users.jev_feed_enabled`. A separate additive `users.jev_recommendations_unlocked` flag is required by the API, toggle and navigation. `JEV_BETA_USER_ID` no longer grants access, including for the former beta account. `POST /api/me/jev-feed` retains its contract. No billing tier is introduced. Ordinary `/api/feed` no longer invokes Jev.

`GET /api/recommendations` is authenticated, real-account-only and opt-in-only. `recommendations_http.rs` scans candidates by primary-key batches of 256 across the whole population, without random sampling, temporary feed filters, or feed-history reservations. SQL excludes outgoing swipes, permanent history exclusions, deleted/paused profiles and missing photos. The existing eligibility callback checks blocks, snoozes, incognito, published profile completeness, mutual gender preferences and both owners' discovery restrictions (age, place). Worldwide discovery does not override a person's visibility controls.

A heap keeps at most 60 eligible profiles by deterministic structured-signal priority (shared vibe, intents, tags, same city and age band); Jev ranks that shortlist in one bounded request with the existing four-second provider timeout. Memory is bounded by the batch and shortlist. Every refresh scans again, so privacy and actions are checked afresh. Database work is linear in population and includes existing per-profile reads; access is controlled by promo redemption and provider work is bounded to one shortlist per refresh. Load measurement, query batching and caching remain scaling follow-ups. No global optimality claim is made for the heuristic shortlist.

The external payload remains catalog tag IDs, intersections, same-city boolean, age-gap band and shared intent IDs; no account IDs, names, raw city, photos, free text or messages. The new response adds `recommendation_reasons` and top-level `recommendation_source: api | local`, never probability percentages. Reasons are generated locally from real pair signals; shared diagnoses are profile marks, not a guarantee of emotional compatibility. On missing key, timeout or invalid provider response, the deterministic shortlist order remains and the UI explicitly labels the WIRING fallback. The old hash-jitter probability helper is not used in recommendations.

Browsing recommendations makes no delivery/view history writes. Like and confirmed exclusion use `/api/swipe`, with ordinary match and permanent-exclusion semantics. Recommendation actions remove the same profile from the ordinary SPA card cache. Opening a person uses `/p/:id` and returns to recommendations; each remount fetches a fresh shortlist. A session-memory anchor retains the current profile ID and fallback index across profile/tab navigation; after the fresh response, the deck restores that profile even if ranking changed, or the nearest remaining position if it disappeared. The exhausted slide stays exhausted on return. Loading/errors do not erase the anchor, explicit «Проверить новые» starts at the beginning, and logout clears the anchor. No candidate data is persisted or reused before eligibility is rechecked. No message lifecycle is changed.

`promo_codes.benefit` defaults to `plus` for existing codes. The dedicated code has benefit `recommendations`, zero premium days and no total use limit; it creates a normal `promo_redemptions` record and unlocks only recommendations. Redemption locks the code row, serializing duplicate submissions and use limits. Existing premium codes still grant only WIRING+. `GET /api/me` returns `jev_feed_unlocked`; legacy `jev_feed_beta` is an alias for compatibility. The code does not itself turn on the opt-in (an existing saved opt-in is preserved).

Mobile follow-up: profile promo redemption and opt-in, conditional «Для тебя» navigation, cards with «Почему может подойти» summaries, fallback copy and the same explicit like/hide actions on both iOS and Android. The shared app lives in `wiring-mobile`; use the endpoints documented in `mobile-api.md`.

## Микроблог

Стена живёт на анкете: своя — на своём профиле, чужая — только когда открываешь этого человека. Отдельной вкладки и общей ленты нет, `/blog` открывает свой профиль. `posts_http.rs` хранит записи в PostgreSQL `posts`: текст до 500 символов, не больше одной записи в 15 секунд и 20 записей в сутки, включая удалённые. Удаление ставит `deleted_at` и не стирает строку. Окончательная очистка аккаунта удаляет строки автора. Таблица `notes` остаётся личными пометками и к микроблогу не относится.

`GET /api/posts` отдаёт до 40 записей. Чужие видны, если анкета опубликована, не на паузе, не в бане и не seed, пара не заблокирована, а инкогнито скрыто, пока автор сам не поставил лайк. `?author=` показывает записи одного человека по тем же правилам, что и открытие анкеты. `POST /api/posts` и `DELETE /api/posts/:id` доступны автору с опубликованной анкетой. Неопубликованный аккаунт получает 403.

`init-schema` после базовой схемы применяет миграции из `schema.rs`, которых ещё нет в `app_migrations`. Для уже существующей базы с маркером `rust_baseline_0001` повторный запуск добавляет `posts_0002` (`schema/0002-posts.sql`) и `app_settings_0003` (`schema/0003-app-settings.sql`). Затем нужны гранты `deploy/beta/grants/47-public-posts.sql` и `48-app-settings.sql`, и `WIRING_PUBLIC_POSTS=1` (`deploy/wiring-places-posts.conf`).

В обзоре `/admin` переключатель «Микроблог» пишет `app_settings.blog_enabled`. Пока строка не создана, стена остаётся включённой. Выключенная стена пропадает с анкет: `GET /api/me` отдаёт `blog_enabled: false`, а `/api/posts` отвечает 404.

`app_settings.wall_month_authors` — список id через запятую. Для этих анкет `GET /api/posts?author=` добавляет `months: true`, и клиент дополнительно группирует записи по месяцу. Год в заголовке показывается один раз, когда он уже не текущий и сменяется. У каждой записи виден день, месяц, часы и минуты; год у самой записи появляется, когда он уже не текущий. Пока ключа нет, месячной группировки нет, но дата и время у записи всё равно есть.

Мобильный follow-up: в `wiring-mobile` не добавлять вкладку «Блог». Своя стена на профиле, чужая — на анкете, заголовок «Стена». Если ответ содержит `months: true`, группировать записи по месяцу и показывать год только на смене нетекущего года. У каждой записи показывать день, месяц, часы и минуты, а год — когда он уже не текущий. Отдельный API не нужен: `GET /api/posts?author=:id`, `POST /api/posts`, `DELETE /api/posts/:id`. Checkout `wiring-mobile` в этой задаче не был доступен.

## Публичные стандарты защиты детей

`/child-safety` — серверная HTML-страница стандартов WIRING (18+, запреты CSAE/CSAM, способы жалобы и контакт). GET/HEAD доступны без входа и JavaScript; ссылка есть в юридическом подвале и sitemap. Страница использует `legal_pages.py` и `templates/legal.html`, не SPA-роутер.

Мобильный follow-up: в `wiring-mobile` для iOS и Android добавить в существующий юридический раздел/поддержку ссылку «Защита детей» → `https://wiring.date/child-safety` и ссылку «Удаление аккаунта и данных» → `https://wiring.date/account-deletion`. Текст для всех клиентов один; новый `/api/*` не нужен. Экран удаления по-прежнему вызывает `POST /api/me/delete` при активной сессии (двухшаговое подтверждение в UI, без пароля). Общий код приложений находится в `wiring-mobile`.

## Удаление аккаунта

`/account-deletion` — серверная инструкция: шаги в профиле, немедленное скрытие анкеты, 7 суток на вход с тем же паролем, затем ежедневная очистка личных данных. GET/HEAD без входа и JavaScript. Ссылка есть в юридическом подвале и sitemap.

`/delete-account` остаётся SPA-экраном подтверждения. `POST /api/me/delete` ставит `users.deleted_at` и завершает сессию. Вход в течение `ACCOUNT_DELETE_GRACE` (7 суток) снимает пометку. После этого срока `run_account_purge` вызывает `purge_user_aux_data` и затирает личные поля строки `users` (почта становится `deleted-{id}@deleted.wiring`, пароль заменяется, имя, текст и город пустые). Строка остаётся: `id` и `deleted_at`. Повторный запуск такие строки пропускает. Очистка идёт при старте процесса и раз в сутки через `deploy/wiring-purge.timer`, а также по-прежнему из `_purge_old_guests` при `POST /api/demo`. Unmatch, block и report по-прежнему только скрывают сообщения через `messages.deleted_at`.

## SendPulse

`sendpulse_worker.rs` владеет чтением двух настроек (`SENDPULSE_API_KEY`, `SENDPULSE_ADDRESSBOOK_ID`), клиентом HTTPS с Bearer-ключом и таймаутом, отбором подтверждённых адресов с маркетинговым согласием и журналом импорта `sendpulse_contacts` в PostgreSQL. `init_db()` создаёт таблицу, `purge_user_aux_data()` удаляет записи после срока восстановления. Журнал хранит SHA-256 нормализованного email, ID пользователя/книги, время успеха и состояние повторных попыток; адреса и ключи в нём не дублируются.

Команда `wiring-beta-places sync-sendpulse` синхронизирует до 25 аккаунтов; блокировка PostgreSQL не допускает параллельной обработки одной книги. Перед импортом повторно проверяются согласие, почта и удаление аккаунта. Контакты, уже находящиеся в книге с любым статусом, не изменяются; завершённые импорты не повторяются. Ошибки сохраняют задержку повторной попытки; ошибочный адрес не блокирует остальные. Сбой авторизации прекращает запуск. Секреты и ответы провайдера не журналируются, HTTP-редиректы запрещены.

`deploy/wiring-sendpulse.service` и `.timer` выполняют задачу раз в пять минут после завершения предыдущей. Регистрация и подтверждение почты не зависят от доступности SendPulse. Общая БД покрывает сайт и приложения; новый API или экран не требуется. Автоматическое удаление контактов из внешней книги и отправка кампаний в эту интеграцию не входят.

## OAuth-вход

Модули `oauth_start.rs` и `oauth_callback.rs` владеет серверным Google/Яндекс Authorization Code flow с PKCE и Apple code flow с проверкой подписи JWT и nonce и одноразовыми browser-bound state в PostgreSQL (`oauth_flows`), привязками по provider subject (`oauth_identities`) и маршрутом callback. Регистрация с бонусами и приглашениями общая для всех клиентов; очистка удаляет OAuth-привязки после срока восстановления. `src/features/auth/` получает доступных провайдеров через shared API/host bridge и показывает кнопки. Новые SPA-пути не вводятся. Настройка и мобильный follow-up описаны в `docs/social-login.md` и `docs/mobile-api.md`.

### Inbox badges and incoming like actions

`inbox_stats` exposes additive `unread_chats` alongside the unchanged message total `unread`; thread rows still use `matches[].unread`. `src/app/inbox.ts` drives tab/title counts from unread conversations and refreshes the chat list when message totals increase within the same conversation. Chat row badges use feature CSS Modules so legacy `.unread` positioning does not affect centering. Visible incoming like previews offer explicit like and confirmed permanent exclusion via the existing `/api/swipe`; success removes the profile from both local incoming likes and ordinary feed caches, then refreshes inbox counts. Hidden subscription-gated previews expose neither action. The profile editor uses the shared searchable country Select, and person screens share the same origin-aware back navigation at top and bottom. Mobile follow-up and unchanged endpoint contracts are documented in `mobile-api.md`.

### Moderation replies and name cooldown

`admin_reply.rs` owns reply persistence, server-resolved recipients, source row locking, request idempotency, mail attempts and account history. Additive `support_replies` rows reference the original report/ticket and recipient account; cleanup follows the existing account lifecycle. Reports still soft-delete chat messages through existing unmatch logic. A reply does not close or resolve a moderation case. Failed mail keeps the response and one support notice; retry uses the original request id, while successful replays send nothing. Transport acceptance is not proof of receipt; crashes or ambiguous SMTP failures cannot guarantee exactly-once external delivery.

`/admin/replies/<kind>/<id>` requires the admin session, reply-specific session CSRF token, bounded body, idempotency token and per-session rate limit. Recipients cannot be supplied by the browser. Existing `/admin` serves both queues on all configured domains. `src/entries/server-header.tsx` mounts small Preact reply composers into server-template hosts without a new SPA path. `GET /api/support/replies` returns only the current account's responses and supports existing mobile authorization, including report-banned accounts. `ReplyHistory.tsx` owns guarded polling and cancellation; inbox support notices open that screen.

`profile_edit.rs` defines the 14-day interval. Nullable `users.name_changed_at` preserves the first change for old accounts. `/api/me` updates lock the user row before reading the cooldown and atomically store the name/timestamp; unchanged parsed names do not extend it. Private user payloads expose the next available time. `NameEditor.tsx` isolates confirmed name changes from autosave, using the existing serialized profile queue so delayed responses cannot restore an old name. The server enforces the same rule for web, drafts and mobile. See `mobile-api.md` for screen/copy parity.

Ordinary draft and publish requests omit `name`; the profile handler defaults an omitted name to the current locked row. Thus a stale draft or a second device editing another field cannot inadvertently rename the account or trigger the cooldown. Restored browser drafts take their name from the server. Only the separate confirmed operation supplies a new name.

## Общие нативные экраны

`wiring-mobile` реализует React Native страницы сайта и те же пять CSS-палитр. Конкретная матрица и неподтверждённая device/visual проверка описаны в его `docs/web-parity.md`. Прежние мобильные follow-up в разделах выше теперь сопоставляются с этой матрицей.

Модули `oauth_start.rs` и `oauth_callback.rs` расширяет общий OAuth flow полями native challenge/state в `oauth_flows` и таблицей одноразовых хешированных результатов `oauth_native_codes` (TTL 60 с). OAuth и подтверждение почты используют тот же формат семейства refresh-токенов и отпечатка пароля. Все данные остаются в существующей PostgreSQL; cookie-вход сайта сохраняется. Bearer также разрешён на общей форме `/support`. Ассоциации HTTP-ссылок обслуживают два публичных JSON-маршрута Rust в `/.well-known/`.

## Общие настройки и фото чата

`users.theme` — nullable настройка общей палитры аккаунта. Отдельный узкий `PATCH /api/me/theme` не запускает валидацию/публикацию профиля. Сайт применяет её при входе и обновлении, записи выбора сериализованы и ограничены текущим аккаунтом. `src/app/toasts.ts` владеет единым положением, таймером и закрытием уведомлений.

`messages.extra_photos` содержит JSON массива дополнительных внутренних путей. Один пакет фото — одна строка сообщения; `photo` у группы содержит совместимую обложку, дополнительные пути — оригиналы. Выдача добавляет `photo_urls` и защищает каждый индекс через существующий media handler. Удаление сообщения и окончательная очистка аккаунта удаляют все файлы группы; обычные unmatch/block/report сохраняют существующую soft-delete семантику. `media.chat_contact_sheet` создаёт обложку только для старых клиентов.

Порядок профиля обновляется `PATCH /api/photos/order` под блокировкой владельца и строк фото, с проверкой полной перестановки. Общая карточка фиксирует рамку 3:4 также для старых горизонтальных исходников; исходные файлы не меняются. Рекомендации используют ту же геометрию, объяснение находится в прокручиваемой подписи. При навигации нужный feature bundle начинает загружаться параллельно данным; ошибочный импорт удаляется из кеша загрузчика.

[Аудит 13 карточек и 14 пунктов Story](bug-audit-2026-10-21.md) различает автоматические проверки и ещё не выполненную приёмку на устройствах.

## Предпросмотр своего профиля

`/me` монтирует существующий `PersonScreen` с приватным пользователем из `/api/me`, `ownPreview: true` и без редактора/его autosave effects. Шапка и вкладка «Профиль» всегда ведут сюда. Явная кнопка «Редактировать анкету» открывает добавленный `/me/edit` (`edit-profile`), где остаётся `ProfileScreen` и существующая очередь автосохранения. Начальная настройка незаполненного аккаунта также использует `edit-profile`. Вход, `/p/:id`, API и PostgreSQL lifecycle не меняются.

Переключение экранов размонтирует редактор и его эффекты. Собственный предпросмотр читает уже загруженные данные аккаунта, не запрашивая ещё одну чужую анкету. Нативная вкладка уже использует `ProfileView`; ссылки `/me` и `/me/edit` переводятся соответственно в неё и существующий `/edit-profile`.

## Первое заполнение анкеты

Новые аккаунты создаются с `profile_setup_required=1`, без выдуманного возраста (`age=0` внутри старой NOT NULL схемы, `null` в API) и без запасного имени «Участник». Имя провайдера может быть предложено для редактирования. Старые placeholder-имена переводятся в обязательное заполнение без сброса возраста у остальных участников. `draft=true` и загрузка изображений не публикуют анкету. Только успешный `PATCH /api/me` без draft, с именем, возрастом 18–99 и изображением, снимает флаг. Признак входит в `profile_complete`, поэтому одинаково действует на сайт, приложения и выдачу сервера. Первичное имя не блокируется ограничением на последующие переименования.

Фотография лица не обязательна: допустимы рисунки и мемы. Проверки формата, размера и модерация изображений сохраняются. Поле `photo_rights_consent_at` оставлено для совместимости; загрузка и публикация его не требуют, а `needs_photo_consent` всегда false. Согласие на обработку выбранных особенностей остаётся отдельным.

## Регрессии Trello — 31 октября 2026

Карточки [94](https://trello.com/c/IHjwYY4Y) и [100](https://trello.com/c/vo5q3tby): сортировка «Для тебя» после трёх лайков по-прежнему учитывает вкус, но `recommendation_reasons` всегда сравнивает кандидата с текущей сохранённой анкетой пользователя. Ранее пояснение строилось по похожей лайкнутой анкете, поэтому удалённый у пользователя диагноз мог оставаться «общим». Каждый GET читает актуальные теги; HTTP-контракт не меняется. Сайт запрашивает свежую подборку при возвращении. В соседнем `wiring-mobile` удалены конкурирующие загрузки при фокусе; свежая подборка заменяет прежние карточки, обновляет пояснения и сохраняет позицию по id. Добавлена обработка существующего `recommendation_source: taste`.

Карточка [95](https://trello.com/c/dO8poylF): общий `Modal` монтирует overlay в `document.body`, вне экранных контекстов обрезки/трансформации. Шапка и footer не сжимаются; содержимое прокручивается в оставшейся высоте. Кнопки кадрирования проверяются геометрией и hit test на 390×844, 320×480 и 844×390. Нативный редактор использует системный picker, а общая native Modal уже выводится отдельным слоем и прокручивает содержимое.

Карточка [102](https://trello.com/c/ir617dd5): чат наблюдает размеры всего содержимого, а не только viewport и последнего сообщения. Удержание последнего сообщения больше не ограничено 2,5 секунды; поздние фото и изменение высоты клавиатуры сохраняют конец переписки, пока пользователь сам не прокрутил к истории. В мобильном чате inverted FlatList явно удерживает offset 0 при открытии/изменении размеров и прекращает это при чтении истории. `/api/messages/*` и soft-delete lifecycle не меняются.

`npm run test:trello:browser` использует настоящий собранный shell, синтетический локальный API и задержанные фото. Проверка поздних фото падает на исходном коде до исправления. Native typecheck/lint и тесты состояния не заменяют приёмку подписанной сборки на физическом iPhone/Android; публикация в этой задаче не выполняется.

## Реакции чата

`message_edits.rs` группирует реакции и сохраняет одну emoji на `(message_id,user_id)` в PostgreSQL. `init-schema` создаёт `message_reactions` с каскадной очисткой при окончательном удалении сообщения; unmatch/block/report сохраняют сообщения и реакции скрытыми. Тонкий PUT handler использует текущую авторизацию и `_thread_message`; GET добавляет реакции одним пакетным запросом для возвращаемых сообщений. `Reactions.tsx` владеет выбором, защитой повторного запроса и ошибкой через toast; экран использует прежний guarded polling. Нативный чат использует общий контракт, описанный в `mobile-api.md`.

## Доставка push после закрытия

`last_seen` служит признаком недавней активности, но не разрешением отбрасывать push: пользователь мог закрыть приложение секунду назад, а скрытая вкладка продолжает опрашивать API. `send_user_push` всегда отправляет событие зарегистрированным устройствам при включённых настройках. Service worker показывает системное уведомление на каждый push (`userVisibleOnly`); polling использует системный fallback только без подписки, чтобы не дублировать push. Первая веб-подписка ожидает `serviceWorker.ready`, а смена VAPID-ключа обновляет подписку.

Native отправка использует high priority и TTL 12 часов. Ошибки транспорта и коды отказа Expo/Web Push журналируются без токенов, текста сообщений и ключей. Успешный ответ Expo — только принятие запроса, не подтверждение доставки APNs/FCM. Настройка APNs/FCM в EAS и физическая проверка закрытого приложения обязательны отдельно; отсутствие APNs подтверждено read-only проверкой EAS 31 октября 2026, ключ не создан без входа Apple Developer.

## Фильтр страны

Страна поиска выводится из существующего каталога `cities.PLACES` по городу анкеты, без новой колонки или второго хранилища. `/api/feed` проверяет страну до резервирования кандидата, `/api/likes` — до формирования видимых/скрытых карточек. Неверное сочетание city/country не расширяет выдачу и не расходует историю доставки. `feed.claim_feed` исключает повтор id между новой и повторной частью одной страницы. Веб использует `catalogCities`/`withCountry` и общий Select; native — существующий CityPicker в режиме выбора только страны и те же правила сброса города.

## Отмена исключений по особенностям

Исключения видимости по диагнозам/нейро-тегам отключены на сервере и убраны из сайта и приложений. `hide_tags` принимает и возвращает только активные вайбы (`ACTIVE_VIBE_IDS`); старые нейро-id игнорируются. Вайбы остаются в настройках «кто может меня искать» на сайте и native `/visibility`. `discovery_allows` проверяет возраст, место и вайбы в обычной ленте и рекомендациях с обеих сторон. PATCH без `hide_tags` сохраняет выбор вайбов, пустой массив сбрасывает его. Личные block/report/unmatch сохраняют прежнюю семантику.

## Worldwide city search

On both production domains, Rust handles authorization, rate limits, normalization and results for `GET /api/places`. It builds the catalog from the same source data and preserves ordering, translations and deduplication. See [rust-migration.md](rust-migration.md) for route ownership and rollback.

All production application routes and workers now use Rust, including auth, OAuth, chat, moderation, transcription, the admin panel and SendPulse. Local development runs the same Rust backend; HTTP tests start a separate PostgreSQL instance. The Rust command `init-schema` initializes a fresh PostgreSQL schema.

`cities.py` preserves existing city strings. `world_places.py` adds 230,662 GeoNames cities500 suggestions with multilingual aliases. Country names come from Unicode CLDR, preserving existing identifiers. Data ships with the server; search needs no external geocoder. New values use `São Paulo · Бразилия`, adding a region for homonyms when available. Same-name settlements within one region can still merge under the existing string contract. Country is the final segment. `/api/catalog` stays small; authenticated `/api/places` returns bounded suggestions. Sources, licenses and rebuild instructions: `resources/places/README.md`.

Rust validates cities on `/api/places/resolve` and `/api/me/city`; profile PATCH uses `profile_edit.rs`. Known cities resolve locally. OpenAI checks unknown settlements and spelling using strict JSON output and the selected country. Only city and country are sent; the key stays server-side. Model selection: `OPENAI_CITY_MODEL`, then `OPENAI_MODEL`, default `gpt-4o-mini`. Ambiguous/invalid input is rejected; provider failures return 503 without saving unchecked input. Clients request correction after an explicit selection, never on every keystroke. Approved corrections are shared across workers in PostgreSQL `place_resolutions`. Each backend limits new AI checks to 12/min/user. cities500 does not contain every settlement; AI validation covers names outside that dataset.

Web `CitySelect` and native `CityPicker` share these APIs in onboarding, profiles, feed/likes filters and visibility settings. Search is debounced and cancelled on query/country changes and unmount. Installed native apps need an updated build.


## Карта кликов Метрики

Общий legacy loader `public/analytics.js` используется SPA, `/m` и юридическими страницами. После согласия включает карту кликов существующего счётчика, сохраняя `webvisor: true` с маскированием всего body (`ym-hide-content`) и отключённой записью полей/заголовков. `defer: true` и явные `hit` отправляют начальный путь и изменения history, включая back/forward; query/hash исключаются, одинаковый путь не дублируется. Отзыв согласия вызывает `destruct`. Регистрационная цель продолжает использовать общий сигнал готовности и согласие. Нативные приложения не получают веб-трекинг, HTTP-контракт не меняется.


## Серверный учёт регистраций

`registration.rs` — транзакционный журнал фактов создания и очередь Measurement Protocol в существующей PostgreSQL. `Registration::create` — единая точка web/native/email/OAuth; один `user_id` — один факт. OAuth flow хранит только согласие и ClientID для web, native не заимствует consent браузера. Shared API маркирует server-v1; signed HttpOnly cookie переносит только атрибуцию уже созданного аккаунта. Серверная и браузерная отправки одной регистрации взаимно исключены, старые клиенты и исторические события не догружаются. `registration_worker.rs` и systemd timer используют bounded batch, advisory lock и durable claim. Неоднозначный ответ не повторяется автоматически, поскольку MP не документирует event-id дедупликацию. Тайм-аут 12 часов сохраняет реальное время события. В админке факт, согласие/атрибуция и состояние доставки разделены. Токен остаётся в `/etc/wiring-registration-worker.env`, не в клиентских bundles. Детали и сверка: README.
