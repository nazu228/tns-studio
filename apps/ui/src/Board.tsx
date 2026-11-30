import type { ReactNode } from "react";

const copper = (alpha: number) => `rgba(165, 106, 53, ${alpha})`;
const gold = (alpha: number) => `rgba(184, 145, 46, ${alpha})`;
const silk = (alpha: number) => `rgba(91, 103, 121, ${alpha})`;
const cyan = (alpha: number) => `rgba(6, 182, 212, ${alpha})`;

const mono = "JetBrains Mono Variable, Consolas, monospace";

export type HotBlocks = Record<string, boolean>;

type Tex = "sram" | "logic" | "grid" | "db" | "pll" | "coil" | "none";

/** Детерминированный ГПСЧ (одинаковая картинка при каждом рендере) */
const lcg = (seed: number) => {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s % 1000) / 1000;
  };
};

/** Текстура функциональной зоны блока — как на снимках кристалла */
function TexArea({ x, y, w, h, tex, seed = 7 }: { x: number; y: number; w: number; h: number; tex: Tex; seed?: number }) {
  const els = [];
  if (tex === "sram") {
    for (let yy = y + 4; yy < y + h - 2; yy += 4) {
      els.push(<line key={`s${yy}`} x1={x + 3} y1={yy} x2={x + w - 3} y2={yy} stroke={silk(0.3)} strokeWidth="0.7" />);
    }
    els.push(<line key="sense" x1={x + w - 12} y1={y + 3} x2={x + w - 12} y2={y + h - 3} stroke={copper(0.5)} strokeWidth="1.6" />);
    els.push(<line key="word" x1={x + 14} y1={y + 3} x2={x + 14} y2={y + h - 3} stroke={copper(0.35)} strokeWidth="1.2" />);
  }
  if (tex === "logic") {
    const rnd = lcg(seed);
    for (let i = 0; i < 90; i++) {
      const px = x + 3 + rnd() * (w - 9);
      const py = y + 3 + rnd() * (h - 9);
      const pw = 2 + rnd() * 6;
      els.push(<rect key={`l${i}`} x={px} y={py} width={pw} height={pw * 0.72} fill={rnd() > 0.82 ? copper(0.3) : silk(0.24)} />);
    }
  }
  if (tex === "grid") {
    for (let c = 0; x + 6 + c * 17 < x + w - 10; c++) {
      for (let r = 0; y + 6 + r * 13 < y + h - 10; r++) {
        els.push(
          <rect
            key={`g${c}-${r}`}
            x={x + 6 + c * 17}
            y={y + 6 + r * 13}
            width="12"
            height="8"
            fill="rgba(255,255,255,0.55)"
            stroke={silk(0.26)}
            strokeWidth="0.6"
          />,
        );
      }
    }
  }
  if (tex === "db") {
    const rowH = (h - 12) / 4;
    for (let r = 0; r < 4; r++) {
      els.push(
        <rect key={`d${r}`} x={x + 5} y={y + 5 + r * rowH} width={w - 10} height={rowH - 4} rx="5" fill="rgba(255,255,255,0.55)" stroke={silk(0.3)} strokeWidth="0.8" />,
      );
      els.push(<line key={`dl${r}`} x1={x + 12} y1={y + 5 + r * rowH + rowH / 2 - 2} x2={x + w - 30} y2={y + 5 + r * rowH + rowH / 2 - 2} stroke={silk(0.35)} strokeWidth="0.8" />);
    }
  }
  if (tex === "pll") {
    [9, 17, 25].forEach((rr, i) =>
      els.push(<circle key={`p${i}`} cx={x + 34} cy={y + h / 2 + 6} r={rr} fill="none" stroke={copper(0.5)} strokeWidth="1" />),
    );
    els.push(<rect key="vco" x={x + w - 56} y={y + h / 2 - 6} width="30" height="14" rx="3" fill="rgba(255,255,255,0.7)" stroke={silk(0.5)} strokeWidth="0.9" />);
  }
  if (tex === "coil") {
    let d = `M ${x + 10} ${y + h / 2}`;
    for (let i = 0; i < 8; i++) d += ` c 8 -10 16 -10 24 0`;
    els.push(<path key="coil" d={d} fill="none" stroke={copper(0.6)} strokeWidth="2.2" />);
    els.push(<rect key="capw" x={x + w - 48} y={y + h / 2 - 11} width="30" height="22" rx="4" fill="rgba(255,255,255,0.75)" stroke={copper(0.6)} strokeWidth="1.1" />);
    els.push(<line key="capp" x1={x + w - 48} y1={y + h / 2 - 11} x2={x + w - 48} y2={y + h / 2 + 11} stroke={copper(0.8)} strokeWidth="1.6" />);
  }
  return <g>{els}</g>;
}

