# Railway MCP

Короткая инструкция по подключению ИИ-агента к Railway через официальный Remote MCP. Подключение опционально: шаблоны в репозитории ничего не запускают и не содержат ключей.
После успешного подключения, можно выполнять команды деплоя прямо из агента. 
Используй команду get-service-config для получения публичного url для доступа
к развернутому сервису.

- Сервер: `https://mcp.railway.com`
- Транспорт: MCP over HTTP (Streamable HTTP)
- Авторизация: OAuth через браузер и аккаунт Railway
- Локальная установка Railway CLI и файлы с токенами не нужны

Не используйте устаревший пакет `@railway/mcp-server` и запуск через `npx`. Ответ `401` у `https://mcp.railway.com` без авторизации — ожидаемое поведение, а не признак недоступности.

## OpenCode V2

Скопируйте шаблон `opencode.example.jsonc` в `opencode.jsonc` (файл добавлен в `.gitignore`) или добавьте сервер командой:

```bash
opencode mcp add railway --url https://mcp.railway.com
```

Проверьте состояние:

```bash
opencode mcp list
```

Если сервер ждёт авторизации, откройте OpenCode, выполните `/mcps` (в более новых версиях OpenCode команда может называться `/mcp`), выберите `railway` и войдите через браузер. Конфигурация применяется без перезапуска. Шаблон:

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "servers": {
      "railway": {
        "type": "remote",
        "url": "https://mcp.railway.com",
      },
    },
  },
}
```

## Claude Code

Скопируйте `.mcp.json.example` в `.mcp.json` (файл добавлен в `.gitignore`) или выполните:

```bash
claude mcp add railway --transport http https://mcp.railway.com
```

При первом запуске Claude Code попросит подтвердить проектную MCP-конфигурацию. Проверить подключение можно командой `claude mcp list` или командой `/mcp` в сессии.

## Cursor

Создайте `.cursor/mcp.json` (файл добавлен в `.gitignore`):

```json
{
  "mcpServers": {
    "railway": {
      "url": "https://mcp.railway.com"
    }
  }
}
```

## Безопасность

- В шаблонах только URL сервера: без API-ключей, `RAILWAY_TOKEN`, заголовков и переменных окружения с секретами. OAuth-токены клиент хранит вне репозитория.
- Не коммитьте локальные `opencode.json(c)`, `.mcp.json` и `.cursor/mcp.json`: они перечислены в `.gitignore` на случай, если вы добавите туда свои параметры или секреты.
- MCP даёт агенту доступ к аккаунту и проектам Railway, включая сервисы и деплои. Подключайте сервер только когда он нужен, а разрушительные действия (удаление сервиса, изменение переменных, откат или перезапуск деплоя) подтверждайте вручную.
- Чтобы отключить доступ, выйдите из сервера в клиенте (`/mcps` или `opencode mcp logout railway`, для Claude Code — `claude mcp logout railway`) и при необходимости отзовите OAuth-доступ в настройках аккаунта Railway.

Официальная документация: [Railway Remote MCP Server](https://railway.com/mcp) и [MCP servers в OpenCode](https://opencode.ai/docs/mcp-servers).
