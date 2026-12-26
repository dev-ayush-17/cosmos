import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Terminal,
} from 'lucide-react';
import {
  DEVELOPER_STORY,
  HOUSE_RULES,
  HOW_I_WORK_INTRO,
  HOW_I_WORK_SUBHEADING,
  WORKFLOW_STAGES,
  type WorkflowStage,
} from '../data/howIWork';

const VB_W = 680;
const VB_H = 500;
const CX = 340;
const CY = 252;
const RX = 236;
const RY = 112;
const PLANET_R = 66;
const ORBIT_TILT_DEG = -12;
const ORBIT_TILT_RAD = (ORBIT_TILT_DEG * Math.PI) / 180;
const COS_TILT = Math.cos(ORBIT_TILT_RAD);
const SIN_TILT = Math.sin(ORBIT_TILT_RAD);

const STAGE_MAX_PROGRESS = 0.84;
const LAUNCH_START_PROGRESS = 0.84;
const STAGE_COUNT = WORKFLOW_STAGES.length;
const START_ANGLE_DEG = WORKFLOW_STAGES[0].angleDeg;

const TEAL = '#7DD3D8';
const AMBER = '#D4A574';
const IVORY = '#F0EEE9';

interface Point2D {
  x: number;
  y: number;
  angleDeg: number;
  /** True when the point is on the near/front side of the tilted orbital plane */
  isFront: boolean;
}

/** Exact point, tangent angle, and front/back occlusion flag on the tilted orbital ellipse */
function getOrbitPoint(unrotatedDeg: number): Point2D {
  const rad = (unrotatedDeg * Math.PI) / 180;
  const ex = RX * Math.cos(rad);
  const ey = RY * Math.sin(rad);

  const rx = ex * COS_TILT - ey * SIN_TILT;
  const ry = ex * SIN_TILT + ey * COS_TILT;

  const dex = -RX * Math.sin(rad);
  const dey = RY * Math.cos(rad);
  const drx = dex * COS_TILT - dey * SIN_TILT;
  const dry = dex * SIN_TILT + dey * COS_TILT;

  return {
    x: CX + rx,
    y: CY + ry,
    angleDeg: (Math.atan2(dry, drx) * 180) / Math.PI,
    isFront: Math.sin(rad) >= 0,
  };
}

function buildOrbitArcPath(
  fromDeg: number,
  toDeg: number,
  steps = 48,
): string {
  const parts: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const pt = getOrbitPoint(fromDeg + (toDeg - fromDeg) * t);
    parts.push(`${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(2)} ${pt.y.toFixed(2)}`);
  }
  return parts.join(' ');
}

/** Precomputed geometry: back arc (behind planet) vs front arc (in front of planet) */
const BACK_ORBIT_PATH = buildOrbitArcPath(180, 360, 64);
const FRONT_ORBIT_PATH = buildOrbitArcPath(0, 180, 64);
const FULL_ORBIT_PATH = buildOrbitArcPath(START_ANGLE_DEG, START_ANGLE_DEG + 360, 128);

const BREAK_FAULT_ARC = buildOrbitArcPath(
  WORKFLOW_STAGES[2].angleDeg - 26,
  WORKFLOW_STAGES[2].angleDeg + 34,
  36,
);

const FIX_REPAIR_ARC = buildOrbitArcPath(
  WORKFLOW_STAGES[2].angleDeg,
  WORKFLOW_STAGES[3].angleDeg + 14,
  44,
);

const STATION_POINTS: Point2D[] = WORKFLOW_STAGES.map((stage) =>
  getOrbitPoint(stage.angleDeg),
);

const SHIP_PT = STATION_POINTS[4];
const FRAME_PT = STATION_POINTS[0];

/** Sweeping escape transfer arc leaving Ship and arcing over the north pole back into Frame */
const SHIP_LAUNCH_PATH = `M ${SHIP_PT.x.toFixed(1)} ${SHIP_PT.y.toFixed(1)} C ${(SHIP_PT.x - 42).toFixed(1)} ${(SHIP_PT.y - 126).toFixed(1)}, ${(FRAME_PT.x - 135).toFixed(1)} ${(FRAME_PT.y - 78).toFixed(1)}, ${(FRAME_PT.x - 16).toFixed(1)} ${(FRAME_PT.y - 6).toFixed(1)}`;

/** Deterministic subtle ambient stars — zero random jitter on re-renders */
const AMBIENT_STARS = [
  { x: 54, y: 82, r: 1.1, o: 0.45 },
  { x: 118, y: 52, r: 0.8, o: 0.3 },
  { x: 192, y: 112, r: 0.7, o: 0.25 },
  { x: 266, y: 38, r: 1.0, o: 0.4 },
  { x: 438, y: 66, r: 0.9, o: 0.32 },
  { x: 542, y: 98, r: 1.2, o: 0.5 },
  { x: 618, y: 158, r: 0.8, o: 0.28 },
  { x: 62, y: 332, r: 0.9, o: 0.3 },
  { x: 146, y: 416, r: 1.1, o: 0.4 },
  { x: 244, y: 448, r: 0.7, o: 0.24 },
  { x: 412, y: 432, r: 1.0, o: 0.35 },
  { x: 528, y: 384, r: 0.8, o: 0.28 },
  { x: 604, y: 318, r: 1.1, o: 0.42 },
  { x: 492, y: 186, r: 0.7, o: 0.22 },
  { x: 124, y: 242, r: 0.8, o: 0.26 },
  { x: 320, y: 468, r: 0.9, o: 0.3 },
];

