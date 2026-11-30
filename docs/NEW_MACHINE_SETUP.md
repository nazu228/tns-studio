# Инструкция: продолжение разработки TNS Energy Studio на новом компьютере

**Дата:** 2026-11-30 · **Ветка работы:** `redesign-shell` (уже на GitHub, синхронизирована с локальной)

Проект — десктоп-приложение расчёта начислений ТНС (Tauri 2 + React 19 + Rust). Идёт редизайн UI-оболочки «Прозрачный процессор». **Перед любыми изменениями прочитай `docs/REDESIGN_HANDOFF.md`** — там концепция, пожелания владельца дословно, архитектура и все грабли. Историю решений проекта — в `DECISIONS.md`.

---

## 1. Необходимое ПО

| Инструмент | Версия на эталонной машине | Зачем |
|---|---|---|
| Windows | 10 Pro 22H2 (19045) / 11 | acrylic-прозрачность требует Win10 1903+ |
| Git | любой свежий | клон, ветки |
| Node.js | **24.19.0** (рекомендуется ≥ 22 LTS) | UI: vite 8, TS 7 |
| npm | 12.2.2 (в составе Node) | зависимости UI |
| Rust (rustup) | **stable-msvc 1.100.0** | вся Rust-сторона |
| VS Build Tools | 2022, workload «Desktop development with C++» | MSVC-линкер для Rust (`link.exe`) |
| WebView2 Runtime | Evergreen (в Win10/11 уже есть) | рендер UI |
| Python | **3.15.2** + `pip install -r tests/parity/requirements.txt` | только для полного гейта `verify.ps1` (pytest+openpyxl) |

Rust ставить так: `winget install Rustlang.Rustup`, затем `rustup default stable-msvc` (и убедиться, что стоят VS Build Tools с C++ — иначе линкер не найдётся).

## 2. Забрать код

```powershell
git clone https://github.com/nazu228/tns-studio.git
cd tns-studio
git checkout redesign-shell
```

- Репозиторий приватный → нужен GitHub-аккаунт с доступом (владелец: nazu228).
- **`pdfium.dll` уже закоммичен** (`crates/tns-pdf/vendor/`) — ничего докачивать не надо.
- `node_modules/`, `dist/`, `target/` в `.gitignore` — создаются локально.

## 3. Первый запуск (3 команды)

```powershell
npm --prefix apps/ui ci          # зависимости UI (после каждого изменения package.json)
npm --prefix apps/ui run build  # typecheck + dist. ОБЯЗАТЕЛЬНО до cargo: generate_context! читает dist
npx --yes @tauri-apps/cli@2 dev # полный десктоп
```

Что ожидать: vite поднимется на `http://127.0.0.1:5173` (в конфиге явный IP — это фикс IPv6-грабли, не «ломай» обратно на `localhost`), потом Cargo соберёт workspace (первый раз ~1–3 минуты, дальше кеш ~16 c) и откроется окно **без системной рамки** — прозрачное акриловое стекло, внутри светлый кристалл-флорплан.

Если порт 5173 занят осиротевшим `node` из прошлого запуска:
```powershell
Get-NetTCPConnection -LocalPort 5173 -State Listen -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }
```

## 4. Полный релизный гейт (перед слиянием/релизом)

```powershell
.\scripts\verify.ps1 -RequireRustOutput
```

Скрипт сам: поставит UI-зависимости → typecheck/build → cargo-тесты всех крейтов + src-tauri → соберёт `tns-parity` → pytest против golden xlsx. **Это священный тест:** сверяет выходной файл Excel с эталоном побайтово-структурно. Редизайн UI не имеет права его сломать. Нужен Python (см. §1).

## 5. Выпуск инсталлятора (опционально)

```powershell
npx --yes @tauri-apps/cli@2 build --bundles nsis
# результат: target\release\bundle\nsis\*.exe
```

Подпись апдейтера требует `TAURI_SIGNING_PRIVATE_KEY` (+пароль) — ключ принадлежит владельцу, в репо его нет и быть не должно. Для локней разработки не нужен.

## 6. Верификация UI скриншотами (работа вслепую, без «глаз»)

В репо лежат два скрипта (окно приложения должно быть запущено):

