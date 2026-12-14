import { useId, useMemo } from "react";
import { motion, useMotionValue, useTransform, type MotionValue } from "framer-motion";
import type { ScenePalette } from "../lib/types";
import { rng } from "../lib/utils";

const W = 1200, H = 700;

type Pt = [number, number];
const smooth = (pts: Pt[]) => {
  let p = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
    p += ` Q${pts[i][0]},${pts[i][1]} ${mx},${my}`;
  }
  const l = pts[pts.length - 1];
  return p + ` L${l[0]},${l[1]} L${W},${H} L0,${H} Z`;
};
const jagged = (pts: Pt[]) => `M${pts.map((p) => p.join(",")).join(" L")} L${W},${H} L0,${H} Z`;

function ridge(seed: number, base: number, amp: number, step: number, sharp: boolean) {
  const r = rng(seed);
  const pts: Pt[] = [];
  for (let x = -40; x <= W + 40; x += step * (0.6 + r() * 0.8)) {
    const wave = Math.sin(x / (sharp ? 170 : 260) + seed) * amp * 0.45;
    pts.push([x, base - wave - r() * amp * (sharp ? 1 : 0.5)]);
  }
  pts.push([W + 40, base]);
  return pts;
}

function buildLayers(variant: ScenePalette["variant"], seed: number) {
  switch (variant) {
    case "peaks":
    case "aurora":
      return [
        { d: jagged(ridge(seed, 400, 230, 70, true)), snow: true },
        { d: jagged(ridge(seed + 1, 470, 170, 55, true)) },
        { d: smooth(ridge(seed + 2, 560, 90, 90, false)) },
        { d: smooth(ridge(seed + 3, 640, 60, 120, false)) },
      ];
    case "hills":
      return [
        { d: smooth(ridge(seed, 420, 120, 140, false)) },
        { d: smooth(ridge(seed + 1, 490, 110, 160, false)) },
        { d: smooth(ridge(seed + 2, 565, 90, 180, false)) },
        { d: smooth(ridge(seed + 3, 650, 70, 200, false)) },
      ];
    case "dunes":
      return [
        { d: smooth(ridge(seed, 470, 70, 220, false)) },
        { d: smooth(ridge(seed + 1, 530, 90, 240, false)) },
        { d: smooth(ridge(seed + 2, 600, 80, 260, false)) },
        { d: smooth(ridge(seed + 3, 670, 60, 300, false)) },
      ];
    case "coast": {
      // Headlands on the left, sea filling the right
      const head = (s: number, base: number, amp: number, cut: number): Pt[] => {
        const r = rng(s);
        const pts: Pt[] = [[-40, base - amp]];
        for (let x = 0; x <= cut; x += 80) pts.push([x, base - amp * (1 - x / cut) - r() * 40]);
        pts.push([cut + 140, base + 20], [W + 40, base + 20]);
        return pts;
      };
      return [
        { d: smooth(head(seed, 470, 230, 720)) },
        { d: smooth(head(seed + 1, 530, 170, 440)) },
        { d: `M0,560 L${W},560 L${W},${H} L0,${H} Z`, sea: true },
        { d: `M0,640 L${W},640 L${W},${H} L0,${H} Z`, sea: true },
      ];
    }
  }
}

interface Props {
  palette: ScenePalette;
  seed?: number;
  className?: string;
  progress?: MotionValue<number>;
  animated?: boolean;
  label?: string;
}

