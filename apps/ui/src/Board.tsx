const copper = (alpha: number) => `rgba(165, 106, 53, ${alpha})`;
const gold = (alpha: number) => `rgba(184, 145, 46, ${alpha})`;
const silk = (alpha: number) => `rgba(91, 103, 121, ${alpha})`;
const cyan = (alpha: number) => `rgba(6, 182, 212, ${alpha})`;

const mono = "JetBrains Mono Variable, Consolas, monospace";

type Via = { x: number; y: number; r?: number };
type Cap = { x: number; y: number };

/** Переходное отверстие: кольцо + отверстие (как на реальной плате) */
const vias = (points: Via[]) =>
  points.map((p) => (
    <g key={`v${p.x}-${p.y}`}>
      <circle cx={p.x} cy={p.y} r={p.r ?? 5} fill="rgba(255,255,255,0.6)" stroke={copper(0.7)} strokeWidth="1.2" />
      <circle cx={p.x} cy={p.y} r={(p.r ?? 5) * 0.34} fill={copper(0.8)} />
    </g>
  ));

/** Развязывающий конденсатор у вывода питания блока */
const caps = (points: Cap[]) =>
  points.map((p) => (
    <g key={`c${p.x}-${p.y}`}>
      <circle cx={p.x} cy={p.y} r="6.5" fill="rgba(255,255,255,0.75)" stroke={copper(0.75)} strokeWidth="1.1" />
      <line x1={p.x - 4} y1={p.y - 2.6} x2={p.x - 4} y2={p.y + 2.6} stroke={silk(0.7)} strokeWidth="1.4" />
      <line x1={p.x + 4} y1={p.y - 2.6} x2={p.x + 4} y2={p.y + 2.6} stroke={silk(0.7)} strokeWidth="1.4" />
    </g>
  ));

type BlockDef = {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  sub: string;
  rows?: number;
  cols?: number;
};

/** Функциональный блок флорплана: силовое кольцо + массив ячеек + шильдик */
function Block({ x, y, w, h, label, sub, rows = 3, cols = 8 }: BlockDef) {
  const cells = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      cells.push(
        <rect
          key={`b-${label}-${r}-${c}`}
          x={x + 10 + c * ((w - 20) / cols)}
          y={y + 34 + r * ((h - 44) / rows)}
          width={(w - 20) / cols - 3}
          height={(h - 44) / rows - 4}
          fill="rgba(255,255,255,0.45)"
          stroke={silk(0.3)}
          strokeWidth="0.7"
        />,
      );
    }
  }
  return (
    <g>
      {/* силовое кольцо VDD вокруг блока */}
      <rect x={x - 6} y={y - 6} width={w + 12} height={h + 12} rx="4" fill="none" stroke={copper(0.35)} strokeWidth="2.4" />
      {[
        { cx: x - 6, cy: y - 6 },
        { cx: x + w + 6, cy: y - 6 },
        { cx: x - 6, cy: y + h + 6 },
        { cx: x + w + 6, cy: y + h + 6 },
      ].map((p) => (
        <circle key={`ring-${label}-${p.cx}-${p.cy}`} cx={p.cx} cy={p.cy} r="3.2" fill={copper(0.55)} />
      ))}
      {/* корпус блока */}
      <rect x={x} y={y} width={w} height={h} rx="3" fill="rgba(255,255,255,0.5)" stroke={copper(0.6)} strokeWidth="1.3" />
      {cells}
      <text x={x + 10} y={y + 15} fontFamily={mono} fontSize="10" letterSpacing="1.5" fill={copper(0.95)}>
        {label}
      </text>
      <text x={x + 10} y={y + 28} fontFamily={mono} fontSize="7.5" letterSpacing="1" fill={silk(0.7)}>
        {sub}
      </text>
    </g>
  );
}

/** Параллельная шина данных: count линий шагом pitch, 45°-вход в приёмник */
function bus({ x1, y1, x2, y2, count, pitch = 9 }: { x1: number; y1: number; x2: number; y2: number; count: number; pitch?: number }) {
  const lines = [];
  const midX = (x1 + x2) / 2;
  for (let i = 0; i < count; i++) {
    const o = i * pitch - ((count - 1) * pitch) / 2;
    lines.push(
      <path
        key={`bus-${x1}-${y1}-${i}`}
        d={`M ${x1} ${y1 + o} H ${midX - 14} L ${midX} ${y2 + o} H ${x2}`}
        fill="none"
        stroke={copper(0.5 - i * 0.02)}
        strokeWidth="1.3"
      />,
    );
  }
  return <g>{lines}</g>;
}

