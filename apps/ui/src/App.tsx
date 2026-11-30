import { useEffect, useRef, useState, type ReactNode } from "react";
import { getVersion } from "@tauri-apps/api/app";
import {
  backupDb,
  cancelStatement,
  detectStatement,
  historyList,
  listenProcessProgress,
  openFile,
  openFolder,
  openUrl,
  pickFile,
  pickFolder,
  processPdf,
  processStatement,
  updateCheck,
  type DetectResult,
  type HistoryEntry,
  type Mode,
  type ProcessResult,
  type StatementKind,
  type UpdateInfo,
} from "./ipc";
import { Board } from "./Board";
import { Titlebar, type LedTone } from "./Titlebar";
import {
  BookOpen,
  Building2,
  Cpu,
  DatabaseBackup,
  Download,
  FileSpreadsheet,
  FileText,
  FolderInput,
  FolderOpen,
  Gauge,
  History,
  Home,
  Info,
  LoaderCircle,
  Moon,
  RefreshCw,
  ScanSearch,
  ShieldCheck,
  Sigma,
  Sun,
  TriangleAlert,
  X,
  XCircle,
  Zap,
} from "lucide-react";
import "@fontsource-variable/unbounded";
import "@fontsource-variable/golos-text";
import "@fontsource-variable/jetbrains-mono";
import packageInfo from "../package.json";
import "./styles.css";

type Tab = "dom" | "gorod";
type HelpTab = "checks" | "fixes";
type ResultsMap = { dom?: ProcessResult; gorod?: ProcessResult };
type PlannedFile = { kind: Tab | "pdf"; path: string };
type CalculationPlan = { files: PlannedFile[]; outputDir?: string; warning?: string };

const DEFAULT_HINT = "Выберите папку или файл .xlsx/.pdf — ведомости ТНС определяются автоматически при расчёте.";

const fmt = (value: number | undefined) => (value === undefined ? "—" : value.toFixed(3));
const energy = (value: number | undefined) => (value === undefined ? "—" : `${value.toFixed(3)} кВт*ч`);
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const orgLabel = (kind: StatementKind) =>
  kind === "dom" ? "ООО «Южный Дом»" : kind === "gorod" ? "ООО «Южный Город»" : "неизвестная организация";

const errorText = (error: unknown) => {
  if (typeof error === "string") return error;
  if (error instanceof Error) return error.message;
  return String(error);
};

const isCancellation = (error: unknown) => errorText(error).toLowerCase().includes("отмен");

const describeDetect = (detected: DetectResult): { text: string; warn: boolean } => {
  if (!detected.is_dir) {
    const file = detected.files[0];
    if (!file) return { text: "Файл не выбран.", warn: true };
    if (file.error) return { text: `Не удалось прочитать файл: ${file.error}`, warn: true };
    if (file.kind === "pdf") {
      return { text: `Выбран PDF: ${file.path.split(/[\\/]/).pop() ?? ""}. Ведомости ТНС определятся при расчёте.`, warn: false };
    }
    if (file.kind === "unknown") {
      return { text: "Не удалось определить тип ведомости. Ожидается ведомость ООО «Южный Дом» или ООО «Южный Город».", warn: true };
    }
    return { text: `Найден файл: ${orgLabel(file.kind)} · договор ${file.contract || "не указан"}`, warn: false };
  }

  const dom = detected.files.filter((file) => file.error === null && file.kind === "dom").length;
  const gorod = detected.files.filter((file) => file.error === null && file.kind === "gorod").length;
  const pdf = detected.files.filter((file) => file.error === null && file.kind === "pdf").length;
  const unknown = detected.files.length - dom - gorod - pdf;
  const unreadable = detected.files.filter((file) => file.error !== null).length;
  const summary = `В папке найдено ${detected.files.length} файлов .xlsx/.pdf: дом — ${dom}, город — ${gorod}, PDF — ${pdf}, не определено — ${unknown}.`;
  return unreadable > 0 ? { text: `${summary} Не удалось прочитать файлов: ${unreadable}.`, warn: true } : { text: summary, warn: false };
};

