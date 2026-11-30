import { memo, useEffect, useRef, type CSSProperties } from "react";

export type HotBlocks = Record<string, boolean>;
type Tone = "idle" | "busy" | "ok" | "warn" | "error";

const mono = "JetBrains Mono Variable, Consolas, monospace";

/** Детерминированный ГПСЧ: одинаковая текстура при каждом рендере. */
const lcg = (seed: number) => {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s % 1000) / 1000;
  };
};

const DIE_W = 760;
const DIE_H = 500;

/* ------------------------------------------------------------------ */
/*  Кремний: статичная топография + живые зоны поверх                 */
/* ------------------------------------------------------------------ */

const DieFloorplan = memo(function DieFloorplan() {
  const rnd = lcg(37);
  const logicBits = Array.from({ length: 130 }, () => ({
    x: 30 + rnd() * 700,
    y: 28 + rnd() * 440,
    w: 2 + rnd() * 9,
    h: 1.5 + rnd() * 5,
    o: 0.05 + rnd() * 0.12,
  }));

  const alu = [
    { y: 164, label: "ALU · ДЕНЬ" },
    { y: 258, label: "ALU · НОЧЬ" },
    { y: 352, label: "ALU · ОДН" },
  ];

  return (
    <>
      <defs>
        <linearGradient id="dieBase" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#07151c" />
          <stop offset="0.36" stopColor="#0c2630" />
          <stop offset="0.68" stopColor="#151d31" />
          <stop offset="1" stopColor="#261d15" />
        </linearGradient>
        <radialGradient id="dieIris" cx="0.28" cy="0.18" r="0.95">
          <stop offset="0" stopColor="#67e8f9" stopOpacity="0.16" />
          <stop offset="0.35" stopColor="#38bdf8" stopOpacity="0.05" />
          <stop offset="0.7" stopColor="#a78bfa" stopOpacity="0.07" />
          <stop offset="1" stopColor="#f5c96a" stopOpacity="0.1" />
        </radialGradient>
        <linearGradient id="dieEdge" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#f5d489" stopOpacity="0.9" />
          <stop offset="0.5" stopColor="#b78a3c" stopOpacity="0.55" />
          <stop offset="1" stopColor="#f5d489" stopOpacity="0.9" />
        </linearGradient>
        <pattern id="dieSram" width="13" height="10" patternUnits="userSpaceOnUse">
          <rect width="13" height="10" fill="#0a2029" />
          <rect x="1" y="1" width="4.6" height="3.2" fill="#7dd3fc" opacity="0.17" />
          <rect x="7" y="1" width="4.6" height="3.2" fill="#7dd3fc" opacity="0.1" />
          <rect x="1" y="5.4" width="4.6" height="3.2" fill="#7dd3fc" opacity="0.08" />
          <rect x="7" y="5.4" width="4.6" height="3.2" fill="#7dd3fc" opacity="0.14" />
        </pattern>
        <pattern id="dieLogic" width="9" height="7" patternUnits="userSpaceOnUse">
          <rect width="9" height="7" fill="#0b222b" />
          <rect x="1" y="1" width="3" height="1.6" fill="#a5f3fc" opacity="0.11" />
          <rect x="5" y="3.4" width="3" height="2" fill="#a5f3fc" opacity="0.08" />
          <rect x="1.5" y="4.4" width="2" height="1.3" fill="#f5c96a" opacity="0.07" />
        </pattern>
        <pattern id="dieGrid" width="16" height="16" patternUnits="userSpaceOnUse">
          <path d="M 16 0 H 0 V 16" fill="none" stroke="#7dd3fc" strokeWidth="0.45" opacity="0.18" />
        </pattern>
        <pattern id="diePads" width="8" height="8" patternUnits="userSpaceOnUse">
          <rect x="1" y="1" width="5" height="5" rx="1" fill="#d9b25e" opacity="0.22" />
        </pattern>
        <radialGradient id="zoneCyan" cx="0.5" cy="0.5" r="0.62">
          <stop offset="0" stopColor="#67e8f9" stopOpacity="0.7" />
          <stop offset="0.55" stopColor="#22d3ee" stopOpacity="0.28" />
          <stop offset="1" stopColor="#22d3ee" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="zoneGreen" cx="0.5" cy="0.5" r="0.62">
          <stop offset="0" stopColor="#6ee7b7" stopOpacity="0.7" />
          <stop offset="0.55" stopColor="#34d399" stopOpacity="0.25" />
          <stop offset="1" stopColor="#34d399" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="zoneGold" cx="0.5" cy="0.5" r="0.62">
          <stop offset="0" stopColor="#fde68a" stopOpacity="0.7" />
          <stop offset="0.55" stopColor="#f5c96a" stopOpacity="0.26" />
          <stop offset="1" stopColor="#f5c96a" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="zoneRed" cx="0.5" cy="0.5" r="0.62">
          <stop offset="0" stopColor="#fca5a5" stopOpacity="0.7" />
          <stop offset="0.55" stopColor="#f87171" stopOpacity="0.25" />
          <stop offset="1" stopColor="#f87171" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Кремний и иридесцентный отблеск */}
      <rect width={DIE_W} height={DIE_H} fill="url(#dieBase)" />
      <rect width={DIE_W} height={DIE_H} fill="url(#dieIris)" />

      {/* Случайная «морфология» логики — только текстура */}
      <g>
        {logicBits.map((b, i) => (
          <rect
            key={`lb${i}`}
            x={b.x}
            y={b.y}
            width={b.w}
            height={b.h}
            fill={i % 7 === 0 ? "#f5c96a" : "#a5f3fc"}
            opacity={b.o}
          />
        ))}
      </g>

      {/* DECODER */}
      <g>
        <rect x="26" y="24" width="176" height="96" rx="2" fill="url(#dieLogic)" stroke="#67e8f9" strokeOpacity="0.22" />
        <rect x="30" y="28" width="168" height="20" fill="#071820" opacity="0.65" />
        <text x="34" y="41" fontFamily={mono} fontSize="10" letterSpacing="1.4" fill="#b8e4ef">
          DECODER
        </text>
        <text x="34" y="55" fontFamily={mono} fontSize="5.4" letterSpacing="0.9" fill="#6f96a8">
          1C · XLSX · PDFIUM
        </text>
        <g opacity="0.5">
          {Array.from({ length: 6 }, (_, i) => (
            <line key={`dl${i}`} x1="32" y1={64 + i * 8} x2="196" y2={64 + i * 8} stroke="#67e8f9" strokeWidth="0.7" opacity="0.5" />
          ))}
        </g>
      </g>

      {/* PLL + LDO */}
      <g>
        <rect x="214" y="24" width="96" height="96" rx="2" fill="url(#dieGrid)" stroke="#67e8f9" strokeOpacity="0.25" />
        <text x="222" y="40" fontFamily={mono} fontSize="9" letterSpacing="1.2" fill="#b8e4ef">
          PLL
        </text>
        <text x="222" y="52" fontFamily={mono} fontSize="5.2" fill="#6f96a8">
          X1 12 MHz
        </text>
        {[0, 1, 2].map((i) => (
          <circle key={`pl${i}`} cx="262" cy="76" r={12 + i * 7} fill="none" stroke="#67e8f9" strokeWidth="0.9" opacity={0.35 - i * 0.08} />
        ))}
        <circle cx="262" cy="76" r="3" fill="#67e8f9" opacity="0.55" />
      </g>
      <g>
        <rect x="322" y="24" width="96" height="96" rx="2" fill="#10251e" stroke="#f5c96a" strokeOpacity="0.26" />
        <text x="330" y="40" fontFamily={mono} fontSize="9" letterSpacing="1.2" fill="#f3dca6">
          LDO
        </text>
        <text x="330" y="52" fontFamily={mono} fontSize="5.2" fill="#8f815f">
          5V · GND
        </text>
        <path d="M 334 74 H 406 M 334 88 H 406 M 334 102 H 406" stroke="#f5c96a" strokeWidth="1.6" opacity="0.35" />
        <path d="M 334 74 V 102 M 356 74 V 102 M 378 74 V 102 M 400 74 V 102" stroke="#f5c96a" strokeWidth="0.8" opacity="0.25" />
      </g>

      {/* BALANCE */}
      <g>
        <rect x="430" y="24" width="304" height="96" rx="2" fill="url(#dieLogic)" stroke="#67e8f9" strokeOpacity="0.22" />
        <rect x="434" y="28" width="296" height="20" fill="#071820" opacity="0.65" />
        <text x="438" y="41" fontFamily={mono} fontSize="10" letterSpacing="1.4" fill="#b8e4ef">
          BALANCE CHK
        </text>
        <text x="438" y="55" fontFamily={mono} fontSize="5.4" letterSpacing="0.9" fill="#6f96a8">
          СТ. АВ · 0.000
        </text>
        {Array.from({ length: 4 }, (_, r) =>
          Array.from({ length: 12 }, (_, c) => (
            <rect
              key={`bg${r}-${c}`}
              x={438 + c * 24}
              y={64 + r * 12}
              width="17"
              height="7"
              rx="1"
              fill="#7dd3fc"
              opacity={0.07 + ((r * 12 + c) % 5) * 0.025}
            />
          )),
        )}
      </g>

      {/* BUS FABRIC */}
      <g>
        <rect x="26" y="132" width="128" height="328" rx="2" fill="url(#dieGrid)" stroke="#67e8f9" strokeOpacity="0.18" />
        <text
          x="34"
          y="300"
          fontFamily={mono}
          fontSize="8"
          letterSpacing="1.4"
          fill="#7ba3b4"
          transform="rotate(-90 34 300)"
        >
          BUS FABRIC
        </text>
        {Array.from({ length: 9 }, (_, i) => (
          <path
            key={`bf${i}`}
            d={`M 44 ${150 + i * 34} H 140 V ${168 + i * 34}`}
            fill="none"
            stroke="#f5c96a"
            strokeWidth="1"
            opacity="0.22"
          />
        ))}
      </g>

      {/* CORE и три ALU */}
      <g>
        <rect x="168" y="132" width="330" height="328" rx="2" fill="#0a1e27" stroke="#67e8f9" strokeOpacity="0.35" />
        <text x="176" y="146" fontFamily={mono} fontSize="8" letterSpacing="1.4" fill="#9fd8e6">
          CALC CORE
        </text>
        <text x="490" y="146" textAnchor="end" fontFamily={mono} fontSize="5" fill="#6f96a8">
          3× ALU
        </text>
        {alu.map((zone, z) => (
          <g key={zone.label}>
            <rect x="180" y={zone.y} width="306" height="76" rx="1.5" fill="url(#dieSram)" stroke="#67e8f9" strokeOpacity="0.18" />
            <rect x="184" y={zone.y + 4} width="298" height="14" fill="#071820" opacity="0.55" />
            <text x="190" y={zone.y + 14} fontFamily={mono} fontSize="6.4" letterSpacing="1.1" fill="#9fd8e6">
              {zone.label}
            </text>
            <line x1="292" y1={zone.y + 4} x2="292" y2={zone.y + 18} stroke="#67e8f9" strokeWidth="1.4" opacity="0.35" />
            <line x1="452" y1={zone.y + 4} x2="452" y2={zone.y + 18} stroke="#f5c96a" strokeWidth="1.2" opacity="0.35" />
            <text x="478" y={zone.y + 14} textAnchor="end" fontFamily={mono} fontSize="4.4" fill="#5f8496">
              SRAM {z + 1}
            </text>
          </g>
        ))}
        <path d="M 180 448 H 486 M 180 456 H 486" stroke="#f5c96a" strokeWidth="1.6" opacity="0.28" />
        <text x="486" y="472" textAnchor="end" fontFamily={mono} fontSize="5" fill="#7c9eac">
          DOM BUS · GOROD BUS
        </text>
      </g>

      {/* WRITER */}
      <g>
        <rect x="510" y="132" width="224" height="120" rx="2" fill="url(#dieLogic)" stroke="#67e8f9" strokeOpacity="0.22" />
        <rect x="514" y="136" width="216" height="20" fill="#071820" opacity="0.6" />
        <text x="518" y="149" fontFamily={mono} fontSize="9" letterSpacing="1.2" fill="#b8e4ef">
          WRITER
        </text>
        <text x="518" y="161" fontFamily={mono} fontSize="5" letterSpacing="0.8" fill="#6f96a8">
          СВОДКА · ВЕДОМОСТЬ ЭП
        </text>
        {Array.from({ length: 3 }, (_, r) => (
          <g key={`wr${r}`}>
            <rect x="518" y={172 + r * 24} width="72" height="16" rx="1" fill="#7dd3fc" opacity="0.07" />
            <rect x="596" y={172 + r * 24} width="126" height="16" rx="1" fill="#f5c96a" opacity="0.06" />
          </g>
        ))}
        <path d="M 646 166 V 252" stroke="#67e8f9" strokeWidth="2.4" opacity="0.28" />
      </g>

      {/* HISTORY */}
      <g>
        <rect x="510" y="262" width="224" height="100" rx="2" fill="url(#dieSram)" stroke="#67e8f9" strokeOpacity="0.22" />
        <rect x="514" y="266" width="216" height="20" fill="#071820" opacity="0.6" />
        <text x="518" y="279" fontFamily={mono} fontSize="9" letterSpacing="1.2" fill="#b8e4ef">
          HISTORY
        </text>
        <text x="518" y="291" fontFamily={mono} fontSize="5" letterSpacing="0.8" fill="#6f96a8">
          SQLITE · БЭКАП
        </text>
        <g opacity="0.42">
          {Array.from({ length: 3 }, (_, i) => (
            <line key={`hs${i}`} x1="518" y1={304 + i * 18} x2="726" y2={304 + i * 18} stroke="#7dd3fc" strokeWidth="0.7" />
          ))}
        </g>
        <rect x="518" y="346" width="208" height="7" rx="1" fill="#34d399" opacity="0.18" />
      </g>

      {/* PHY / IO */}
      <g>
        <rect x="510" y="372" width="224" height="88" rx="2" fill="url(#diePads)" stroke="#f5c96a" strokeOpacity="0.18" />
        <text x="518" y="386" fontFamily={mono} fontSize="7" letterSpacing="1.1" fill="#c9b27b">
          PHY · IO
        </text>
        {Array.from({ length: 3 }, (_, r) =>
          Array.from({ length: 9 }, (_, c) => (
            <rect key={`pp${r}-${c}`} x={518 + c * 23} y={396 + r * 20} width="16" height="7" rx="1" fill="#d9b25e" opacity="0.16" />
          )),
        )}
      </g>

      {/* IO-площадки по краям кристалла */}
      <g>
        {Array.from({ length: 26 }, (_, i) => (
          <g key={`ioT${i}`}>
            <rect x={34 + i * 27} y="6" width="12" height="4" rx="0.7" fill="#d9b25e" opacity="0.55" />
            <rect x={34 + i * 27} y={DIE_H - 10} width="12" height="4" rx="0.7" fill="#d9b25e" opacity="0.55" />
          </g>
        ))}
        {Array.from({ length: 16 }, (_, i) => (
          <g key={`ioS${i}`}>
            <rect x="6" y={24 + i * 29} width="4" height="12" rx="0.7" fill="#d9b25e" opacity="0.5" />
            <rect x={DIE_W - 10} y={24 + i * 29} width="4" height="12" rx="0.7" fill="#d9b25e" opacity="0.5" />
          </g>
        ))}
      </g>

      {/* Силовые шины и статичная медь */}
      <g fill="none" strokeLinecap="round">
        <path d="M 202 72 H 250 V 132" stroke="#f5c96a" strokeWidth="5" opacity="0.28" />
        <path d="M 262 120 V 132" stroke="#67e8f9" strokeWidth="4" opacity="0.25" />
        <path d="M 370 120 V 132" stroke="#f5c96a" strokeWidth="6" opacity="0.28" />
        <path d="M 498 200 H 510" stroke="#f5c96a" strokeWidth="6" opacity="0.3" />
        <path d="M 622 120 V 132" stroke="#f5c96a" strokeWidth="6" opacity="0.28" />
        <path d="M 333 460 V 478 H 500 L 510 462" stroke="#f5c96a" strokeWidth="4" opacity="0.22" />
        <path d="M 154 200 V 420" stroke="#f5c96a" strokeWidth="5" opacity="0.25" />
        <path d="M 168 200 H 154 M 168 300 H 154 M 168 420 H 154" stroke="#f5c96a" strokeWidth="2" opacity="0.3" />
        <path d="M 26 468 H 734" stroke="#d9b25e" strokeWidth="2" opacity="0.25" />
      </g>

      {/* Печатная плата кристалла: рамка и серийник */}
      <rect x="4" y="4" width={DIE_W - 8} height={DIE_H - 8} rx="3" fill="none" stroke="url(#dieEdge)" strokeWidth="1.6" opacity="0.85" />
      <rect x="9" y="9" width={DIE_W - 18} height={DIE_H - 18} rx="2" fill="none" stroke="#67e8f9" strokeWidth="0.6" opacity="0.2" />
      <text x={DIE_W - 14} y={DIE_H - 16} textAnchor="end" fontFamily={mono} fontSize="4.6" letterSpacing="1.1" fill="#7c9eac">
        TNS-CALC · REV 0.2.2 · 231106
      </text>
    </>
  );
});