type BlockProps = {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  sub: string;
  tex: Tex;
  hot: boolean;
  seed?: number;
  children?: ReactNode;
};

/** Функциональный блок: силовые кольца, корпус, текстура зоны, шильдик */
function Block({ id, x, y, w, h, label, sub, tex, hot, seed }: BlockProps) {
  return (
    <g className={`blk ${hot ? "hot" : ""}`}>
      {/* кольца питания и земли */}
      <rect className="blk-ring" x={x - 7} y={y - 7} width={w + 14} height={h + 14} rx="5" fill="none" stroke={copper(0.4)} strokeWidth="2.6" />
      <rect x={x - 3.5} y={y - 3.5} width={w + 7} height={h + 7} rx="3" fill="none" stroke={silk(0.32)} strokeWidth="1" />
      {[
        { cx: x - 7, cy: y - 7 },
        { cx: x + w + 7, cy: y - 7 },
        { cx: x - 7, cy: y + h + 7 },
        { cx: x + w + 7, cy: y + h + 7 },
      ].map((p) => (
        <circle key={`pad${p.cx}-${p.cy}`} cx={p.cx} cy={p.cy} r="3.4" fill="url(#goldPad)" />
      ))}
      {/* корпус */}
      <rect x={x} y={y} width={w} height={h} rx="3" fill="rgba(255,255,255,0.58)" stroke={copper(0.65)} strokeWidth="1.3" />
      {/* свечение при активности */}
      <rect className="hot-fill" x={x} y={y} width={w} height={h} rx="3" fill="rgba(6,182,212,0.12)" />
      {/* шильдик */}
      <text x={x + 10} y={y + 15} fontFamily={mono} fontSize="10" letterSpacing="1.5" fill={copper(0.95)}>
        {label}
      </text>
      <text x={x + 10} y={y + 28} fontFamily={mono} fontSize="7.5" letterSpacing="1" fill={silk(0.7)}>
        {sub}
      </text>
      {/* функциональная зона */}
      <TexArea x={x + 5} y={y + 34} w={w - 10} h={h - 40} tex={tex} seed={seed} />
      <title>{id.toUpperCase()}</title>
    </g>
  );
}

/** SRAM-подобная зона ALU ядра с мерцанием ячеек (живой транзисторный шум) */
function AluZone({ x, y, w, h, label, seed }: { x: number; y: number; w: number; h: number; label: string; seed: number }) {
  const rnd = lcg(seed);
  const flickers = Array.from({ length: 4 }, (_, i) => {
    const px = x + 6 + rnd() * (w - 14);
    const py = y + 4 + rnd() * (h - 8);
    return <rect key={`f${i}`} className="flick" x={px} y={py} width="3.2" height="2.2" fill={cyan(0.85)} style={{ animationDelay: `${(seed + i * 31) % 29 / 10}s` }} />;
  });
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="2" fill="rgba(255,255,255,0.35)" stroke={silk(0.25)} strokeWidth="0.8" />
      <TexArea x={x} y={y} w={w} h={h} tex="sram" seed={seed} />
      {flickers}
      <text x={x + 6} y={y + 11} fontFamily={mono} fontSize="7" letterSpacing="1" fill={copper(0.75)}>
        {label}
      </text>
    </g>
  );
}

/** Развязывающий конденсатор с объёмной тенью */
const Cap = ({ x, y }: { x: number; y: number }) => (
  <g>
    <ellipse cx={x + 1.5} cy={y + 3} rx="7" ry="3" fill="rgba(70,90,125,0.25)" filter="url(#soft)" />
    <circle cx={x} cy={y} r="6.5" fill="url(#capBody)" stroke={copper(0.75)} strokeWidth="1.1" />
    <line x1={x - 4} y1={y - 2.6} x2={x - 4} y2={y + 2.6} stroke={silk(0.7)} strokeWidth="1.4" />
    <line x1={x + 4} y1={y - 2.6} x2={x + 4} y2={y + 2.6} stroke={silk(0.7)} strokeWidth="1.4" />
  </g>
);