const planCalculation = (detected: DetectResult, currentMode: Mode): CalculationPlan | { error: string } => {
  const usable = detected.files.filter((file) => file.error === null);
  const pdfFiles = usable.filter((file) => file.kind === "pdf");
  const domFiles = usable.filter((file) => file.kind === "dom");
  const gorodFiles = usable.filter((file) => file.kind === "gorod");

  if (!detected.is_dir) {
    const file = detected.files[0];
    if (!file) return { error: "Файл не выбран. Выберите ведомость .xlsx или .pdf." };
    if (file.error) return { error: `Не удалось прочитать файл: ${file.error}` };
    if (file.kind === "pdf") {
      return { files: [{ kind: "pdf", path: file.path }] };
    }
    if (file.kind === "unknown") {
      return { error: "Не удалось определить тип ведомости. Ожидается ведомость ООО «Южный Дом» или ООО «Южный Город»." };
    }
    if (currentMode !== "both" && file.kind !== currentMode) {
      return {
        error: `Выбрана ведомость ${orgLabel(file.kind)}, а режим расчёта — ${orgLabel(currentMode)}. Выберите файл другой организации или измените режим.`,
      };
    }
    return { files: [{ kind: file.kind, path: file.path }] };
  }

  if (currentMode === "dom" || currentMode === "gorod") {
    const candidates = currentMode === "dom" ? domFiles : gorodFiles;
    if (candidates.length > 1) {
      return { error: "В папке несколько исходных ведомостей одной организации. Оставьте одну и повторите расчёт." };
    }
    if (candidates.length === 0 && pdfFiles.length === 0) {
      return { error: `В папке не найдена ведомость ${orgLabel(currentMode)} (.xlsx или .pdf).` };
    }
    const files: PlannedFile[] = [];
    if (candidates[0]) files.push({ kind: currentMode, path: candidates[0].path });
    for (const pdf of pdfFiles) files.push({ kind: "pdf", path: pdf.path });
    return { files, outputDir: detected.path };
  }

  if (domFiles.length > 1 || gorodFiles.length > 1) {
    return {
      error: "В папке несколько исходных ведомостей одной организации. Оставьте по одной ведомости «Дом» и «Город».",
    };
  }
  if (domFiles.length === 0 && gorodFiles.length === 0 && pdfFiles.length === 0) {
    return { error: "В папке не найдены ведомости ТНС (.xlsx или .pdf)." };
  }

  const files: PlannedFile[] = [];
  if (domFiles[0]) files.push({ kind: "dom", path: domFiles[0].path });
  if (gorodFiles[0]) files.push({ kind: "gorod", path: gorodFiles[0].path });
  for (const pdf of pdfFiles) files.push({ kind: "pdf", path: pdf.path });

  const warning =
    domFiles.length === 0 && pdfFiles.length === 0
      ? `Ведомость ${orgLabel("dom")} не найдена — обработана только ${orgLabel("gorod")}.`
      : gorodFiles.length === 0 && pdfFiles.length === 0
        ? `Ведомость ${orgLabel("gorod")} не найдена — обработана только ${orgLabel("dom")}.`
        : undefined;

  return { files, outputDir: detected.path, warning };
};

function MetricCard({
  label,
  value,
  tone,
  icon,
}: {
  label: string;
  value: string;
  tone: string;
  icon: ReactNode;
}) {
  return (
    <div className={`metric tone-${tone}`}>
      <div className="metric-head">
        <span className="metric-label">{label}</span>
        <span className="metric-icon">{icon}</span>
      </div>
      <div className="metric-value">{value}</div>
    </div>
  );
}

