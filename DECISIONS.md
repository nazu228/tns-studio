# Decisions

## 2026-11-17 — The xlsx signature is the shared parity oracle

**Context:** the Rust port had result-level golden tests, but no Rust test compared the generated workbook with the legacy golden. The existing `xlsx_signature` also skipped sheet order, conditional-formatting styles, hyperlink details, hidden dimensions, defined names and validations.

**Decision:** extend `tests/parity/parity_lib.py::xlsx_signature` and add `crates/tns-parity` as the Rust driver for pytest. Both the legacy oracle and the Rust output are compared through the same openpyxl signature.

**Why:** the verifier must stay independent from both implementations. Testing Rust output with a Rust extractor would hide shared blind spots.

**Consequence:** `test_rust_result_matches_golden` is enforced now. `test_rust_xlsx_matches_golden` became the acceptance test for the writer; after slice 2 it passes on all three fixtures. Use `scripts/verify.ps1 -RequireRustOutput` as the release gate.

**Tried and rejected:** `rust_xlsxwriter` cannot modify an existing workbook; Harness² is benchmark-oriented and does not replace the golden oracle.

## 2026-11-17 — Slice 1 gates the workbook through the layout signature

**Context:** `process_statement` now writes the output workbook, but the full xlsx signature still differs by styles, number formats, conditional formatting and hyperlinks. Those are deliberately deferred to slice 2.

**Decision:** `xlsx_signature(path, include_styles=False)` is the enforced slice-1 gate. It compares sheet order, values/formulas, merges, freeze panes, dimensions, validations and defined names against the golden, while the full signature remains the release gate (`scripts/verify.ps1 -RequireRustOutput`).

**Why:** the slice can be verified with the independent openpyxl oracle without accepting style regressions or weakening the full gate.

**Consequence:** missing Rust output is a hard failure for both xlsx tests after slice 1. The full test xfailed only on style/CF/hyperlink diffs until slice 2; since slice 2 it passes and `TNS_REQUIRE_RUST_OUTPUT=1` hard-fails any future presentation diff.

**Tried and rejected:** xfail on missing output after the writer landed (it would hide a writer regression); comparing Rust output with a Rust extractor (shared blind spots).

## 2026-11-17 — umya coalesces equal adjacent column widths

**Context:** umya-spreadsheet 3.1.1 writes one `<col min=".." max="..">` range for adjacent columns with the same width. openpyxl exposes such a range as a single dimension, while the legacy openpyxl output has one entry per column.

**Decision:** `output.rs::set_column_widths` nudges the second equal adjacent width by `1e-7`; the signature rounds widths to 6 decimals, so it still reads 18/22/24.

**Why:** it keeps per-column dimensions visible to the oracle without a custom xlsx post-processor.

**Consequence:** actual XML widths are e.g. `22.0000001`; visually negligible, but not byte-exact. Revisit when umya writes one `<col>` per column or when a post-processor becomes worthwhile.

**Tried and rejected:** relying on the merged range (oracle sees fewer columns); changing the oracle rounding to hide the difference.

## 2026-11-17 — Output writer assumes the statement is sheet 0

**Context:** legacy reads `wb.active`; the Rust parser/writer currently uses `book.sheet(0)`. Golden fixtures are single-sheet, so slice 1 passes. Multi-sheet active-sheet input would read the wrong sheet.

**Decision:** keep single-sheet support for slice 1 and document it. Summary insertion uses `rotate_right(1)` so appended extra sheets keep their order and the summary stays first.

**Why:** multi-sheet statements are outside the golden fixture set; changing the parser API to carry the active index is a separate, testable fix.

**Consequence:** multi-sheet input with a non-zero active sheet is not supported yet; it may fail early or read the cover sheet. Add an active-sheet test before enabling it.

**Tried and rejected:** `swap(0, 1)` for the summary (broke extra-sheet order when more than two sheets).

## 2026-11-18 — Updates and releases are GitHub-only

**Context:** the legacy app used Yandex Object Storage and a custom update helper. The migration must keep updates working without cloud sync or S3, and releases must be reproducible from the repository.

**Decision:** use `tauri-plugin-updater` with the endpoint `https://github.com/nazu228/tns-studio/releases/latest/download/latest.json`, `bundle.createUpdaterArtifacts: true`, a GitHub Actions release workflow on tags `v*`, and a small `scripts/release-latest-json.ps1` that writes `platforms.windows-x86_64` with the minisign signature and release URL. `ci.yml` runs the full Windows verify on push/PR.

