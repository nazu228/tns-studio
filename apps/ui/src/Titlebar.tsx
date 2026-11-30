import { Microchip, Minus, Square, X } from "lucide-react";
import { getCurrentWindow } from "@tauri-apps/api/window";

export type LedTone = "idle" | "busy" | "ok" | "warn" | "error";

const inTauri = "__TAURI_INTERNALS__" in window;

/** Стеклянный титлбар: бренд-чип, LED состояния, кнопки окна.
 *  data-tauri-drag-region не наследуется на детей — вешаем на каждый слой. */
export function Titlebar({ tone, label }: { tone: LedTone; label: string }) {
  return (
    <header className="titlebar" data-tauri-drag-region>
      <div className="titlebar-brand" data-tauri-drag-region>
        <div className="brand-mark" data-tauri-drag-region>
          <Microchip size={14} />
        </div>
        <div data-tauri-drag-region>
          <div className="brand-name">
            ТНС <span className="accent">ЭНЕРГО</span>
          </div>
          <div className="brand-sub">Студия расчёта начислений</div>
        </div>
      </div>
      <div className="titlebar-led" data-tauri-drag-region>
        <span className={`led ${tone === "idle" ? "" : tone}`} />
        {label}
      </div>
      <div className="titlebar-spacer" data-tauri-drag-region />
      {inTauri && (
        <div className="win-controls">
          <button className="win-btn" title="Свернуть" aria-label="Свернуть окно" onClick={() => getCurrentWindow().minimize()}>
            <Minus size={15} />
          </button>
          <button className="win-btn" title="Развернуть" aria-label="Развернуть окно" onClick={() => getCurrentWindow().toggleMaximize()}>
            <Square size={12} />
          </button>
          <button className="win-btn close" title="Закрыть" aria-label="Закрыть окно" onClick={() => getCurrentWindow().close()}>
            <X size={16} />
          </button>
        </div>
      )}
    </header>
  );
}