/** Outer ecliptic instrument tick ring */
const ECLIPTIC_TICKS = Array.from({ length: 36 }, (_, idx) => {
  const rad = (idx * 10 * Math.PI) / 180;
  const isMajor = idx % 3 === 0;
  const s1 = isMajor ? 1.14 : 1.155;
  const s2 = isMajor ? 1.185 : 1.17;
  const pt = (s: number) => {
    const ex = RX * s * Math.cos(rad);
    const ey = RY * s * Math.sin(rad);
    return {
      x: CX + ex * COS_TILT - ey * SIN_TILT,
      y: CY + ex * SIN_TILT + ey * COS_TILT,
    };
  };
  const a = pt(s1);
  const b = pt(s2);
  return { key: idx, x1: a.x, y1: a.y, x2: b.x, y2: b.y, major: isMajor };
});

function getLaunchPoint(t: number): Point2D {
  const p0x = SHIP_PT.x;
  const p0y = SHIP_PT.y;
  const p1x = SHIP_PT.x - 42;
  const p1y = SHIP_PT.y - 126;
  const p2x = FRAME_PT.x - 135;
  const p2y = FRAME_PT.y - 78;
  const p3x = FRAME_PT.x - 16;
  const p3y = FRAME_PT.y - 6;

  const u = 1 - t;
  const x =
    u * u * u * p0x +
    3 * u * u * t * p1x +
    3 * u * t * t * p2x +
    t * t * t * p3x;
  const y =
    u * u * u * p0y +
    3 * u * u * t * p1y +
    3 * u * t * t * p2y +
    t * t * t * p3y;

  const dx =
    3 * u * u * (p1x - p0x) +
    6 * u * t * (p2x - p1x) +
    3 * t * t * (p3x - p2x);
  const dy =
    3 * u * u * (p1y - p0y) +
    6 * u * t * (p2y - p1y) +
    3 * t * t * (p3y - p2y);

  return { x, y, angleDeg: (Math.atan2(dy, dx) * 180) / Math.PI, isFront: true };
}

function getInitialReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Label positioning relative to each orbital station node */
const LABEL_OFFSETS: Record<WorkflowStage['id'], string> = {
  frame: '-translate-x-1/2 -translate-y-[calc(100%+20px)] text-center',
  build: 'translate-x-[22px] -translate-y-1/2 text-left',
  break: 'translate-x-[20px] translate-y-[10px] text-left',
  debug: '-translate-x-[calc(100%+18px)] translate-y-[10px] text-right',
  ship: '-translate-x-[calc(100%+22px)] -translate-y-1/2 text-right',
};

/** Detailed vector spacecraft/probe oriented along +X */
function VectorProbe({ accent }: { accent: string }) {
  return (
    <g>
      {/* Long ion exhaust plume trailing behind */}
      <line
        x1="-34"
        y1="0"
        x2="-9"
        y2="0"
        stroke={accent}
        strokeWidth="3.2"
        strokeLinecap="round"
        opacity="0.22"
      />
      <line
        x1="-24"
        y1="0"
        x2="-8"
        y2="0"
        stroke={accent}
        strokeWidth="1.6"
        strokeLinecap="round"
        opacity="0.85"
      />

      {/* Solar panel booms */}
      <line
        x1="-2"
        y1="-14"
        x2="-2"
        y2="14"
        stroke="#9CA3AF"
        strokeWidth="1.1"
      />
      {/* Top solar array */}
      <rect
        x="-5.5"
        y="-16"
        width="7"
        height="7.5"
        rx="0.8"
        fill="#0E1B2A"
        stroke={accent}
        strokeWidth="0.9"
      />
      {/* Bottom solar array */}
      <rect
        x="-5.5"
        y="8.5"
        width="7"
        height="7.5"
        rx="0.8"
        fill="#0E1B2A"
        stroke={accent}
        strokeWidth="0.9"
      />

      {/* Forward hull — crisp titanium ivory capsule */}
      <path
        d="M 13 0 L 2 -4.8 L -7 -4.8 L -9 -2.5 L -9 2.5 L -7 4.8 L 2 4.8 Z"
        fill={IVORY}
        stroke="#080A10"
        strokeWidth="0.7"
      />
      {/* Cockpit / sensor visor */}
      <path d="M 8 0 L 2.5 -2.3 L 2.5 2.3 Z" fill={accent} />
      {/* Aft thruster ring */}
      <rect x="-10" y="-2" width="2" height="4" rx="0.5" fill={accent} />
    </g>
  );
}

/** Shared SVG <defs> for atmospheric planet shading and soft orbital bloom */
function OrbitSvgDefs({ isBreak }: { isBreak: boolean }) {
  const limb = isBreak ? AMBER : TEAL;
  return (
    <defs>
      <radialGradient id="hiw-space-glow" cx="50%" cy="50%" r="55%">
        <stop offset="0%" stopColor={limb} stopOpacity="0.16" />
        <stop offset="45%" stopColor={limb} stopOpacity="0.045" />
        <stop offset="100%" stopColor="#000000" stopOpacity="0" />
      </radialGradient>

      {/* Deep shaded planet core with sunlit crescent limb */}
      <radialGradient id="hiw-planet-body" cx="32%" cy="28%" r="74%">
        <stop offset="0%" stopColor="#1D2636" />
        <stop offset="38%" stopColor="#0D121B" />
        <stop offset="76%" stopColor="#04060B" />
        <stop offset="100%" stopColor="#000000" />
      </radialGradient>

      {/* Soft atmospheric rim glow */}
      <radialGradient id="hiw-planet-atmo" cx="30%" cy="26%" r="66%">
        <stop offset="68%" stopColor={limb} stopOpacity="0" />
        <stop offset="92%" stopColor={limb} stopOpacity="0.42" />
        <stop offset="100%" stopColor={limb} stopOpacity="0" />
      </radialGradient>

      {/* Subtle bloom filter for the active orbital arc */}
      <filter id="hiw-arc-glow" x="-30%" y="-30%" width="160%" height="160%">
        <feGaussianBlur stdDeviation="3.2" result="blur" />
        <feMerge>
          <feMergeNode in="blur" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>

      <clipPath id="hiw-planet-clip">
        <circle cx={CX} cy={CY} r={PLANET_R} />
      </clipPath>
    </defs>
  );
}

