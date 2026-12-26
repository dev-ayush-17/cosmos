import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Play,
  RotateCcw,
  Terminal,
  Wrench,
} from 'lucide-react';
import {
  DIAGNOSIS_INFO,
  HOUSE_RULES,
  HOW_I_WORK_INTRO,
  HOW_I_WORK_SUBHEADING,
  PIPELINE_STAGES,
  POST_FIX_LOGS,
  PRE_FAIL_LOGS,
  type ConsoleLogLine,
  type PipelineStageId,
} from '../data/howIWork';

type ConsolePhase =
  | 'idle'
  | 'plan'
  | 'build'
  | 'test-run'
  | 'hold'
  | 'fix-rerun'
  | 'deploy'
  | 'liftoff';

type LightState = 'idle' | 'running' | 'pass' | 'hold' | 'done';

const TEAL = '#7DD3D8';
const GREEN = '#5EEAD4';
const AMBER = '#D4A574';
const IVORY = '#F0EEE9';

function getInitialReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function getStageLight(
  stageId: PipelineStageId,
  phase: ConsolePhase,
): LightState {
  if (phase === 'idle') return 'idle';
  if (phase === 'plan') {
    return stageId === 'plan' ? 'running' : 'idle';
  }
  if (phase === 'build') {
    if (stageId === 'plan') return 'pass';
    if (stageId === 'build') return 'running';
    return 'idle';
  }
  if (phase === 'test-run') {
    if (stageId === 'plan' || stageId === 'build') return 'pass';
    if (stageId === 'test') return 'running';
    return 'idle';
  }
  if (phase === 'hold') {
    if (stageId === 'plan' || stageId === 'build') return 'pass';
    if (stageId === 'test') return 'hold';
    return 'idle';
  }
  if (phase === 'fix-rerun') {
    if (stageId === 'plan' || stageId === 'build') return 'pass';
    if (stageId === 'test') return 'running';
    return 'idle';
  }
  if (phase === 'deploy') {
    if (stageId === 'deploy') return 'running';
    return 'pass';
  }
  return 'done';
}

function getStatusBadge(phase: ConsolePhase): {
  label: string;
  color: string;
  dotClass: string;
} {
  if (phase === 'hold') {
    return {
      label: 'HOLD · Test failed',
      color: AMBER,
      dotClass: 'mc-alarm-glow',
    };
  }
  if (phase === 'liftoff') {
    return {
      label: 'LIFTOFF · Nominal',
      color: GREEN,
      dotClass: '',
    };
  }
  if (phase === 'idle') {
    return {
      label: 'Standby',
      color: '#9CA3AF',
      dotClass: '',
    };
  }
  if (phase === 'fix-rerun') {
    return {
      label: 'Patching & rerunning',
      color: TEAL,
      dotClass: 'animate-pulse',
    };
  }
  return {
    label: 'Sequence active',
    color: TEAL,
    dotClass: 'animate-pulse',
  };
}

function getLogTagColor(tag: ConsoleLogLine['tag']): string {
  if (tag === 'diag') return AMBER;
  if (tag === 'fix' || tag === 'launch') return TEAL;
  if (tag === 'test') return GREEN;
  return '#7C8494';
}

function getLogTextClass(tone: ConsoleLogLine['tone']): string {
  if (tone === 'warn') return 'text-[#F0C89B]';
  if (tone === 'pass') return 'text-[#D4ECE8]';
  if (tone === 'accent') return 'text-[#9CE3E7]';
  return 'text-[#B5BAC4]';
}

const PAD_STARS = [
  { x: 34, y: 42, r: 0.9, o: 0.45 },
  { x: 78, y: 88, r: 0.7, o: 0.3 },
  { x: 138, y: 28, r: 1.0, o: 0.5 },
  { x: 248, y: 46, r: 0.9, o: 0.42 },
  { x: 292, y: 102, r: 1.1, o: 0.48 },
  { x: 52, y: 164, r: 0.8, o: 0.28 },
  { x: 274, y: 186, r: 0.8, o: 0.3 },
  { x: 112, y: 124, r: 0.7, o: 0.24 },
  { x: 214, y: 132, r: 0.8, o: 0.28 },
];