```powershell
.\scripts\ui-shots\shot-stats.ps1 -Name my-check   # кроп окна + статистика (см. ниже)
.\scripts\ui-shots\zones.ps1 -Png "$env:TEMP\tns-shots\my-check.png"  # средние RGB по зонам
```

Ориентиры нормы для светлой темы: `bright% ≈ 90–95`, `dark% < 1`, `cyan% ≈ 0.1`, `copper% ≈ 0.2–0.6`. Файлы кладутся в `%TEMP%\tns-shots`.

**Диагностика по цифрам:**
- всё `dark% > 50` → либо React упал (страница прозрачная, сквозь неё виден тёмный рабочий стол), либо тема слетела в тёмную. Проверь консоль dev-сервера на ошибки HMR и перезапусти приложение.
- `copper% ≈ 0` → не рисуется Board.tsx.
- `bright% ≈ 0` → белая вспышка/webview не отрисовался — смотри `noRedirectionBitmap` в конфиге.

Чек-лист живой проверки (руками в окне): перетащить за титлбар → двойной клик (максимизация) → кнопки ─ □ ✕ → hover «Выбрать папку/файл» (вспышка DECODER) → переключить режим (пульс CORE) → навести «Запуск расчёта» (CORE+PLL+LDO, шины) → «История» (HISTORY) → футер (WRITER). В простое: кольца PLL пульсируют, такты текут, ячейки SRAM мерцают.

## 7. Тестовые данные

- **Синтетика в репо:** `tests/parity/fixtures/*.xlsx` + golden-выходы — хватает для проверки расчёта.
- **Реальные ведомости владельца** (1С .xlsx / PDF ТНС) в git НЕ коммитятся (персональные данные). Для ручной проверки на новой машине — скопируй свои файлы с основной машины вручную.
- База истории: `%LOCALAPPDATA%\TNS Energy Studio\tns_database.sqlite` — создаётся автоматически на каждой машине; для dev-машины ничего мигрировать не нужно.

## 8. Грабли, которые едут с проектом (выжимка, полная версия в handoff §4)

1. `localhost` ↔ `::1` — конфиги уже исправлены, **не возвращать**.
2. HMR-рассинхрон файлов (Board/_props) = «тёмное окно». В коде защита `hot?.[id]`; при симптомах — полный перезапуск приложения.
3. SVG: `stop-color` только `#hex` + `stop-opacity` (rgba в WebView2 = риск чёрного слоя). Никаких feTurbulence для текстур — векторные `pattern`.
4. lucide-react: нет `Chip` → `Microchip`.
5. Дефолтные permissions не содержат кнопки окна — они уже прописаны в `src-tauri/capabilities/default.json`.
6. Акрил на Win10 лагает при ресайзе — известное поведение DWM, не бага кода.
7. Закрытие окна приложения = завершение `tauri dev` целиком — просто перезапусти команду.

## 9. Если продолжать с ИИ-агентом (OpenCode)

Агенту достаточно двух документов, они в репо и сами едут с клоном:
- `docs/REDESIGN_HANDOFF.md` — полный контекст редизайна: концепция, цитаты владельца, что сделано, что осталось (Stage 2 «Жизнь» — электроны по шинам; Stage 3 — модалки, `update_check`, window-state).
- `DECISIONS.md` — конвенция проекта и записи о снятии моратория на редизайн.

Правила для агента: ветка `redesign-shell`, коммиты `type(scope): summary`, НЕ трогать `ipc.ts`-контракт и логику расчётов/xlsx, финальная приёмка — руками владельца на реальной ведомости.

## 10. Где что лежит (карта UI-оболочки)

```
apps/ui/src/
  App.tsx       — вся логика + композиция (blip()-реактивность, статус-тоны)
  Board.tsx     — die-shot кристалла: флорплан, шины, текстуры, hot-состояния
  Titlebar.tsx  — стеклянный титлбар (drag-region на каждом слое)
  ipc.ts        — ЕДИНСТВЕННАЯ граница IPC (сакральна)
  styles.css    — светлая тема, токены, «живой кристалл» (анимации в конце)
src-tauri/
  tauri.conf.json    — прозрачное окно + acrylic + devUrl 127.0.0.1
  capabilities/      — permissions кнопок окна
  src/main.rs        — 10 команд (update_check ещё не подключён к UI)
```
