import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from 'lucide-react';
import {
  DEVELOPER_STORY,
  HOUSE_RULES,
  HOW_I_WORK_INTRO,
  HOW_I_WORK_SUBHEADING,
  WORKFLOW_STAGES,
  type WorkflowStage,
} from '../data/howIWork';

const VB_W = 600;
const VB_H = 440;
const CX = 300;
const CY = 220;
const RX = 198;
const RY = 142;
const ORBIT_TILT_DEG = -10;
const ORBIT_TILT_RAD = (ORBIT_TILT_DEG * Math.PI) / 180;
const COS_TILT = Math.cos(ORBIT_TILT_RAD);
const SIN_TILT = Math.sin(ORBIT_TILT_RAD);

/** Progress ranges along the sticky scroll container */
const STAGE_MAX_PROGRESS = 0.84;
const LAUNCH_START_PROGRESS = 0.84;

const STAGE_COUNT = WORKFLOW_STAGES.length;
const START_ANGLE_DEG = WORKFLOW_STAGES[0].angleDeg; // -90

const TEAL = '#7DD3D8';
const AMBER = '#D4A574';
const IVORY = '#F0EEE9';

interface Point2D {
  x: number;
  y: number;
  angleDeg: number;
}

/** Computes exact point and tangent angle on the tilted orbital ellipse */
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
  };
}

/** Generates an SVG path string for a partial arc along the tilted orbit */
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

const STATION_POINTS: Point2D[] = WORKFLOW_STAGES.map((stage) =>
  getOrbitPoint(stage.angleDeg),
);

const FULL_ORBIT_PATH = buildOrbitArcPath(
  START_ANGLE_DEG,
  START_ANGLE_DEG + 360,
  120,
);

const BREAK_FAULT_ARC = buildOrbitArcPath(
  WORKFLOW_STAGES[2].angleDeg - 28,
  WORKFLOW_STAGES[2].angleDeg + 34,
  36,
);

const FIX_REPAIR_ARC = buildOrbitArcPath(
  WORKFLOW_STAGES[2].angleDeg,
  WORKFLOW_STAGES[3].angleDeg + 18,
  40,
);

const SHIP_PT = STATION_POINTS[4];
const CHART_PT = STATION_POINTS[0];

const SHIP_LAUNCH_PATH = `M ${SHIP_PT.x.toFixed(1)} ${SHIP_PT.y.toFixed(1)} C ${(SHIP_PT.x - 58).toFixed(1)} ${(SHIP_PT.y - 102).toFixed(1)}, ${(CHART_PT.x - 135).toFixed(1)} ${(CHART_PT.y - 68).toFixed(1)}, ${(CHART_PT.x - 14).toFixed(1)} ${(CHART_PT.y - 4).toFixed(1)}`;

const ORBIT_TICKS = Array.from({ length: 24 }, (_, idx) => {
  const rad = (idx * 15 * Math.PI) / 180;
  const isMajor = idx % 3 === 0;
  const innerScale = isMajor ? 1.07 : 1.085;
  const outerScale = isMajor ? 1.125 : 1.105;

  const p = (scale: number) => {
    const ex = RX * scale * Math.cos(rad);
    const ey = RY * scale * Math.sin(rad);
    return {
      x: CX + ex * COS_TILT - ey * SIN_TILT,
      y: CY + ex * SIN_TILT + ey * COS_TILT,
    };
  };

  const a = p(innerScale);
  const b = p(outerScale);
  return {
    key: idx,
    x1: a.x,
    y1: a.y,
    x2: b.x,
    y2: b.y,
    major: isMajor,
  };
});

function getLaunchPoint(t: number): Point2D {
  const p0x = SHIP_PT.x;
  const p0y = SHIP_PT.y;
  const p1x = SHIP_PT.x - 58;
  const p1y = SHIP_PT.y - 102;
  const p2x = CHART_PT.x - 135;
  const p2y = CHART_PT.y - 68;
  const p3x = CHART_PT.x - 14;
  const p3y = CHART_PT.y - 4;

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

  return { x, y, angleDeg: (Math.atan2(dy, dx) * 180) / Math.PI };
}

function getInitialReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function getStageStatusNote(stageId: WorkflowStage['id']): {
  label: string;
  color: string;
} | null {
  if (stageId === 'break') {
    return { label: 'Orbit fault · actively trying to break the build', color: AMBER };
  }
  if (stageId === 'debug') {
    return { label: 'Orbit repaired · root cause resolved', color: TEAL };
  }
  if (stageId === 'ship') {
    return { label: 'Release vector · loops back to Frame', color: TEAL };
  }
  return null;
}