**Why:** GitHub Releases is the only distribution channel in the migration plan; Tauri's updater and minisign are the supported signing path, and the release manifest stays in the same release as the artifacts.

**Consequence:** `TAURI_SIGNING_PRIVATE_KEY` (and its password) is required for a release; the public key in `tauri.conf.json` is installed (`8f9ab17`), while the private key and password remain user-owned. The workflow was not executed locally without a tag/secrets, so the first tag is the real release smoke.

**Tried and rejected:** S3/Yandex endpoints (removed by decision); a separate minisign CLI step (Tauri signs the updater archive itself); publishing without a signing key (would produce unusable updates).

## 2026-11-18 — Build the UI before Tauri checks in CI

**Context:** `tauri::generate_context!` reads `frontendDist` (`apps/ui/dist`) at compile time. A fresh GitHub checkout or worktree has no `dist`, while the old `verify.ps1` ran `cargo check src-tauri` before `npm build`, so a clean CI run could fail even though local worktrees passed.

**Decision:** `scripts/verify.ps1` runs `npm typecheck` and `npm build` before any `src-tauri` cargo step and includes `cargo test src-tauri`; CI calls the script after `npm ci`.

**Why:** the canonical verification must pass from a clean checkout, not only from a developer worktree with a stale `dist`.

**Consequence:** CI builds the UI first and then runs 32 Rust tests, parity, and the immutable guard. `npm ci` is required after lockfile changes; the script still installs if `node_modules/typescript` is missing.

**Tried and rejected:** committing `apps/ui/dist`; relying on a manually copied `dist` in CI; adding an auto-`npm ci` prebuild hook to `package.json` (hidden side effects in the UI build).

## 2026-11-17 — Full xlsx signature is now the release gate

**Context:** slice 2 ported fonts, fills, borders, number formats, conditional formatting and hyperlinks. The full `xlsx_signature` now matches the golden on dom/gorod/march, and pytest is 22 passed / 0 xfailed with and without `TNS_REQUIRE_RUST_OUTPUT=1`.

**Decision:** the full signature is the release gate. `scripts/verify.ps1 -RequireRustOutput` must be green before merge/release; the layout signature remains a faster regression signal.

**Why:** the workbook is a user-facing deliverable; layout parity alone would accept visible style regressions.

**Consequence:** any style/CF/hyperlink or output regression fails the gate. Missing output is always a hard failure even without the flag.

**Tried and rejected:** keeping the full test xfailed after styles landed; relying only on layout parity.

## 2026-11-17 — Narrow umya xlsx presentation sanitizers

**Context:** umya-spreadsheet 3.1.1 always writes `<diagonal/>` for a border, even when the diagonal is empty, and writes an empty styled cell as numeric rather than `inlineStr`. openpyxl reports `diagonal: Side(None, None)` instead of `None`, and `t: n` instead of `t: inlineStr`, so the full golden signature differs even though the visible workbook is correct.

**Decision:** `tns-excel` post-processes only `xl/styles.xml` (remove `<diagonal/>`/`<diagonal />` from borders that have at least one styled side) and the specified empty summary cell (add `t="inlineStr"`). `process_statement` passes only `A{6 + houses.len()}` on the summary sheet. All other XML, values, styles and non-empty diagonals are preserved.

**Why:** the changes are semantic no-ops for Excel but make the independent oracle compare like for like, without weakening `tests/parity` or special-casing the oracle.

**Consequence:** every `tns-excel::write` rewrites the zip styles.xml; tests cover empty/non-empty diagonals and the inline-string marker. The behavior is tied to umya 3.1.1 and should be revisited when the writer stops emitting the empty diagonal or supports inline strings.

**Tried and rejected:** changing `xlsx_signature` to ignore diagonals/inlineStr (weakens the oracle); accepting an xfail after slice 2; manipulating `origin/parity-harness` to make the guard pass (not a verification method).

## 2026-11-18 — Tauri IPC contract for statement commands

**Context:** `detect_statement` must handle both a selected file and a folder, while the UI has modes both/dom/gorod. `process_statement` runs the synchronous Rust core and needs progress and cancellation across the Tauri boundary.