/** Realistic layered central celestial body (100% SVG) */
function OrbitalBody({ isBreak }: { isBreak: boolean }) {
  const accent = isBreak ? AMBER : TEAL;
  return (
    <g>
      {/* Wide faint atmospheric halo */}
      <circle
        cx={CX}
        cy={CY}
        r={PLANET_R + 30}
        fill="url(#hiw-planet-atmo)"
        opacity="0.72"
      />

      {/* Core sphere */}
      <circle
        cx={CX}
        cy={CY}
        r={PLANET_R}
        fill="url(#hiw-planet-body)"
        stroke={accent}
        strokeOpacity="0.34"
        strokeWidth="1.15"
        style={{ transition: 'stroke 420ms ease' }}
      />

      {/* Subtle latitude / longitude wireframe arcs clipped inside sphere */}
      <g
        clipPath="url(#hiw-planet-clip)"
        fill="none"
        stroke={accent}
        strokeOpacity="0.16"
        strokeWidth="0.85"
        transform={`rotate(${ORBIT_TILT_DEG} ${CX} ${CY})`}
      >
        <ellipse cx={CX} cy={CY} rx={PLANET_R} ry={18} />
        <ellipse cx={CX} cy={CY} rx={PLANET_R * 0.92} ry={38} />
        <ellipse cx={CX} cy={CY} rx={26} ry={PLANET_R} />
        <ellipse cx={CX} cy={CY} rx={50} ry={PLANET_R} />
        {/* Faint specular upper-left crescent highlight */}
        <path
          d={`M ${CX - PLANET_R + 10} ${CY - 12} A ${PLANET_R} ${PLANET_R} 0 0 1 ${CX + 18} ${CY - PLANET_R + 12}`}
          stroke={IVORY}
          strokeOpacity="0.22"
          strokeWidth="1.4"
        />
      </g>

      {/* Thin atmospheric outer rim line */}
      <circle
        cx={CX}
        cy={CY}
        r={PLANET_R + 6}
        fill="none"
        stroke={accent}
        strokeOpacity="0.12"
        strokeWidth="0.8"
        strokeDasharray="2 5"
      />
    </g>
  );
}

function HouseRulesStrip() {
  return (
    <div className="mt-5 grid gap-4 border-t border-[#F0EEE9]/12 pt-5 sm:grid-cols-3">
      {HOUSE_RULES.map((item, idx) => (
        <div key={item.id} className="space-y-1">
          <p className="font-mono text-[10px] tracking-[0.06em] text-[#7C8494]">
            Rule 0{idx + 1}
          </p>
          <p className="text-xs font-medium text-[#F0EEE9]">{item.rule}</p>
          <p className="text-[11.5px] leading-relaxed text-[#8B93A1]">
            {item.note}
          </p>
        </div>
      ))}
    </div>
  );
}

