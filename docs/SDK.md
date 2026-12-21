# TypeSpec, OpenAPI и клиентский SDK

## Технологическая схема

Раньше контракт API существовал «в головах» и в коде Fastify, а фронтенд вручную повторял типы и `fetch`-вызовы. Теперь появилась цепочка с одним источником правды:

```text
api/main.tsp (TypeSpec) — источник правды
        │
        ├── @typespec/openapi3 ──────► api/openapi.json (OpenAPI 3.1)
        │
        └── @typespec/http-client-js ─► apps/frontend/src/generated/api-client (TS SDK)

Runtime:
Server Component / Server Action
        └─► apps/frontend/src/lib/api.ts (адаптер)
                └─► сгенерированный ApiClient
                        └─► @typespec/ts-http-runtime (fetch)
                                └─► Fastify API :3001
```

Важно: SDK генерируется **не из OpenAPI**, а напрямую из TypeSpec. OpenAPI и SDK — две параллельные ветки, которые получаются из одного описания.

## Роли технологий

### TypeSpec

`api/main.tsp` описывает все маршруты (`GET /api/health`, типы встреч, слоты, записи), модели данных, query/path-параметры, коды ответов `200/201/204/400/404/409` и формат ошибок.

TypeSpec здесь — не просто документация, а компилируемый контракт: компилятор проверяет сам файл (типы, ссылки на модели, корректность HTTP-операций) и только после успешной компиляции запускает эмиттеры. Если описание некорректно, генерация падает и ничего не обновляется.

Настройки лежат в `api/tspconfig.yaml`:

- `@typespec/openapi3` — OpenAPI 3.1, `seal-object-schemas: true`;
- `@typespec/http-client-js` — TypeScript SDK с именем пакета `@call-calendar/api-client`.

`seal-object-schemas` делает схемы строгими: лишние поля в объектах запрещены через `unevaluatedProperties`, поэтому контрактные тесты ловят не только отсутствие нужных полей, но и появление лишних.

### OpenAPI

`api/openapi.json` — машинночитаемое описание HTTP API: пути, методы, схемы запросов/ответов, статусы.

Сейчас оно используется в двух ролях:

1. **Контрактные тесты** `apps/backend/test/contract.test.ts` читают `api/openapi.json`, компилируют схемы через Ajv в режиме JSON Schema 2020-12 (нужен для OpenAPI 3.1 и `unevaluatedProperties`) и проверяют реальные запросы и ответы Fastify:
   - успешная запись → `201`, тело соответствует `Booking`;
   - неверные данные → `400`, тело соответствует `ErrorResponse`;
   - занятый слот → `409`, тело соответствует `ErrorResponse`.
2. **Внешние потребители/инструменты**: документация, будущие клиенты на других языках, импорт в Postman/Swagger и т.п. — всё это получает актуальный контракт автоматически.

### Клиентский SDK

`apps/frontend/src/generated/api-client/**` — сгенерированный TypeScript-клиент: класс `ApiClient` с типизированными методами `getHealth`, `listMeetingTypes`, `createMeetingType`, `createSlot`, `createBooking` и т.д., а также модели запросов/ответов.

Фронтенд использует его только через адаптер `apps/frontend/src/lib/api.ts`:

- сохраняет прежние экспортируемые типы и функции, поэтому страницы и Server Actions менять не пришлось;
- создаёт клиент на каждый вызов с `endpoint: getApiUrl()` и `allowInsecureConnection: true`, чтобы runtime-переменная `NEXT_PUBLIC_API_URL` читалась в момент запроса;
- преобразует смоделированные ошибки (`ErrorResponse` для `400/404/409`) в `ApiError(code, message)`;
- неожиданные HTTP-ошибки (`RestError`) и сетевые сбои тоже превращает в `ApiError`, чтобы UI продолжал работать с тем же форматом ошибок;
- остаётся `server-only`: браузер API не вызывает, ADR 0003 не нарушен.

Для работы SDK добавлены runtime-зависимости фронтенда `@typespec/ts-http-runtime` и `uri-template`. Транспорт не кеширует HTTP-ответы, так что свежесть данных после записи сохраняется.

## Что делает генерация

Пользовательская команда одна:

```bash
npm run api:generate
```

Внутри — одна компиляция TypeSpec с двумя эмиттерами и пост-обработкой. Если считать стадии:

1. **Компиляция TypeSpec**: Node запускает `@typespec/compiler` на каталоге `api`, компилятор проверяет `api/main.tsp`.
2. **Эмиссия артефактов** в рамках этой компиляции:
   - `@typespec/openapi3` пишет `api/openapi.json`;
   - `@typespec/http-client-js` пишет SDK в `apps/frontend/src/generated/api-client`.
3. **Нормализация SDK** (`normalizeGeneratedSdk` в `scripts/api-generation.mjs`):
   - заменяет `?.split(";")[0].trim()` на `?.split(";")[0]?.trim()`, потому что в проекте включён строгий `noUncheckedIndexedAccess`;
   - убирает `.js` из относительных импортов сгенерированного SDK (`./apiClient.js` → `./apiClient`), иначе Next.js/Turbopack не находит `.ts`-файлы при сборке.

То есть шагов «OpenAPI → SDK» нет: оба артефакта рождаются из TypeSpec за один проход.

## Как проверяется актуальность

```bash
npm run api:check
```

Скрипт `scripts/api-check.mjs`:

1. Снимает снапшот всех файлов в `api/openapi.json` и `apps/frontend/src/generated/api-client` (путь → содержимое в байтах).
2. Заново запускает генерацию.
3. Снимает снапшот после генерации и сравнивает:
   - появился новый файл, которого не было, — ошибка;
   - файл не сгенерировался — ошибка;
   - содержимое отличается — ошибка.
4. Если всё совпало, печатает `Generated API artifacts are up to date`.

Это надёжнее, чем `git diff`: проверка ловит расхождения даже в файлах, которые по какой-то причине не попали в индекс, и не зависит от состояния Git.

`npm run check` теперь идёт в порядке:

```text
api:check → lint → typecheck → test
```

В CI (`.github/workflows/check.yml`) добавлен отдельный шаг `npm run api:check` перед `npm run check`. Фактически генерация в CI выполняется дважды (отдельным шагом и внутри `check`), зато в логах явно видно, что артефакты актуальны.

## Новый порядок работы разработчика

1. Меняешь API — сначала правишь `api/main.tsp`.
2. Запускаешь `npm run api:generate`.
3. Обновляешь реализацию маршрутов в `apps/backend/src/routes/*`, чтобы она соответствовала контракту.
4. Если изменились типы/методы — обновляешь адаптер `apps/frontend/src/lib/api.ts` (компоненты и actions работают через него).
5. Добавляешь/обновляешь тесты, включая контрактные.
6. Запускаешь `npm run check`.
7. Коммитишь исходники **вместе** со сгенерированными файлами.

Руками править `api/openapi.json` или что-либо в `apps/frontend/src/generated/api-client/**` нельзя: при следующей генерации изменения затрутся, а `api:check` и CI упадут. Сгенерированный каталог исключён из ESLint и Prettier, потому что эмиттер форматирует код по своим правилам, отличным от настроек репозитория.