**Decision:** `detect_statement(path)` returns `{path,is_dir,kind,consumer,contract,files[]}`. For a folder, `files` contains every `.xlsx` candidate (sorted, `~$` skipped) and `kind` is `dom`/`gorod` only when every readable candidate agrees; otherwise `unknown`. `process_statement` runs `tns_core::process_statement` in `spawn_blocking`, emits `process-progress` with `{percent,message}`, and uses `cancel_statement` plus an `Arc<AtomicBool>`. `running` is protected by `compare_exchange` and an RAII guard. Command arguments are exposed to JS in Tauri's default camelCase.

**Why:** the file/folder asymmetry is real input behavior; a single aggregate `kind` would hide ambiguous folders. Progress/cancel must not block the UI thread.

**Consequence:** UI slice 4 must handle `files[]`/`unknown` and use the camelCase argument names. The process command returns the core result plus `history_warning` only when SQLite recording fails; the workbook remains saved.

**Tried and rejected:** treating a folder as one statement (wrong for mixed folders); running the core on the Tauri async thread (blocks UI); failing the command after a successful save when only history failed.

## 2026-11-18 — Tauri worktree needs a short target dir and UI dist

**Context:** the squad worktree path plus MSVC object names exceeded the 259-character `link.exe` limit (`LNK1104`), and a fresh worktree has no gitignored `apps/ui/dist`, which `tauri::generate_context!` needs for `frontendDist`.

**Decision:** for local Tauri builds use a short `CARGO_TARGET_DIR` (the squad worktree used a local untracked `.cargo/config.toml`), and copy/build `apps/ui/dist` before `cargo check/test` in a fresh worktree. Neither the target dir nor `dist` is committed; `scripts/verify.ps1` builds the UI and remains the canonical entry.

**Why:** both failures look like code errors but are environment artifacts; fixing the environment keeps the gate honest.

**Consequence:** `cargo test --manifest-path src-tauri/Cargo.toml` alone in a fresh clone/worktree can fail on missing `dist`; use the verify script or copy `dist` first. Do not add a permanent absolute target path to the repo.

## 2026-11-18 — UI talks to Rust through one typed IPC module

**Context:** `App.tsx` used mock rows and `setTimeout`; slice 3 exposed real Tauri commands, but their payloads are snake_case while JS arguments are camelCase. Spreading invoke calls across components would make that contract easy to break.

**Decision:** `apps/ui/src/ipc.ts` owns the payload/argument types and every `invoke`, `listen` and dialog wrapper. `App.tsx` uses only those wrappers. UI mode/source/month are frozen while a calculation runs; progress is mapped 5–45 for dom and 50–95 for gorod in both mode; cancel is visible only while running; the progress bar is always present, as in legacy. The history modal loads only on open; backup/open file/open folder use the real command results.

**Why:** one contract boundary mirrors the Rust commands and keeps the UI free of mock fallbacks. Freezing inputs prevents a UI state that disagrees with the running calculation.

**Consequence:** after changing `apps/ui/package.json`/lock, run `npm --prefix apps/ui ci` so existing `node_modules` receive the new packages. `typecheck`/`build` validate the contract but not the live window; a Tauri runtime smoke remains a separate acceptance step. Future UI commands should be added to `ipc.ts`, not invoked ad hoc.

**Tried and rejected:** direct `invoke` calls in components (scattered contract); keeping `setTimeout` as a demo fallback (would mask Tauri failures); a `pretypecheck` auto-`npm ci` script added by the squad triage (environment workaround, removed before merge; the canonical verify script owns dependency installation).

## 2026-11-18 — Release 0.2.0 builds in the workspace target

**Context:** the release workflow assumed `src-tauri/target/release/bundle/nsis`, but this repository is a Cargo workspace, so Tauri and cargo write to the root `target/`. The Tauri `beforeBuildCommand` also runs from the frontend directory (`apps/ui`), so `npm --prefix apps/ui` resolved to `apps/ui/apps/ui` and failed.

**Decision:** release artifacts are `target/release/bundle/nsis/*`; `beforeBuildCommand`/`beforeDevCommand` are `npm run build`/`npm run dev`; `RELEASE_NOTES.md` is passed to `latest.json` and the GitHub Release body. Local unsigned build verified: `TNS Energy Studio_0.2.0_x64-setup.exe`, 5 477 889 bytes, SHA256 `6130A50DAC575DA9C9E90299EB637675F905DEB4BEE2058E8D95351F12A70686`.

**Why:** these paths match the actual workspace and CLI behavior; the earlier paths only passed YAML parsing, not a real build.