/** Procedural illustrated landscape. Pass a scroll `progress` value for layered parallax. */
export function Scene({ palette, seed = 7, className, progress, animated = true, label }: Props) {
  const id = useId().replace(/:/g, "");
  const layers = useMemo(() => buildLayers(palette.variant, seed), [palette.variant, seed]);
  const fallback = useMotionValue(0);
  const p = progress ?? fallback;
  const night = palette.variant === "aurora";

  const stars = useMemo(() => {
    const r = rng(seed * 3);
    return Array.from({ length: 70 }, () => [r() * W, r() * 360, r() * 1.4 + 0.3, r()] as const);
  }, [seed]);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" className={className} role="img" aria-label={label ?? "Illustrated landscape"}>
      <defs>
        <linearGradient id={`sky${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={palette.sky[0]} />
          <stop offset="1" stopColor={palette.sky[1]} />
        </linearGradient>
        <radialGradient id={`sun${id}`}>
          <stop offset="0" stopColor={palette.sun} stopOpacity="1" />
          <stop offset="0.35" stopColor={palette.sun} stopOpacity="0.55" />
          <stop offset="1" stopColor={palette.sun} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`aur${id}`} x1="0" x2="1">
          <stop offset="0" stopColor="#5df2b5" stopOpacity="0" />
          <stop offset="0.3" stopColor="#5df2b5" stopOpacity="0.55" />
          <stop offset="0.6" stopColor="#7cc8ff" stopOpacity="0.45" />
          <stop offset="1" stopColor="#b48cff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`snow${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.6" />
          <stop offset="0.3" stopColor="#fff" stopOpacity="0.12" />
          <stop offset="0.55" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`haze${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#fff" stopOpacity="0.18" />
        </linearGradient>
      </defs>

      <rect width={W} height={H} fill={`url(#sky${id})`} />

      {night && stars.map(([x, y, rr, o], i) => (
        <circle key={i} cx={x} cy={y} r={rr} fill="#fff" opacity={0.3 + o * 0.6}>
          {animated && i % 4 === 0 && <animate attributeName="opacity" values={`${0.2 + o * 0.4};1;${0.2 + o * 0.4}`} dur={`${2 + o * 3}s`} repeatCount="indefinite" />}
        </circle>
      ))}

      {night && (
        <g style={{ mixBlendMode: "screen" }}>
          {[0, 1, 2].map((i) => (
            <path key={i} d={`M-50,${150 + i * 40} C 250,${40 + i * 30} 520,${260 - i * 20} 820,${120 + i * 25} S 1150,${60 + i * 20} 1260,${140 + i * 30}`}
              stroke={`url(#aur${id})`} strokeWidth={60 - i * 14} fill="none" strokeLinecap="round" opacity={0.75 - i * 0.15}>
              {animated && <animate attributeName="d" dur={`${9 + i * 3}s`} repeatCount="indefinite"
                values={`M-50,${150 + i * 40} C 250,${40 + i * 30} 520,${260 - i * 20} 820,${120 + i * 25} S 1150,${60 + i * 20} 1260,${140 + i * 30};M-50,${170 + i * 40} C 260,${90 + i * 30} 540,${200 - i * 20} 840,${150 + i * 25} S 1150,${40 + i * 20} 1260,${120 + i * 30};M-50,${150 + i * 40} C 250,${40 + i * 30} 520,${260 - i * 20} 820,${120 + i * 25} S 1150,${60 + i * 20} 1260,${140 + i * 30}`} />}
            </path>
          ))}
        </g>
      )}

      <Layer p={p} range={-40}>
        <circle cx={night ? 920 : 840} cy={night ? 120 : 250} r={night ? 120 : 210} fill={`url(#sun${id})`} />
        <circle cx={night ? 920 : 840} cy={night ? 120 : 250} r={night ? 26 : 56} fill={palette.sun} opacity={night ? 0.9 : 0.95} />
      </Layer>

      {!night && animated && (
        <g opacity="0.55">
          {[0, 1].map((i) => (
            <g key={i} style={{ animation: `drift ${70 + i * 30}s linear infinite`, animationDelay: `${-i * 35}s` }}>
              <ellipse cx={100} cy={120 + i * 70} rx={90} ry={14} fill="#fff" />
              <ellipse cx={150} cy={110 + i * 70} rx={60} ry={18} fill="#fff" />
            </g>
          ))}
        </g>
      )}

      {layers.map((l, i) => (
        <Layer key={i} p={p} range={[30, 70, 120, 170][i]}>
          <path d={l.d} fill={palette.layers[i]} />
          {"sea" in l && l.sea && (
            <g opacity="0.35">
              {Array.from({ length: 7 }, (_, k) => (
                <line key={k} x1={80 + k * 160 + (i * 50)} x2={150 + k * 160 + (i * 50)} y1={(i === 2 ? 585 : 665) + (k % 3) * 12} y2={(i === 2 ? 585 : 665) + (k % 3) * 12} stroke="#fff" strokeWidth="2.5" strokeLinecap="round">
                  {animated && <animate attributeName="opacity" values="0.2;1;0.2" dur={`${2.5 + k * 0.4}s`} repeatCount="indefinite" />}
                </line>
              ))}
            </g>
          )}
          {"snow" in l && l.snow && <path d={l.d} fill={`url(#snow${id})`} />}
          {i < 2 && <path d={l.d} fill={`url(#haze${id})`} />}
        </Layer>
      ))}

      {!night && animated && (
        <g fill="none" stroke={palette.layers[3]} strokeWidth="2.2" strokeLinecap="round" opacity="0.7">
          {[0, 1, 2].map((i) => (
            <path key={i} d={`M${700 + i * 34},${120 + (i % 2) * 18} q8,-8 16,0 q8,-8 16,0`}>
              <animateTransform attributeName="transform" type="translate" values={`0 0; 40 -10; 0 0`} dur={`${6 + i}s`} repeatCount="indefinite" />
            </path>
          ))}
        </g>
      )}
    </svg>
  );
}

function Layer({ p, range, children }: { p: MotionValue<number>; range: number; children: React.ReactNode }) {
  const y = useTransform(p, [0, 1], [0, range]);
  return <motion.g style={{ y }}>{children}</motion.g>;
}
