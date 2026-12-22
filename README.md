# Календарь звонков

[![hexlet-check](https://github.com/romandesyatov/ai-for-developers-project-386/actions/workflows/hexlet-check.yml/badge.svg)](https://github.com/romandesyatov/ai-for-developers-project-386/actions)
[![check](https://github.com/romandesyatov/ai-for-developers-project-386/actions/workflows/check.yml/badge.svg)](https://github.com/romandesyatov/ai-for-developers-project-386/actions)

Разработайте совместно с ИИ сервис для бронирования календаря

Учебный проект Хекслета: https://ru.hexlet.io/programs/ai-for-developers
Как это должно работать: https://files.hexlet.app/a/2ipc5m

## Демо

Публичный развернутый инстанс на Railway: https://ai-for-developers-project-386-production-d12f9de9.up.railway.app/,
либо разверни собственный инстанс используя railway и репозиторий проекта https://github.com/romandesyatov/ai-for-developers-project-386 

Смотри детали в docs/RAILWAY_MCP.md

> Деплой на Railway выполняется вручную через телефон с VPN: сервисы Railway недоступны напрямую.

## Требования (кратко)

**Назначение.** Бронирование звонков по календарю: владелец вручную создаёт слоты, гость записывается на свободный слот, указав имя.

### Роли

- **Владелец** — управляет типами встреч и слотами, видит все записи.
- **Гость** — выбирает тип встречи и записывается.
- Регистрации и авторизации нет — роли разделены только навигацией (ссылки на всех страницах; стартовая страница → управление / запись).

### Короткие сценарии

**Владелец**

1. Создаёт тип встречи (название, описание (необязательно) + длительность); редактирования нет — только удаление и создание нового.
2. Создаёт слот: тип + дата + время (только в рабочих часах, в пределах 14 дней, не в прошлом).
3. Выбирает день → видит слоты дня: занятые — цветом с именем гостя, прошедшие — серым, текущий — выделен.
4. Удаляет только свободные слоты; занятые удалять нельзя, отменять записи гостей нельзя.

**Гость**

1. Выбирает тип встречи (видит его описание) → календарь на 14 дней → день → список свободных слотов.
2. Выбирает слот → вводит имя → подтверждает → слот исчезает из доступных.
3. Подтверждение только на экране — личный кабинет и ссылки на запись не нужны.

### Основные ограничения

- **Время:** пояс владельца и рабочие часы задаются конфигурацией; по умолчанию US/Eastern, 9:00–18:00 (последний слот заканчивается в 18:00). Гость видит время слотов в своём поясе (из браузера). Длительность слота определяется его типом встречи.
- **Горизонт:** 14 дней вперёд; создание слота — только в будущем и внутри рабочих часов.
- **Стек:** TypeScript, Next.js/Node, SQLite, Docker-образ и запуск в контейнере.
- **Вне MVP:** уведомления и email, внешние интеграции и календари, оплата, регистрация и авторизация.
- **Отложено:** отмена и перенос записи гостем, повторяющиеся правила доступности, несколько владельцев с отдельными календарями, миграции базы данных.

## Структура проекта

```
api             TypeSpec-описание API и сгенерированный OpenAPI (api/openapi.json)
apps/backend    API на Node.js + TypeScript + Fastify + SQLite (node:sqlite)
apps/frontend   интерфейс на Next.js (App Router) + TypeScript и сгенерированный SDK
```

Контракт API описывается в `api/main.tsp`. Команда `npm run api:generate` пересобирает `api/openapi.json` и TypeScript SDK в `apps/frontend/src/generated/api-client`; `npm run api:check` проверяет, что закоммиченные артефакты актуальны (это также выполняется в CI).

Подробнее о TypeSpec, OpenAPI, генерации SDK и проверке актуальности — в [docs/SDK.md](docs/SDK.md).

Сервис реализует MVP: владелец создаёт типы встреч и слоты, видит записи и удаляет свободные слоты; гость выбирает доступный тип встречи, день и свободный слот, указывает имя и записывается. API отдаёт `GET /api/health` для проверки состояния.

## Установка

Версии зафиксированы: Node.js 26.12.1 (`.nvmrc`), npm 11.20.0 (`packageManager`), точные версии зависимостей в `package.json` и `package-lock.json`.

```bash
git clone https://github.com/romandesyatov/ai-for-developers-project-386.git
cd ai-for-developers-project-386
npm install --global npm@11.20.0
npm ci
```

## Использование

```bash
npm run dev
```

- Фронтенд: http://localhost:3000
- Бекенд: http://localhost:3001/api/health
- Адрес API для фронтенда переопределяется переменной `NEXT_PUBLIC_API_URL` (по умолчанию `http://localhost:3001`); её читает сервер Next.js (см. раздел ниже)
- Порт бекенда при отдельном запуске — `PORT` (по умолчанию `3001`), файл SQLite — `DATABASE_PATH` (по умолчанию `data/calendar.sqlite`)
- Часовой пояс владельца — `OWNER_TIMEZONE` (по умолчанию `America/New_York`), рабочие часы — `WORKING_HOURS_START` и `WORKING_HOURS_END` (по умолчанию `09:00` и `18:00`). `OWNER_TIMEZONE` читают оба сервиса: API считает календарные дни и горизонт, а сервер фронтенда — горизонт для гостя и отображение времени владельца

Отдельный запуск: `npm run dev --workspace=apps/backend` и `npm run dev --workspace=apps/frontend`.

### Производственный запуск без Docker

```bash
npm run build
npm start
```

`npm start` запускает собранные бекенд (`dist/index.js`) и фронтенд (`next start`) одним процессом-супервизором и корректно останавливает оба при завершении. Внешний порт фронтенда — `PORT` (по умолчанию `3000`), внутренний порт API — `API_PORT` (по умолчанию `3001`); фронтенду автоматически передаётся `NEXT_PUBLIC_API_URL=http://localhost:<API_PORT>`, если эта переменная не задана явно. Если `PORT` и `API_PORT` совпадают, `start.mjs` завершается с ошибкой до запуска процессов.

### Docker

Один multi-stage образ Node.js 26 (`node:26.12.1-slim`, как в `.nvmrc`) собирает бекенд и фронтенд и запускает оба процесса: Next.js на внешнем порту `PORT` (по умолчанию `3000`) и API на внутреннем порту `API_PORT` (по умолчанию `3001`). Хостинги, которые сами задают `PORT`, могут на него ориентироваться: API при этом остаётся на `API_PORT`.

```bash
docker build -t call-calendar .
docker run --rm \
  -p 3000:3000 -p 3001:3001 \
  -v call-calendar-data:/app/data \
  call-calendar
```

После запуска доступны:
- главная страница: http://localhost:3000
- health-check API: http://localhost:3001/api/health
- запись гостя: http://localhost:3000/book

SQLite-база хранится в `/app/data/calendar.sqlite` (`DATABASE_PATH` внутри образа), поэтому каталог `/app/data` вынесен в volume `call-calendar-data`. Конфигурация расписания (`OWNER_TIMEZONE`, `WORKING_HOURS_START`, `WORKING_HOURS_END`) передаётся через `-e` при запуске контейнера; по умолчанию используются `America/New_York` и `09:00–18:00`.

#### Данные на публичном стенде (Railway)

Судьба SQLite-базы зависит от окружения:

- **Локально (`npm run dev`)** — файл `data/calendar.sqlite` лежит на диске и сохраняется между запусками.
- **Локальный Docker** — каталог `/app/data` вынесен в volume `call-calendar-data`, поэтому данные переживают перезапуск и пересоздание контейнера, пока сам volume не удалён.
- **Публичный стенд на Railway** — в `railway.toml` volume не описан, а контейнерная файловая система эфемерна. Без подключённого Railway volume база `/app/data/calendar.sqlite` пропадает при перезапуске сервиса и при новом деплое: контейнер создаётся заново с пустым `/app/data`, и все типы встреч, слоты и записи гостей исчезают.

Если данные на Railway нужно сохранять, подключите к сервису volume с точкой монтирования `/app/data`:

```bash
railway volume add --mount-path /app/data
```

С подключённым volume база переживает рестарты и редеплои.

#### Адрес API (`NEXT_PUBLIC_API_URL`)

Все чтения данных на фронтенде выполняют серверные компоненты, а изменения — Server Actions; и те и другие ходят в API напрямую с сервера Next.js через общий server-only хелпер (`cache: 'no-store'`). Браузер к API не обращается, поэтому адрес `NEXT_PUBLIC_API_URL` читается только на сервере. Его можно задать двумя способами:

- **На этапе сборки** — `--build-arg` фиксирует значение по умолчанию в серверной сборке Next.js:

  ```bash
  docker build --build-arg NEXT_PUBLIC_API_URL=https://api.example.com -t call-calendar .
  ```

- **На этапе запуска** — сервер Next.js при каждом запросе читает `NEXT_PUBLIC_API_URL` из окружения контейнера; это значение имеет приоритет над собранным в бандл и не требует пересборки образа:

  ```bash
  docker run --rm \
    -p 3000:3000 -p 3001:3001 \
    -e NEXT_PUBLIC_API_URL=https://api.example.com \
    -v call-calendar-data:/app/data \
    call-calendar
  ```

Если переменная не задана ни при сборке, ни при запуске, используется локальный адрес по умолчанию `http://localhost:3001` (подходит при публикации порта `3001` на локальной машине). В локальной разработке и при `npm start` сервер Next.js также читает `NEXT_PUBLIC_API_URL` из окружения процесса.

### MCP Railway (опционально)

Для подключения ИИ-агента к Railway есть безопасные шаблоны без ключей: `opencode.example.jsonc` (OpenCode V2) и `.mcp.json.example` (Claude Code). Оба используют официальный Remote MCP `https://mcp.railway.com` с OAuth-авторизацией через браузер; секреты хранятся в клиенте вне репозитория. Короткая инструкция, вариант для Cursor и правила безопасности — в [docs/RAILWAY_MCP.md](docs/RAILWAY_MCP.md).

## Проверки

```bash
npm run api:generate  # TypeSpec -> OpenAPI + TypeScript SDK
npm run api:check     # проверить актуальность сгенерированных артефактов
npm run lint          # ESLint + Prettier во всех пакетах
npm run typecheck     # TypeScript во всех пакетах
npm test              # Vitest во всех пакетах
npm run test:e2e      # сборка + браузерный E2E-тест бронирования (Playwright + Chromium)
npm run check         # все проверки одной командой
```

`npm run check` — единая команда: она выполняется локально и в GitHub Actions (`.github/workflows/check.yml`) на каждый push. Workflow `hexlet-check.yml` используется Хекслетом и не изменяется.

Браузерный E2E-тест (`apps/frontend/e2e/booking.spec.ts`) поднимает собранные Next.js и Fastify с отдельной временной SQLite-базой (`DATABASE_PATH`), проходит путь гостя от выбора типа и времени до подтверждения и проверяет, что запись и занятый слот появились на `/admin`. Перед первым локальным запуском установите браузер: `npm exec --workspace=apps/frontend playwright -- install chromium` (в CI это делает `check.yml`). Тест использует порты `3100` (фронтенд) и `3101` (API), их можно переопределить через `E2E_FRONTEND_PORT` и `E2E_API_PORT`.

## Релизы

Релизы автоматизированы через [release-please](https://github.com/googleapis/release-please) (`.github/workflows/release-please.yml`, конфигурация — `release-please-config.json` и `.release-please-manifest.json`). Версия определяется по [Conventional Commits](https://www.conventionalcommits.org/):

- `fix:` — patch-версия;
- `feat:` — minor-версия;
- `feat!:` / `fix!:` или `BREAKING CHANGE:` — major-версия.

После push в `main` release-please обновляет Release PR с изменениями в `CHANGELOG.md`, версией в корневом `package.json` и `package-lock.json`. Мерж Release PR создаёт тег `vX.Y.Z` и GitHub Release. Коммиты `docs:`, `chore:`, `refactor:`, `test:`, `ci:` в CHANGELOG не попадают и сами по себе релиз не запускают.

Для запуска `check.yml` на Release PR и тегах добавьте секрет `RELEASE_PLEASE_TOKEN` (fine-grained PAT с правами `contents`, `issues`, `pull-requests` — write): если он задан, workflow использует его вместо `GITHUB_TOKEN`. В настройках репозитория (Settings → Actions → General) также должно быть включено «Allow GitHub Actions to create and approve pull requests».

---

<details>
<summary>Автоматические тесты Хекслета</summary>

Тесты запускаются на каждый коммит. За запуск отвечает файл `.github/workflows/hexlet-check.yml` — не удаляйте и не переименовывайте ни его, ни репозиторий.

</details>

## О Хекслете

[Хекслет](https://ru.hexlet.io/) — школа программирования: авторские программы обучения с практикой, поддержкой наставников и реальными проектами, которые остаются в резюме. Этот репозиторий — один из таких проектов.