/** Переходное отверстие: кольцо + отверстие */
const Via = ({ x, y }: { x: number; y: number }) => (
  <g>
    <circle cx={x} cy={y} r="5" fill="rgba(255,255,255,0.6)" stroke={copper(0.7)} strokeWidth="1.2" />
    <circle cx={x} cy={y} r="1.7" fill={copper(0.8)} />
  </g>
);

/** Параллельная шина данных со 45°-входом */
function Bus({ x1, y1, x2, y2, count, pitch = 9, hot }: { x1: number; y1: number; x2: number; y2: number; count: number; pitch?: number; hot?: boolean }) {
  const midX = (x1 + x2) / 2;
  return (
    <g className={hot ? "bus-hot" : ""}>
      {Array.from({ length: count }, (_, i) => {
        const o = i * pitch - ((count - 1) * pitch) / 2;
        return <path key={i} d={`M ${x1} ${y1 + o} H ${midX - 14} L ${midX} ${y2 + o} H ${x2}`} fill="none" stroke={copper(0.5 - i * 0.02)} strokeWidth="1.3" />;
      })}
    </g>
  );
}

/** Die-shot кристалла TNS-CALC. Флорплан = архитектура приложения,
 *  блоки зажигаются от действий пользователя и хода расчёта. */
export function Board({ hot, calculating }: { hot: HotBlocks; calculating: boolean }) {
  const is = (id: string) => hot?.[id] === true;
  return (
    <>
      <div className="substrate" />
      <div className="board" aria-hidden="true">
        <svg viewBox="0 0 1280 880" preserveAspectRatio="xMidYMid slice">
          <defs>
            <filter id="soft" x="-60%" y="-60%" width="220%" height="220%">
              <feGaussianBlur stdDeviation="1.6" />
            </filter>
            <radialGradient id="goldPad" cx="0.38" cy="0.32">
              <stop offset="0" stopColor="#f7e6ae" />
              <stop offset="0.55" stopColor="#d9b45a" />
              <stop offset="1" stopColor="#8a6a1e" />
            </radialGradient>
            <radialGradient id="capBody" cx="0.35" cy="0.3">
              <stop offset="0" stopColor="#ffffff" />
              <stop offset="0.6" stopColor="#dde5ee" />
              <stop offset="1" stopColor="#b7c2d2" />
            </radialGradient>
            <linearGradient id="dieSheen" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#ffffff" stopOpacity="0.5" />
              <stop offset="0.32" stopColor="#ffffff" stopOpacity="0" />
              <stop offset="0.68" stopColor="#06b6d4" stopOpacity="0.05" />
              <stop offset="1" stopColor="#b8912e" stopOpacity="0.06" />
            </linearGradient>
            <pattern id="grainDots" width="22" height="22" patternUnits="userSpaceOnUse">
              <circle cx="4" cy="6" r="0.7" fill="#5b6779" opacity="0.14" />
              <circle cx="15" cy="13" r="0.6" fill="#5b6779" opacity="0.1" />
              <circle cx="9" cy="19" r="0.5" fill="#5b6779" opacity="0.12" />
            </pattern>
          </defs>

          {/* Подложка кристалла */}
          <rect x="14" y="58" width="1252" height="768" rx="6" fill="rgba(255,255,255,0.22)" />
          <rect x="14" y="58" width="1252" height="768" rx="6" fill="none" stroke={silk(0.45)} strokeWidth="1.2" strokeDasharray="10 6" />
          <text x="24" y="80" fontFamily={mono} fontSize="9" letterSpacing="2" fill={silk(0.65)}>
            TNS-CALC · DIE REV 0.2.2
          </text>

          {/* Флорплан */}
          <Block id="decoder" x={40} y={120} w={190} h={150} label="DECODER" sub="1C XLSX · PDFium" tex="logic" seed={11} hot={is("decoder")} />
          <Block id="balance" x={640} y={120} w={190} h={180} label="BALANCE CHK" sub="ст. АВ · 0.000" tex="grid" seed={23} hot={is("balance")} />
          <Block id="writer" x={920} y={120} w={210} h={160} label="WRITER" sub="Сводка · Ведомость ЭП" tex="grid" seed={31} hot={is("writer")} />
          <Block id="history" x={920} y={350} w={210} h={150} label="HISTORY" sub="SQLite · бэкап" tex="db" seed={41} hot={is("history")} />

          {/* Ядро: три ALU с SRAM-массивами и мерцанием */}
          <Block id="core" x={300} y={120} w={270} h={330} label="CALC CORE" sub="ДЕНЬ · НОЧЬ · ОДН" tex="none" hot={is("core") || calculating}>
            <AluZone x={308} y={152} w={254} h={86} label="ALU ДЕНЬ" seed={5} />
            <AluZone x={308} y={244} w={254} h={86} label="ALU НОЧЬ" seed={17} />
            <AluZone x={308} y={336} w={254} h={86} label="ALU ОДН" seed={29} />
          </Block>

          {/* PLL: генератор тактов — пульсирует всегда */}
          <Block id="pll" x={640} y={380} w={190} h={120} label="PLL" sub="X1 12MHz · clk" tex="pll" hot={is("pll") || calculating}>
            <circle className="pll-ring" cx={674} cy={446} r="30" fill="none" stroke={cyan(0.7)} strokeWidth="1.4" />
            <circle className="pll-ring" cx={674} cy={446} r="30" fill="none" stroke={cyan(0.5)} strokeWidth="1.1" style={{ animationDelay: "1.2s" }} />
          </Block>

          <Block id="power" x={300} y={530} w={270} h={110} label="LDO 5V" sub="power · GND" tex="coil" hot={calculating} />

          {/* Шины данных */}
          <Bus x1={230} y1={190} x2={300} y2={190} count={6} hot={is("decoder")} />
          <Bus x1={570} y1={165} x2={640} y2={165} count={5} hot={calculating} />
          <Bus x1={830} y1={165} x2={920} y2={165} count={4} hot={is("balance") || is("writer")} />
          {/* CORE → WRITER: обходной маршрут */}
          <g className={calculating ? "bus-hot" : ""}>
            <path d="M 570 350 H 610 L 640 320 H 880 L 920 290" fill="none" stroke={copper(0.5)} strokeWidth="1.3" />
            <path d="M 570 362 H 616 L 646 332 H 886 L 920 302" fill="none" stroke={copper(0.45)} strokeWidth="1.3" />
            <path d="M 570 374 H 622 L 652 344 H 892 L 920 314" fill="none" stroke={copper(0.4)} strokeWidth="1.3" />
          </g>
          {/* CORE → HISTORY */}
          <g className={is("history") ? "bus-hot" : ""}>
            <path d="M 400 450 V 600 H 880 L 920 500" fill="none" stroke={copper(0.45)} strokeWidth="1.3" />
            <path d="M 412 450 V 612 H 892 L 920 512" fill="none" stroke={copper(0.4)} strokeWidth="1.3" />
          </g>
          {/* Такты: PLL → CORE (текут всегда) */}
          {Array.from({ length: 3 }, (_, i) => (
            <path
              key={`clk${i}`}
              className="bus-line"
              d={`M 640 ${424 + i * 11} H 610 L 596 ${438 + i * 11} H 570`}
              fill="none"
              stroke={cyan(0.55)}
              strokeWidth="1.2"
              style={{ animationDelay: `${i * 0.4}s` }}
            />
          ))}
          {/* Питание: LDO → CORE и правая магистраль */}
          <g className={calculating ? "bus-hot" : ""}>
            <path d="M 430 530 V 450" fill="none" stroke={copper(0.6)} strokeWidth="2.8" />
            <path d="M 448 530 V 458" fill="none" stroke={copper(0.55)} strokeWidth="2.6" />
            <path d="M 462 530 V 466" fill="none" stroke={copper(0.5)} strokeWidth="2.4" />
            <path d="M 570 570 H 1180" fill="none" stroke={copper(0.5)} strokeWidth="2.8" />
            <path d="M 570 584 H 1180" fill="none" stroke={copper(0.45)} strokeWidth="2.6" />
          </g>

          {/* Конденсаторы у выводов питания */}
          <Cap x={288} y={108} />
          <Cap x={548} y={108} />
          <Cap x={582} y={450} />
          <Cap x={908} y={108} />
          <Cap x={908} y={338} />
          <Cap x={1154} y={338} />

          {/* Переходные отверстия */}
          <Via x={610} y={320} />
          <Via x={880} y={320} />
          <Via x={400} y={600} />
          <Via x={880} y={600} />
          <Via x={920} y={290} />
          <Via x={430} y={458} />

          {/* Земляные полигоны */}
          {[
            { x: 40, y: 640 },
            { x: 640, y: 640 },
          ].map((z) => (
            <g key={`gnd${z.x}`}>
              <rect x={z.x} y={z.y} width={220} height={150} fill="none" stroke={silk(0.28)} strokeWidth="0.9" strokeDasharray="4 3" />
              {Array.from({ length: 34 }, (_, i) => (
                <line
                  key={`gh${i}`}
                  x1={z.x + Math.max(0, i * 9 - 150)}
                  y1={z.y + Math.min(150, Math.max(0, 150 - i * 9))}
                  x2={z.x + Math.min(220, i * 9)}
                  y2={z.y + Math.max(0, Math.min(150, i * 9))}
                  stroke={silk(0.13)}
                  strokeWidth="0.8"
                />
              ))}
            </g>
          ))}

          {/* IO-кольцо: золотые площадки по краям кристалла */}
          {Array.from({ length: 7 }, (_, i) => 130 + i * 22).map((y) => (
            <g key={`iol${y}`}>
              <circle cx={27} cy={y} r="5" fill="url(#goldPad)" stroke={copper(0.6)} strokeWidth="0.8" />
              <path d={`M 32 ${y} H 40`} fill="none" stroke={copper(0.55)} strokeWidth="1.2" />
            </g>
          ))}
          <text x="40" y="300" fontFamily={mono} fontSize="7.5" letterSpacing="1.5" fill={silk(0.6)}>
            1C IN
          </text>
          {[...Array.from({ length: 7 }, (_, i) => 130 + i * 22), ...Array.from({ length: 5 }, (_, i) => 370 + i * 22)].map((y) => (
            <g key={`ior${y}`}>
              <circle cx={1253} cy={y} r="5" fill={y > 300 ? cyan(0.3) : "url(#goldPad)"} stroke={y > 300 ? cyan(0.6) : copper(0.6)} strokeWidth="0.8" />
              <path d={`M 1130 ${y} H 1248`} fill="none" stroke={copper(0.45)} strokeWidth="1.2" />
            </g>
          ))}
          <text x="1260" y="300" textAnchor="end" fontFamily={mono} fontSize="7.5" letterSpacing="1.5" fill={silk(0.6)}>
            XLSX OUT · SQLITE
          </text>

          {/* Крайний разъём */}
          {Array.from({ length: 25 }, (_, i) => 440 + i * 16).map((x) => (
            <rect key={`fin${x}`} x={x} y="838" width="8" height="42" rx="1" fill="url(#goldPad)" opacity="0.55" />
          ))}
          <text x="410" y="830" textAnchor="end" fontFamily={mono} fontSize="8" letterSpacing="2" fill={silk(0.6)}>
            IO · AC IN
          </text>

          {/* Реперные точки */}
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

          {/* Микрозерно кремния (векторный паттерн) + металлический блеск */}
          <rect x="14" y="58" width="1252" height="768" fill="url(#grainDots)" />
          <rect x="14" y="58" width="1252" height="768" rx="6" fill="url(#dieSheen)" />

          {/* Лазерная гравировка серийника */}
          <text x="1254" y="816" textAnchor="end" fontFamily={mono} fontSize="7.5" letterSpacing="1.5" fill={silk(0.5)}>
            S/N 23110603789 · 23110604327
          </text>
          <text x="16" y="700" fontFamily={mono} fontSize="8" letterSpacing="2" fill={silk(0.55)}>
            DOM BUS · GOROD BUS
          </text>
        </svg>
      </div>
      <div className="vignette" />
    </>
  );
}