**Consequence:** keep release paths workspace-relative; do not reintroduce `src-tauri/target` or `--prefix` in Tauri hooks. A fresh checkout still needs `apps/ui/dist` before `generate_context!`, which `verify.ps1` builds first.

**Tried and rejected:** `src-tauri/target` paths (empty on a workspace build); `npm --prefix apps/ui` in Tauri hooks (doubled the frontend directory).

## 2026-11-18 — Updater signing key is generated by the user, not the agent

**Context:** a local signed release needs a Tauri/minisign key. The agent safety guard blocks creating `.key` files, and the private key must never enter the repository or conversation logs.

**Decision:** the release now has a real public key in `plugins.updater.pubkey` (`8f9ab17`); the private key and password remain user-owned. The user must add `TAURI_SIGNING_PRIVATE_KEY`/`_PASSWORD` secrets and build signed artifacts; the unsigned NSIS installer is packaging evidence only, and the GitHub Release remains a manual gate.

**Why:** signing keys are user-owned secrets; an unverified or placeholder signature would be worse than no signed artifact. The agent can prepare everything reproducible without handling the private key.

**Consequence:** `v0.2.0` is release-prepared but not publishable until the secrets and signed build are configured. The release workflow fails fast when `TAURI_SIGNING_PRIVATE_KEY` is missing or `pubkey` is left as a placeholder. Do not commit the key, password, or generated credentials.

**Tried and rejected:** creating a test `.key` in a temp directory (blocked by the safety guard); using a non-`.key` filename to bypass the guard (not allowed); publishing an unsigned updater archive with a dummy signature (invalid updater).

## 2026-11-19 — Release 0.2.0 was published as `v0.2.0-1`

**Context:** the first `v0.2.0` tag pointed at a pre-fix commit. The release workflow then failed on a missing `origin/parity-harness` guard ref and on an incorrect `.nsis.zip` assumption (Tauri NSIS emits `*-setup.exe` plus `.exe.sig`). The agent safety guard prevents deleting or moving tags.

**Decision:** publish the fixed build as GitHub Release `v0.2.0-1` from `1ee0257`. The updater asset is `*-setup.exe` with its adjacent `.exe.sig`; `latest.json` uses the GitHub-sanitized asset name (spaces replaced by dots). The old `v0.2.0` tag remains but has no release and is not used.

**Why:** this is the only agent-permitted path that leaves a working updater release without bypassing the tag safety guard. The app code at the failed and fixed tags is the same; only CI/release documentation changed.

**Consequence:** `releases/latest/download/latest.json` serves version 0.2.0 and a valid installer URL. Future releases should use a normal `vX.Y.Z` tag. The old tag can be deleted manually by the user; GitHub CDN may serve the previous `latest.json` for a few minutes after an asset replacement.

## 2026-11-23 — PDF input uses PDFium with the vector grid, not text heuristics

**Context:** the new TNS PDFs are text-based iText exports, but the table has 27 columns and a full vector grid. A text-only prototype found only 20/22 houses and lost rows; `Ведомость` also appears in a cover letter. The Python/pypdfium2 prototype found 354 table pages and all official totals exactly.

**Decision:** add `crates/tns-pdf` with a vendored PDFium 153.0.7999.0 DLL. A statement page requires 28 vertical clusters (or the 1..27 number row plus table headers and the `стр. N из M` footer); rows come from full horizontal rulings, not fixed y positions. Columns are derived from the number row and validated against the header profile. Houses/meters are classified from cell geometry and the hard invariants; JSON is written only after all checks pass. PDF input is limited to known iText statements; scans and unknown layouts are rejected. pdf.io is not used.

**Why:** the vector grid is the reliable source of truth; text-only extraction silently loses houses. The parser must fail loudly rather than emit a plausible but wrong workbook.

**Consequence:** PDF support needs a ~7.26 MB PDFium DLL and is currently CLI/JSON only. 7b must map `Statement` to the standard xlsx and add multiple-statement/contract naming; 7c adds UI file/folder support. PDF/JSON fixtures with personal data are not committed. PDFium calls must be serialized; the engine is not thread-safe.

**Tried and rejected:** pdf.io/Adobe intermediate Excel (broken headers, metadata outside the table, page-sheet splits); text-only extraction (20/22 houses); OCR for these files (unnecessary; reject scans explicitly).

