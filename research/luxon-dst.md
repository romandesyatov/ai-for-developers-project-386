# Поведение Luxon при DST-переходах в `America/New_York`

Исследование для issue #17. Только факты со ссылками; выбор политики обработки — отдельная задача.

Версия: Luxon **3.7.2** — и в [API-документации](https://moment.github.io/luxon/api-docs/index.html), и в локально установленном first-party пакете [luxon@3.7.2](https://www.npmjs.com/package/luxon/v/3.7.2). Проверено 2026-12-19.

## Источники и доступность

- [API-документация Luxon](https://moment.github.io/luxon/api-docs/index.html) доступна; ниже используются её якоря (#datetimefromiso, #datetimegetpossibleoffsets и др.). [api]
- Страница `https://moment.github.io/luxon/docs/manual/zones.html` из этого окружения **недоступна** (fetch вернул ошибку); использован её официальный исходный Markdown [docs/zones.md](https://github.com/moment/luxon/blob/master/docs/zones.md) в репозитории `moment/luxon`. [zones]
- Другие официальные руководства: [docs/validity.md](https://github.com/moment/luxon/blob/master/docs/validity.md), [docs/parsing.md](https://github.com/moment/luxon/blob/master/docs/parsing.md). [validity] [parsing]
- Первичный исходник: [src/datetime.js](https://github.com/moment/luxon/blob/master/src/datetime.js) (функции `fixOffset`, `parseDataToDateTime`, `DateTime.fromObject`, `DateTime.fromISO`, `getPossibleOffsets`). [src]
- Официальные тесты: [test/datetime/dst.test.js](https://github.com/moment/luxon/blob/master/test/datetime/dst.test.js). [dst-test]
- Эмпирическая проверка: локально установленный пакет `luxon@3.7.2`; воспроизводимый скрипт и его вывод — в приложении ниже. [local]

## 1. Что делает `DateTime.fromISO(..., { zone })`

- `opts.zone` используется, только если строка сама не задаёт смещение, и одновременно задаёт зону результата (время пересчитывается в эту зону). `opts.setZone` (по умолчанию `false`) позволяет оставить зону/смещение из строки вместо заданной `zone`. [api-fromiso]
- Если строка содержит смещение (например `-04:00`), момент времени определяется этим смещением, а затем результат переводится в запрошенную зону; без `setZone` зона из строки заменяется заданной. [zones-strings] [api-fromiso]
- С строками, где задано только смещение (без IANA-имени), при `setZone: true` получается **fixed-offset** зона (`UTC-4`, `UTC-5`), а не `America/New_York`. [zones-setzone] [api-fromiso]
- В исходнике `fromISO` делегирует в `parseDataToDateTime`, которая вызывает `DateTime.fromObject` с зоной `parsedZone || opts.zone` и затем делает `setZone(zone)`, если `setZone` не включён. [src]
- Парсинг строки без смещения как локального времени подтверждён и в руководстве по парсингу. [parsing]

## 2. Несуществующее локальное время (весенний переход)

- В `America/New_York` 2017-03-12 после `01:59:59.999` сразу наступает `03:00:00.000`; интервал `02:00:00.000`–`02:59:59.999` не существует. Аналогично 2025-03-09 (проверено локально). [zones-gap] [local]
- Такое время **не считается invalid**: оно сдвигается вперёд на величину дыры (обычно 1 час). Пример из документации: `DateTime.local(2017, 3, 12, 2, 30).toString()` → `2017-03-12T03:30:00.000-04:00`. [zones-gap]
- Для `fromISO`: `DateTime.fromISO("2025-03-09T02:30:00", { zone: "America/New_York" })` даёт `2025-03-09T03:30:00.000-04:00`, `isValid === true`, `invalidReason === null`, `offset === -240`, `isInDST === true`. [local] [api-isvalid] [api-offset] [api-isindst]
- Механизм в исходнике: `fixOffset` обнаруживает, что после корректировки смещение не совпало, и возвращает время со сдвигом на дыру и внутренним флагом `wasHole = true`. [src]
- Официальный тест фиксирует `wasHole === true` даже для `DateTime.fromISO("2017-03-12T02:00:00")`; флаг `wasHole` присутствует в исходнике/тестах, но отсутствует в публичном API-доке. [dst-test] [api]
- `getPossibleOffsets()` для нормализованного `03:30` возвращает один элемент — [`2025-03-09T03:30:00.000-04:00`], то есть после сдвига неоднозначности нет. [api-getpossibleoffsets] [local]
- Явное смещение в строке задаёт момент, который затем переводится в зону: `02:30-05:00` → `03:30-04:00` в `America/New_York` (07:30Z), а `02:30-04:00` → `01:30-05:00` (06:30Z). Оба результата `isValid === true`. [zones-strings] [api-fromiso] [local]

## 3. Неоднозначное локальное время (осенний переход)

- В `America/New_York` 2017-11-05 после `01:59:59.999` время снова становится `01:00:00.000`; `01:30` встречается дважды и соответствует двум разным моментам. [zones-ambiguous]
- Документация прямо называет поведение **undefined**: Luxon не обещает, какой из двух моментов будет выбран, и не распознаёт неоднозначность при создании (не проверяет соседние времена). [zones-ambiguous]
- `DateTime.fromISO("2025-11-02T01:30:00", { zone: "America/New_York" })` даёт валидный результат (`isValid === true`, `invalidReason === null`), но выбор смещения зависит от текущего смещения пояса: при `Settings.now()` в январе (EST) получено `2025-11-02T01:30:00.000-05:00`, в июле (EDT) — `2025-11-02T01:30:00.000-04:00`. [local] [api-isvalid]
- Это согласуется с исходником: при отсутствии `specificOffset` `fromObject` берёт `offsetProvis = zone.offset(tsNow)` (текущий момент); официальный тест называет это «Ambiguous dates pick the one with the current offset» для `fromObject` и описывает кэшированное смещение для `local`. [src] [dst-test]
- `getPossibleOffsets()` возвращает **оба** варианта: `2025-11-02T01:30:00.000-04:00` и `2025-11-02T01:30:00.000-05:00`. [api-getpossibleoffsets] [src] [local]
- По исходнику метод возвращает `[this]`, если DateTime невалиден, зона fixed-offset или соседние смещения одинаковы; иначе он строит два DateTime с одним локальным временем и разными офсетами. [src]
- Явное смещение в строке однозначно задаёт момент и снимает неоднозначность: `01:30-04:00` → `2025-11-02T01:30:00.000-04:00` (EDT), `01:30-05:00` → `2025-11-02T01:30:00.000-05:00` (EST), оба в зоне `America/New_York` и оба валидны. [api-fromiso] [zones-strings] [local]
- С `setZone: true` строка `01:30-05:00` даёт зону `UTC-5` (fixed-offset) вместо `America/New_York`; `getPossibleOffsets()` тогда возвращает один элемент, так как зона fixed. [zones-setzone] [src] [local]
- ISO-строка с несуществующей зоной (`America/Bogus`) даёт `isValid === false` и `invalidReason === "unsupported zone"` — это отличается от DST-дыр и неоднозначностей. [validity] [zones-iana] [local]

## 4. Доступные механизмы различения/нормализации (без рекомендации)

| Механизм | Что даёт | Ограничение | Источник |
| --- | --- | --- | --- |
| `isValid`, `invalidReason`, `invalidExplanation` | Ошибки валидности: выход значения за диапазон, неподдерживаемая зона, противоречивые поля; причину можно получить кодом и текстом | DST-дыра и неоднозначность **не** делают DateTime невалидным | [validity], [api-isvalid], [api-invalidreason], [local] |
| `getPossibleOffsets()` | Массив DateTimes с тем же локальным временем, но разными офсетами; для неоднозначного времени — оба варианта | Возвращает `[this]` для невалидного DateTime, fixed-offset зоны и однозначного времени; не сообщает о «дыре» | [api-getpossibleoffsets], [src], [local] |
| Явное смещение в ISO-строке (`-04:00` / `-05:00`) | Фиксирует момент на оси времени; при `zone` результат переводится в эту зону | Не гарантирует, что локальное время останется исходным (дыра 02:30 → 03:30 или 01:30) | [api-fromiso], [zones-strings], [src], [local] |
| `setZone: true` | Сохраняет зону/смещение из строки; при только смещении зона становится fixed-offset | Теряется IANA-контекст (`America/New_York`) | [zones-setzone], [api-fromiso], [local] |
| `offset`, `offsetNameShort`, `zoneName`, `isInDST` | Позволяют увидеть, какое смещение/имя/признак DST реально выбраны | Не сами по себе не сообщают, было ли время неоднозначным | [api-offset], [api-isindst], [zones-accessors], [local] |
| `wasHole` (внутренний флаг из исходника/тестов) | Помечает время, попавшее в DST-дыру | Нет в публичной API-документации | [src], [dst-test] |

## Приложение: локальный прогон

Пакет установлен через `npm install luxon@3.7.2`; скрипт на `require("luxon")` выводил `toISO()`, `isValid`, `invalidReason`, `offset`, `getPossibleOffsets().map(d => d.toISO())`, `wasHole`, а для неоднозначного времени также переключал `Settings.now()` между январем и июлем с `Settings.resetCaches()`. [local]

| Вход (`zone: America/New_York`) | `toISO()` | `isValid` | offset, мин | `getPossibleOffsets()` |
| --- | --- | --- | --- | --- |
| `2025-03-09T02:30:00` | `2025-03-09T03:30:00.000-04:00` | true | -240 | [`2025-03-09T03:30:00.000-04:00`] |
| `2025-03-09T02:30:00-05:00` | `2025-03-09T03:30:00.000-04:00` | true | -240 | [`2025-03-09T03:30:00.000-04:00`] |
| `2025-03-09T02:30:00-04:00` | `2025-03-09T01:30:00.000-05:00` | true | -300 | [`2025-03-09T01:30:00.000-05:00`] |
| `2025-11-02T01:30:00` | `-05:00` при now=январь; `-04:00` при now=июль | true | -300 / -240 | [`...-04:00`, `...-05:00`] |
| `2025-11-02T01:30:00-04:00` | `2025-11-02T01:30:00.000-04:00` | true | -240 | [`...-04:00`, `...-05:00`] |
| `2025-11-02T01:30:00-05:00` | `2025-11-02T01:30:00.000-05:00` | true | -300 | [`...-04:00`, `...-05:00`] |
| `2025-11-02T01:30:00-05:00`, `setZone:true` | `2025-11-02T01:30:00.000-05:00`, зона `UTC-5` | true | -300 | [`...-05:00`] |
| `2025-11-02T01:30:00`, `zone:"America/Bogus"` | `null` | false (`unsupported zone`) | — | — |

[api]: https://moment.github.io/luxon/api-docs/index.html
[api-fromiso]: https://moment.github.io/luxon/api-docs/index.html#datetimefromiso
[api-isvalid]: https://moment.github.io/luxon/api-docs/index.html#datetimeisvalid
[api-invalidreason]: https://moment.github.io/luxon/api-docs/index.html#datetimeinvalidreason
[api-getpossibleoffsets]: https://moment.github.io/luxon/api-docs/index.html#datetimegetpossibleoffsets
[api-isindst]: https://moment.github.io/luxon/api-docs/index.html#datetimeisindst
[api-offset]: https://moment.github.io/luxon/api-docs/index.html#datetimeoffset
[zones]: https://github.com/moment/luxon/blob/master/docs/zones.md
[zones-gap]: https://github.com/moment/luxon/blob/master/docs/zones.md#invalid-times
[zones-ambiguous]: https://github.com/moment/luxon/blob/master/docs/zones.md#ambiguous-times
[zones-strings]: https://github.com/moment/luxon/blob/master/docs/zones.md#strings-that-specify-an-offset
[zones-setzone]: https://github.com/moment/luxon/blob/master/docs/zones.md#setzone
[zones-iana]: https://github.com/moment/luxon/blob/master/docs/zones.md#iana-support
[zones-accessors]: https://github.com/moment/luxon/blob/master/docs/zones.md#accessors
[validity]: https://github.com/moment/luxon/blob/master/docs/validity.md
[parsing]: https://github.com/moment/luxon/blob/master/docs/parsing.md
[src]: https://github.com/moment/luxon/blob/master/src/datetime.js
[dst-test]: https://github.com/moment/luxon/blob/master/test/datetime/dst.test.js
[local]: https://www.npmjs.com/package/luxon/v/3.7.2