function ResultsTable({ rows }: { rows: ProcessResult["preview_rows"] }) {
  if (rows.length === 0) {
    return (
      <div className="results-empty">
        <Cpu className="icon" />
        <div>
          <strong>Результатов пока нет</strong>
          <span>Выберите источник и запустите расчёт — строки ведомости появятся здесь.</span>
        </div>
      </div>
    );
  }

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th className="num">№</th>
            <th>Адрес дома (Объект)</th>
            <th className="num">Энергия День</th>
            <th className="num">Энергия Ночь</th>
            <th className="num">ОДН</th>
            <th className="num">ИТОГО начислено</th>
            <th className="num">Контроль (ст. АВ)</th>
            <th className="num">Отклонение</th>
            <th className="num">Приборы (раб/рез)</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.num}>
              <td className="num">{row.num}</td>
              <td>{row.name}</td>
              <td className="num">{fmt(row.day)}</td>
              <td className="num">{fmt(row.night)}</td>
              <td className="num">{fmt(row.odn)}</td>
              <td className="num strong">{fmt(row.total)}</td>
              <td className="num">{fmt(row.control)}</td>
              <td className={`num ${row.diff === 0 ? "ok" : "bad"}`}>{fmt(row.diff)}</td>
              <td className="num">{`${row.meters_active} раб. / ${row.meters_res} рез.`}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Pipeline({
  sourceReady,
  sourceWarn,
  calculating,
  hasResults,
  onHistory,
  onHelp,
}: {
  sourceReady: boolean;
  sourceWarn: boolean;
  calculating: boolean;
  hasResults: boolean;
  onHistory: () => void;
  onHelp: () => void;
}) {
  const coreLed = calculating ? "busy" : hasResults ? "ok" : "";
  return (
    <section className="pipeline" aria-label="Этапы обработки">
      <div className={`stage-node source ${sourceReady ? "active" : ""}`}>
        <span className="node-orb">
          <FolderInput className="icon" />
        </span>
        <span className="node-copy">
          <span className="node-title">Источник</span>
          <span className="node-sub">.xlsx / .pdf</span>
        </span>
        <span className={`led ${sourceReady ? (sourceWarn ? "warn" : "ok") : ""}`} />
      </div>
      <span className={`stage-link ${sourceReady ? "lit" : ""}`} />
      <div className={`stage-node core ${calculating || hasResults ? "active" : ""}`}>
        <span className="node-orb">
          <Cpu className="icon" />
        </span>
        <span className="node-copy">
          <span className="node-title">Ядро расчёта</span>
          <span className="node-sub">День · Ночь · ОДН</span>
        </span>
        <span className={`led ${coreLed}`} />
      </div>
      <span className={`stage-link ${calculating || hasResults ? "lit" : ""}`} />
      <div className={`stage-node writer ${hasResults && !calculating ? "active" : ""}`}>
        <span className="node-orb">
          <FileSpreadsheet className="icon" />
        </span>
        <span className="node-copy">
          <span className="node-title">Ведомость</span>
          <span className="node-sub">2 листа · SQLite</span>
        </span>
        <span className={`led ${calculating ? "busy" : hasResults ? "ok" : ""}`} />
      </div>
      <div className="pipeline-actions">
        <button className="btn ghost sm" onClick={onHistory}>
          <History className="icon" />
          <span>История</span>
        </button>
        <button className="btn ghost sm" onClick={onHelp}>
          <BookOpen className="icon" />
          <span>Справка</span>
        </button>
      </div>
    </section>
  );
}