/* ------------------------------------------------------------------ */
/*  Подложка пакета: золотые трассы, площадки, SMD                    */
/* ------------------------------------------------------------------ */

const SubstrateTraces = memo(function SubstrateTraces() {
  const traces: string[] = [];
  const pads: { x: number; y: number }[] = [];

  for (let i = 0; i < 22; i++) {
    const x = 150 + i * 31;
    const bend = 208 + (i % 4) * 13;
    const dx = i % 2 === 0 ? 12 : -12;
    traces.push(`M ${x} 266 V ${bend} L ${x + dx} ${bend - 12} V 72`);
    pads.push({ x: x + dx, y: 68 });
  }
  for (let i = 0; i < 22; i++) {
    const x = 150 + i * 31;
    const bend = 756 + (i % 3) * 11;
    const dx = i % 2 === 0 ? -11 : 11;
    traces.push(`M ${x} 734 V ${bend} L ${x + dx} ${bend + 11} V 930`);
    pads.push({ x: x + dx, y: 934 });
  }
  for (let i = 0; i < 15; i++) {
    const y = 292 + i * 30;
    const bend = 96 + (i % 4) * 9;
    const dy = i % 2 === 0 ? 9 : -9;
    traces.push(`M 138 ${y} H ${bend} L ${bend - 10} ${y + dy} H 32`);
    pads.push({ x: 28, y: y + dy });
  }
  for (let i = 0; i < 15; i++) {
    const y = 292 + i * 30;
    const bend = 904 - (i % 4) * 9;
    const dy = i % 2 === 0 ? -9 : 9;
    traces.push(`M 862 ${y} H ${bend} L ${bend + 10} ${y + dy} H 970`);
    pads.push({ x: 974, y: y + dy });
  }

  return (
    <svg className="substrate-traces" viewBox="0 0 1000 1000" aria-hidden="true">
      <g fill="none" stroke="#a97c37" strokeWidth="1.15" strokeLinecap="round" opacity="0.42">
        {traces.map((d, i) => (
          <path key={`st${i}`} d={d} />
        ))}
      </g>
      <g fill="#b58a45">
        {pads.map((p, i) => (
          <rect key={`sp${i}`} x={p.x - 3} y={p.y - 3} width="6" height="6" rx="1" opacity="0.6" />
        ))}
      </g>
      <g fill="none" stroke="#a97c37" strokeWidth="4.2" opacity="0.28" strokeLinecap="round">
        <path d="M 120 250 H 60 V 120 H 20" />
        <path d="M 880 250 H 940 V 120 H 980" />
        <path d="M 120 750 H 60 V 880 H 20" />
        <path d="M 880 750 H 940 V 880 H 980" />
      </g>
      <g fill="none" stroke="#8a6a2f" strokeWidth="0.8" opacity="0.32">
        {Array.from({ length: 9 }, (_, i) => (
          <circle key={`sv${i}`} cx={54 + (i % 3) * 18} cy={110 + Math.floor(i / 3) * 18} r="4" />
        ))}
        {Array.from({ length: 9 }, (_, i) => (
          <circle key={`sv2${i}`} cx={888 + (i % 3) * 18} cy={850 + Math.floor(i / 3) * 18} r="4" />
        ))}
      </g>
      <text x="24" y="958" fontFamily={mono} fontSize="9" letterSpacing="2.2" fill="#8a6a2f" opacity="0.55">
        TNS ENERGY · 231106
      </text>
      <text x="976" y="958" textAnchor="end" fontFamily={mono} fontSize="8" letterSpacing="1.6" fill="#8a6a2f" opacity="0.45">
        S/N 03789 · 04327
      </text>
    </svg>
  );
});