/** Detailed SVG launch gantry, umbilical swing arms, and animated rocket */
function LaunchPadSvg({
  phase,
  runId,
  staticMode,
}: {
  phase: ConsolePhase;
  runId: number;
  staticMode: boolean;
}) {
  const isHold = phase === 'hold';
  const isDeploying = phase === 'deploy';
  const isLiftoff = phase === 'liftoff';
  const isActive = phase !== 'idle';

  const padAccent = isHold ? AMBER : isLiftoff ? GREEN : TEAL;
  const armsRetracted = isDeploying || isLiftoff;
  const showFlame = isLiftoff && !staticMode;
  const showSmoke = isLiftoff && !staticMode;

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 320 420"
      className="h-full w-full select-none overflow-hidden"
    >
      <defs>
        <radialGradient id="mc-pad-glow" cx="50%" cy="88%" r="54%">
          <stop offset="0%" stopColor={padAccent} stopOpacity={isHold ? 0.34 : isLiftoff ? 0.4 : 0.16} />
          <stop offset="55%" stopColor={padAccent} stopOpacity={isHold ? 0.08 : 0.04} />
          <stop offset="100%" stopColor="#000000" stopOpacity="0" />
        </radialGradient>

        <linearGradient id="mc-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#020408" />
          <stop offset="72%" stopColor="#060A12" />
          <stop offset="100%" stopColor="#0A1019" />
        </linearGradient>

        <linearGradient id="mc-hull" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#C8CBD2" />
          <stop offset="35%" stopColor="#F4F2ED" />
          <stop offset="70%" stopColor="#E4E1DB" />
          <stop offset="100%" stopColor="#8F96A3" />
        </linearGradient>

        <linearGradient id="mc-plume-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="28%" stopColor="#F5C98E" />
          <stop offset="68%" stopColor="#D4A574" stopOpacity="0.82" />
          <stop offset="100%" stopColor="#7DD3D8" stopOpacity="0" />
        </linearGradient>

        <filter id="mc-glow" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="4" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Sky backdrop */}
      <rect x="0" y="0" width="320" height="420" fill="url(#mc-sky)" />

      {/* Upper ambient stars */}
      <g fill={IVORY}>
        {PAD_STARS.map((s, i) => (
          <circle key={i} cx={s.x} cy={s.y} r={s.r} opacity={s.o} />
        ))}
      </g>

      {/* Faint rangefinder altitude markers on right edge */}
      <g stroke={IVORY} strokeOpacity="0.14" strokeWidth="1">
        {[90, 160, 230, 300].map((y, idx) => (
          <g key={y}>
            <line x1="278" y1={y} x2="294" y2={y} />
            <text
              x="272"
              y={y + 3}
              textAnchor="end"
              fill="#6B7280"
              stroke="none"
              fontSize="8.5"
              style={{ fontFamily: 'ui-monospace, monospace' }}
            >
              {(3 - idx) * 60 + 20}m
            </text>
          </g>
        ))}
      </g>

      {/* Pad floodlight wash (shifts amber on HOLD!) */}
      <rect
        x="0"
        y="0"
        width="320"
        height="420"
        fill="url(#mc-pad-glow)"
        className={isHold && !staticMode ? 'mc-alarm-glow' : ''}
      />

      {/* Vertical exhaust trail left behind during liftoff */}
      {showFlame && (
        <line
          key={`trail-${runId}`}
          x1="160"
          y1="364"
          x2="160"
          y2="40"
          stroke="url(#mc-plume-grad)"
          strokeWidth="6"
          opacity="0.24"
        />
      )}

      {/* Left launch gantry tower */}
      <g stroke="#2C3546" strokeWidth="1.2" fill="none">
        <line x1="92" y1="158" x2="92" y2="366" strokeWidth="2.2" stroke="#384357" />
        <line x1="112" y1="158" x2="112" y2="366" strokeWidth="1.8" stroke="#2D3648" />
        {/* Lattice cross-bracing */}
        {[170, 200, 230, 260, 290, 320, 348].map((y) => (
          <g key={y}>
            <line x1="92" y1={y} x2="112" y2={y} />
            <line x1="92" y1={y} x2="112" y2={y + 28} strokeOpacity="0.6" />
          </g>
        ))}
        {/* Lightning mast at top */}
        <line x1="102" y1="130" x2="102" y2="158" stroke="#475569" strokeWidth="1.1" />
      </g>

      {/* Tower beacon light (turns warm amber on HOLD) */}
      <circle
        cx="102"
        cy="128"
        r="3.2"
        fill={isHold ? AMBER : isLiftoff ? GREEN : isActive ? TEAL : '#4B5563'}
        filter={isActive ? 'url(#mc-glow)' : undefined}
        className={isHold && !staticMode ? 'mc-alarm-glow' : ''}
      />

      {/* Retractable umbilical swing arms */}
      <g
        style={{
          transformOrigin: '112px 232px',
          transform: armsRetracted ? 'rotate(-36deg)' : 'rotate(0deg)',
          transition: 'transform 560ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <line x1="112" y1="232" x2="147" y2="232" stroke="#64748B" strokeWidth="2.4" />
        <circle cx="147" cy="232" r="2" fill={padAccent} />
      </g>
      <g
        style={{
          transformOrigin: '112px 286px',
          transform: armsRetracted ? 'rotate(-30deg)' : 'rotate(0deg)',
          transition: 'transform 640ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <line x1="112" y1="286" x2="144" y2="286" stroke="#64748B" strokeWidth="2.6" />
        <circle cx="144" cy="286" r="2" fill={padAccent} />
      </g>

      {/* Right auxiliary telemetry mast */}
      <g stroke="#242C3B" strokeWidth="1.3">
        <line x1="216" y1="296" x2="216" y2="366" />
        <line x1="208" y1="312" x2="224" y2="312" />
      </g>
      <circle
        cx="216"
        cy="294"
        r="2.4"
        fill={isHold ? AMBER : isLiftoff ? GREEN : isActive ? TEAL : '#374151'}
      />

      {/* Animated Rocket assembly */}
      <g
        key={`rocket-${runId}`}
        className={isLiftoff && !staticMode ? 'mc-rocket-launch' : ''}
        style={{
          transform:
            isLiftoff && staticMode ? 'translateY(-110px)' : undefined,
        }}
      >
        {/* Thruster flame plume */}
        {showFlame && (
          <g className="mc-plume" filter="url(#mc-glow)">
            <path
              d="M 149 348 Q 160 442 171 348 Z"
              fill="url(#mc-plume-grad)"
            />
            <path d="M 154 348 Q 160 398 166 348 Z" fill="#FFFFFF" opacity="0.9" />
          </g>
        )}

        {/* Engine bell nozzle */}
        <path d="M 151 340 L 147 349 L 173 349 L 169 340 Z" fill="#3B4252" />

        {/* Lower aerodynamic fins */}
        <path d="M 145 316 L 130 344 L 145 338 Z" fill="#9CA3AF" stroke="#111827" strokeWidth="0.6" />
        <path d="M 175 316 L 190 344 L 175 338 Z" fill="#7D8594" stroke="#111827" strokeWidth="0.6" />

        {/* Main fuselage */}
        <rect
          x="145"
          y="236"
          width="30"
          height="104"
          rx="1.5"
          fill="url(#mc-hull)"
        />

        {/* Interstage dark thermal ring */}
        <rect x="145" y="268" width="30" height="9" fill="#18202C" />
        {/* Status collar band (shifts amber on HOLD, teal/green nominal) */}
        <rect x="145" y="252" width="30" height="4" fill={padAccent} />

        {/* Nosecone ogive */}
        <path
          d="M 145 236 Q 145 206 160 184 Q 175 206 175 236 Z"
          fill="url(#mc-hull)"
        />
        {/* Tiny nose tip sensor */}
        <path d="M 157 190 Q 160 184 163 190 Z" fill="#1E293B" />

        {/* Subtle observation viewport */}
        <circle cx="160" cy="244" r="3" fill="#0B111A" stroke="#64748B" strokeWidth="0.8" />
        {/* Vertical center fin accent */}
        <rect x="158.8" y="314" width="2.4" height="24" rx="1" fill="#475569" opacity="0.65" />
      </g>

      {/* Expanding launch trench exhaust clouds */}
      {showSmoke && (
        <g key={`smoke-${runId}`} fill="#DCE3EC">
          <circle
            cx="148"
            cy="362"
            r="14"
            className="mc-smoke"
            style={{ ['--smoke-dx' as string]: '-38px' }}
          />
          <circle
            cx="172"
            cy="362"
            r="14"
            className="mc-smoke"
            style={{ ['--smoke-dx' as string]: '38px' }}
          />
          <circle
            cx="160"
            cy="364"
            r="18"
            className="mc-smoke"
            style={{ ['--smoke-dx' as string]: '0px', animationDelay: '120ms' }}
          />
        </g>
      )}

      {/* Ground launch pad deck */}
      <rect x="44" y="366" width="232" height="10" rx="2" fill="#1A2230" stroke="#334155" strokeWidth="0.8" />
      <rect x="128" y="358" width="64" height="8" rx="1" fill="#273244" />
      {/* Active pad edge light strip */}
      <line
        x1="58"
        y1="366"
        x2="262"
        y2="366"
        stroke={padAccent}
        strokeWidth="1.6"
        strokeOpacity={isActive ? 0.85 : 0.35}
        style={{ transition: 'stroke 380ms ease' }}
      />
      {/* Sub-deck shadow */}
      <rect x="0" y="376" width="320" height="44" fill="#04060A" />
    </svg>
  );
}

export interface HowIWorkSectionProps {
  quickView: boolean;
}

export function HowIWorkSection({ quickView }: HowIWorkSectionProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const timersRef = useRef<number[]>([]);
  const hasAutoStartedRef = useRef(false);

  const [reducedMotion, setReducedMotion] = useState(getInitialReducedMotion);
  const [phase, setPhase] = useState<ConsolePhase>('idle');
  const [logs, setLogs] = useState<ConsoleLogLine[]>([]);
  const [runId, setRunId] = useState(0);

  const staticMode = quickView || reducedMotion;

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  const schedule = useCallback((ms: number, fn: () => void) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
  }, []);

  const runPostFixSequence = useCallback(() => {
    clearTimers();
    setPhase('fix-rerun');
    setLogs((prev) => {
      const existing = new Set(prev.map((l) => l.id));
      const base = existing.has('d1') ? prev : [...PRE_FAIL_LOGS];
      return [...base, POST_FIX_LOGS[0]];
    });

    schedule(850, () => {
      setLogs((prev) => [...prev, POST_FIX_LOGS[1]]);
    });
    schedule(1650, () => {
      setPhase('deploy');
      setLogs((prev) => [...prev, POST_FIX_LOGS[2]]);
    });
    schedule(2450, () => {
      setPhase('liftoff');
      setLogs((prev) => [...prev, POST_FIX_LOGS[3]]);
    });
  }, [clearTimers, schedule]);

  const startSequence = useCallback(() => {
    clearTimers();
    setRunId((n) => n + 1);
    setPhase('plan');
    setLogs([PRE_FAIL_LOGS[0]]);

    schedule(600, () => {
      setLogs((prev) => [...prev, PRE_FAIL_LOGS[1]]);
    });
    schedule(1150, () => {
      setPhase('build');
      setLogs((prev) => [...prev, PRE_FAIL_LOGS[2]]);
    });
    schedule(1800, () => {
      setLogs((prev) => [...prev, PRE_FAIL_LOGS[3]]);
    });
    schedule(2450, () => {
      setPhase('test-run');
      setLogs((prev) => [...prev, PRE_FAIL_LOGS[4]]);
    });
    schedule(3150, () => {
      setPhase('hold');
      setLogs((prev) => [...prev, PRE_FAIL_LOGS[5], PRE_FAIL_LOGS[6]]);
    });
  }, [clearTimers, schedule]);

  const jumpToStage = useCallback(
    (stageId: PipelineStageId) => {
      clearTimers();
      if (stageId === 'plan') {
        setPhase('plan');
        setLogs(PRE_FAIL_LOGS.slice(0, 2));
      } else if (stageId === 'build') {
        setPhase('build');
        setLogs(PRE_FAIL_LOGS.slice(0, 4));
      } else if (stageId === 'test') {
        setPhase('hold');
        setLogs([...PRE_FAIL_LOGS]);
      } else {
        setPhase('liftoff');
        setLogs([...PRE_FAIL_LOGS, ...POST_FIX_LOGS]);
      }
    },
    [clearTimers],
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Auto-start once smoothly when scrolled into view (never traps scroll)
  useEffect(() => {
    if (staticMode) return;
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting) && !hasAutoStartedRef.current) {
          hasAutoStartedRef.current = true;
          startSequence();
        }
      },
      { threshold: 0.3 },
    );

    observer.observe(el);
    return () => {
      observer.disconnect();
    };
  }, [staticMode, startSequence]);

  useEffect(() => clearTimers, [clearTimers]);

  const effectivePhase: ConsolePhase = staticMode ? 'liftoff' : phase;
  const effectiveLogs = staticMode
    ? [...PRE_FAIL_LOGS, ...POST_FIX_LOGS]
    : logs;
  const badge = getStatusBadge(effectivePhase);
  const showDiagnosis = effectivePhase === 'hold' || staticMode;

  return (
    <section
      ref={sectionRef}
      id="how-i-work"
      aria-labelledby="how-i-work-heading"
      className="relative w-full border-t border-[#F0EEE9]/12 bg-black py-20 sm:py-28"
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        {/* Quiet editorial heading */}
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-xl">
            <h2
              id="how-i-work-heading"
              className="font-display text-2xl font-medium tracking-tight text-[#F0EEE9] sm:text-3xl"
            >
              Mission control
            </h2>
            <p className="mt-1.5 text-sm font-medium text-[#7DD3D8]">
              {HOW_I_WORK_SUBHEADING}
            </p>
            <p className="mt-3 max-w-[58ch] text-sm leading-relaxed text-[#9CA3AF] sm:text-base">
              {HOW_I_WORK_INTRO}
            </p>
          </div>

          {!staticMode && (
            <button
              type="button"
              onClick={startSequence}
              className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-[#F0EEE9]/18 bg-[#0A0E16] px-4 py-2 text-xs font-medium text-[#F0EEE9] transition-colors hover:border-[#7DD3D8]/65 hover:text-[#7DD3D8]"
            >
              {effectivePhase === 'idle' ? (
                <>
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  Run launch sequence
                </>
              ) : (
                <>
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Replay sequence
                </>
              )}
            </button>
          )}
        </div>

        {/* Main console split: Pipeline console (7 cols) | Live SVG Launch Pad (5 cols) */}
        <div className="mt-10 grid gap-6 lg:grid-cols-12 lg:items-stretch">
          {/* LEFT: Live Launch Console */}
          <div
            className="dossier-chamfer dossier-grid relative flex flex-col border bg-[#060910]/92 p-5 sm:p-6 lg:col-span-7"
            style={{
              borderColor:
                effectivePhase === 'hold'
                  ? `${AMBER}66`
                  : effectivePhase === 'liftoff'
                    ? `${GREEN}4D`
                    : 'rgba(125,211,216,0.28)',
              boxShadow:
                effectivePhase === 'hold'
                  ? '0 24px 60px rgba(0,0,0,0.72), 0 0 50px -24px rgba(212,165,116,0.65)'
                  : '0 24px 60px rgba(0,0,0,0.72), 0 0 42px -26px rgba(125,211,216,0.45)',
              transition: 'border-color 360ms ease, box-shadow 360ms ease',
            }}
          >
            {/* Spectral top hairline */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-px"
              style={{
                background:
                  effectivePhase === 'hold'
                    ? `linear-gradient(90deg, transparent, ${AMBER}, transparent)`
                    : `linear-gradient(90deg, transparent, ${TEAL}, transparent)`,
              }}
            />

            {/* Console status header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F0EEE9]/10 pb-4">
              <div className="flex items-center gap-2.5">
                <span
                  className={`h-2.5 w-2.5 rounded-full ${badge.dotClass}`}
                  style={{ backgroundColor: badge.color }}
                />
                <span
                  className="font-mono text-[11px] font-medium tracking-[0.06em]"
                  style={{ color: badge.color }}
                >
                  {badge.label}
                </span>
              </div>

              <span className="font-mono text-[10.5px] text-[#6B7280]">
                Click any stage to inspect
              </span>
            </div>

            {/* 4-Stage Status Light Rack */}
            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {PIPELINE_STAGES.map((stage) => {
                const light = getStageLight(stage.id, effectivePhase);
                const ledColor =
                  light === 'hold'
                    ? AMBER
                    : light === 'pass' || light === 'done'
                      ? GREEN
                      : light === 'running'
                        ? TEAL
                        : '#374151';

                return (
                  <button
                    key={stage.id}
                    type="button"
                    onClick={() => jumpToStage(stage.id)}
                    className="group cursor-pointer border bg-[#030509]/85 p-3 text-left transition-colors hover:border-[#7DD3D8]/50"
                    style={{
                      borderColor:
                        light === 'hold'
                          ? `${AMBER}88`
                          : light === 'running'
                            ? `${TEAL}70`
                            : light === 'pass' || light === 'done'
                              ? `${GREEN}38`
                              : 'rgba(240,238,233,0.1)',
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] text-[#6B7280]">
                        {stage.order}
                      </span>
                      <span
                        className={`flex h-2.5 w-2.5 items-center justify-center rounded-full ${
                          light === 'running'
                            ? 'animate-pulse'
                            : light === 'hold'
                              ? 'mc-alarm-glow'
                              : ''
                        }`}
                        style={{
                          backgroundColor: ledColor,
                          boxShadow:
                            light === 'idle' ? 'none' : `0 0 10px ${ledColor}`,
                        }}
                      />
                    </div>
                    <p className="mt-2 font-display text-sm font-medium text-[#F0EEE9]">
                      {stage.label}
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-[10.5px] leading-snug text-[#8B93A1]">
                      {stage.subtitle}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Live Pipeline Output Stream */}
            <div className="mt-4 flex-1 border border-[#F0EEE9]/10 bg-[#020407]">
              <div className="flex items-center justify-between border-b border-[#F0EEE9]/8 bg-[#080C14] px-3.5 py-2">
                <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] text-[#9CA3AF]">
                  <Terminal className="h-3 w-3 text-[#7DD3D8]" aria-hidden="true" />
                  launch.log
                </span>
                <span className="font-mono text-[10px] text-[#6B7280]">
                  {effectiveLogs.length} events
                </span>
              </div>

              <div
                aria-live="polite"
                className="min-h-[156px] space-y-1.5 p-3.5 font-mono text-[11px] leading-relaxed"
              >
                {effectiveLogs.length === 0 ? (
                  <p className="text-[#6B7280]">
                    Ready. Click “Run launch sequence” to start the pipeline.
                  </p>
                ) : (
                  effectiveLogs.map((line) => (
                    <p
                      key={line.id}
                      className="mc-log-line flex flex-wrap gap-x-2"
                    >
                      <span className="tabular-nums text-[#525A68]">
                        {line.time}
                      </span>
                      <span
                        className="w-12 shrink-0"
                        style={{ color: getLogTagColor(line.tag) }}
                      >
                        [{line.tag}]
                      </span>
                      <span className={getLogTextClass(line.tone)}>
                        {line.text}
                      </span>
                    </p>
                  ))
                )}
              </div>
            </div>

            {/* Diagnosis & Fix panel — lights up when Test hits HOLD (and visible in static mode) */}
            {showDiagnosis && (
              <div className="how-panel-in mt-4 border border-[#D4A574]/45 bg-[#0D0A06]/90 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="inline-flex items-center gap-1.5 font-mono text-[10.5px] font-medium text-[#D4A574]">
                      <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                      {DIAGNOSIS_INFO.title}
                    </p>
                    <p className="mt-1 max-w-[58ch] text-xs leading-relaxed text-[#C9C1B6]">
                      {DIAGNOSIS_INFO.summary}
                    </p>
                  </div>

                  {!staticMode && effectivePhase === 'hold' && (
                    <button
                      type="button"
                      onClick={runPostFixSequence}
                      className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-md bg-[#F0EEE9] px-3.5 py-2 text-xs font-medium text-black transition-colors hover:bg-[#7DD3D8]"
                    >
                      <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
                      Apply fix &amp; rerun
                    </button>
                  )}
                </div>

                <pre className="mt-3 overflow-x-auto border border-[#F0EEE9]/10 bg-[#040507] p-3 font-mono text-[11px] leading-5">
                  <code>
                    {DIAGNOSIS_INFO.diff.map((line, i) => {
                      if (line.type === 'removed') {
                        return (
                          <span
                            key={i}
                            className="block -mx-3 bg-[#D4A574]/16 px-3 text-[#F0C89B]"
                          >
                            - {line.code}
                          </span>
                        );
                      }
                      if (line.type === 'added') {
                        return (
                          <span
                            key={i}
                            className="block -mx-3 bg-[#5EEAD4]/12 px-3 text-[#9CE3E7]"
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
            )}

            {/* Post-liftoff success banner */}
            {effectivePhase === 'liftoff' && !staticMode && (
              <div className="how-panel-in mt-4 flex flex-wrap items-center justify-between gap-3 border border-[#5EEAD4]/35 bg-[#041112]/80 px-4 py-3">
                <p className="inline-flex items-center gap-2 text-xs font-medium text-[#D4ECE8]">
                  <Check className="h-4 w-4 text-[#5EEAD4]" aria-hidden="true" />
                  Fix verified, checks green, rocket cleared the pad.
                </p>
                <button
                  type="button"
                  onClick={startSequence}
                  className="cursor-pointer border-b border-[#7DD3D8]/50 pb-0.5 text-xs text-[#7DD3D8] transition-colors hover:text-[#F0EEE9]"
                >
                  Run again
                </button>
              </div>
            )}
          </div>

          {/* RIGHT: Live SVG Launch Pad & Rocket Lift-off */}
          <div className="dossier-chamfer relative flex flex-col overflow-hidden border border-[#F0EEE9]/12 bg-[#030509] lg:col-span-5">
            <div className="flex items-center justify-between border-b border-[#F0EEE9]/10 bg-[#070B12] px-4 py-2.5">
              <span className="font-mono text-[10.5px] text-[#9CA3AF]">
                Pad 01 · visual telemetry
              </span>
              <span
                className="font-mono text-[10.5px] tabular-nums"
                style={{ color: badge.color }}
              >
                {effectivePhase === 'hold'
                  ? 'HOLD'
                  : effectivePhase === 'liftoff'
                    ? 'T+00:04'
                    : effectivePhase === 'deploy'
                      ? 'IGNITION'
                      : 'T-00:10'}
              </span>
            </div>

            <div className="relative flex-1 min-h-[340px]">
              <LaunchPadSvg
                phase={effectivePhase}
                runId={runId}
                staticMode={staticMode}
              />
            </div>

            <div className="flex items-center justify-between border-t border-[#F0EEE9]/10 bg-[#05080F] px-4 py-2.5 font-mono text-[10px] text-[#7C8494]">
              <span>
                {effectivePhase === 'hold'
                  ? 'Arms locked · awaiting fix'
                  : effectivePhase === 'deploy'
                    ? 'Umbilical arms retracting'
                    : effectivePhase === 'liftoff'
                      ? 'Vehicle cleared tower'
                      : 'Pad standing by'}
              </span>
              <span>SVG · 0 WebGL</span>
            </div>
          </div>
        </div>

        {/* House rules strip */}
        <div className="mt-10 grid gap-6 border-t border-[#F0EEE9]/12 pt-8 sm:grid-cols-3">
          {HOUSE_RULES.map((item, idx) => (
            <div key={item.id}>
              <p className="font-mono text-[10px] tracking-[0.06em] text-[#7C8494]">
                Rule 0{idx + 1}
              </p>
              <p className="mt-1 text-sm font-medium text-[#F0EEE9]">
                {item.rule}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#8B93A1]">
                {item.note}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