## 2026-11-23 — PDF statements reuse the legacy workbook writer through a synthetic 1C source

**Context:** slice 7b must turn a parsed PDF `Statement` into the standard TNS workbook. Duplicating the writer in `tns-pdf` would fork formulas, styles and summary behaviour that are already golden-verified in `tns-core`.

**Decision:** `tns-pdf::xlsx` projects the statement onto the legacy 1C source layout (metadata rows, header row 8, row types 100/101/102, zones, meter readings, control/official volumes), writes it to a temporary xlsx and calls `tns_core::process_statement` with contract-based `custom_filename`, document month/year and the requested output directory. The temporary source is deleted afterwards. Output names are `<contract>_<Month>_<Year>.xlsx` and corrections add `_за_<BaseMonth>_<BaseYear>`; duplicates inside one run get `_2`.

**Why:** one writer keeps `Сводка по домам` + `Ведомость ЭП`, formulas, styles, CF, hyperlinks and `safe_save` identical for xlsx and PDF inputs, and the core invariants revalidate the PDF projection before anything is written.

**Consequence:** the CLI supports `--xlsx` and produces standard workbooks for all five user PDFs with exact official totals (736051.312 / 1032745.77 / 137107.602 / 223073.372). PDFium control characters are stripped before writing and the synthetic source receives the default `Normal` cell style via `tns-excel::ensure_default_cell_styles`; without those steps openpyxl/Excel treat the file as damaged. Tauri/UI still cannot select PDFs (7c).

**Tried and rejected:** a separate PDF-specific writer (would fork the golden-verified output); keeping raw PDF control characters (invalid XML in sharedStrings); shipping the synthetic workbook without default cell styles (openpyxl warning, Excel repair risk).

## 2026-11-23 — PDF processing is one Tauri command that reuses the workbook writer

**Context:** slice 7c must expose the PDF parser in the desktop app without forking progress, cancellation, naming or the SQLite history logic that already exists for xlsx statements.

**Decision:** `src-tauri` exposes `process_pdf(sourcePath, outputDir, mode)`. It runs `tns_pdf::parse_pdf` in `spawn_blocking`, filters statements by `dom`/`gorod`/`both`, writes each statement with `write_statement_xlsx_with` (progress + cancel forwarded) and records every result through the same `record_history` helper. `detect_statement` lists `.pdf` files with `kind: "pdf"` by extension only, so folder detection stays fast; real statement detection happens during processing. `tauri.conf.json` bundles the vendored `pdfium.dll` as a resource and `configure_pdfium` falls back to `crates/tns-pdf/vendor` for dev/test.

**Why:** one command keeps xlsx and PDF inputs on the same golden-verified writer, the same progress event and the same history schema; the UI only routes by file extension.

**Consequence:** the UI accepts `.xlsx` and `.pdf`, shows all generated statements in the status line and keeps the latest result per organization in the tabs. Live CDP smoke: a dom PDF produced 3 houses / 137107.602, a 226-page combined PDF produced two statements (736051.312 and 1032745.77) with both files and history rows. PDFium calls stay sequential and the parser still rejects scans/unknown layouts.

**Tried and rejected:** detecting PDF statements during folder selection (would parse hundreds of pages just to show a hint); a PDF-specific writer or history path (would fork parity); copying the DLL next to the debug exe instead of a bundled resource (not reproducible in releases).

## 2026-11-23 — Release 0.2.1 ships PDF support as a normal vX.Y.Z tag

**Context:** PDF 7a–7c are merged and verified (62 Rust tests, 22 pytest, live Tauri smoke on real PDFs), but the published 0.2.0 installer does not include them.

**Decision:** bump the app/UI versions to 0.2.1, refresh `RELEASE_NOTES.md` for PDF support, run the full gate, then push `parity-harness` and the plain tag `v0.2.1` so the existing release workflow builds and publishes. No workflow changes were needed for this tag.

**Why:** the signing key, secrets and release workflow are already proven by 0.2.0; a normal tag is the intended release path and keeps the updater chain intact.

**Consequence:** GitHub Release `v0.2.1` published `TNS.Energy.Studio_0.2.1_x64-setup.exe` (8 475 181 bytes), `.exe.sig` and `latest.json` (run 45155312014 success); `releases/latest/download/latest.json` serves 0.2.1 with a valid installer URL. Installed 0.2.0 apps update by running the 0.2.1 installer; the updater manifest is ready, but the UI does not call `update_check` yet, so there is no in-app update button. The stale `v0.2.0` tag still needs manual deletion.

