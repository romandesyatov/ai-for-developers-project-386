# Календарь звонков

[![hexlet-check](https://github.com/romandesyatov/ai-for-developers-project-386/actions/workflows/hexlet-check.yml/badge.svg)](https://github.com/romandesyatov/ai-for-developers-project-386/actions)
[![check](https://github.com/romandesyatov/ai-for-developers-project-386/actions/workflows/check.yml/badge.svg)](https://github.com/romandesyatov/ai-for-developers-project-386/actions)

Разработайте совместно с ИИ сервис для бронирования календаря

Учебный проект Хекслета: https://ru.hexlet.io/programs/ai-for-developers
Как это должно работать: https://files.hexlet.app/a/2ipc5m

## Требования (кратко)

**Назначение.** Бронирование звонков по календарю: владелец вручную создаёт слоты, гость записывается на свободный слот, указав имя.

### Роли

- **Владелец** — управляет типами встреч и слотами, видит все записи.
- **Гость** — выбирает тип встречи и записывается.
- Регистрации и авторизации нет — роли разделены только навигацией (ссылки на всех страницах; стартовая страница → управление / запись).

### Короткие сценарии

**Владелец**

1. Создаёт тип встречи (название + длительность); редактирования нет — только удаление и создание нового.
2. Создаёт слот: тип + дата + время (только в рабочих часах, в пределах 14 дней, не в прошлом).
3. Выбирает день → видит слоты дня: занятые — цветом с именем гостя, прошедшие — серым, текущий — выделен.
4. Удаляет только свободные слоты; занятые удалять нельзя, отменять записи гостей нельзя.

**Гость**

1. Выбирает тип встречи → календарь на 14 дней → день → список свободных слотов.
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
apps/backend    API на Node.js + TypeScript + Fastify + SQLite (node:sqlite)
apps/frontend   интерфейс на Next.js (App Router) + TypeScript
```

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
- Адрес API для фронтенда переопределяется переменной `NEXT_PUBLIC_API_URL` (по умолчанию `http://localhost:3001`)
- Порт бекенда — `PORT` (по умолчанию `3001`), файл SQLite — `DATABASE_PATH` (по умолчанию `data/calendar.sqlite`)
- Часовой пояс владельца — `OWNER_TIMEZONE` (по умолчанию `America/New_York`), рабочие часы — `WORKING_HOURS_START` и `WORKING_HOURS_END` (по умолчанию `09:00` и `18:00`)

Отдельный запуск: `npm run dev --workspace=apps/backend` и `npm run dev --workspace=apps/frontend`.

### Производственный запуск без Docker

```bash
npm run build
npm start
```

`npm start` запускает собранные бекенд (`dist/index.js`) и фронтенд (`next start`) одним процессом-супервизором и корректно останавливает оба при завершении.

### Docker

Один multi-stage образ Node.js 26 (`node:26.12.1-slim`, как в `.nvmrc`) собирает бекенд и фронтенд и запускает оба процесса: Next.js на порту `3000` и API на порту `3001`.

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

#### Адрес API (`NEXT_PUBLIC_API_URL`)

Next.js встраивает переменные `NEXT_PUBLIC_*` в клиентский бандл во время сборки, поэтому адрес API можно задать двумя способами:

- **На этапе сборки** — `--build-arg` попадёт в бандл как значение по умолчанию:

  ```bash
  docker build --build-arg NEXT_PUBLIC_API_URL=https://api.example.com -t call-calendar .
  ```

- **На этапе запуска** — сервер при каждом запросе читает `NEXT_PUBLIC_API_URL` из окружения контейнера и передаёт его браузеру через встроенный конфиг-скрипт. Это значение имеет приоритет над собранным в бандл и не требует пересборки образа:

  ```bash
  docker run --rm \
    -p 3000:3000 -p 3001:3001 \
    -e NEXT_PUBLIC_API_URL=https://api.example.com \
    -v call-calendar-data:/app/data \
    call-calendar
  ```

Если переменная не задана ни при сборке, ни при запуске, используется локальный адрес по умолчанию `http://localhost:3001` (подходит при публикации порта `3001` на локальной машине).

## Проверки

```bash
npm run lint       # ESLint + Prettier во всех пакетах
npm run typecheck  # TypeScript во всех пакетах
npm test           # Vitest во всех пакетах
npm run check      # все проверки одной командой
```

`npm run check` — единая команда: она выполняется локально и в GitHub Actions (`.github/workflows/check.yml`) на каждый push. Workflow `hexlet-check.yml` используется Хекслетом и не изменяется.

---

<details>
<summary>Автоматические тесты Хекслета</summary>

Тесты запускаются на каждый коммит. За запуск отвечает файл `.github/workflows/hexlet-check.yml` — не удаляйте и не переименовывайте ни его, ни репозиторий.

</details>

## О Хекслете

[Хекслет](https://ru.hexlet.io/) — школа программирования: авторские программы обучения с практикой, поддержкой наставников и реальными проектами, которые остаются в резюме. Этот репозиторий — один из таких проектов.