/** Штриховка земляного полигона (hatch) в углу кристалла */
function groundHatch({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  const step = 9;
  const diag = [];
  for (let i = -h; i < w + h; i += step) {
    diag.push(
      <line
        key={`d${i}`}
        x1={x + Math.max(0, i)}
        y1={y + Math.max(0, -i)}
        x2={x + Math.min(w, i + h)}
        y2={y + Math.min(h, h + Math.min(0, w - i))}
        stroke={silk(0.14)}
        strokeWidth="0.8"
      />,
    );
  }
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill="none" stroke={silk(0.25)} strokeWidth="0.9" strokeDasharray="4 3" />
      {diag}
    </g>
  );
}

/** Силовая шина: толстая медь */
const rail = (d: string, width = 2.8) => <path d={d} fill="none" stroke={copper(0.55)} strokeWidth={width} />;

/** Die-shot кристалла TNS-CALC: флорплан повторяет архитектуру приложения.
 *  DECODER (1C/PDF) → CALC CORE (День/Ночь/ОДН) → BALANCE CHK → WRITER → HISTORY. */
export function Board() {
  return (
    <>
      <div className="substrate" />
      <div className="board" aria-hidden="true">
        <svg viewBox="0 0 1280 880" preserveAspectRatio="xMidYMid slice">
          {/* Граница кристалла */}
          <rect x="14" y="58" width="1252" height="768" rx="6" fill="none" stroke={silk(0.4)} strokeWidth="1.2" strokeDasharray="10 6" />
          <text x="24" y="78" fontFamily={mono} fontSize="9" letterSpacing="2" fill={silk(0.6)}>
            TNS-CALC · DIE REV 0.2.2
          </text>

          {/* Флорплан */}
          <Block x={40} y={120} w={190} h={150} label="DECODER" sub="1C XLSX · PDFium" rows={3} cols={6} />
          <Block x={300} y={120} w={270} h={330} label="CALC CORE" sub="ДЕНЬ · НОЧЬ · ОДН" rows={3} cols={8} />
          <Block x={640} y={120} w={190} h={180} label="BALANCE CHK" sub="ст. АВ · 0.000" rows={3} cols={5} />
          <Block x={920} y={120} w={210} h={160} label="WRITER" sub="Сводка · Ведомость ЭП" rows={2} cols={7} />
          <Block x={920} y={350} w={210} h={150} label="HISTORY" sub="SQLite · бэкап" rows={3} cols={7} />
          <Block x={640} y={380} w={190} h={120} label="PLL" sub="X1 12MHz · clk" rows={2} cols={5} />
          <Block x={300} y={530} w={270} h={110} label="LDO 5V" sub="power · GND" rows={2} cols={9} />

          {/* Ядро: подписи трёх исполнительных устройств */}
          {["ALU ДЕНЬ", "ALU НОЧЬ", "ALU ОДН"].map((t, i) => (
            <text key={t} x={315} y={165 + i * 96} fontFamily={mono} fontSize="7" letterSpacing="1" fill={copper(0.7)}>
              {t}
            </text>
          ))}

          {/* Шины данных между блоками */}
          {bus({ x1: 230, y1: 190, x2: 300, y2: 190, count: 6 })}
          {bus({ x1: 570, y1: 165, x2: 640, y2: 165, count: 5 })}
          {bus({ x1: 830, y1: 165, x2: 920, y2: 165, count: 4 })}
          {/* CORE → WRITER: обходной маршрут под BALANCE CHK */}
          <path d="M 570 350 H 610 L 640 320 H 880 L 920 290" fill="none" stroke={copper(0.5)} strokeWidth="1.3" />
          <path d="M 570 362 H 616 L 646 332 H 886 L 920 302" fill="none" stroke={copper(0.45)} strokeWidth="1.3" />
          <path d="M 570 374 H 622 L 652 344 H 892 L 920 314" fill="none" stroke={copper(0.4)} strokeWidth="1.3" />
          {/* CORE → HISTORY: длинная связка вниз и вправо */}
          <path d="M 400 450 V 600 H 880 L 920 500" fill="none" stroke={copper(0.45)} strokeWidth="1.3" />
          <path d="M 412 450 V 612 H 892 L 920 512" fill="none" stroke={copper(0.4)} strokeWidth="1.3" />
          {/* PLL → CORE: тактовые линии */}
          {bus({ x1: 640, y1: 440, x2: 570, y2: 440, count: 3, pitch: 11 })}
          {/* LDO → CORE: силовые линии питания */}
          {rail("M 430 530 V 450")}
          {rail("M 448 530 V 458")}
          {rail("M 462 530 V 466")}
          {/* LDO → WRITER/HISTORY: правая силовая магистраль */}
          {rail("M 570 570 H 1180")}
          {rail("M 570 584 H 1180")}

          {/* Конденсаторы у выводов питания блоков */}
          {caps([
            { x: 288, y: 108 },
            { x: 548, y: 108 },
            { x: 582, y: 450 },
            { x: 908, y: 108 },
            { x: 908, y: 338 },
            { x: 1154, y: 338 },
          ])}

          {/* Переходные отверстия на изгибах шин */}
          {vias([
            { x: 610, y: 320 },
            { x: 880, y: 320 },
            { x: 400, y: 600 },
            { x: 880, y: 600 },
            { x: 920, y: 290 },
            { x: 430, y: 458 },
          ])}

          {/* Земляные полигоны со штриховкой */}
          {groundHatch({ x: 40, y: 640, w: 220, h: 150 })}
          {groundHatch({ x: 640, y: 640, w: 220, h: 150 })}

          {/* IO-кольцо: приёмники-пальцы по нижней кромке */}
          {Array.from({ length: 25 }, (_, i) => 440 + i * 16).map((x) => (
            <rect key={`fin${x}`} x={x} y="838" width="8" height="42" rx="1" fill={gold(0.3)} stroke={gold(0.6)} strokeWidth="0.8" />
          ))}
          <text x="410" y="830" textAnchor="end" fontFamily={mono} fontSize="8" letterSpacing="2" fill={silk(0.6)}>
            IO · AC IN
          </text>
          {/* IO-стабы: входы слева, выходы справа */}
          {Array.from({ length: 6 }, (_, i) => 130 + i * 24).map((y) => (
            <g key={`iol${y}`}>
              <rect x="4" y={y - 3} width="14" height="7" rx="1.5" fill={gold(0.3)} stroke={gold(0.6)} strokeWidth="0.8" />
              <path d={`M 18 ${y} H 40`} fill="none" stroke={copper(0.5)} strokeWidth="1.2" />
            </g>
          ))}
          <text x="40" y="290" fontFamily={mono} fontSize="7.5" letterSpacing="1.5" fill={silk(0.6)}>
            1C IN
          </text>
          {Array.from({ length: 6 }, (_, i) => 130 + i * 24).map((y) => (
            <g key={`ior${y}`}>
              <rect x="1262" y={y - 3} width="14" height="7" rx="1.5" fill={cyan(0.35)} stroke={cyan(0.7)} strokeWidth="0.8" />
              <path d={`M 1130 ${y} H 1262`} fill="none" stroke={copper(0.45)} strokeWidth="1.2" />
            </g>
          ))}
          <text x="1264" y="290" textAnchor="end" fontFamily={mono} fontSize="7.5" letterSpacing="1.5" fill={silk(0.6)}>
            XLSX OUT
          </text>

          {/* Реперные точки (фидуциалы) */}
          {[
            { x: 34, y: 34 },
            { x: 1246, y: 34 },
            { x: 34, y: 846 },
            { x: 1246, y: 846 },
          ].map((f) => (
            <g key={`fid${f.x}-${f.y}`}>
              <circle cx={f.x} cy={f.y} r="9" fill="none" stroke={silk(0.45)} strokeWidth="1" />
              <circle cx={f.x} cy={f.y} r="3.4" fill={copper(0.5)} />
              <line x1={f.x - 13} y1={f.y} x2={f.x - 9} y2={f.y} stroke={silk(0.45)} strokeWidth="1" />
              <line x1={f.x + 9} y1={f.y} x2={f.x + 13} y2={f.y} stroke={silk(0.45)} strokeWidth="1" />
              <line x1={f.x} y1={f.y - 13} x2={f.x} y2={f.y - 9} stroke={silk(0.45)} strokeWidth="1" />
              <line x1={f.x} y1={f.y + 9} x2={f.x} y2={f.y + 13} stroke={silk(0.45)} strokeWidth="1" />
            </g>
          ))}

          {/* Шильдик шины дом/город */}
          <text x="16" y="700" fontFamily={mono} fontSize="8" letterSpacing="2" fill={silk(0.55)}>
            DOM BUS · GOROD BUS
          </text>
          <text x="1264" y="700" textAnchor="end" fontFamily={mono} fontSize="8" letterSpacing="2" fill={silk(0.55)}>
            SQLITE NEAR
          </text>
        </svg>
      </div>
      <div className="vignette" />
    </>
  );
}