**Tried and rejected:** replacing only the local installed exe (would diverge from the published updater release); reworking the release workflow for this tag (not needed).

## 2026-11-30 — UI shell redesign is authorized and supersedes the design-parity freeze

**Context:** the port phase is complete (release 0.2.1, updater live) and the parity-harness UI is a deliberate PySide6 QSS port (slate/sky blue, Segoe UI, emoji icons, ±2px from legacy). The owner requested a full UI shell redesign ("AAA+, emotionally impressive, creative, unusual, convenient") with all functionality preserved; the old design-parity freeze blocks that work.

**Decision:** the design-parity freeze applied to the migration phase and is lifted by owner request. The UI shell (App.tsx, styles.css, tauri.conf.json window spec) moves to a "transparent PCB/processor" design: acrylic transparent window with a custom titlebar, graphite-silicon substrate with copper traces and cyan electron accents, Unbounded/Golos Text/JetBrains Mono fonts, lucide icons. Functional behavior, the IPC contract (`ipc.ts`) and the golden xlsx writer are untouched; `tests/parity` (xlsx signatures) remains the release gate. Shell work happens on branch `redesign-shell`, delivered in stages: 1 shell, 2 motion/electrons, 3 modals and bonuses (update_check button, window-state).

**Why:** the port is done and golden-verified; the parity freeze served the migration, not the product. The owner explicitly confirmed the redesign scope and that every existing function must keep working.

**Consequence:** App.tsx layout/visual strings and styles.css may change freely; ipc.ts command usage, the calculation flow, progress/cancel, history/backup and modal behavior must keep working and be smoke-tested live. New UI-only deps (fontsource variable fonts, lucide-react) require `npm --prefix apps/ui ci` after lockfile changes. UI screenshots were never an automated oracle; `scripts/verify.ps1 -RequireRustOutput` stays the release gate.

**Tried and rejected:** keeping the QSS parity theme behind a settings toggle (doubles maintenance, no owner value); redesigning the Rust core or the xlsx writer (out of scope, parity-locked).

## 2026-11-30 — Redesign v2: читаемая консоль над CSS/SVG-3D кристаллом, без акрила

**Context:** the first light die-shot shell (`ff69e4a`, `36a1f43`) was rejected in real use: the full-window technical floorplan sat under every panel, the glass was 30–42% opaque, and labels competed with traces. Windows acrylic plus stacked `backdrop-filter` made Win10 resize stutter. The owner asked for a processor that looks real and 3D-worthy without interfering with work, plus no lag. The follow-up choices were explicit: keep the chip as a full-window background, use CSS/SVG 3D rather than WebGL, use app-drawn glass with no OS acrylic, and fix unreadable text, visual clutter and cramped layout.

**Decision:** the window is now opaque (`tauri.conf.json`: no `transparent`, no `windowEffects`, no `noRedirectionBitmap`; custom titlebar and shadow remain). The background is a static CSS/SVG 3D package: a 55° tilted substrate with gold traces, SMD parts, a dark rectangular die and a static glass plate. The die floorplan keeps functional blocks (DECODER, CALC CORE ×3 ALU, BALANCE, WRITER, HISTORY, PHY/IO, PLL, LDO) and reacts through zone glows, bright bus highlights and a progress ring. The work surface is a single near-opaque console (94→90% white) with an opaque pipeline header; text panels and tables are solid white. There is no `backdrop-filter` or OS acrylic anywhere. Motion is event-driven only: hover blips transition zone opacity, calculation shows static bright buses/glow and updates the progress ring/bar; the only continuous animations are the small busy LED and the calculate spinner while a calculation runs. The chip has no pointer tilt and no idle/load animations. The large static SVG floorplan and substrate traces are memoized, and `prefers-reduced-motion` disables the remaining transitions. Layout is compact at 1280×880, switches to a single-column deck below 980 px, and shrinks the chip stage at heights ≤800/760/700 px; the results table appears only when rows exist, with a compact empty state before that.

**Why:** usability is the acceptance criterion; the chip must be impressive but never sit under body text. CSS/SVG 3D gives crisp resolution, no new dependency or GPU risk, and 60 fps on the same WebView2; an opaque window removes the slowest Win10 path while app-drawn gradients and highlights keep the glass look.