const LABEL_OFFSETS: Record<WorkflowStage['id'], string> = {
  frame: '-translate-x-1/2 -translate-y-[calc(100%+18px)] text-center',
  build: 'translate-x-[20px] -translate-y-1/2 text-left',
  break: 'translate-x-[16px] translate-y-[12px] text-left',
  debug: '-translate-x-[calc(100%+16px)] translate-y-[10px] text-right',
  ship: '-translate-x-[calc(100%+20px)] -translate-y-1/2 text-right',
};

function HouseRulesBlock() {
  return (
    <div className="border-t border-[#F0EEE9]/12 pt-5">
      <h3 className="text-xs font-medium text-[#9CA3AF]">House rules</h3>
      <ul className="mt-3 divide-y divide-[#F0EEE9]/8">
        {HOUSE_RULES.map((item) => (
          <li key={item.id} className="py-2 first:pt-0 last:pb-0">
            <p className="text-sm font-medium text-[#F0EEE9]">{item.rule}</p>
            <p className="mt-0.5 text-xs leading-relaxed text-[#8B93A1]">
              {item.note}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Realistic developer incident narrative attached cleanly beneath the workflow */
function DeveloperStoryBand() {
  const story = DEVELOPER_STORY;

  return (
    <div className="border-t border-[#F0EEE9]/10 bg-black py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-5">
            <p className="text-xs font-medium text-[#D4A574]">{story.label}</p>
            <h3 className="mt-2 font-display text-xl font-medium tracking-tight text-[#F0EEE9] sm:text-2xl">
              {story.title}
            </h3>
            <p className="mt-4 max-w-[48ch] text-sm leading-relaxed text-[#9CA3AF]">
              {story.context}
            </p>
            <p className="mt-5 max-w-[48ch] border-l border-[#7DD3D8]/50 pl-4 text-sm leading-relaxed text-[#D4D8E0]">
              {story.takeaway}
            </p>
          </div>

          <div className="lg:col-span-7">
            <ol className="divide-y divide-[#F0EEE9]/10 border-y border-[#F0EEE9]/10">
              {story.steps.map((step, idx) => (
                <li
                  key={step.phase}
                  className="grid gap-2 py-4 sm:grid-cols-12 sm:items-baseline sm:gap-4"
                >
                  <span className="text-xs font-medium text-[#7DD3D8] sm:col-span-3">
                    {String(idx + 1).padStart(2, '0')} · {step.phase}
                  </span>
                  <p className="text-sm leading-relaxed text-[#D1D5DB] sm:col-span-9">
                    {step.detail}
                  </p>
                </li>
              ))}
            </ol>

            <dl className="mt-6 grid gap-5 sm:grid-cols-2">
              <div className="border-l border-[#D4A574]/60 pl-4">
                <dt className="text-xs font-medium text-[#D4A574]">Before</dt>
                <dd className="mt-1 text-xs leading-relaxed text-[#B5BAC4]">
                  {story.before}
                </dd>
              </div>
              <div className="border-l border-[#7DD3D8]/60 pl-4">
                <dt className="text-xs font-medium text-[#7DD3D8]">After</dt>
                <dd className="mt-1 text-xs leading-relaxed text-[#B5BAC4]">
                  {story.after}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </div>
  );
}

function StaticOrbitSvg() {
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${VB_W} ${VB_H}`}
      className="h-full w-full select-none overflow-visible"
    >
      <g opacity="0.22">
        {ORBIT_TICKS.map((t) => (
          <line
            key={t.key}
            x1={t.x1}
            y1={t.y1}
            x2={t.x2}
            y2={t.y2}
            stroke={IVORY}
            strokeWidth={t.major ? 1.1 : 0.7}
          />
        ))}
      </g>

      <ellipse
        cx={CX}
        cy={CY}
        rx={RX * 0.72}
        ry={RY * 0.72}
        transform={`rotate(${ORBIT_TILT_DEG} ${CX} ${CY})`}
        fill="none"
        stroke={IVORY}
        strokeOpacity="0.1"
        strokeWidth="1"
        strokeDasharray="2 7"
      />

      <g stroke={IVORY} strokeOpacity="0.22" strokeWidth="1">
        <line x1={CX - 9} y1={CY} x2={CX + 9} y2={CY} />
        <line x1={CX} y1={CY - 9} x2={CX} y2={CY + 9} />
      </g>
      <circle cx={CX} cy={CY} r="2.2" fill={TEAL} opacity="0.65" />

      <path
        d={FULL_ORBIT_PATH}
        fill="none"
        stroke={TEAL}
        strokeOpacity="0.45"
        strokeWidth="1.4"
      />

      <path
        d={BREAK_FAULT_ARC}
        fill="none"
        stroke={AMBER}
        strokeOpacity="0.6"
        strokeWidth="1.8"
        strokeDasharray="5 5"
      />

      <path
        d={SHIP_LAUNCH_PATH}
        fill="none"
        stroke={TEAL}
        strokeOpacity="0.32"
        strokeWidth="1.1"
        strokeDasharray="4 6"
      />
    </svg>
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
        arcEl.setAttribute('d', buildOrbitArcPath(START_ANGLE_DEG, angle, 56));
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
        const fade = launchT > 0.78 ? Math.max(0.25, 1 - (launchT - 0.78) * 3.2) : 1;
        probeEl.style.opacity = fade.toFixed(2);
      }
      if (arcEl) {
        arcEl.setAttribute(
          'd',
          buildOrbitArcPath(START_ANGLE_DEG, WORKFLOW_STAGES[4].angleDeg, 56),
        );
      }
      if (trailEl) {
        trailEl.style.opacity = (0.35 + launchT * 0.5).toFixed(2);
      }
    }
  }, []);

  useEffect(() => {
    if (staticMode) return;

    let rafId = 0;

    const update = () => {
      const el = sectionRef.current;
      if (!el) return;
      if (window.innerWidth < 1024) return;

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
  const statusNote = getStageStatusNote(activeStage.id);

  // Reduced motion / Quick view: static diagram + all 5 stages visible without animation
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
              <div className="relative aspect-[600/440] w-full">
                <StaticOrbitSvg />
                {WORKFLOW_STAGES.map((stage, idx) => {
                  const pt = STATION_POINTS[idx];
                  const stageAccent = stage.id === 'break' ? AMBER : TEAL;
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
                        className="flex h-6 w-6 items-center justify-center rounded-full border bg-black text-[10px] font-medium tabular-nums text-[#F0EEE9]"
                        style={{ borderColor: stageAccent }}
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
                          className="mr-2.5 text-sm font-medium tabular-nums"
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
                        {stage.inPractice.map((item) => (
                          <li key={item} className="flex gap-2">
                            <span aria-hidden="true" style={{ color: accent }}>
                              –
                            </span>
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </li>
                  );
                })}
              </ol>

              <div className="mt-8">
                <HouseRulesBlock />
              </div>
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
      {/* Interactive orbital workflow wrapper */}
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
                <li key={stage.id} className="relative pb-7 pl-12 last:pb-0">
                  <button
                    type="button"
                    aria-current={selected ? 'step' : undefined}
                    onClick={() => setActiveIndex(idx)}
                    className="w-full cursor-pointer text-left focus-visible:rounded-sm"
                  >
                    <span
                      className="absolute top-0.5 left-0 flex h-8 w-8 items-center justify-center rounded-full border text-xs font-medium tabular-nums transition-colors"
                      style={{
                        borderColor: selected
                          ? stageAccent
                          : 'rgba(240,238,233,0.22)',
                        backgroundColor: selected ? '#080B12' : '#000000',
                        color: selected ? stageAccent : '#9CA3AF',
                      }}
                    >
                      {stage.order}
                    </span>

                    <div className="flex items-baseline justify-between gap-3">
                      <h3 className="font-display text-lg font-medium text-[#F0EEE9]">
                        {stage.title}
                      </h3>
                      {stage.id === 'ship' && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-[#7DD3D8]">
                          <RotateCcw className="h-3 w-3" aria-hidden="true" />
                          Loops to Frame
                        </span>
                      )}
                    </div>

                    <p className="mt-1 text-xs italic text-[#9CA3AF]">
                      “{stage.mindset}”
                    </p>

                    <p className="mt-2 text-sm leading-relaxed text-[#C4C9D4]">
                      {stage.whatIDo}
                    </p>

                    {selected && (
                      <ul
                        className="how-panel-in mt-3 space-y-1.5 border-l pl-3.5 text-xs text-[#A6AEBC]"
                        style={{ borderColor: stageAccent }}
                      >
                        {stage.inPractice.map((item) => (
                          <li key={item} className="flex gap-2">
                            <span aria-hidden="true" style={{ color: stageAccent }}>
                              –
                            </span>
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </button>
                </li>
              );
            })}
          </ol>

          <div className="mt-10">
            <HouseRulesBlock />
          </div>
        </div>

        {/* Desktop sticky orbital stage (>= lg) — native scroll, no trapping */}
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
                <p className="mt-3 max-w-[58ch] text-sm leading-relaxed text-[#9CA3AF]">
                  {HOW_I_WORK_INTRO}
                </p>
              </div>

              <p className="hidden text-xs text-[#6B7280] xl:block">
                Scroll to step through the loop, or click any station
              </p>
            </div>

            <div className="mt-8 grid grid-cols-12 items-center gap-10">
              {/* Left: SVG + HTML orbital diagram */}
              <div className="col-span-7">
                <div className="relative mx-auto aspect-[600/440] w-full max-w-[640px]">
                  <svg
                    aria-hidden="true"
                    viewBox={`0 0 ${VB_W} ${VB_H}`}
                    className="h-full w-full select-none overflow-visible"
                  >
                    <g opacity="0.22">
                      {ORBIT_TICKS.map((t) => (
                        <line
                          key={t.key}
                          x1={t.x1}
                          y1={t.y1}
                          x2={t.x2}
                          y2={t.y2}
                          stroke={isBreak ? AMBER : IVORY}
                          strokeOpacity={isBreak ? 0.55 : 0.8}
                          strokeWidth={t.major ? 1.1 : 0.65}
                          style={{ transition: 'stroke 420ms ease' }}
                        />
                      ))}
                    </g>

                    <ellipse
                      cx={CX}
                      cy={CY}
                      rx={RX * 0.72}
                      ry={RY * 0.72}
                      transform={`rotate(${ORBIT_TILT_DEG} ${CX} ${CY})`}
                      fill="none"
                      stroke={IVORY}
                      strokeOpacity="0.09"
                      strokeWidth="1"
                      strokeDasharray="2 7"
                    />

                    <g stroke={IVORY} strokeOpacity="0.2" strokeWidth="1">
                      <line x1={CX - 10} y1={CY} x2={CX + 10} y2={CY} />
                      <line x1={CX} y1={CY - 10} x2={CX} y2={CY + 10} />
                    </g>
                    <circle
                      cx={CX}
                      cy={CY}
                      r="2.4"
                      fill={activeAccent}
                      opacity="0.7"
                      style={{ transition: 'fill 360ms ease' }}
                    />

                    <path
                      d={FULL_ORBIT_PATH}
                      fill="none"
                      stroke={isBreak ? AMBER : IVORY}
                      strokeOpacity={isBreak ? 0.34 : 0.16}
                      strokeWidth="1.25"
                      strokeDasharray={isBreak ? '7 4' : undefined}
                      style={{ transition: 'stroke 380ms ease, stroke-opacity 380ms ease' }}
                    />

                    {isBreak && (
                      <path
                        key="break-echo"
                        d={BREAK_FAULT_ARC}
                        fill="none"
                        stroke={AMBER}
                        strokeWidth="2"
                        strokeDasharray="11 5 3 6"
                        className="orbit-break-echo"
                      />
                    )}

                    <path
                      ref={progressArcRef}
                      d={buildOrbitArcPath(START_ANGLE_DEG, START_ANGLE_DEG, 1)}
                      fill="none"
                      stroke={activeAccent}
                      strokeWidth="1.9"
                      strokeLinecap="round"
                      style={{ transition: 'stroke 360ms ease' }}
                    />

                    {isDebug && (
                      <path
                        key="fix-repair"
                        d={FIX_REPAIR_ARC}
                        pathLength={100}
                        fill="none"
                        stroke={TEAL}
                        strokeWidth="2.8"
                        strokeLinecap="round"
                        strokeOpacity="0.9"
                        className="orbit-repair-sweep"
                      />
                    )}

                    <path
                      ref={launchTrailRef}
                      d={SHIP_LAUNCH_PATH}
                      fill="none"
                      stroke={TEAL}
                      strokeWidth={isShip || isLaunching ? 1.5 : 1.05}
                      strokeDasharray="4 6"
                      style={{
                        opacity: isShip || isLaunching ? 0.72 : 0.24,
                        transition: 'opacity 360ms ease, stroke-width 360ms ease',
                      }}
                    />

                    <polygon
                      points={`${CHART_PT.x - 14},${CHART_PT.y - 4} ${CHART_PT.x - 21},${CHART_PT.y - 9} ${CHART_PT.x - 22},${CHART_PT.y - 1}`}
                      fill={TEAL}
                      opacity={isShip || isLaunching ? 0.8 : 0.35}
                      style={{ transition: 'opacity 360ms ease' }}
                    />

                    <text
                      x={CX}
                      y={CY + 30}
                      textAnchor="middle"
                      fill={activeAccent}
                      opacity="0.72"
                      fontSize="10"
                      style={{
                        fontFamily: 'var(--font-sans)',
                        transition: 'fill 360ms ease',
                      }}
                    >
                      {isLaunching ? 'Looping to Frame' : `${activeStage.order} / 05`}
                    </text>

                    <g
                      ref={probeGroupRef}
                      transform={`translate(${CHART_PT.x.toFixed(2)} ${CHART_PT.y.toFixed(2)}) rotate(${CHART_PT.angleDeg.toFixed(2)})`}
                    >
                      <line
                        x1="-22"
                        y1="0"
                        x2="-7"
                        y2="0"
                        stroke={activeAccent}
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        opacity="0.65"
                      />
                      <line
                        x1="-2"
                        y1="-8"
                        x2="-2"
                        y2="8"
                        stroke={IVORY}
                        strokeWidth="1.2"
                        strokeOpacity="0.6"
                      />
                      <path
                        d="M 10 0 L -6 -4.5 L -3.5 0 L -6 4.5 Z"
                        fill={IVORY}
                      />
                      <circle cx="2" cy="0" r="1.4" fill={activeAccent} />
                    </g>
                  </svg>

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
                          <span
                            className="flex h-7 w-7 items-center justify-center rounded-full border bg-black text-[10px] font-medium tabular-nums transition-all duration-300"
                            style={{
                              borderColor: selected
                                ? stageAccent
                                : visited
                                  ? `${stageAccent}77`
                                  : 'rgba(240,238,233,0.28)',
                              color: selected
                                ? stageAccent
                                : visited
                                  ? IVORY
                                  : '#9CA3AF',
                              boxShadow: selected
                                ? `0 0 0 5px ${stageAccent}1F`
                                : 'none',
                            }}
                          >
                            {stage.order}
                          </span>

                          <span
                            className={`pointer-events-none absolute top-1/2 left-1/2 whitespace-nowrap text-xs font-medium transition-colors duration-200 ${LABEL_OFFSETS[stage.id]} ${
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

              {/* Right: Active Stage panel + House rules */}
              <div className="col-span-5 space-y-6">
                <article
                  key={activeStage.id}
                  role="tabpanel"
                  aria-live="polite"
                  className="how-panel-in border-l-2 bg-[#07090F]/80 py-5 pr-6 pl-6"
                  style={{
                    borderLeftColor: activeAccent,
                    transition: 'border-color 320ms ease',
                  }}
                >
                  <div className="flex items-center justify-between gap-4">
                    <span
                      className="text-xs font-medium tabular-nums"
                      style={{ color: activeAccent }}
                    >
                      Stage {activeStage.order} of 05
                    </span>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label="Previous stage"
                        disabled={activeIndex === 0}
                        onClick={() => jumpToStage(activeIndex - 1)}
                        className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[#9CA3AF] transition-colors hover:bg-[#F0EEE9]/8 hover:text-[#F0EEE9] disabled:cursor-not-allowed disabled:opacity-30"
                      >
                        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label="Next stage"
                        onClick={() =>
                          jumpToStage((activeIndex + 1) % STAGE_COUNT)
                        }
                        className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[#9CA3AF] transition-colors hover:bg-[#F0EEE9]/8 hover:text-[#F0EEE9]"
                      >
                        {activeIndex === STAGE_COUNT - 1 ? (
                          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <ChevronRight className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  <h3 className="mt-2 font-display text-2xl font-medium tracking-tight text-[#F0EEE9]">
                    {activeStage.title}
                  </h3>

                  <p className="mt-1.5 text-xs italic text-[#A6AEBC]">
                    “{activeStage.mindset}”
                  </p>

                  <p className="mt-3 text-sm leading-relaxed text-[#E5E7EB]">
                    {activeStage.whatIDo}
                  </p>

                  <ul className="mt-4 space-y-1.5 border-t border-[#F0EEE9]/10 pt-3.5 text-xs text-[#B5BAC4]">
                    {activeStage.inPractice.map((item) => (
                      <li key={item} className="flex gap-2">
                        <span aria-hidden="true" style={{ color: activeAccent }}>
                          –
                        </span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>

                  {statusNote && (
                    <p
                      className="mt-3.5 text-xs font-medium"
                      style={{ color: statusNote.color }}
                    >
                      {statusNote.label}
                    </p>
                  )}
                </article>

                <HouseRulesBlock />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Attached realistic engineering story */}
      <DeveloperStoryBand />
    </section>
  );
}
