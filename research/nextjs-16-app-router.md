# Возможности Next.js 16 App Router для получения данных

Исследование по тикету [#18](https://github.com/romandesyatov/ai-for-developers-project-386/issues/18) (дочерний тикет [#16](https://github.com/romandesyatov/ai-for-developers-project-386/issues/16)). Цель — собрать **факты** о доступных в Next.js 16(App Router) механизмах и о том, как они влияют на получение данных фронтендом от отдельного REST API на порту `:3001`. Решение не принимается — выбор подхода остаётся за отдельным тикетом.

## О источниках (важно)

- `AGENTS.md` требует читать встроенную документацию по пути `apps/frontend/node_modules/next/dist/docs/` перед работой с фронтендом [[AGENTS]].
- **Этого пути не существует в рабочем дереве:** пакет `apps/frontend/node_modules/next/` вообще не установлен (в `apps/frontend/node_modules/` есть только `eslint`, `.vite`, `.vite-temp`, `.bin`) [[FS]]. Хотя `package.json` объявляет `next: 16.5.3` [[PKG]], самого каталога `next/dist/docs/` нет. Следовательно, прочитать встроенные `.md*` файлы напрямую невозможно.
- Поэтому в качестве **первичного источника** использована официальная документация nextjs.org — первичный источник, которым владеет тот же проект Next.js. Ниже все ссылки — на конкретные страницы docs с указанием даты `lastUpdated` (где она есть) и раздела. Ссылки на отсутствующие локальные файлы приведены в разделе «Соответствие локальным путям» для полноты.
- Установленная версия в репозитории — `next` **16.5.3**, React **19.3.1** [[PKG]]; это важно, так как поведение кеширования в 16-й мажорной версии отличается от предыдущих.

## 1. Server Components

- По умолчанию `layouts` и `pages` являются Server Components; они могут получать данные, рендерить часть UI на сервере, опционально кешировать результат и потоково передавать его клиенту [[SC]].
- Server Components применяются, когда нужно: получать данные из БД/API рядом с источником, использовать ключи/токены и секреты без раскрытия их клиенту, уменьшить объём JS в браузере, улучшить FCP и потоковую отдачу контента [[SC]].
- Получение данных в Server Component — это любой асинхронный I/O: `fetch` (прямо `async`/`await` внутри компонента) либо ORM/БД [[FETCHING]].
- На сервере Next.js рендерит Server Components в формат RSC Payload; вместе с Client Components он используется для предварительного рендера HTML. На клиенте HTML даёт быстрый неинтерактивный просмотр, RSC Payload согласует деревья, JS гидратирует Client Components [[SC]].
- Данные из Server Component передаются в Client Component через props; props сериализуются в RSC Payload и должны быть сериализуемыми React [[SC]].
- Переменные окружения без префикса `NEXT_PUBLIC_` заменяются в клиентском бандле пустой строкой; для защиты серверного кода от случайного импорта в клиент существуют `server-only` / `client-only` (Next.js обрабатывает их внутренне) [[SC]].
- React context не поддерживается в Server Components — провайдер создаётся как Client Component с `children` [[SC]].

## 2. `fetch` и кеширование

### Расширение `fetch` и поведение по умолчанию

- Next.js расширяет Web `fetch()` для серверных запросов: опция `cache` управляет взаимодействием с **серверным** персистентным кешем фреймворка (в браузере та же опция управляет HTTP-кешем браузера) [[FETCH]].
- Значение по умолчанию — `auto no cache`: в разработке ресурс запрашивается с удалённого сервера при каждом запросе, но во время `next build` запрашивается один раз, потому что маршрут статически пререндерится; если на маршруте обнаружены Request-time API, ресурс запрашивается при каждом запросе [[FETCH]].
- `no-store` — запрос при каждом запросе, даже без Request-time API; `force-cache` — поиск совпадения в серверном кеше (ключ: URL, метод, заголовки, тело), свежий ответ отдаётся из кеша, при отсутствии/устаревании — запрос и обновление кеша; в кеш попадают только ответы со статусом `200` [[FETCH]].
- Кеширование **opt-in**: `cache: 'force-cache'` кеширует любой запрос, включая `POST` и запросы с `authorization`/`cookie`; Draft Mode полностью обходит кеш (ни чтение, ни запись) [[FETCH]].
- `next.revalidate`: `false` — кеш бесконечно (эквивалент `Infinity`), `0` — не кешировать, число — срок жизни в секундах. `next.tags` задаёт теги для `revalidateTag`; макс. длина тега — 256 символов, макс. число тегов — 128. Конфликтующие опции (например `{ revalidate: 3600, cache: 'no-store' }`) игнорируются [[FETCH]].
- Мемоизация: идентичные `GET`-запросы с тем же URL и опциями автоматически мемоизируются **в течение одного прохода серверного рендера** (между Server Components, layouts, pages, `generateStaticParams`, `generateViewport`) — это отдельно от персистентного кеша. Отказ — передать `signal` от `AbortController`. Мемоизация **не применяется в Route Handlers**, так как они не входят в дерево компонентов React [[FETCH]].
- В разработке Next.js кеширует `fetch`-ответы в Server Components между HMR-обновлениями (HMR cache), поэтому даже `auto no cache` и `no-store` могут не показывать свежие данные между HMR; кеш очищается при навигации или полной перезагрузке страницы [[FETCH]]. При заголовке `cache-control: no-cache` в разработке опции `cache`, `next.revalidate`, `next.tags` игнорируются [[FETCH]].

### Модель Next.js 16: Cache Components

- В Next.js 16 появились **Cache Components** — новая модель кеширования на базе Partial Prerendering (PPR) и директивы `"use cache"`; включается опцией `cacheComponents: true` в `next.config.ts`. Кеширование в этой модели полностью **opt-in**, а весь динамический код в любом page/layout/API-маршруте по умолчанию выполняется в момент запроса [[BLOG16]] [[CACHE-NEW]].
- Директива `"use cache"` кеширует возвращаемое значение асинхронной функции или компонента; применяется на уровне данных (функция вида `getProducts()`) и на уровне UI (компонент/страница/слой). Аргументы и значения из родительской области автоматически входят в ключ кеша. Рекомендуется сочетать с `cacheLife` (иначе действует неявный профиль `default`) [[CACHE-NEW]].
- `fetch`-запросы **не кешируются по умолчанию** и блокируют рендер страницы до завершения; чтобы кешировать — `"use cache"`, чтобы потоково отдавать свежие данные в момент запроса — обернуть компонент в `<Suspense>` [[FETCHING]] [[CACHE-NEW]].
- Runtime API (`cookies()`, `headers()`, `searchParams`, `params`) требуют данных, доступных только во время запроса; компоненты с ними должны быть обёрнуты в `<Suspense>`. Вариант `"use cache: private"` даёт lifetime функции, читающей cookies/headers/searchParams [[CACHE-NEW]].
- Prerendering с Cache Components создаёт **статическую оболочку** (HTML + RSC Payload) — Partial Prerendering (PPR) является поведением по умолчанию с Cache Components; Uncached/динамические данные потоково передаются за `<Suspense>`-fallback [[CACHE-NEW]].
- Новые/изменённые API Next.js 16: `revalidateTag()` теперь требует второй аргумент — `cacheLife`-профиль для stale-while-revalidate; добавлены Server Actions-only `updateTag()` (read-your-writes) и `refresh()` (только для некешированных данных) [[BLOG16]].
- Если `cacheComponents` не включён, действует «предыдущая модель»: `fetch` по умолчанию не кешируется, кеш включается через `cache: 'force-cache'`; для не-`fetch` функций — `unstable_cache`; на уровне маршрута — `dynamic`, `fetchCache`, `revalidate`; on-demand — `revalidateTag`/`revalidatePath` [[CACHE-PREV]].

## 3. Client Components

- Client Component создаётся директивой `"use client"` в начале файла; она объявляет границу между серверным и клиентским графами модулей. Все импорты файла и компоненты, которые он напрямую рендерит, попадают в клиентский бандл. Server Components, переданные как `children`/props, в клиентский граф не входят и рендерятся на сервере [[SC]].
- Client Components нужны, когда требуются: состояние и обработчики событий (`onClick`, `onChange`), логика жизненного цикла (`useEffect`), браузерные API (`localStorage`, `window`, `navigator.geolocation`), кастомные хуки [[SC]].
- Чтобы уменьшить клиентский бандл, `"use client"` ставится на файлы, определяющие интерактивные компоненты, а не на большие части UI [[SC]].
- Два способа получить данные в Client Component: React `use` API (промис создаётся в Server Component и передаётся в Client Component как prop внутри `<Suspense>`) и библиотеки сообщества SWR / React Query; прямой запрос из браузера описан в guide по client-side data fetching [[FETCHING]].
- Только переменные с префиксом `NEXT_PUBLIC_` включаются в клиентский бандл; это свойство используется в текущем хелпере `getApiUrl()` репозитория, где базовый URL по умолчанию `http://localhost:3001` задан через `NEXT_PUBLIC_API_URL` [[API]] [[SC]].

## 4. Route Handlers

- Route Handlers создают пользовательские обработчики запросов для маршрута через Web `Request`/`Response` API; файл `route.ts` (например `app/api/.../route.ts`) [[ROUTE]].
- Поддерживаемые HTTP-методы: `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `HEAD`, `OPTIONS`. Если `OPTIONS` не определён, Next.js реализует его автоматически с подходящим заголовком `Allow` [[ROUTE]].
- Параметр `request` — объект `NextRequest` (расширение Web `Request`) с доступом к `cookies` и `nextUrl` (включая `searchParams` для query-параметров); `params` динамического сегмента — `Promise`, его нужно `await` [[ROUTE]].
- Route Handlers используют те же route segment config опции, что и pages/layouts (`dynamic`, `revalidate`, `fetchCache`, `runtime` и др.). При включённом Cache Components экспорты `dynamic`, `dynamicParams`, `revalidate`, `fetchCache`, `runtime` не поддерживаются [[ROUTE]].
- По умолчанию `GET`--handlers динамические (изменено с static в v15). Для кеширования — `export const revalidate = 60` или (с Cache Components) вынести данные в функцию с `"use cache"` + `cacheLife` и убрать экспорт `revalidate`; `GET`-handlers следуют той же модели пререндеринга, что и страницы [[ROUTE]] [[CACHE-NEW]].
- В Route Handler можно задать CORS-заголовки через `Response` (`Access-Control-Allow-Origin` и др.) [[ROUTE]].
- Route Handler может читать `Request` body (`request.json()`, `request.formData()`), возвращать поток (Web Streams API), non-UI ответы и принимать вебхуки; `bodyParser` не нужен [[ROUTE]].
- `fetch`-мемоизация не действует в Route Handlers, так как они не входят в дерево React-компонентов [[FETCH]].

## Как это влияет на получение данных от REST API на `:3001` (только факты)

Ниже — следствия перечисленных выше возможностей, сформулированные как факты без выбора подхода:

- Внешний REST API — это просто URL: Server Component может вызвать `fetch('http://localhost:3001/...')` на сервере так же, как любой другой `fetch` [[FETCHING]] [[FETCH]].
- Текущий хелпер `getApiUrl()` формирует базовый URL из `NEXT_PUBLIC_API_URL` с дефолтом `http://localhost:3001`; переменная с префиксом `NEXT_PUBLIC_` попадает в клиентский бандл [[API]] [[SC]].
- Непрефиксированные переменные окружения в клиентском бандле заменяются пустой строкой, поэтому секреты API можно использовать только в серверном коде (и защитить его `server-only`) [[SC]].
- Прямые браузерные запросы с `:3000` на `:3001` — это cross-origin; в документации показан способ выставить CORS-заголовки в Route Handler [[ROUTE]].
- Идентичные `GET`-запросы к API дедуплицируются мемоизацией в рамках одного прохода рендера, но не между запросами и не в Route Handlers [[FETCH]].
- По умолчанию `fetch`-ответы не кешируются и блокируют рендер до завершения; для кеша доступны `"use cache"` + `cacheLife` (Cache Components) либо `force-cache`/`unstable_cache`/route segment config (предыдущая модель), а для потоковой отдачи — `<Suspense>` [[FETCHING]] [[CACHE-NEW]] [[CACHE-PREV]].
- Route Handler на `:3000` может выступать обработчиком/прокси для `:3001` (любые HTTP-методы, CORS, чтение body), но его `fetch` не участвует в мемоизации [[ROUTE]] [[FETCH]].
- В разработке HMR-кеш и заголовок `cache-control: no-cache` могут влиять на свежесть `fetch`-ответов [[FETCH]].
- В Next.js 16 поведение `revalidateTag()` изменилось (нужен второй аргумент — профиль `cacheLife`) — факт, который следует учитывать при любом использовании on-demand ревалидации [[BLOG16]].

**Решение не принимается:** данный документ фиксирует только доступные возможности и их следствия; выбор конкретного подхода — тема отдельного тикета.

## Соответствие локальным путям (которых нет в дереве)

Запрошенные локальные файлы в `apps/frontend/node_modules/next/dist/docs/` отсутствуют вместе со всем пакетом `next` [[FS]]. Им соответствуют следующие официальные страницы (первичный источник), использованные выше:

| Тема | Официальная страница | `lastUpdated` |
| --- | --- | --- |
| Server/Client Components | `https://nextjs.org/docs/app/getting-started/server-and-client-components` | 2026-11-25 [[SC]] |
| `fetch` | `https://nextjs.org/docs/app/api-reference/functions/fetch` | 2026-08-18 [[FETCH]] |
| Получение данных | `https://nextjs.org/docs/app/getting-started/fetching-data` | 2026-09-01 [[FETCHING]] |
| Кеширование (Cache Components) | `https://nextjs.org/docs/app/getting-started/caching` | 2026-12-15 [[CACHE-NEW]] |
| Кеширование (предыдущая модель) | `https://nextjs.org/docs/app/guides/caching-without-cache-components` | 2026-08-18 [[CACHE-PREV]] |
| Route Handlers (`route.js`) | `https://nextjs.org/docs/app/api-reference/file-conventions/route` | 2026-12-15 [[ROUTE]] |
| Next.js 16 (release notes) | `https://nextjs.org/blog/next-16` | опубликовано 2025-10-21 [[BLOG16]] |

## Источники

- **[AGENTS]** `AGENTS.md` (корень репозитория) и `apps/frontend/AGENTS.md` — указание читать `node_modules/next/dist/docs/`.
- **[FS]** листинг каталога `apps/frontend/node_modules/` — отсутствие каталога `next/`.
- **[PKG]** `apps/frontend/package.json` — версии `next` 16.5.3, React 19.3.1.
- **[API]** `apps/frontend/src/lib/api.ts` — `getApiUrl()`, `DEFAULT_API_URL = 'http://localhost:3001'`.
- **[SC]** https://nextjs.org/docs/app/getting-started/server-and-client-components (lastUpdated 2026-11-25).
- **[FETCH]** https://nextjs.org/docs/app/api-reference/functions/fetch (lastUpdated 2026-08-18).
- **[FETCHING]** https://nextjs.org/docs/app/getting-started/fetching-data (lastUpdated 2026-09-01).
- **[CACHE-NEW]** https://nextjs.org/docs/app/getting-started/caching (lastUpdated 2026-12-15).
- **[CACHE-PREV]** https://nextjs.org/docs/app/guides/caching-without-cache-components (lastUpdated 2026-08-18).
- **[ROUTE]** https://nextjs.org/docs/app/api-reference/file-conventions/route (lastUpdated 2026-12-15).
- **[BLOG16]** https://nextjs.org/blog/next-16 (опубликовано 2025-10-21).