**Consequence:** `apps/ui/src/Board.tsx` is a full rewrite; `App.tsx` keeps all IPC/calculation/history logic and only changes the render tree; `styles.css` is a full rewrite. The `ipc.ts` contract, Rust core, golden xlsx writer and release gate are untouched. A Playwright rAF probe showed that the continuous SVG bus dash and glass-sweep animations were the idle cost; both were removed. The final pass also removed the pointer-tilt rAF and all load/scan/zone animations: the chip is static and only the calculation-state UI animates. The first version measured ~40 ms frames; after removing the continuous animations it held ~13 ms in Chromium, and the final version performs no rendering work on pointer move at all. Live WebView2 process sampling confirmed the fix: the first release build burned ~1.8 s renderer + 1.4 s GPU CPU over a 10 s idle window; the final build stayed at 0 s with the cursor over the chip and console. Verify with `npm --prefix apps/ui run build` and a live Tauri smoke; UI screenshots (Playwright/browser at 1280×880 and 1060×720, plus the real window) are visual evidence, not an automated oracle.

**Tried and rejected:** WebGL/three.js (heavier, weak-GPU risk); a photoreal image bake (less interactive, harder to align live zones); keeping OS acrylic with more opaque panels (does not fix Win10 resize cost); keeping the full-window 2D technical drawing under the work surface (the original readability failure); a dedicated hero panel instead of a background (owner chose the background).

## 2026-11-30 — Custom titlebar needs the explicit `start-dragging` permission

**Context:** the custom titlebar had `data-tauri-drag-region` on its inner layers, but the window still could not be dragged. Tauri v2's injected `drag.js` invokes `plugin:window|start_dragging` on `mousedown`; `core:window:allow-start-dragging` is **not** part of `core:window:default` (unlike `allow-internal-toggle-maximize`), so the invoke was rejected silently.

**Decision:** add `"core:window:allow-start-dragging"` to `src-tauri/capabilities/default.json`, put bare `data-tauri-drag-region` on the `<header>` and `.titlebar-brand`, and keep the attribute on the brand mark/text, status pill and spacer. Bare attributes only trigger on a direct hit (`el === composedPath[0]`); clickable elements such as the window buttons block dragging, so the buttons remain clickable.

**Why:** the drag script requires the permission; without it the attribute is a no-op. The `data-tauri-drag-region` attribute is not inherited, so each non-clickable layer needs its own marker.

**Consequence:** the whole empty titlebar, brand chip/text and status pill drag the window; the minimize/maximize/close buttons still work. Double-click maximize is already covered by `core:window:default`'s `allow-internal-toggle-maximize`. Verify by actually dragging the release window, not just by checking the attributes.

## 2026-11-30 - GitHub is the release source; 0.3.0 publishes the redesign

**Context:** the redesign was committed only on local `redesign-shell`; local `parity-harness` was two docs commits ahead of origin, and `main` was still the legacy PySide6 snapshot. GitHub's latest release `v0.2.2` contained the old UI with the same version number as the local redesign, so it could not be used as an update target. The owner asked for a full GitHub sync, a maintainable release path, and the ability to get new versions from GitHub.

**Decision:** fast-forward `parity-harness` and `main` to the redesign commit (both are descendants of their current tips, so this is non-destructive), bump the app to `0.3.0`, and publish through the existing tag-driven `release.yml` with the already-configured signing secrets. Keep the release assets and `latest.json` on GitHub Releases. Connect the existing Rust `update_check` command to a footer "Обновления" modal; it reads the GitHub updater endpoint and opens the release page for a manual installer download through a whitelisted `open_url` command. Automatic download/install is deliberately not added yet.

**Why:** the existing workflow is proven by the signed `v0.2.2` release and avoids inventing a second distribution path. Fast-forwarding keeps history and makes `main` the current landing branch without a force push. The manual update check gives the owner a clear path to new builds while keeping the app in control of when a signed installer runs. The Git tag remains the single release switch.

**Consequence:** `main` and `parity-harness` both contain the redesign; `redesign-shell` is pushed for history. `v0.3.0` triggers CI/Release, producing the signed NSIS installer, `.sig`, and `latest.json`. The footer version comes from Tauri `getVersion`, so future version bumps update UI automatically. The release checklist lives in `docs/RELEASING.md`. Future versions only need version bumps, `RELEASE_NOTES.md`, a full verify, and a new tag; secrets stay in GitHub.