/** Realistic mission incident debrief with authentic GLSL code diff */
function DeveloperStoryBand() {
  const story = DEVELOPER_STORY;

  return (
    <div className="relative border-t border-[#F0EEE9]/12 bg-black py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="dossier-chamfer dossier-grid relative border border-[#D4A574]/28 bg-[#060910]/90 p-6 sm:p-10 lg:p-12"
          style={{
            boxShadow:
              '0 28px 68px rgba(0,0,0,0.72), inset 0 1px 0 rgba(255,255,255,0.06), 0 0 60px -28px rgba(212,165,116,0.35)',
          }}
        >
          {/* Spectral top hairline */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-px"
            style={{
              background:
                'linear-gradient(90deg, transparent 0%, rgba(212,165,116,0.85) 35%, rgba(125,211,216,0.75) 75%, transparent 100%)',
            }}
          />

          <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
            {/* Left column: Story intro + real GLSL diff block */}
            <div className="lg:col-span-6">
              <p className="inline-flex items-center gap-2 font-mono text-[10.5px] tracking-[0.08em] text-[#D4A574]">
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                {story.label}
              </p>

              <h3 className="mt-3 font-display text-2xl font-medium tracking-tight text-[#F0EEE9] sm:text-[1.7rem] sm:leading-snug">
                {story.title}
              </h3>

              <p className="mt-3.5 max-w-[54ch] text-sm leading-relaxed text-[#A6AEBC]">
                {story.context}
              </p>

              {/* Compact terminal code diff */}
              <div className="mt-6 overflow-hidden border border-[#F0EEE9]/12 bg-[#030508]">
                <div className="flex items-center justify-between border-b border-[#F0EEE9]/10 bg-[#0A0E16] px-3.5 py-2">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] text-[#B5BAC4]">
                    <Terminal className="h-3 w-3 text-[#7DD3D8]" aria-hidden="true" />
                    {story.fileHint}
                  </span>
                  <span className="font-mono text-[10px] text-[#6B7280]">
                    diff
                  </span>
                </div>
                <pre className="overflow-x-auto p-3.5 font-mono text-[11.5px] leading-6">
                  <code>
                    {story.diff.map((line, i) => {
                      if (line.type === 'removed') {
                        return (
                          <span
                            key={i}
                            className="block -mx-3.5 bg-[#D4A574]/14 px-3.5 text-[#F0C89B]"
                          >
                            - {line.code}
                          </span>
                        );
                      }
                      if (line.type === 'added') {
                        return (
                          <span
                            key={i}
                            className="block -mx-3.5 bg-[#7DD3D8]/12 px-3.5 text-[#9CE3E7]"
                          >
                            + {line.code}
                          </span>
                        );
                      }
                      return (
                        <span key={i} className="block text-[#8B93A1]">
                          {'  '}
                          {line.code}
                        </span>
                      );
                    })}
                  </code>
                </pre>
              </div>
            </div>

            {/* Right column: Notice -> Trace -> Fix vertical log */}
            <div className="flex flex-col justify-between gap-7 lg:col-span-6 lg:pl-4">
              <ol className="relative space-y-6 before:absolute before:top-3 before:bottom-3 before:left-[13px] before:w-px before:bg-[#F0EEE9]/14">
                {story.steps.map((step, idx) => {
                  const accent = idx === 1 ? AMBER : TEAL;
                  return (
                    <li key={step.phase} className="relative pl-10">
                      <span
                        className="absolute top-0.5 left-0 flex h-7 w-7 items-center justify-center rounded-full border bg-[#060910] font-mono text-[10px] tabular-nums"
                        style={{
                          borderColor: `${accent}80`,
                          color: accent,
                        }}
                      >
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <p
                        className="font-mono text-[10.5px] font-medium tracking-[0.06em]"
                        style={{ color: accent }}
                      >
                        {step.phase}
                      </p>
                      <p className="mt-1 text-sm leading-relaxed text-[#D4D8E0]">
                        {step.detail}
                      </p>
                    </li>
                  );
                })}
              </ol>

              <p className="border-l-2 border-[#7DD3D8]/70 bg-[#7DD3D8]/6 py-3 pr-4 pl-4 text-xs leading-relaxed text-[#DCE4E8]">
                {story.takeaway}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Calibrated Mission Dossier Card for the active workflow stage */
function StageDossierCard({
  stage,
  activeIndex,
  isBreak,
  isLaunching,
  onJump,
}: {
  stage: WorkflowStage;
  activeIndex: number;
  isBreak: boolean;
  isLaunching: boolean;
  onJump: (index: number) => void;
}) {
  const accent = isBreak ? AMBER : TEAL;

  return (
    <article
      key={stage.id}
      role="tabpanel"
      aria-live="polite"
      className="dossier-chamfer dossier-grid how-panel-in relative border bg-[#060910]/88 p-6 backdrop-blur-xl sm:p-7"
      style={{
        borderColor: `${accent}52`,
        boxShadow: `0 24px 60px rgba(0,0,0,0.72), inset 0 1px 0 rgba(255,255,255,0.08), 0 0 46px -22px ${accent}`,
      }}
    >
      {/* Top spectral hairline */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px"
        style={{
          background: `linear-gradient(90deg, transparent 0%, ${accent}DD 45%, transparent 100%)`,
        }}
      />

      {/* Mission progress strip */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 font-mono text-[10.5px]">
          <span className="tabular-nums text-[#D4D8E0]">
            {stage.order} / 05
          </span>
          <span className="text-[#4B5563]">·</span>
          <span style={{ color: accent }}>
            {isLaunching ? 'Looping to Frame' : stage.telemetryState}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Previous stage"
            disabled={activeIndex === 0}
            onClick={() => onJump(activeIndex - 1)}
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-[#F0EEE9]/12 text-[#9CA3AF] transition-colors hover:border-[#7DD3D8]/60 hover:text-[#F0EEE9] disabled:cursor-not-allowed disabled:opacity-30"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Next stage"
            onClick={() => onJump((activeIndex + 1) % STAGE_COUNT)}
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-[#F0EEE9]/12 text-[#9CA3AF] transition-colors hover:border-[#7DD3D8]/60 hover:text-[#F0EEE9]"
          >
            {activeIndex === STAGE_COUNT - 1 ? (
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Interactive 5-segment progress track */}
      <div className="mt-4 grid grid-cols-5 gap-1.5" aria-hidden="true">
        {WORKFLOW_STAGES.map((s, idx) => {
          const filled = idx <= activeIndex;
          const segColor = s.id === 'break' ? AMBER : TEAL;
          return (
            <button
              key={s.id}
              type="button"
              tabIndex={-1}
              onClick={() => onJump(idx)}
              className="h-1 cursor-pointer rounded-full transition-all duration-300"
              style={{
                backgroundColor: filled
                  ? segColor
                  : 'rgba(240,238,233,0.14)',
                boxShadow:
                  idx === activeIndex ? `0 0 10px ${segColor}` : 'none',
              }}
            />
          );
        })}
      </div>

      <h3 className="mt-5 font-display text-2xl font-medium tracking-tight text-[#F0EEE9]">
        {stage.title}
      </h3>

      <p className="mt-1.5 text-xs italic text-[#B5BAC4]">“{stage.mindset}”</p>

      <p className="mt-3.5 text-sm leading-relaxed text-[#D8DCE3]">
        {stage.whatIDo}
      </p>

      <ul className="mt-4 space-y-2 border-t border-[#F0EEE9]/10 pt-4">
        {stage.inPractice.map((item, i) => (
          <li
            key={item}
            className="flex items-start gap-2.5 text-xs leading-relaxed text-[#B5BAC4]"
          >
            <span
              className="mt-0.5 shrink-0 font-mono text-[10px] tabular-nums"
              style={{ color: accent }}
            >
              0{i + 1}
            </span>
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </article>
  );
}

export interface HowIWorkSectionProps {
  quickView: boolean;
}

export function HowIWorkSection({ quickView }: HowIWorkSectionProps) {
  const sectionRef = useRef<HTMLDivElement>(null);
  const probeGroupRef = useRef<SVGGElement>(null);
  const progressArcRef = useRef<SVGPathElement>(null);
  const launchTrailRef = useRef<SVGPathElement>(null);
  const stationRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const [reducedMotion, setReducedMotion] = useState(getInitialReducedMotion);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isLaunching, setIsLaunching] = useState(false);

  const staticMode = quickView || reducedMotion;

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const applyVisualProgress = useCallback((raw: number) => {
    const clamped = Math.max(0, Math.min(1, raw));
    const probeEl = probeGroupRef.current;
    const arcEl = progressArcRef.current;
    const trailEl = launchTrailRef.current;

    if (clamped <= STAGE_MAX_PROGRESS) {
      const stageFrac = clamped / STAGE_MAX_PROGRESS;
      const travelSpan = WORKFLOW_STAGES[4].angleDeg - START_ANGLE_DEG;
      const angle = START_ANGLE_DEG + stageFrac * travelSpan;
      const pt = getOrbitPoint(angle);

      if (probeEl) {
        probeEl.setAttribute(
          'transform',
          `translate(${pt.x.toFixed(2)} ${pt.y.toFixed(2)}) rotate(${pt.angleDeg.toFixed(2)})`,
        );
        probeEl.style.opacity = '1';
      }
      if (arcEl) {
        arcEl.setAttribute('d', buildOrbitArcPath(START_ANGLE_DEG, angle, 64));
      }
      if (trailEl) {
        trailEl.style.opacity = '0.28';
      }
    } else {
      const launchT = Math.min(
        1,
        (clamped - LAUNCH_START_PROGRESS) / (1 - LAUNCH_START_PROGRESS),
      );
      const pt = getLaunchPoint(launchT);

      if (probeEl) {
        probeEl.setAttribute(
          'transform',
          `translate(${pt.x.toFixed(2)} ${pt.y.toFixed(2)}) rotate(${pt.angleDeg.toFixed(2)})`,
        );
        const fade = launchT > 0.8 ? Math.max(0.22, 1 - (launchT - 0.8) * 3.8) : 1;
        probeEl.style.opacity = fade.toFixed(2);
      }
      if (arcEl) {
        arcEl.setAttribute(
          'd',
          buildOrbitArcPath(START_ANGLE_DEG, WORKFLOW_STAGES[4].angleDeg, 64),
        );
      }
      if (trailEl) {
        trailEl.style.opacity = (0.4 + launchT * 0.52).toFixed(2);
      }
    }
  }, []);

  useEffect(() => {
    if (staticMode) return;

    let rafId = 0;

    const update = () => {
      const el = sectionRef.current;
      if (!el || window.innerWidth < 1024) return;

      const rect = el.getBoundingClientRect();
      const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
      const raw = Math.max(0, Math.min(1, -rect.top / scrollable));

      applyVisualProgress(raw);

      const launching = raw >= LAUNCH_START_PROGRESS;
      setIsLaunching((prev) => (prev === launching ? prev : launching));

      const stageFrac = Math.min(1, raw / STAGE_MAX_PROGRESS);
      const nearest = Math.round(stageFrac * (STAGE_COUNT - 1));
      setActiveIndex((prev) => (prev === nearest ? prev : nearest));
    };

    const onScroll = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [staticMode, applyVisualProgress]);

  const jumpToStage = useCallback(
    (index: number) => {
      const clampedIdx = Math.max(0, Math.min(STAGE_COUNT - 1, index));
      setActiveIndex(clampedIdx);

      if (staticMode) return;

      const el = sectionRef.current;
      if (!el || window.innerWidth < 1024) return;

      const sectionTop = window.scrollY + el.getBoundingClientRect().top;
      const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
      const targetProgress =
        (clampedIdx / (STAGE_COUNT - 1)) * STAGE_MAX_PROGRESS;
      window.scrollTo({
        top: sectionTop + targetProgress * scrollable,
        behavior: 'smooth',
      });
    },
    [staticMode],
  );

  const handleStationKeyDown = useCallback(
    (event: React.KeyboardEvent, index: number) => {
      let nextIndex: number | null = null;
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
        nextIndex = (index + 1) % STAGE_COUNT;
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
        nextIndex = (index - 1 + STAGE_COUNT) % STAGE_COUNT;
      } else if (event.key === 'Home') {
        nextIndex = 0;
      } else if (event.key === 'End') {
        nextIndex = STAGE_COUNT - 1;
      }

      if (nextIndex !== null) {
        event.preventDefault();
        jumpToStage(nextIndex);
        stationRefs.current[nextIndex]?.focus({ preventScroll: true });
      }
    },
    [jumpToStage],
  );

  const activeStage = WORKFLOW_STAGES[activeIndex] ?? WORKFLOW_STAGES[0];
  const isBreak = activeStage.id === 'break';
  const isDebug = activeStage.id === 'debug';
  const isShip = activeStage.id === 'ship';
  const activeAccent = isBreak ? AMBER : TEAL;

  // Reduced motion / Quick view: static orbital diagram + all 5 stages visible
  if (staticMode) {
    return (
      <section
        id="how-i-work"
        aria-label="How I work"
        className="border-t border-[#F0EEE9]/12 bg-black"
      >
        <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-28">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl font-medium tracking-tight text-[#F0EEE9] sm:text-3xl">
              How I work
            </h2>
            <p className="mt-1.5 text-sm font-medium text-[#7DD3D8]">
              {HOW_I_WORK_SUBHEADING}
            </p>
            <p className="mt-4 max-w-[60ch] text-base leading-relaxed text-[#9CA3AF]">
              {HOW_I_WORK_INTRO}
            </p>
          </div>

          <div className="mt-12 grid gap-12 lg:grid-cols-12 lg:items-start">
            <div className="hidden lg:col-span-5 lg:block">
              <div className="relative aspect-[680/500] w-full">
                <svg
                  aria-hidden="true"
                  viewBox={`0 0 ${VB_W} ${VB_H}`}
                  className="h-full w-full overflow-visible"
                >
                  <OrbitSvgDefs isBreak={false} />
                  <ellipse
                    cx={CX}
                    cy={CY}
                    rx={RX * 1.15}
                    ry={RY * 1.35}
                    fill="url(#hiw-space-glow)"
                  />
                  <path
                    d={BACK_ORBIT_PATH}
                    fill="none"
                    stroke={TEAL}
                    strokeOpacity="0.28"
                    strokeWidth="1.4"
                  />
                  <OrbitalBody isBreak={false} />
                  <path
                    d={FRONT_ORBIT_PATH}
                    fill="none"
                    stroke={TEAL}
                    strokeOpacity="0.62"
                    strokeWidth="1.7"
                  />
                  <path
                    d={BREAK_FAULT_ARC}
                    fill="none"
                    stroke={AMBER}
                    strokeOpacity="0.7"
                    strokeWidth="2"
                    strokeDasharray="5 5"
                  />
                  <path
                    d={SHIP_LAUNCH_PATH}
                    fill="none"
                    stroke={TEAL}
                    strokeOpacity="0.38"
                    strokeWidth="1.2"
                    strokeDasharray="4 6"
                  />
                </svg>
                {WORKFLOW_STAGES.map((stage, idx) => {
                  const pt = STATION_POINTS[idx];
                  const accent = stage.id === 'break' ? AMBER : TEAL;
                  return (
                    <div
                      key={stage.id}
                      style={{
                        left: `${(pt.x / VB_W) * 100}%`,
                        top: `${(pt.y / VB_H) * 100}%`,
                      }}
                      className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
                    >
                      <span
                        className="flex h-6 w-6 items-center justify-center rounded-full border bg-black font-mono text-[10px] tabular-nums text-[#F0EEE9]"
                        style={{ borderColor: accent }}
                      >
                        {stage.order}
                      </span>
                      <span
                        className={`pointer-events-none absolute top-1/2 left-1/2 whitespace-nowrap text-[11px] font-medium text-[#D1D5DB] ${LABEL_OFFSETS[stage.id]}`}
                      >
                        {stage.orbitLabel}
                      </span>
                    </div>
                  );
                })}
              </div>
              <p className="mt-3 text-xs text-[#7C8494]">
                Every release loops straight back into Frame.
              </p>
            </div>

            <div className="lg:col-span-7">
              <ol className="divide-y divide-[#F0EEE9]/12 border-y border-[#F0EEE9]/12">
                {WORKFLOW_STAGES.map((stage) => {
                  const accent = stage.id === 'break' ? AMBER : TEAL;
                  return (
                    <li key={stage.id} className="py-5">
                      <h3 className="font-display text-lg font-medium text-[#F0EEE9]">
                        <span
                          className="mr-2.5 font-mono text-sm tabular-nums"
                          style={{ color: accent }}
                        >
                          {stage.order}
                        </span>
                        {stage.title}
                      </h3>
                      <p className="mt-1 text-xs italic text-[#9CA3AF]">
                        “{stage.mindset}”
                      </p>
                      <p className="mt-2 max-w-[60ch] text-sm leading-relaxed text-[#D1D5DB]">
                        {stage.whatIDo}
                      </p>
                      <ul className="mt-3 space-y-1 text-xs text-[#8B93A1]">
                        {stage.inPractice.map((item, i) => (
                          <li key={item} className="flex gap-2">
                            <span
                              aria-hidden="true"
                              className="font-mono text-[10px]"
                              style={{ color: accent }}
                            >
                              0{i + 1}
                            </span>
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </li>
                  );
                })}
              </ol>

              <HouseRulesStrip />
            </div>
          </div>
        </div>

        <DeveloperStoryBand />
      </section>
    );
  }

  return (
    <section
      id="how-i-work"
      aria-label="How I work"
      className="relative w-full border-t border-[#F0EEE9]/12 bg-black"
    >
      {/* Interactive orbital mission console wrapper */}
      <div ref={sectionRef} className="relative w-full lg:h-[360svh]">
        {/* Mobile vertical stepper (< lg) */}
        <div className="mx-auto max-w-2xl px-5 py-20 sm:px-8 lg:hidden">
          <div>
            <h2 className="font-display text-2xl font-medium tracking-tight text-[#F0EEE9] sm:text-3xl">
              How I work
            </h2>
            <p className="mt-1.5 text-sm font-medium text-[#7DD3D8]">
              {HOW_I_WORK_SUBHEADING}
            </p>
            <p className="mt-3 text-sm leading-relaxed text-[#9CA3AF]">
              {HOW_I_WORK_INTRO}
            </p>
          </div>

          <ol className="relative mt-10 space-y-0 before:absolute before:top-4 before:bottom-4 before:left-[15px] before:w-px before:bg-[#F0EEE9]/14">
            {WORKFLOW_STAGES.map((stage, idx) => {
              const selected = idx === activeIndex;
              const stageAccent = stage.id === 'break' ? AMBER : TEAL;
              return (
                <li key={stage.id} className="relative pb-6 pl-12 last:pb-0">
                  <button
                    type="button"
                    aria-current={selected ? 'step' : undefined}
                    onClick={() => setActiveIndex(idx)}
                    className="w-full cursor-pointer text-left"
                  >
                    <span
                      className="absolute top-0.5 left-0 flex h-8 w-8 items-center justify-center rounded-full border font-mono text-[11px] tabular-nums transition-colors"
                      style={{
                        borderColor: selected
                          ? stageAccent
                          : 'rgba(240,238,233,0.22)',
                        backgroundColor: selected ? '#080C14' : '#000000',
                        color: selected ? stageAccent : '#9CA3AF',
                        boxShadow: selected
                          ? `0 0 14px -2px ${stageAccent}99`
                          : 'none',
                      }}
                    >
                      {stage.order}
                    </span>

                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="font-display text-lg font-medium text-[#F0EEE9]">
                        {stage.title}
                      </h3>
                      {stage.id === 'ship' && (
                        <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#7DD3D8]">
                          <RotateCcw className="h-3 w-3" aria-hidden="true" />
                          Loop
                        </span>
                      )}
                    </div>

                    <p className="mt-1 text-xs italic text-[#9CA3AF]">
                      “{stage.mindset}”
                    </p>

                    {selected && (
                      <div
                        className="dossier-chamfer dossier-grid how-panel-in mt-3 border bg-[#060910]/90 p-4"
                        style={{ borderColor: `${stageAccent}4D` }}
                      >
                        <p className="text-sm leading-relaxed text-[#D8DCE3]">
                          {stage.whatIDo}
                        </p>
                        <ul className="mt-3 space-y-1.5 border-t border-[#F0EEE9]/10 pt-3 text-xs text-[#B5BAC4]">
                          {stage.inPractice.map((item, i) => (
                            <li key={item} className="flex gap-2">
                              <span
                                className="font-mono text-[10px]"
                                style={{ color: stageAccent }}
                              >
                                0{i + 1}
                              </span>
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </button>
                </li>
              );
            })}
          </ol>

          <HouseRulesStrip />
        </div>

        {/* Desktop sticky orbital console (>= lg) */}
        <div className="sticky top-0 hidden h-[100svh] w-full items-center overflow-hidden bg-black lg:flex">
          <div className="mx-auto w-full max-w-6xl px-8">
            <div className="flex items-end justify-between gap-8">
              <div className="max-w-xl">
                <h2 className="font-display text-3xl font-medium tracking-tight text-[#F0EEE9]">
                  How I work
                </h2>
                <p className="mt-1 text-sm font-medium text-[#7DD3D8]">
                  {HOW_I_WORK_SUBHEADING}
                </p>
                <p className="mt-2.5 max-w-[58ch] text-sm leading-relaxed text-[#9CA3AF]">
                  {HOW_I_WORK_INTRO}
                </p>
              </div>

              <p className="hidden font-mono text-[10.5px] tracking-[0.04em] text-[#6B7280] xl:block">
                Scroll to pilot the orbit · Click any relay
              </p>
            </div>

            <div className="mt-6 grid grid-cols-12 items-center gap-8">
              {/* Left: Deep layered SVG Orbital Mission Chart */}
              <div className="col-span-7">
                <div className="relative mx-auto aspect-[680/500] w-full max-w-[680px]">
                  <svg
                    aria-hidden="true"
                    viewBox={`0 0 ${VB_W} ${VB_H}`}
                    className="h-full w-full select-none overflow-visible"
                  >
                    <OrbitSvgDefs isBreak={isBreak} />

                    {/* Atmospheric radial wash behind planet */}
                    <ellipse
                      cx={CX}
                      cy={CY}
                      rx={RX * 1.18}
                      ry={RY * 1.55}
                      fill="url(#hiw-space-glow)"
                    />

                    {/* Subtle ambient background stars */}
                    <g fill={IVORY}>
                      {AMBIENT_STARS.map((s, idx) => (
                        <circle
                          key={idx}
                          cx={s.x}
                          cy={s.y}
                          r={s.r}
                          opacity={s.o}
                        />
                      ))}
                    </g>

                    {/* Outer calibrated ecliptic tick ring */}
                    <g opacity="0.26">
                      {ECLIPTIC_TICKS.map((t) => (
                        <line
                          key={t.key}
                          x1={t.x1}
                          y1={t.y1}
                          x2={t.x2}
                          y2={t.y2}
                          stroke={isBreak ? AMBER : IVORY}
                          strokeWidth={t.major ? 1.15 : 0.65}
                          style={{ transition: 'stroke 420ms ease' }}
                        />
                      ))}
                    </g>

                    {/* Faint secondary inclined reference ellipse */}
                    <ellipse
                      cx={CX}
                      cy={CY}
                      rx={RX * 0.86}
                      ry={RY * 1.32}
                      transform={`rotate(${ORBIT_TILT_DEG + 18} ${CX} ${CY})`}
                      fill="none"
                      stroke={IVORY}
                      strokeOpacity="0.06"
                      strokeWidth="0.9"
                      strokeDasharray="2 7"
                    />

                    {/* BACK half of primary orbit (occluded behind planet) */}
                    <path
                      d={BACK_ORBIT_PATH}
                      fill="none"
                      stroke={isBreak ? AMBER : TEAL}
                      strokeOpacity={isBreak ? 0.24 : 0.18}
                      strokeWidth="1.4"
                      strokeDasharray={isBreak ? '6 5' : undefined}
                      style={{ transition: 'stroke 380ms ease' }}
                    />

                    {/* Ship return escape arc curving over the north pole */}
                    <path
                      ref={launchTrailRef}
                      d={SHIP_LAUNCH_PATH}
                      fill="none"
                      stroke={TEAL}
                      strokeWidth={isShip || isLaunching ? 1.65 : 1.05}
                      strokeDasharray="4 6"
                      style={{
                        opacity: isShip || isLaunching ? 0.78 : 0.26,
                        transition: 'opacity 360ms ease, stroke-width 360ms ease',
                      }}
                    />

                    {/* Arrowhead meeting Frame station */}
                    <polygon
                      points={`${FRAME_PT.x - 16},${FRAME_PT.y - 6} ${FRAME_PT.x - 24},${FRAME_PT.y - 12} ${FRAME_PT.x - 25},${FRAME_PT.y - 3}`}
                      fill={TEAL}
                      opacity={isShip || isLaunching ? 0.86 : 0.35}
                      style={{ transition: 'opacity 360ms ease' }}
                    />

                    {/* Sculptural shaded central planet / mission core */}
                    <OrbitalBody isBreak={isBreak} />

                    {/* FRONT half of primary orbit (passing cleanly in front of planet) */}
                    <path
                      d={FRONT_ORBIT_PATH}
                      fill="none"
                      stroke={isBreak ? AMBER : TEAL}
                      strokeOpacity={isBreak ? 0.42 : 0.34}
                      strokeWidth="1.5"
                      strokeDasharray={isBreak ? '7 4' : undefined}
                      style={{ transition: 'stroke 380ms ease' }}
                    />

                    {/* Break glitch ghost arc — subtle dual-frequency amber offset */}
                    {isBreak && (
                      <path
                        key="break-echo"
                        d={BREAK_FAULT_ARC}
                        fill="none"
                        stroke={AMBER}
                        strokeWidth="2.4"
                        strokeDasharray="10 5 3 6"
                        className="orbit-break-echo"
                        filter="url(#hiw-arc-glow)"
                      />
                    )}

                    {/* Luminous active progress arc swept by the spacecraft */}
                    <path
                      ref={progressArcRef}
                      d={buildOrbitArcPath(START_ANGLE_DEG, START_ANGLE_DEG, 1)}
                      fill="none"
                      stroke={activeAccent}
                      strokeWidth="2.3"
                      strokeLinecap="round"
                      filter="url(#hiw-arc-glow)"
                      style={{ transition: 'stroke 360ms ease' }}
                    />

                    {/* Debug repair sweep healing the faulted arc back to solid teal */}
                    {isDebug && (
                      <path
                        key="fix-repair"
                        d={FIX_REPAIR_ARC}
                        pathLength={100}
                        fill="none"
                        stroke={TEAL}
                        strokeWidth="3.2"
                        strokeLinecap="round"
                        filter="url(#hiw-arc-glow)"
                        className="orbit-repair-sweep"
                      />
                    )}

                    {/* Full orbit ghost outline fallback */}
                    <path
                      d={FULL_ORBIT_PATH}
                      fill="none"
                      stroke={IVORY}
                      strokeOpacity="0.06"
                      strokeWidth="0.7"
                    />

                    {/* Detailed multi-part vector spacecraft probe */}
                    <g
                      ref={probeGroupRef}
                      transform={`translate(${FRAME_PT.x.toFixed(2)} ${FRAME_PT.y.toFixed(2)}) rotate(${FRAME_PT.angleDeg.toFixed(2)})`}
                    >
                      <VectorProbe accent={activeAccent} />
                    </g>
                  </svg>

                  {/* Accessible HTML orbital relay buttons */}
                  <div
                    role="tablist"
                    aria-label="Workflow stages"
                    className="pointer-events-none absolute inset-0"
                  >
                    {WORKFLOW_STAGES.map((stage, idx) => {
                      const pt = STATION_POINTS[idx];
                      const selected = idx === activeIndex;
                      const visited = idx < activeIndex;
                      const stageAccent = stage.id === 'break' ? AMBER : TEAL;

                      return (
                        <button
                          key={stage.id}
                          ref={(node) => {
                            stationRefs.current[idx] = node;
                          }}
                          type="button"
                          role="tab"
                          aria-selected={selected}
                          aria-current={selected ? 'step' : undefined}
                          aria-label={`${stage.order} ${stage.title}`}
                          onClick={() => jumpToStage(idx)}
                          onKeyDown={(e) => handleStationKeyDown(e, idx)}
                          style={{
                            left: `${(pt.x / VB_W) * 100}%`,
                            top: `${(pt.y / VB_H) * 100}%`,
                          }}
                          className="group pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#7DD3D8]"
                        >
                          {/* Outer precision halo on active relay */}
                          <span
                            className="relative flex h-8 w-8 items-center justify-center rounded-full border bg-[#04070D] font-mono text-[10.5px] font-medium tabular-nums transition-all duration-300"
                            style={{
                              borderColor: selected
                                ? stageAccent
                                : visited
                                  ? `${stageAccent}80`
                                  : 'rgba(240,238,233,0.3)',
                              color: selected
                                ? stageAccent
                                : visited
                                  ? IVORY
                                  : '#9CA3AF',
                              boxShadow: selected
                                ? `0 0 0 6px ${stageAccent}1A, 0 0 22px -2px ${stageAccent}99`
                                : '0 4px 12px rgba(0,0,0,0.8)',
                            }}
                          >
                            {stage.order}
                          </span>

                          <span
                            className={`pointer-events-none absolute top-1/2 left-1/2 whitespace-nowrap text-xs font-medium tracking-tight transition-colors duration-200 ${LABEL_OFFSETS[stage.id]} ${
                              selected
                                ? 'text-[#F0EEE9]'
                                : 'text-[#8B93A1] group-hover:text-[#D4D8E0]'
                            }`}
                          >
                            {stage.orbitLabel}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Right: Calibrated Mission Dossier Card */}
              <div className="col-span-5">
                <StageDossierCard
                  stage={activeStage}
                  activeIndex={activeIndex}
                  isBreak={isBreak}
                  isLaunching={isLaunching}
                  onJump={jumpToStage}
                />
              </div>
            </div>

            <HouseRulesStrip />
          </div>
        </div>
      </div>

      {/* Attached realistic incident postmortem with real GLSL diff */}
      <DeveloperStoryBand />
    </section>
  );
}
