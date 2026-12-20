# Трекер задач: GitHub

Issue и spec этого репозитория хранятся в GitHub Issues репозитория `romandesyatov/ai-for-developers-project-386`. Для всех операций используется GitHub MCP (инструменты `github.*`), не `gh`.

## Соглашения

- **Создать issue**: `github.issue_write({ method: "create", owner, repo, title, body, labels? })`. Для подзадачи добавьте `parent_issue_number`.
- **Прочитать issue**: `github.issue_read({ method: "get", issue_number, owner, repo })`; комментарии — `method: "get_comments"`, метки — `method: "get_labels"`, родитель — `method: "get_parent"`, дочерние — `method: "get_sub_issues"`.
- **Список issue**: `github.list_issues({ state: "OPEN", labels?, fields?, owner, repo })`, постранично через `pageInfo.endCursor` → `after`.
- **Поиск issue**: `github.search_issues({ owner, repo, query })` (семантический запрос или квалификаторы GitHub).
- **Подзадачи**: при создании передайте `parent_issue_number`, либо позже `github.sub_issue_write({ method: "add", issue_number: <родитель>, sub_issue_id: <database id дочерней задачи> })`.
- **Блокировки**: нативные зависимости GitHub в этом наборе MCP недоступны. Пишите `Blocked by: #<n>, #<n>` в начале тела дочерней задачи; задача свободна, когда все блокирующие закрыты. Проверяйте блокирующие, читая указанные issue.
- **Комментарий**: `github.add_issue_comment({ issue_number, body, owner, repo })`.
- **Добавить/убрать метки**: `github.issue_write({ method: "update", issue_number, labels: [...] })` — передавайте полный желаемый набор (сначала прочитайте текущие метки через `issue_read` `get_labels`, т.к. обновление может заменить их).
- **Закрыть**: сначала объяснение через `github.add_issue_comment`, затем `github.issue_write({ method: "update", issue_number, state: "closed", state_reason: "completed" | "not_planned" | "duplicate" })`.
- **Посмотреть метки**: `github.ui_get({ method: "labels", owner, repo })`; одну метку — `github.get_label({ name, owner, repo })`.

Владелец и репозиторий берутся из `git remote -v` и подтверждаются через `github.get_me`: репозиторий принадлежит `romandesyatov`. Создавайте issue только в репозитории пользователя; никогда в `mattpocock/skills`.

## Вызовы GitHub MCP через `execute`

- В этом документе вызовы сокращены как `github.*`; внутри `execute` они доступны только как `tools.github.<tool>(...)`. Перед первым вызовом проверяйте точное имя и сигнатуру через `search({ namespace: "github", query: "<что нужно>" })` — не угадывайте имена.
- Инструментов `github.get_issue` / `github.update_issue` нет (ошибка `Unknown tool 'github.get_issue'`): для issue используйте `github.issue_read` и `github.issue_write`.
- `github.issue_write` **всегда** требует `method`: `"create"` для создания и `"update"` для любого изменения существующей issue — закрытия, `assignees`, `labels`, `body`, `state`. Без `method` вызов падает с `Invalid arguments for tool "github_issue_write": - method: Missing key`, даже если остальные поля верны. Закрытие:
  `github.issue_write({ method: "update", owner, repo, issue_number, state: "closed", state_reason: "completed" })`.
- `github.issue_read` тоже требует `method`: `"get"`, `"get_comments"`, `"get_sub_issues"`, `"get_labels"`, `"get_parent"`. Форма ответа зависит от метода: `res.issue`, `res.comments`, `res.sub_issues`, `res.labels`.
- В `execute` нет отката уже выполненных вызовов: если скрипт упал на середине, предыдущие вызовы уже применились (например, комментарий опубликован, а закрытие не прошло). При повторе сначала прочитайте состояние через `github.issue_read`, не дублируйте комментарии/issue и повторяйте только недостающее действие.

## PR как источник запросов

**PR как источник запросов: нет.** _(Меняйте на `yes`, если репозиторий считает внешние PR запросами фич; `/triage` читает этот флаг.)_

При `yes` используйте `github.list_pull_requests`, `github.pull_request_read`, `github.search_pull_requests`, `github.add_issue_comment` и `github.issue_write` (метки/состояние). GitHub использует общее пространство номеров для issue и PR: по голому `#42` сначала проверяйте `github.pull_request_read`, затем `github.issue_read`.

## Когда скилл говорит «опубликовать в трекере»

Создайте GitHub issue через `github.issue_write`.

## Когда скилл говорит «прочитать тикет»

Прочитайте его через `github.issue_read`, как указано выше.

## Операции wayfinding

Используются `/wayfinder`. **Карта** — одна issue с дочерними issue-тикетами.

- **Карта**: issue с меткой `wayfinder:map`, содержащая Notes / Decisions-so-far / Fog. Создавайте через `github.issue_write({ method: "create", labels: ["wayfinder:map"], ... })`.
- **Дочерний тикет**: issue, созданная с `parent_issue_number: <карта>`; метки `wayfinder:<type>` (`research`/`prototype`/`grilling`/`task`). После взятия в работу назначьте через `github.issue_write({ method: "update", assignees: ["<login>"] })`.
- **Блокировки**: см. «Блокировки» в Соглашениях.
- **Граница работ**: `github.issue_read({ method: "get_sub_issues", issue_number: <карта> })` — возьмите первую открытую неназначенную дочернюю задачу без открытых блокирующих в строке `Blocked by:`.
- **Взятие в работу**: `github.issue_write({ method: "update", issue_number, assignees: ["romandesyatov"] })` — первая запись в сессии.
- **Завершение**: ответ комментарием через `github.add_issue_comment`, закрытие через `github.issue_write`, затем ссылка на результат под заголовком карты `## Decisions so far`.