export default function App() {
  const [mode, setMode] = useState<Mode>("both");
  const [tab, setTab] = useState<Tab>("dom");
  const [source, setSource] = useState("");
  const [status, setStatus] = useState("Готов к работе");
  const [statusTone, setStatusTone] = useState<LedTone>("idle");
  const [calculating, setCalculating] = useState(false);
  const [progress, setProgress] = useState({ percent: 0, message: "" });
  const [detect, setDetect] = useState<DetectResult | null>(null);
  const [results, setResults] = useState<ResultsMap>({});
  const [helpOpen, setHelpOpen] = useState(false);
  const [helpTab, setHelpTab] = useState<HelpTab>("checks");
  const [historyOpen, setHistoryOpen] = useState(false);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [backupMessage, setBackupMessage] = useState("");
  const [alert, setAlert] = useState<string | null>(null);
  const [hotBlocks, setHotBlocks] = useState<Record<string, boolean>>({});
  const [appVersion, setAppVersion] = useState(packageInfo.version);
  const [updateOpen, setUpdateOpen] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<UpdateInfo | null>(null);
  const [updateChecking, setUpdateChecking] = useState(false);
  const [updateError, setUpdateError] = useState<string | null>(null);

  const blipTimers = useRef<Record<string, number>>({});
  const blip = (block: string) => {
    setHotBlocks((h) => ({ ...h, [block]: true }));
    const prev = blipTimers.current[block];
    if (prev) window.clearTimeout(prev);
    blipTimers.current[block] = window.setTimeout(() => {
      setHotBlocks((h) => ({ ...h, [block]: false }));
    }, 1000);
  };

  const modeRef = useRef<Mode>(mode);
  const processingKindRef = useRef<Tab | null>(null);
  const cancelledRef = useRef(false);
  const lastProgressAt = useRef(0);

  const setStatusLine = (text: string, tone: LedTone = "idle") => {
    setStatus(text);
    setStatusTone(tone);
  };

  useEffect(() => {
    if (!calculating) modeRef.current = mode;
  }, [mode, calculating]);

  useEffect(() => {
    getVersion().then(setAppVersion).catch(() => {});
  }, []);

  useEffect(() => {
    let disposed = false;
    let unlisten: (() => void) | null = null;
    listenProcessProgress((event) => {
      const now = performance.now();
      if (event.percent < 100 && now - lastProgressAt.current < 80) return;
      lastProgressAt.current = now;

      let percent = clamp(event.percent, 0, 100);
      if (modeRef.current === "both" && processingKindRef.current === "dom") {
        percent = clamp(event.percent * 0.45, 5, 45);
      } else if (modeRef.current === "both" && processingKindRef.current === "gorod") {
        percent = clamp(50 + event.percent * 0.45, 50, 95);
      }
      setProgress({ percent, message: event.message });
    })
      .then((stop) => {
        if (disposed) stop();
        else unlisten = stop;
      })
      .catch(() => {
        // A failed listener must not break the UI; progress simply stays at the last value.
      });
    return () => {
      disposed = true;
      if (unlisten) unlisten();
    };
  }, []);

  const visibleTabs: Tab[] = mode === "both" ? ["dom", "gorod"] : [mode];
  const resultTabs = visibleTabs.filter((key) => results[key] !== undefined);
  const activeTab: Tab = visibleTabs.includes(tab) && results[tab] ? tab : (resultTabs[0] ?? visibleTabs[0]);
  const activeResult = results[activeTab];
  const hint = detect ? describeDetect(detect) : { text: DEFAULT_HINT, warn: false };
  const hasResults = Object.keys(results).length > 0;

  const selectSource = async (target: "folder" | "file") => {
    if (calculating) return;
    try {
      const selected = target === "folder" ? await pickFolder() : await pickFile();
      if (!selected) return;
      setSource(selected);
      setDetect(null);
      setResults({});
      setProgress({ percent: 0, message: "" });
      setStatusLine("Проверка исходных данных...", "busy");
      try {
        const detected = await detectStatement(selected);
        setDetect(detected);
        setStatusLine("Готов к работе");
      } catch (error) {
        setStatusLine(errorText(error), "warn");
      }
    } catch (error) {
      setStatusLine(errorText(error), "warn");
    }
  };

  const calculate = async () => {
    if (calculating) return;
    if (!detect) {
      setStatusLine("Сначала выберите файл или папку с исходными данными.", "warn");
      return;
    }
    const plan = planCalculation(detect, mode);
    if ("error" in plan) {
      setStatusLine(plan.error, "warn");
      return;
    }

    const collected: ResultsMap = {};
    const warnings: string[] = plan.warning ? [plan.warning] : [];
    const summaries: string[] = [];
    setCalculating(true);
    setProgress({ percent: 5, message: "Подготовка..." });
    setResults({});
    setStatusLine("Идёт расчёт...", "busy");
    setAlert(null);
    if (plan.files[0] && plan.files[0].kind !== "pdf") setTab(plan.files[0].kind);
    modeRef.current = mode;
    cancelledRef.current = false;

    try {
      for (const [index, file] of plan.files.entries()) {
        if (cancelledRef.current) break;

        if (file.kind === "pdf") {
          processingKindRef.current = null;
          setStatusLine("Расчёт PDF-ведомостей...", "busy");
          const pdfResults = await processPdf({
            sourcePath: file.path,
            outputDir: plan.outputDir,
            mode,
          });
          const pdfWarnings = (pdfResults[0] as { pdf_warnings?: string[] })?.pdf_warnings;
          if (pdfWarnings) warnings.push(...pdfWarnings);
          for (const result of pdfResults) {
            const kind: Tab = result.consumer.toLowerCase().includes("город") ? "gorod" : "dom";
            collected[kind] = result;
            setResults({ ...collected });
            setTab(kind);
            if (result.warning) warnings.push(result.warning);
            if (result.history_warning) warnings.push(result.history_warning);
            summaries.push(
              `${result.consumer} · ${result.period} — домов ${result.houses_count}, итого ${fmt(result.total_all)} кВт*ч`,
            );
            blip("writer");
            blip("balance");
            if (cancelledRef.current) break;
          }
        } else {
          processingKindRef.current = file.kind;
          setStatusLine(`Расчёт ${orgLabel(file.kind)}...`, "busy");

          const result = await processStatement({
            sourcePath: file.path,
            outputDir: plan.outputDir,
          });

          collected[file.kind] = result;
          setResults({ ...collected });
          setTab(file.kind);
          if (result.warning) warnings.push(result.warning);
          if (result.history_warning) warnings.push(result.history_warning);
          summaries.push(`${orgLabel(file.kind)} — домов ${result.houses_count}, ${fmt(result.total_all)} кВт*ч`);
          blip("writer");
          blip("balance");

          if (cancelledRef.current) break;
          if (index < plan.files.length - 1 && file.kind === "dom") {
            setProgress({ percent: 45, message: "Дом готов" });
          }
        }
      }

      if (cancelledRef.current) {
        setStatusLine("Отмена...", "warn");
      } else {
        setProgress({ percent: 100, message: "Готово" });
        if (warnings.length > 0) {
          setAlert(warnings.join("\n"));
          setStatusLine(`Расчёт завершён: ${summaries.join("; ")} (с предупреждениями)`, "warn");
        } else {
          setAlert(null);
          setStatusLine(`Расчёт завершён: ${summaries.join("; ")}`, "ok");
        }
      }
    } catch (error) {
      if (isCancellation(error)) {
        setStatusLine(errorText(error), "warn");
        setProgress({ percent: 0, message: "Отменено" });
      } else {
        const message = errorText(error);
        setAlert(message);
        setStatusLine(message, "error");
        setProgress({ percent: 0, message: "Ошибка" });
      }
    } finally {
      processingKindRef.current = null;
      setCalculating(false);
      cancelledRef.current = false;
    }
  };

  const cancelCalculation = () => {
    cancelledRef.current = true;
    setStatusLine("Отмена...", "warn");
    cancelStatement().catch((error: unknown) => setStatusLine(errorText(error), "warn"));
  };

  const openHistory = async () => {
    setHistoryOpen(true);
    setHistoryLoading(true);
    setHistoryError(null);
    setBackupMessage("");
    try {
      setHistory(await historyList(50));
    } catch (error) {
      setHistoryError(errorText(error));
    } finally {
      setHistoryLoading(false);
    }
  };

  const createBackup = async () => {
    setBackupMessage("Создание бэкапа...");
    try {
      const path = await backupDb();
      setBackupMessage(`Бэкап создан: ${path}`);
    } catch (error) {
      setBackupMessage(errorText(error));
    }
  };

  const checkUpdates = async () => {
    setUpdateOpen(true);
    setUpdateChecking(true);
    setUpdateError(null);
    setUpdateInfo(null);
    try {
      setUpdateInfo(await updateCheck());
    } catch (error) {
      setUpdateError(errorText(error));
    } finally {
      setUpdateChecking(false);
    }
  };

  const openReleasePage = async () => {
    try {
      await openUrl("https://github.com/nazu228/tns-studio/releases/latest");
    } catch (error) {
      setUpdateError(errorText(error));
    }
  };

  const openResultFile = () => {
    if (!activeResult) return;
    openFile(activeResult.target_path).catch((error: unknown) => setStatusLine(errorText(error), "warn"));
  };

  const openResultFolder = () => {
    if (!activeResult) return;
    openFolder(activeResult.target_dir).catch((error: unknown) => setStatusLine(errorText(error), "warn"));
  };

  const backupTone: LedTone = backupMessage.startsWith("Бэкап создан")
    ? "ok"
    : backupMessage.startsWith("Создание")
      ? "busy"
      : backupMessage
        ? "warn"
        : "idle";

  return (
    <div className="app">
      <Board hot={hotBlocks} calculating={calculating} progress={progress.percent} tone={statusTone} />
      <Titlebar
        tone={statusTone}
        label={
          calculating
            ? "СИСТЕМА · РАСЧЁТ"
            : statusTone === "busy"
              ? "СИСТЕМА · ПРОВЕРКА"
              : statusTone === "error"
                ? "СИСТЕМА · ОШИБКА"
                : statusTone === "warn"
                  ? "СИСТЕМА · ВНИМАНИЕ"
                  : "СИСТЕМА · ГОТОВА"
        }
      />

      <main className="shell">
        <div className="stage" aria-hidden="true">
          <span className="stage-tag left">TNS-CALC · DIE REV {appVersion}</span>
          <span className="stage-tag right">X1 12.000 MHz · 3 nm</span>
        </div>

        <section className="console">
          <Pipeline
            sourceReady={detect !== null}
            sourceWarn={hint.warn}
            calculating={calculating}
            hasResults={hasResults}
            onHistory={() => {
              blip("history");
              void openHistory();
            }}
            onHelp={() => {
              blip("decoder");
              setHelpOpen(true);
            }}
          />

          <div className="console-scroll">
            <section className="deck">
              <div className="deck-col">
                <div className="section-head">
                  <span className="section-index">01</span>
                  <h2 className="section-title">Исходные данные</h2>
                  <span className="head-note">
                    COM-01 · {mode === "both" ? "ПАКЕТНЫЙ" : mode === "dom" ? "ДОМ" : "ГОРОД"}
                  </span>
                </div>

                <div className="field">
                  <span className="field-label">
                    <Cpu size={13} />
                    Режим расчёта
                  </span>
                  <div className="mode-cards" role="radiogroup" aria-label="Режим расчёта">
                    <label className={`mode-card ${mode === "both" ? "active" : ""}`}>
                      <input
                        type="radio"
                        name="mode"
                        disabled={calculating}
                        checked={mode === "both"}
                        onChange={() => {
                          setMode("both");
                          blip("core");
                        }}
                      />
                      <span className="mode-radio" />
                      <span className="mode-copy">
                        <span className="mode-title">Пакетный</span>
                        <span className="mode-sub">Дом + Город</span>
                      </span>
                    </label>
                    <label className={`mode-card ${mode === "dom" ? "active" : ""}`}>
                      <input
                        type="radio"
                        name="mode"
                        disabled={calculating}
                        checked={mode === "dom"}
                        onChange={() => {
                          setMode("dom");
                          blip("core");
                        }}
                      />
                      <span className="mode-radio" />
                      <span className="mode-copy">
                        <span className="mode-title">Южный Дом</span>
                        <span className="mode-sub">одна организация</span>
                      </span>
                    </label>
                    <label className={`mode-card ${mode === "gorod" ? "active" : ""}`}>
                      <input
                        type="radio"
                        name="mode"
                        disabled={calculating}
                        checked={mode === "gorod"}
                        onChange={() => {
                          setMode("gorod");
                          blip("core");
                        }}
                      />
                      <span className="mode-radio" />
                      <span className="mode-copy">
                        <span className="mode-title">Южный Город</span>
                        <span className="mode-sub">одна организация</span>
                      </span>
                    </label>
                  </div>
                </div>

                <div className="field">
                  <span className="field-label">
                    <FolderInput size={13} />
                    Источник
                  </span>
                  <div className="source-row">
                    <input
                      className="path-input"
                      value={source}
                      readOnly
                      placeholder="путь не выбран"
                      title={source || undefined}
                    />
                    <button
                      className="btn"
                      disabled={calculating}
                      onClick={() => void selectSource("folder")}
                      onMouseEnter={() => blip("decoder")}
                    >
                      <FolderOpen className="icon" />
                      Выбрать папку
                    </button>
                    <button
                      className="btn"
                      disabled={calculating}
                      onClick={() => void selectSource("file")}
                      onMouseEnter={() => blip("decoder")}
                    >
                      <FileText className="icon" />
                      Выбрать файл
                    </button>
                  </div>
                  <div className={`hint ${hint.warn ? "warn" : ""}`}>
                    {hint.warn ? <TriangleAlert className="icon" /> : <Info className="icon" />}
                    <span>{hint.text}</span>
                  </div>
                </div>
              </div>

              <div className="deck-col">
                <div className="section-head">
                  <span className="section-index">02</span>
                  <h2 className="section-title">Запуск</h2>
                </div>

                <div className="launch-card">
                  <div className="output-preview">
                    <div className="op-row">
                      <FolderOpen className="icon" />
                      <span>Папка и имена файлов создаются автоматически из месяца и номера договора.</span>
                    </div>
                    <div className="op-row mono">
                      <FileSpreadsheet className="icon" />
                      <span>«Месяц Год ТНС» / «Договор_Месяц_Год.xlsx»</span>
                    </div>
                  </div>

                  <button
                    className={`btn calculate${calculating ? " spin" : ""}`}
                    onClick={() => {
                      blip("core");
                      void calculate();
                    }}
                    onMouseEnter={() => blip("core")}
                    disabled={calculating}
                  >
                    {calculating ? <LoaderCircle className="icon" /> : <Zap className="icon" />}
                    {calculating ? "Расчёт идёт..." : "Запуск расчёта"}
                  </button>

                  <div className="launch-note">
                    <span className={`led ${calculating ? "busy" : hasResults ? "ok" : ""}`} />
                    {calculating
                      ? "Идёт расчёт — окно лучше не закрывать"
                      : "Данные обрабатываются локально, без облака"}
                  </div>
                </div>
              </div>
            </section>

            <div className={`telemetry ${statusTone === "idle" ? "" : statusTone}`}>
              <span className={`led ${statusTone === "idle" ? "" : statusTone}`} />
              <span className="telemetry-text" title={status} role="status" aria-live="polite">
                {status}
              </span>
              <span className="telemetry-right">
                {calculating && (
                  <>
                    <span className="telemetry-note">{progress.message}</span>
                    <span className="pct">{Math.round(clamp(progress.percent, 0, 100))}%</span>
                    <button className="btn danger sm" onClick={cancelCalculation}>
                      <XCircle className="icon" />
                      Отменить
                    </button>
                  </>
                )}
              </span>
              <span
                className="telemetry-track"
                role="progressbar"
                aria-label="Прогресс расчёта"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(clamp(progress.percent, 0, 100))}
              >
                <span
                  className="telemetry-fill"
                  style={{ width: `${clamp(progress.percent, 0, 100)}%` }}
                />
              </span>
            </div>

            {alert && (
              <div className="alert-banner" role="alert">
                <TriangleAlert className="icon" />
                <div className="alert-text">
                  {alert.split("\n").map((line, index) => (
                    <div key={index}>{line}</div>
                  ))}
                </div>
                <button className="btn ghost sm alert-close" aria-label="Закрыть предупреждение" onClick={() => setAlert(null)}>
                  <X className="icon" />
                </button>
              </div>
            )}

            <section className="results" onMouseEnter={() => blip("balance")}>
              <div className="results-head">
                <div className="section-head">
                  <span className="section-index">03</span>
                  <h2 className="section-title">Результаты расчёта</h2>
                  <span className="head-note">
                    {activeResult ? `${activeResult.period} · ${activeResult.houses_count} домов` : "ожидание данных"}
                  </span>
                </div>
                <div className="tabs" role="tablist" aria-label="Организация">
                  {visibleTabs.map((key) => (
                    <button
                      key={key}
                      className={`tab ${activeTab === key ? "active" : ""}`}
                      role="tab"
                      aria-selected={activeTab === key}
                      onClick={() => {
                        setTab(key);
                        blip("core");
                      }}
                    >
                      {key === "dom" ? <Home className="icon" /> : <Building2 className="icon" />}
                      {key === "dom" ? "Южный Дом" : "Южный Город"}
                    </button>
                  ))}
                </div>
              </div>

              <div className="metrics">
                <MetricCard
                  label="Энергия день"
                  value={energy(activeResult?.total_day)}
                  tone="day"
                  icon={<Sun className="icon" />}
                />
                <MetricCard
                  label="Энергия ночь"
                  value={energy(activeResult?.total_night)}
                  tone="night"
                  icon={<Moon className="icon" />}
                />
                <MetricCard
                  label="ОДН"
                  value={energy(activeResult?.total_odn)}
                  tone="odn"
                  icon={<Gauge className="icon" />}
                />
                <MetricCard
                  label="Итого начислено"
                  value={energy(activeResult?.total_all)}
                  tone="total"
                  icon={<Sigma className="icon" />}
                />
              </div>

              <ResultsTable rows={activeResult?.preview_rows ?? []} />
            </section>

            <footer className="footer">
              <button
                className="btn"
                onClick={() => {
                  blip("writer");
                  openResultFile();
                }}
                disabled={!activeResult}
              >
                <FileSpreadsheet className="icon" />
                Открыть файл в Excel
              </button>
              <button
                className="btn"
                onClick={() => {
                  blip("writer");
                  openResultFolder();
                }}
                disabled={!activeResult}
              >
                <FolderOpen className="icon" />
                Папка с файлами
              </button>
              <div className="balance">
                Баланс начислений:{" "}
                {activeResult ? (
                  activeResult.balance_ok || activeResult.balance_diff === 0 ? (
                    <span className="ok">
                      <span className="led ok" />
                      сходится
                    </span>
                  ) : (
                    <span className="bad">
                      <span className="led error" />
                      расхождение {fmt(activeResult.balance_diff)}
                    </span>
                  )
                ) : (
                  <span>—</span>
                )}
              </div>
              <button
                className={`btn ghost sm update-btn ${updateChecking ? "spin" : ""}`}
                onClick={() => void checkUpdates()}
                disabled={updateChecking}
                title="Проверить обновления на GitHub"
              >
                <RefreshCw className="icon" />
                Обновления
              </button>
              <div className="version">v{appVersion}</div>
            </footer>
          </div>
        </section>
      </main>


      {helpOpen && (
        <div className="modal-backdrop" onClick={() => setHelpOpen(false)}>
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="help-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-head">
              <BookOpen className="icon" />
              <h2 id="help-title">Справка и аудит</h2>
              <button className="btn ghost alert-close close-btn" aria-label="Закрыть справку" onClick={() => setHelpOpen(false)}>
                <X className="icon" />
              </button>
            </div>
            <div className="modal-tabs">
              <button className={helpTab === "checks" ? "active" : ""} onClick={() => setHelpTab("checks")}>
                <ScanSearch className="icon" />
                Как проверяются файлы и находятся счётчики
              </button>
              <button className={helpTab === "fixes" ? "active" : ""} onClick={() => setHelpTab("fixes")}>
                <ShieldCheck className="icon" />
                Защита от будущих ошибок (Smart Fixes)
              </button>
            </div>
            <div className="modal-body">
              {helpTab === "checks" ? (
                <>
                  <p className="lead">
                    Приложение ищет в ведомости колонку «Тип» и строки 100/101/102: дом, вводной прибор учёта и
                    субабонент.
                  </p>
                  <p>
                    Колонки определяются по заголовкам, а не по жёстким номерам. Если заголовок «Начисленный объём» или
                    «Зона тарифа» не найден, расчёт останавливается с понятной ошибкой.
                  </p>
                  <p>Контроль сходится, когда сумма начислений по приборам совпадает с итоговой строкой ведомости.</p>
                  <p>Все операции выполняются локально через команды Tauri; данные не покидают компьютер.</p>
                </>
              ) : (
                <>
                  <p className="lead">
                    Перед записью результата приложение делает временный файл и атомарно заменяет целевой. Если Excel
                    держит файл открытым, создаётся копия с меткой времени.
                  </p>
                  <p>
                    Перед расчётом проверяются типы строк, зоны тарифа, числовые значения и итоговая строка. Ошибка в
                    одной ячейке не приводит к молчаливой порче файла.
                  </p>
                  <p>
                    История расчётов сохраняется локально в SQLite; облачная синхронизация в новой версии отключена.
                  </p>
                </>
              )}
            </div>
            <div className="modal-foot">
              <button className="btn primary" onClick={() => setHelpOpen(false)}>
                Закрыть
              </button>
            </div>
          </div>
        </div>
      )}

      {historyOpen && (
        <div className="modal-backdrop" onClick={() => setHistoryOpen(false)}>
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="history-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-head">
              <History className="icon" />
              <h2 id="history-title">История расчётов</h2>
              <button className="btn ghost alert-close close-btn" aria-label="Закрыть историю" onClick={() => setHistoryOpen(false)}>
                <X className="icon" />
              </button>
            </div>
            <div className="modal-body">
              {historyLoading ? (
                <div className="history-empty">Загрузка истории...</div>
              ) : historyError ? (
                <div className="history-empty bad">{historyError}</div>
              ) : history.length === 0 ? (
                <div className="history-empty">История расчётов пуста.</div>
              ) : (
                <div className="history-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Период</th>
                        <th>Организация</th>
                        <th className="num">Домов</th>
                        <th className="num">Итого</th>
                        <th className="num">Баланс</th>
                        <th>Файл</th>
                        <th>Дата</th>
                      </tr>
                    </thead>
                    <tbody>
                      {history.map((entry) => (
                        <tr key={entry.id}>
                          <td className="num">
                            {entry.period_month} {entry.period_year}
                          </td>
                          <td>
                            {entry.org_name}
                            <br />
                            <span className="label">договор {entry.contract_number || "—"}</span>
                          </td>
                          <td className="num">{entry.houses_count}</td>
                          <td className="num strong">{fmt(entry.total_all)}</td>
                          <td className={`num ${entry.balance_diff === 0 ? "ok" : "bad"}`}>
                            {entry.balance_diff === 0 ? "сходится" : `расхождение ${fmt(entry.balance_diff)}`}
                          </td>
                          <td>{entry.saved_filename ?? "—"}</td>
                          <td className="num">{entry.calculated_at}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {backupMessage && (
                <div className={`status ${backupTone === "idle" ? "" : backupTone}`}>
                  <span className={`led ${backupTone === "idle" ? "" : backupTone}`} />
                  <span>{backupMessage}</span>
                </div>
              )}
            </div>
            <div className="modal-foot">
              <button className="btn gold backup" onClick={() => { blip("history"); void createBackup(); }}>
                <DatabaseBackup className="icon" />
                Создать бэкап БД
              </button>
              <button className="btn primary" onClick={() => setHistoryOpen(false)}>
                Закрыть
              </button>
            </div>
          </div>
        </div>
      )}

      {updateOpen && (
        <div className="modal-backdrop" onClick={() => setUpdateOpen(false)}>
          <div
            className="modal update-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="update-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-head">
              <RefreshCw className="icon" />
              <h2 id="update-title">Обновления</h2>
              <button
                className="btn ghost alert-close close-btn"
                aria-label="Закрыть обновления"
                onClick={() => setUpdateOpen(false)}
              >
                <X className="icon" />
              </button>
            </div>
            <div className="modal-body">
              {updateChecking ? (
                <div className="history-empty">Проверяем GitHub Releases...</div>
              ) : updateError ? (
                <div className="history-empty bad">{updateError}</div>
              ) : updateInfo && updateInfo.available ? (
                <>
                  <p className="lead">
                    Доступна новая версия <b>v{updateInfo.version}</b>. У вас установлена v{updateInfo.current_version}.
                  </p>
                  {updateInfo.date && <div className="update-meta">Опубликовано: {updateInfo.date}</div>}
                  {updateInfo.body && <pre className="update-notes">{updateInfo.body}</pre>}
                  <p className="update-hint">
                    Установщик скачается со страницы GitHub Releases. История, настройки и база данных сохранятся.
                  </p>
                </>
              ) : (
                <p className="lead">У вас последняя версия — v{appVersion}.</p>
              )}
            </div>
            <div className="modal-foot">
              {updateInfo && updateInfo.available && !updateChecking && !updateError && (
                <button
                  className="btn primary"
                  onClick={() => {
                    blip("writer");
                    void openReleasePage();
                  }}
                >
                  <Download className="icon" />
                  Скачать с GitHub
                </button>
              )}
              <button className="btn" onClick={() => setUpdateOpen(false)}>
                Закрыть
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