/* ------------------------------------------------------------------ */
/*  Сцена                                                              */
/* ------------------------------------------------------------------ */

const SMD = [
  { x: 14, y: 27, r: 0 },
  { x: 25, y: 27, r: 0 },
  { x: 36, y: 27, r: 0 },
  { x: 64, y: 27, r: 0 },
  { x: 75, y: 27, r: 0 },
  { x: 86, y: 27, r: 0 },
  { x: 13, y: 41, r: 90 },
  { x: 13, y: 55, r: 90 },
  { x: 87, y: 41, r: 90 },
  { x: 87, y: 55, r: 90 },
  { x: 22, y: 78, r: 0 },
  { x: 33, y: 78, r: 0 },
  { x: 67, y: 78, r: 0 },
  { x: 78, y: 78, r: 0 },
];

export function Board({
  hot,
  calculating,
  progress,
  tone,
}: {
  hot: HotBlocks;
  calculating: boolean;
  progress: number;
  tone: Tone;
}) {
  const sceneRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = sceneRef.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;
    let raf = 0;

    const tick = () => {
      currentX += (targetX - currentX) * 0.07;
      currentY += (targetY - currentY) * 0.07;
      el.style.setProperty("--rz", `${currentX * 1.5}deg`);
      el.style.setProperty("--rx", `${currentY * 1.5}deg`);
      if (Math.abs(targetX - currentX) > 0.001 || Math.abs(targetY - currentY) > 0.001) {
        raf = requestAnimationFrame(tick);
      } else {
        raf = 0;
      }
    };

    const move = (event: PointerEvent) => {
      targetX = (event.clientX / window.innerWidth - 0.5) * 2;
      targetY = (event.clientY / window.innerHeight - 0.5) * 2;
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const reset = () => {
      targetX = 0;
      targetY = 0;
      if (!raf) raf = requestAnimationFrame(tick);
    };

    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerleave", reset);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerleave", reset);
      cancelAnimationFrame(raf);
    };
  }, []);

  const on = (id: string) => (hot?.[id] ? " on" : "");
  const core = isHot(hot, "core") || calculating ? " on busy" : "";
  const pll = isHot(hot, "pll") || calculating ? " on" : "";
  const power = calculating ? " on" : "";

  return (
    <div className={`bg tone-${tone}`} aria-hidden="true">
      <div className="bg-wash bg-wash-cyan" />
      <div className="bg-wash bg-wash-gold" />
      <div className="bg-grid" />

      <div className="chip-scene" ref={sceneRef}>
        <div className="chip-tilt">
          <div className="chip-cast" />

          <div className="socket">
            <span className="socket-rail top" />
            <span className="socket-rail bottom" />
            <span className="socket-screw tl" />
            <span className="socket-screw tr" />
            <span className="socket-screw bl" />
            <span className="socket-screw br" />
          </div>

          <div className="chip-stack">
            {[0, 1, 2, 3, 4].map((i) => (
              <span key={`slab${i}`} className="chip-slab" style={{ "--z": `${-i * 5}px` } as CSSProperties} />
            ))}

            <div className="chip-substrate">
              <SubstrateTraces />

              <div className="smd-layer">
                {SMD.map((s, i) => (
                  <span
                    key={`smd${i}`}
                    className="smd"
                    style={{ left: `${s.x}%`, top: `${s.y}%`, transform: `translate(-50%,-50%) rotate(${s.r}deg)` }}
                  />
                ))}
              </div>

              <div className={`chip-die ${calculating ? "is-busy" : ""}`}>
                <svg className="die-svg" viewBox={`0 0 ${DIE_W} ${DIE_H}`}>
                  <DieFloorplan />

                  {/* Живые зоны */}
                  <g>
                    <rect className={`die-zone zone-decoder${on("decoder")}`} x="26" y="24" width="176" height="96" fill="url(#zoneCyan)" />
                    <rect className={`die-zone zone-pll${pll}`} x="214" y="24" width="96" height="96" fill="url(#zoneCyan)" />
                    <rect className={`die-zone zone-power${power}`} x="322" y="24" width="96" height="96" fill="url(#zoneGold)" />
                    <rect className={`die-zone zone-balance${on("balance")}`} x="430" y="24" width="304" height="96" fill="url(#zoneGold)" />
                    <rect className={`die-zone zone-core${core}`} x="168" y="132" width="330" height="328" fill="url(#zoneCyan)" />
                    <rect className={`die-zone zone-writer${on("writer")}`} x="510" y="132" width="224" height="120" fill="url(#zoneGreen)" />
                    <rect className={`die-zone zone-history${on("history")}`} x="510" y="262" width="224" height="100" fill="url(#zoneGreen)" />
                  </g>

                  {/* Текущие шины */}
                  <g className={`die-buses ${calculating ? "busy" : ""}`}>
                    <path className="die-bus" d="M 202 72 H 250 V 132" style={{ animationDelay: "0s" }} />
                    <path className="die-bus" d="M 262 120 V 132" style={{ animationDelay: "-0.9s" }} />
                    <path className="die-bus" d="M 370 120 V 132" style={{ animationDelay: "-0.4s" }} />
                    <path className="die-bus" d="M 498 200 H 510" style={{ animationDelay: "-1.3s" }} />
                    <path className="die-bus" d="M 498 300 H 510" style={{ animationDelay: "-0.7s" }} />
                    <path className="die-bus" d="M 622 120 V 132" style={{ animationDelay: "-0.6s" }} />
                    <path className="die-bus" d="M 333 460 V 478 H 500 L 510 462" style={{ animationDelay: "-1.1s" }} />
                  </g>

                  {/* Кольцо прогресса по герметизирующей рамке */}
                  <rect
                    className="die-progress"
                    x="4"
                    y="4"
                    width={DIE_W - 8}
                    height={DIE_H - 8}
                    rx="3"
                    fill="none"
                    stroke="#67e8f9"
                    strokeWidth="2.4"
                    pathLength="100"
                    strokeDasharray={`${Math.max(0, Math.min(100, progress))} 100`}
                    opacity={progress > 0 ? 1 : 0}
                  />
                  <rect
                    className="die-progress-glow"
                    x="4"
                    y="4"
                    width={DIE_W - 8}
                    height={DIE_H - 8}
                    rx="3"
                    fill="none"
                    stroke="#22d3ee"
                    strokeWidth="7"
                    pathLength="100"
                    strokeDasharray={`${Math.max(0, Math.min(100, progress))} 100`}
                    opacity={progress > 0 ? 0.2 : 0}
                  />

                  {/* Сканирующая линия во время расчёта */}
                  <g className={`die-scan ${calculating ? "on" : ""}`}>
                    <rect className="die-scan-line" x="4" y="4" width={DIE_W - 8} height="1.6" fill="#67e8f9" />
                  </g>

                  {/* Тоновая подсветка результата */}
                  <rect
                    className="die-wash"
                    x="4"
                    y="4"
                    width={DIE_W - 8}
                    height={DIE_H - 8}
                    rx="3"
                    fill={tone === "error" ? "#f87171" : tone === "ok" ? "#34d399" : tone === "warn" ? "#f5c96a" : "#67e8f9"}
                  />
                </svg>
                <span className="die-glare" />
              </div>

              <span className="chip-marking">TNS-CALC</span>
              <span className="chip-marking sub">REV 0.2.2 · 3 nm</span>
            </div>
          </div>

          <div className="chip-glass" />
        </div>
      </div>

      <div className="bg-sheen" />
      <div className="bg-vignette" />
      <div className="bg-grain" />
    </div>
  );
}

const isHot = (hot: HotBlocks, id: string) => hot?.[id] === true;
