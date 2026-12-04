# SPA routing

The browser shell (`src/app/bootstrap.js`, built as `public/dist/app.js`) shares its URL scheme with the Rust server in development and production. Route logic is implemented in **`src/router/`** and shipped as **`public/dist/router.js`**.

## Source layout

```
src/router/
  routes.ts    # SPA_PATHS — keep in sync with spa_http.rs
  match.ts     # pathname → view (+ id for chat/person)
  paths.ts     # hrefFor, normalizePath
  guards.ts    # planRoute — guest vs authed (hydrateFromUrl)
  url-sync.ts  # history push/replace
```

## URLs

| Path | View | Notes |
|------|------|--------|
| `/` | home | |
| `/sign-in`, `/sign-up` … `/verify` | auth | Preact bundle (aliases: `/login`, `/register`) |
| `/feed` | deck | |
| `/for-you` | recommendations | Redeemed recommendation promo + profile opt-in required |
| `/likes` | likes | |
| `/chats` | matches | |
| `/chats/:id` | chat | Deep link |
| `/me` | profile | Own preview, without mounting editor effects |
| `/me/edit` | edit-profile | Explicit edit action; direct link/reload supported |
| `/notifications` | notifications | Preact profile bundle |
| `/archive` | archive | Own likes, passes and blocks. On your profile preview, next to «Редактировать анкету». Not a tab |
| `/blog` | blog | Legacy link to the wall on your profile. Requires a session. Unpublished profiles are sent to `/me/edit` |
| `/onboard` | onboard | |
| `/p/:id` | person | Deep link |
| `/r/:code` | register | Referral invite |
| `/support` | support | Preact bundle |

Legal/admin (`/rules`, `/privacy`, `/admin`, …) are **server templates**, not this router.

Language is a preference, not a route prefix: existing URLs are unchanged. Server documents accept `?lang=ru|en`, set a language cookie and render their static copy with the matching `<html lang>`. The RU/EN header control saves through `PATCH /api/me/language` and reloads the same URL/hash; profile drafts, feed filters and text chat drafts retain their existing storage. Unsaved media/active recording/sending guard this reload. No new SPA path is introduced.

Admin tabs use document fragments: `/admin#overview`, `#people`, `#analytics`, `#premium`, `#moderation`, `#support`, `#tasks`, `#marketing`. Existing `#reports` and `#bans` links reveal the moderation tab and corresponding heading. Back/forward and reload restore the section. Form actions include their tab fragment to retain context after validation errors and redirects. No SPA route or entrypoint is added.

## Shell integration

1. `ensureRouting()` loads `router.js` from the built distribution.
2. Boot: `/api/me` → `hydrateFromUrl()` uses `planRoute`.
3. Navigation: `goToView()` + `syncUrl()` at end of `render()`.
4. Auth screens call `syncUrl()` after Preact mount.

When adding a route: update **`routes.ts`**, **`spa_http.rs`**, applicable proxy routes, and **`router.test.mjs`**.

Server legal/admin templates load `public/dist/server-header.js` to mount the shared `AppHeader`; document bodies remain server-rendered and URLs are unchanged. Auth headers mount with the Preact auth feature.

On production, nginx serves `/sw.js` and ordinary `/public/` assets from the published build. The localized manifest remains a Rust endpoint and thumbnail requests still use the existing handler.

The `/feed` URL is unchanged. The vertical Preact feed uses `GET /api/feed?limit=2` and `POST /api/feed/view`; scrolling does not call `/api/swipe`. Like/pass are explicit actions, with a shared Modal confirmation for permanent pass. SPA navigation retains loaded cards and position; document reload requests unseen delivery history, as documented in `architecture.md`.

The feed’s “Профиль” Button link uses the existing `/p/:id` route. Horizontal photo gestures and Left/Right keys are local gallery state and do not change the URL or send a swipe action.

`POST /api/feed/reset` is a WIRING+-only action in the exhausted `/feed` screen, behind shared Modal confirmation. It accepts the current `generation`; no new SPA route is introduced. Non-premium requests return 403.

