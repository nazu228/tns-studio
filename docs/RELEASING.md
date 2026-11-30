# Выпуск новой версии

Релизы собираются и подписываются в GitHub Actions. Рабочий процесс:
`.github/workflows/release.yml`, запускается тегом `v*`.

Секреты `TAURI_SIGNING_PRIVATE_KEY` и `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` уже
настроены в репозитории. Приватный ключ и пароль не коммитятся.

## 1. Поднять версию

Версия должна совпадать во всех местах:

- `src-tauri/tauri.conf.json` — `version` (её читает updater и release workflow);
- `src-tauri/Cargo.toml` — `version`;
- `apps/ui/package.json` — `version`;
- `apps/ui/package-lock.json` — версия корневого пакета (обновится через
  `npm --prefix apps/ui install --package-lock-only --ignore-scripts`);
- `Cargo.lock` — запись `tns-studio` (обновится через `cargo check`).

Футер приложения читает версию из Tauri (`getVersion`) и показывает её
автоматически; хардкодить номер в UI не нужно.

## 2. Обновить RELEASE_NOTES.md

`RELEASE_NOTES.md` попадает в тело GitHub Release и в `latest.json` (поле
`notes`). Пишите пользовательские изменения, без внутренних деталей и секретов.

## 3. Прогнать проверки

Из корня репозитория:

```powershell
npm --prefix apps/ui run build
.\scripts\verify.ps1 -RequireRustOutput
```

`verify.ps1` — тот же gate, который запускает release workflow (Rust-тесты,
parity, UI). Не тегируйте версию, пока он не проходит.

## 4. Закоммитить и поставить тег

Коммит делайте в `parity-harness` (или в `main`, если он fast-forward от неё):

```powershell
git add src-tauri/tauri.conf.json src-tauri/Cargo.toml apps/ui/package.json apps/ui/package-lock.json Cargo.lock RELEASE_NOTES.md README.md docs/RELEASING.md
git commit -m "chore(release): prepare 0.3.1"
git tag -a v0.3.1 -m "TNS Energy Studio 0.3.1"
git push origin HEAD
git push origin v0.3.1
```

Тег должен указывать на тот же коммит, который уже есть в `origin/parity-harness`:
release workflow делает `git fetch origin +parity-harness` для parity-gate.

## 5. Проверить релиз

```powershell
gh run list --workflow Release --limit 3
gh run watch <run-id>
gh release view v0.3.1 --json tagName,assets,body
```

В релизе должны быть:

- `TNS.Energy.Studio_<version>_x64-setup.exe`;
- тот же файл с `.sig`;
- `latest.json` с версией, notes, `pub_date` и подписанным URL установщика.

После публикации endpoint
`https://github.com/nazu228/tns-studio/releases/latest/download/latest.json`
отдаёт новый манифест. Кнопка «Обновления» в приложении читает его и открывает
страницу релиза для скачивания установщика.

## Если релиз не собрался

- `Require updater signing key` — проверьте секреты репозитория.
- `Require updater pubkey` — в `src-tauri/tauri.conf.json` должен быть реальный
  `plugins.updater.pubkey`, не placeholder.
- `Updater signature not found` — сборка не создала `.exe.sig`; проверьте
  `bundle.createUpdaterArtifacts` и ключ.
- Удалите неудачный тег/релиз только после разбора причины; не переиспользуйте
  версию с другим содержимым.