`/child-safety` и `/account-deletion` — публичные серверные документы (`legal.html`), GET/HEAD без сессии; в SPA_PATHS не включаются. Переход из юридического подвала загружает документ полностью. `/delete-account` сохраняет существующий SPA-контракт: двухшаговое подтверждение удаления в SPA (без пароля).

`/m` — серверный лендинг мобильных приложений (`landing.html`), GET/HEAD без сессии; в SPA_PATHS не включается.

`/downloads/<имя>.apk` — публичный файл Android-релиза, который nginx отдаёт из
`/var/www/wiring-downloads/` с APK MIME-типом и `Content-Disposition: attachment`.
Ссылка на `/m` задаётся через `WIRING_ANDROID_APK_URL`; SPA и `/api/*` не участвуют.

`/for-you` mounts the Preact recommendations feature using shared deck cards/actions and `GET /api/recommendations`. Unauthenticated deep links retain the login return path; authenticated accounts without redeemed promo access and enabled opt-in go to their profile. Navigation appears after the persisted profile toggle is enabled. `/p/:id` opened from this tab returns to it. Browsing sends no `/api/feed/view` and does not reserve ordinary feed history.

OAuth использует серверные `POST /api/auth/{google|yandex}/start` и `GET /api/auth/{google|yandex}/callback`, а не новые SPA-пути. После callback: `/me` для новой анкеты или `/feed` для существующей; при ошибке `/login` или `/register`. Preact auth читает одноразовое сообщение из `/api/auth/providers`.

The existing server-header entrypoint also mounts admin reply forms into `/admin` server-template hosts. Support reply history remains on the existing `/support` SPA screen; `/api/support/replies` is its authenticated shared API and is exempt from the report-ban gate. No SPA paths or URL contract change.

The Rust support handler preserves the existing `POST /support` URL for JSON, URL-encoded and multipart forms. `GET /support` still uses the Preact shell for web navigation. Routes served by Rust and their rollback instructions are tracked in [rust-migration.md](rust-migration.md).

The Rust admin page renders the same server template, with the same fragments and form actions. The login form submits a token to `/admin`; administrative replies use the same Rust backend.

Мобильная навигация Expo Router находится в отдельном [wiring-mobile](https://github.com/volodymyrk8/wiring-mobile/blob/main/docs/router.md). Выделение репозитория не меняет веб-URL или общий `/api/*`.

Native redirect остаётся `wiring://oauth` и обменивает одноразовый результат через `/api/auth/native/exchange`. Universal/App Links ассоциации обслуживает Rust по `/.well-known/apple-app-site-association` и `/.well-known/assetlinks.json`; это публичные JSON документы, не SPA_PATHS. API callback исключён из перехвата Universal Links. Перевод canonical профиля/чата/referral/email ссылок выполняется `src/routes.ts` мобильного клиента. Веб-URL и маршруты Preact не менялись.

`/me` по умолчанию показывает собственную анкету через Preact person bundle. Только «Редактировать анкету» открывает `/me/edit`; вкладка и пункт меню «Профиль» возвращают `/me`. Первичная настройка после регистрации может сразу открыть `/me/edit`. Browser regression `npm run test:profile:browser` проверяет исходный режим, явный переход, reload редактора, возврат вкладкой и отсутствие PATCH при открытии. Режим `PUBLISHED_ASSETS=1` проверяет опубликованный клиент с теми же ожиданиями. `PUBLISHED_BASELINE=1` воспроизводит прежний баг редактора. Оба режима читают публичные JS-ассеты, но все API подменены синтетическим аккаунтом, без production-входа или записей.

Первичное заполнение использует существующий `/me/edit`: при `needs_profile_setup=true` сайт показывает короткую форму и направляет туда после входа, восстановления сессии и при попытке открыть ленту. `/onboard` для такого аккаунта также ведёт к форме; поддержка, согласия и удаление аккаунта доступны. После публикации обычный предпросмотр `/me` и полный редактор сохраняют прежнее поведение.
