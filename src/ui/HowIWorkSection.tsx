import { useCallback, useEffect, useRef, useState } from 'react';
import { Play, RotateCcw, Wrench } from 'lucide-react';
import {
  DIAGNOSIS_INFO,
  HOUSE_RULES,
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
  if (phase === 'plan') return stageId === 'plan' ? 'running' : 'idle';
  if (phase === 'build') {
    if (stageId === 'plan') return 'pass';
    return stageId === 'build' ? 'running' : 'idle';
  }
  if (phase === 'test-run') {
    if (stageId === 'plan' || stageId === 'build') return 'pass';
    return stageId === 'test' ? 'running' : 'idle';
  }
  if (phase === 'hold') {
    if (stageId === 'plan' || stageId === 'build') return 'pass';
    return stageId === 'test' ? 'hold' : 'idle';
  }
  if (phase === 'fix-rerun') {
    if (stageId === 'plan' || stageId === 'build') return 'pass';
    return stageId === 'test' ? 'running' : 'idle';
  }
  if (phase === 'deploy') {
    return stageId === 'deploy' ? 'running' : 'pass';
  }
  return 'done';
}

function getStatusLine(phase: ConsolePhase): { label: string; color: string } {
  if (phase === 'hold') return { label: 'Hold at test', color: AMBER };
  if (phase === 'liftoff') return { label: 'Cleared tower', color: GREEN };
  if (phase === 'fix-rerun') return { label: 'Rerunning check', color: TEAL };
  if (phase === 'deploy') return { label: 'Ignition sequence', color: TEAL };
  if (phase === 'idle') return { label: 'Ready on pad', color: '#8B93A1' };
  return { label: 'Running checklist', color: TEAL };
}

function getLogTagColor(tag: ConsoleLogLine['tag']): string {
  if (tag === 'diag') return AMBER;
  if (tag === 'fix' || tag === 'launch') return TEAL;
  if (tag === 'test') return GREEN;
  return '#7C8494';
}

function getLogTextClass(tone: ConsoleLogLine['tone']): string {
  if (tone === 'warn') return 'text-[#F0C89B]';
  if (tone === 'pass') return 'text-[#D6EAE6]';
  if (tone === 'accent') return 'text-[#A2E5E9]';
  return 'text-[#B0B7C4]';
}

const STARS = [
  { x: 42, y: 48, r: 0.9, o: 0.5 },
  { x: 88, y: 102, r: 0.7, o: 0.28 },
  { x: 152, y: 34, r: 1.0, o: 0.48 },
  { x: 248, y: 62, r: 0.8, o: 0.34 },
  { x: 318, y: 42, r: 1.0, o: 0.52 },
  { x: 376, y: 98, r: 0.8, o: 0.32 },
  { x: 118, y: 162, r: 0.7, o: 0.24 },
  { x: 298, y: 148, r: 0.7, o: 0.26 },
  { x: 392, y: 176, r: 0.9, o: 0.36 },
  { x: 64, y: 214, r: 0.8, o: 0.24 },
  { x: 348, y: 224, r: 0.7, o: 0.22 },
  { x: 212, y: 94, r: 0.65, o: 0.22 },
];

/** Realistic multi-bay aerospace Launch Complex (LC-39A inspired) + slender two-stage rocket */
function LaunchComplexSvg({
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
  const isRunning = phase !== 'idle';

  const padAccent = isHold ? AMBER : isLiftoff ? GREEN : TEAL;
  const armsRetracted = isDeploying || isLiftoff;
  const showFlame = isLiftoff && !staticMode;
  const showCryo = !isLiftoff && !staticMode;

  const R_X = 236; // Rocket centerline
  const DECK_Y = 434;

  // FSS tower vertical lattice bays
  const bayYs = [138, 168, 198, 228, 258, 288, 318, 348, 378, 406];

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 430 500"
      className="h-full w-full select-none overflow-visible"
    >
      <defs>
        {/* Seamless black vignette dissolving the launch pad straight into the page canvas */}
        <radialGradient id="lc-pad-ambient" cx="55%" cy="84%" r="58%">
          <stop
            offset="0%"
            stopColor={padAccent}
            stopOpacity={isHold ? 0.34 : isLiftoff ? 0.44 : 0.14}
          />
          <stop
            offset="38%"
            stopColor={padAccent}
            stopOpacity={isHold ? 0.12 : isLiftoff ? 0.16 : 0.05}
          />
          <stop offset="100%" stopColor="#000000" stopOpacity="0" />
        </radialGradient>

        {/* Intense ignition glow illuminating the concrete deck during liftoff */}
        <radialGradient id="lc-ignition-bloom" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFF7E6" stopOpacity="0.95" />
          <stop offset="30%" stopColor="#F5C27D" stopOpacity="0.58" />
          <stop offset="68%" stopColor="#D4A574" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0" />
        </radialGradient>

        {/* Cylindrical metallic fuselage shading */}
        <linearGradient id="lc-rocket-body" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#6D7686" />
          <stop offset="18%" stopColor="#D4D8DF" />
          <stop offset="38%" stopColor="#F7F5F0" />
          <stop offset="64%" stopColor="#E1E0DB" />
          <stop offset="86%" stopColor="#949BA8" />
          <stop offset="100%" stopColor="#4B5362" />
        </linearGradient>

        {/* Black carbon interstage shading */}
        <linearGradient id="lc-carbon" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#0B0E14" />
          <stop offset="34%" stopColor="#2B323F" />
          <stop offset="68%" stopColor="#191E28" />
          <stop offset="100%" stopColor="#07090E" />
        </linearGradient>

        {/* Realistic Mach-diamond rocket exhaust */}
        <linearGradient id="lc-exhaust-outer" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="18%" stopColor="#FFE1A8" />
          <stop offset="52%" stopColor="#E29E5A" stopOpacity="0.88" />
          <stop offset="85%" stopColor="#7DD3D8" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#7DD3D8" stopOpacity="0" />
        </linearGradient>

        <linearGradient id="lc-exhaust-trail" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#E8D8C2" stopOpacity="0" />
          <stop offset="55%" stopColor="#D4B48C" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#FFE8BE" stopOpacity="0.48" />
        </linearGradient>

        <linearGradient id="lc-concrete" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#202836" />
          <stop offset="100%" stopColor="#06080D" />
        </linearGradient>

        <filter id="lc-blur-soft" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="5" />
        </filter>

        <filter id="lc-blur-sm" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="2.4" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>

        <filter id="lc-smoke-blur" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="4.5" />
        </filter>
      </defs>

      {/* Ambient sky-to-pad light wash (zero outer frame!) */}
      <rect x="0" y="0" width="430" height="500" fill="url(#lc-pad-ambient)" />

      {/* Sparse crisp night stars */}
      <g fill={IVORY}>
        {STARS.map((s, i) => (
          <circle key={i} cx={s.x} cy={s.y} r={s.r} opacity={s.o} />
        ))}
      </g>

      {/* Faint distant lightning arrestor masts (LC-39A silhouette) */}
      <g stroke="#222938" strokeWidth="1" fill="none" opacity="0.85">
        {/* Left distant mast */}
        <line x1="36" y1="92" x2="26" y2={DECK_Y} />
        <line x1="36" y1="92" x2="46" y2={DECK_Y} />
        <line x1="36" y1="68" x2="36" y2="92" strokeWidth="0.9" />
        {[150, 210, 270, 330, 390].map((y) => (
          <line key={`lm-${y}`} x1="29" y1={y} x2="43" y2={y} strokeOpacity="0.6" />
        ))}
        {/* Right distant mast */}
        <line x1="386" y1="106" x2="376" y2={DECK_Y} />
        <line x1="386" y1="106" x2="396" y2={DECK_Y} />
        <line x1="386" y1="84" x2="386" y2="106" strokeWidth="0.9" />
        {[164, 224, 284, 344, 398].map((y) => (
          <line key={`rm-${y}`} x1="379" y1={y} x2="393" y2={y} strokeOpacity="0.6" />
        ))}
        {/* Catenary lightning protection cables */}
        <path d="M 36 92 Q 86 124 134 102" strokeOpacity="0.32" strokeWidth="0.7" />
        <path d="M 152 102 Q 268 138 386 106" strokeOpacity="0.28" strokeWidth="0.7" />
      </g>

      {/* Aviation warning lights on lightning masts */}
      <circle
        cx="36"
        cy="68"
        r="1.9"
        fill={isHold ? AMBER : '#8B93A1'}
        opacity={isHold ? 0.95 : 0.4}
        className={isHold && !staticMode ? 'mc-alarm-glow' : ''}
      />
      <circle
        cx="386"
        cy="84"
        r="1.9"
        fill={isHold ? AMBER : '#8B93A1'}
        opacity={isHold ? 0.95 : 0.4}
        className={isHold && !staticMode ? 'mc-alarm-glow' : ''}
      />

      {/* Ground floodlight upward beams */}
      <g opacity={isHold ? 0.24 : isLiftoff ? 0.34 : 0.14}>
        <polygon
          points={`94,${DECK_Y} 214,210 264,210 116,${DECK_Y}`}
          fill={padAccent}
          filter="url(#lc-blur-soft)"
        />
        <polygon
          points={`344,${DECK_Y} 260,210 212,210 326,${DECK_Y}`}
          fill={padAccent}
          filter="url(#lc-blur-soft)"
        />
      </g>

      {/* Secondary vertical exhaust trail staying behind as vehicle climbs */}
      {showFlame && (
        <line
          key={`trail-${runId}`}
          x1={R_X}
          y1={DECK_Y - 12}
          x2={R_X}
          y2="46"
          stroke="url(#lc-exhaust-trail)"
          strokeWidth="12"
          filter="url(#lc-blur-soft)"
        />
      )}

      {/* === FIXED SERVICE STRUCTURE (LAUNCH TOWER) === */}
      <g>
        {/* Solid elevator core shaft */}
        <rect x="131" y="138" width="14" height={DECK_Y - 138} fill="#111622" />
        <line x1="138" y1="138" x2="138" y2={DECK_Y} stroke="#1F2838" strokeWidth="0.9" />

        {/* Primary structural steel columns */}
        <line x1="112" y1="138" x2="112" y2={DECK_Y} stroke="#435066" strokeWidth="2.8" />
        <line x1="164" y1="138" x2="164" y2={DECK_Y} stroke="#3B475C" strokeWidth="2.6" />
        <line x1="126" y1="138" x2="126" y2={DECK_Y} stroke="#283244" strokeWidth="1.2" />
        <line x1="150" y1="138" x2="150" y2={DECK_Y} stroke="#283244" strokeWidth="1.2" />

        {/* Dense X-bracing structural bays & horizontal service decks */}
        <g stroke="#2F394D" strokeWidth="1.05" fill="none">
          {bayYs.map((y, idx) => {
            const nextY = bayYs[idx + 1] ?? DECK_Y;
            return (
              <g key={y}>
                {/* Service deck platform extending subtly left */}
                <line x1="106" y1={y} x2="168" y2={y} stroke="#4A5870" strokeWidth="1.6" />
                {/* Diagonal X-brace */}
                <line x1="112" y1={y} x2="164" y2={nextY} strokeOpacity="0.65" />
                <line x1="164" y1={y} x2="112" y2={nextY} strokeOpacity="0.52" />
              </g>
            );
          })}
        </g>

        {/* Crane jib / rooftop hammerhead cap */}
        <rect x="108" y="132" width="60" height="6" fill="#2F3B50" stroke="#4F5E78" strokeWidth="0.7" />
        <path d="M 116 132 L 138 114 L 160 132" fill="none" stroke="#3E4B63" strokeWidth="1.2" />
        {/* Tall tower lightning mast */}
        <line x1="138" y1="78" x2="138" y2="114" stroke="#64748B" strokeWidth="1.4" />
        {/* Main tower status beacon */}
        <circle
          cx="138"
          cy="76"
          r="3"
          fill={isHold ? AMBER : isLiftoff ? GREEN : isRunning ? TEAL : '#4B5563'}
          filter={isRunning ? 'url(#lc-blur-sm)' : undefined}
          className={isHold && !staticMode ? 'mc-alarm-glow' : ''}
        />

        {/* Lower concrete launch mount pedestal supporting the tower */}
        <rect x="102" y={DECK_Y - 12} width="72" height="12" fill="#1C2432" stroke="#334155" strokeWidth="0.8" />
      </g>

      {/* === ARTICULATED CREW / UMBILICAL SWING ARMS === */}
      {/* Upper Crew Access Arm (truss bridge) */}
      <g
        style={{
          transformOrigin: '164px 206px',
          transform: armsRetracted ? 'rotate(-34deg)' : 'rotate(0deg)',
          transition: 'transform 680ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <rect x="164" y="201" width="56" height="8" fill="#1B2230" stroke="#5B6982" strokeWidth="0.9" />
        <line x1="176" y1="201" x2="176" y2="209" stroke="#475569" strokeWidth="0.8" />
        <line x1="190" y1="201" x2="190" y2="209" stroke="#475569" strokeWidth="0.8" />
        <line x1="204" y1="201" x2="204" y2="209" stroke="#475569" strokeWidth="0.8" />
        {/* White room seal collar */}
        <rect x="219" y="200" width="4" height="10" rx="0.6" fill={IVORY} opacity="0.85" />
      </g>

      {/* Mid Umbilical Cryo Swing Arm with drooping hose */}
      <g
        style={{
          transformOrigin: '164px 268px',
          transform: armsRetracted ? 'rotate(-28deg)' : 'rotate(0deg)',
          transition: 'transform 580ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <line x1="164" y1="268" x2="221" y2="268" stroke="#64748B" strokeWidth="2.8" />
        <path d="M 164 268 Q 192 288 220 272" fill="none" stroke="#475569" strokeWidth="1.2" />
        <circle cx="221" cy="268" r="2.2" fill={padAccent} />
      </g>

      {/* Lower Strongback / Tail Service Mast leaning back at launch */}
      <g
        style={{
          transformOrigin: '198px 420px',
          transform: armsRetracted ? 'rotate(-22deg)' : 'rotate(0deg)',
          transition: 'transform 620ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <polygon points="194,420 202,420 205,360 198,358" fill="#273142" stroke="#4A5770" strokeWidth="0.8" />
        <line x1="204" y1="364" x2="222" y2="364" stroke="#64748B" strokeWidth="1.6" />
        <line x1="202" y1="388" x2="221" y2="388" stroke="#64748B" strokeWidth="1.6" />
      </g>

      {/* === RIGHT WATER-DELUGE TOWER === */}
      <g stroke="#2B3548" strokeWidth="1.1" fill="none">
        <line x1="312" y1="290" x2="312" y2={DECK_Y} strokeWidth="1.9" />
        <line x1="322" y1="290" x2="322" y2={DECK_Y} strokeWidth="1.9" />
        {[316, 344, 372, 400].map((y) => (
          <g key={`dt-${y}`}>
            <line x1="312" y1={y} x2="322" y2={y} />
            <line x1="312" y1={y} x2="322" y2={y + 24} strokeOpacity="0.55" />
          </g>
        ))}
        {/* Elevated deluge tank cap */}
        <rect x="307" y="274" width="20" height="16" rx="2" fill="#1C2433" stroke="#4A5770" strokeWidth="0.9" />
      </g>

      {/* === CRYOGENIC LOX VENT VAPOR (pre-launch realism!) === */}
      {showCryo && (
        <g fill="#DCE7F0" filter="url(#lc-blur-soft)">
          <ellipse cx={R_X + 15} cy="252" rx="18" ry="5" className="mc-cryo-vent" />
          <ellipse
            cx={R_X + 14}
            cy="318"
            rx="14"
            ry="4"
            className="mc-cryo-vent"
            style={{ animationDelay: '1.6s' }}
          />
        </g>
      )}

      {/* === SLENDER REALISTIC TWO-STAGE ORBITAL ROCKET === */}
      <g
        key={`rocket-${runId}`}
        className={isLiftoff && !staticMode ? 'mc-rocket-launch' : ''}
        style={{
          transform: isLiftoff && staticMode ? 'translateY(-130px)' : undefined,
        }}
      >
        {/* Multi-layered Mach-diamond exhaust plume */}
        {showFlame && (
          <g className="mc-plume">
            {/* Wide soft amber atmospheric glow */}
            <path
              d={`M ${R_X - 18} 418 Q ${R_X} 556 ${R_X + 18} 418 Z`}
              fill="#D4A574"
              opacity="0.34"
              filter="url(#lc-blur-soft)"
            />
            {/* Main crisp rocket flame */}
            <path
              d={`M ${R_X - 11} 415 Q ${R_X} 526 ${R_X + 11} 415 Z`}
              fill="url(#lc-exhaust-outer)"
            />
            {/* Intense white supersonic core */}
            <path
              d={`M ${R_X - 5.5} 415 Q ${R_X} 472 ${R_X + 5.5} 415 Z`}
              fill="#FFFFFF"
              opacity="0.96"
            />
            {/* Subtle Mach shock diamonds */}
            <polygon points={`${R_X},424 ${R_X + 3.2},434 ${R_X},444 ${R_X - 3.2},434`} fill="#FFFFFF" opacity="0.72" />
            <polygon points={`${R_X},448 ${R_X + 2.4},456 ${R_X},464 ${R_X - 2.4},456`} fill="#FFE9C2" opacity="0.6" />
          </g>
        )}

        {/* Engine skirt & 5 contoured rocket nozzle bells */}
        <g fill="#2C3442" stroke="#111622" strokeWidth="0.4">
          <path d={`M ${R_X - 10} 404 L ${R_X - 12} 416 L ${R_X - 6} 416 L ${R_X - 7} 404 Z`} />
          <path d={`M ${R_X + 10} 404 L ${R_X + 12} 416 L ${R_X + 6} 416 L ${R_X + 7} 404 Z`} />
          <path d={`M ${R_X - 5} 404 L ${R_X - 6.2} 417 L ${R_X - 1.2} 417 L ${R_X - 1.8} 404 Z`} />
          <path d={`M ${R_X + 5} 404 L ${R_X + 6.2} 417 L ${R_X + 1.2} 417 L ${R_X + 1.8} 404 Z`} />
          <path d={`M ${R_X - 2.6} 404 L ${R_X - 3.4} 418 L ${R_X + 3.4} 418 L ${R_X + 2.6} 404 Z`} fill="#3E4759" />
        </g>

        {/* Black octaweb thrust structure base */}
        <rect x={R_X - 12.5} y="399" width="25" height="6" rx="0.6" fill="url(#lc-carbon)" />

        {/* First-stage booster fuselage */}
        <rect x={R_X - 12.5} y="276" width="25" height="123" fill="url(#lc-rocket-body)" />

        {/* Subtle tank weld rings */}
        <g stroke="#64748B" strokeOpacity="0.34" strokeWidth="0.6">
          <line x1={R_X - 12.5} y1="304" x2={R_X + 12.5} y2="304" />
          <line x1={R_X - 12.5} y1="336" x2={R_X + 12.5} y2="336" />
          <line x1={R_X - 12.5} y1="366" x2={R_X + 12.5} y2="366" />
        </g>

        {/* Vertical avionics raceway cable strip */}
        <line x1={R_X - 4} y1="226" x2={R_X - 4} y2="399" stroke="#525C6E" strokeOpacity="0.45" strokeWidth="1.2" />

        {/* Folded carbon landing legs flush along the lower booster */}
        <path
          d={`M ${R_X - 12.5} 354 L ${R_X - 15.8} 398 L ${R_X - 12.5} 401 Z`}
          fill="url(#lc-carbon)"
        />
        <path
          d={`M ${R_X + 12.5} 354 L ${R_X + 15.8} 398 L ${R_X + 12.5} 401 Z`}
          fill="url(#lc-carbon)"
        />
        {/* Subtle teal/amber status collar band */}
        <rect x={R_X - 12.5} y="294" width="25" height="2.6" fill={padAccent} opacity="0.92" />

        {/* Black carbon-fiber interstage */}
        <rect x={R_X - 12.5} y="256" width="25" height="20" fill="url(#lc-carbon)" />

        {/* Folded titanium grid fins protruding at interstage top */}
        <rect x={R_X - 17} y="261" width="4.5" height="7" rx="0.5" fill="#475569" stroke="#94A3B8" strokeWidth="0.4" />
        <rect x={R_X + 12.5} y="261" width="4.5" height="7" rx="0.5" fill="#334155" stroke="#64748B" strokeWidth="0.4" />

        {/* Second-stage fuselage */}
        <rect x={R_X - 12.5} y="218" width="25" height="38" fill="url(#lc-rocket-body)" />
        {/* Delicate cryogenic frost line on upper LOX tank */}
        <line x1={R_X - 12.5} y1="234" x2={R_X + 12.5} y2="234" stroke="#7DD3D8" strokeOpacity="0.28" strokeWidth="0.7" />

        {/* Payload fairing adapter neck (slight realistic bulge for fairing!) */}
        <path
          d={`M ${R_X - 12.5} 218 L ${R_X - 15.5} 206 L ${R_X + 15.5} 206 L ${R_X + 12.5} 218 Z`}
          fill="url(#lc-rocket-body)"
        />

        {/* Ogive payload fairing */}
        <path
          d={`M ${R_X - 15.5} 206 L ${R_X - 15.5} 182 Q ${R_X - 14.5} 152 ${R_X} 138 Q ${R_X + 14.5} 152 ${R_X + 15.5} 182 L ${R_X + 15.5} 206 Z`}
          fill="url(#lc-rocket-body)"
        />
        {/* Fairing vertical separation seam */}
        <line x1={R_X} y1="139" x2={R_X} y2="206" stroke="#64748B" strokeOpacity="0.32" strokeWidth="0.6" />
        {/* Dark thermal nose tip */}
        <path
          d={`M ${R_X - 3.6} 145 Q ${R_X} 137 ${R_X + 3.6} 145 Z`}
          fill="#1F2937"
        />
      </g>

      {/* === IGNITION FLASH & EXPANDING DELUGE CLOUDS === */}
      {showFlame && (
        <g key={`deluge-${runId}`}>
          {/* Intense warm core flash over flame trench */}
          <ellipse
            cx={R_X}
            cy={DECK_Y - 12}
            rx="72"
            ry="24"
            fill="url(#lc-ignition-bloom)"
          />
          {/* Rolling lateral deluge steam billows */}
          <g fill="#D5DEE8" filter="url(#lc-smoke-blur)">
            <ellipse
              cx={R_X - 24}
              cy={DECK_Y - 8}
              rx="28"
              ry="14"
              className="mc-smoke"
              style={{ ['--smoke-dx' as string]: '-76px', ['--smoke-dy' as string]: '-6px' }}
            />
            <ellipse
              cx={R_X + 24}
              cy={DECK_Y - 8}
              rx="28"
              ry="14"
              className="mc-smoke"
              style={{ ['--smoke-dx' as string]: '76px', ['--smoke-dy' as string]: '-6px' }}
            />
            <ellipse
              cx={R_X - 42}
              cy={DECK_Y - 2}
              rx="22"
              ry="11"
              className="mc-smoke"
              style={{
                ['--smoke-dx' as string]: '-96px',
                ['--smoke-dy' as string]: '2px',
                animationDelay: '180ms',
              }}
            />
            <ellipse
              cx={R_X + 42}
              cy={DECK_Y - 2}
              rx="22"
              ry="11"
              className="mc-smoke"
              style={{
                ['--smoke-dx' as string]: '96px',
                ['--smoke-dy' as string]: '2px',
                animationDelay: '180ms',
              }}
            />
          </g>
        </g>
      )}

      {/* === CONCRETE PAD APRON & FLAME TRENCH === */}
      <g>
        {/* Main elevated launch pad deck */}
        <polygon
          points={`62,${DECK_Y} 376,${DECK_Y} 404,${DECK_Y + 26} 34,${DECK_Y + 26}`}
          fill="url(#lc-concrete)"
        />
        {/* Recessed flame trench cut-out directly below rocket engines */}
        <polygon
          points={`${R_X - 38},${DECK_Y} ${R_X + 38},${DECK_Y} ${R_X + 54},${DECK_Y + 22} ${R_X - 54},${DECK_Y + 22}`}
          fill="#030408"
        />
        {/* Subtle hold-down launch clamps straddling the trench */}
        <rect x={R_X - 24} y={DECK_Y - 16} width="11" height="16" fill="#232D3F" stroke="#475569" strokeWidth="0.7" />
        <rect x={R_X + 13} y={DECK_Y - 16} width="11" height="16" fill="#232D3F" stroke="#475569" strokeWidth="0.7" />
        {/* Crisp horizon apron light strip reflecting pad status */}
        <line
          x1="78"
          y1={DECK_Y}
          x2={R_X - 38}
          y2={DECK_Y}
          stroke={padAccent}
          strokeWidth="1.2"
          strokeOpacity={isRunning ? 0.65 : 0.25}
          style={{ transition: 'stroke 380ms ease' }}
        />
        <line
          x1={R_X + 38}
          y1={DECK_Y}
          x2="360"
          y2={DECK_Y}
          stroke={padAccent}
          strokeWidth="1.2"
          strokeOpacity={isRunning ? 0.65 : 0.25}
          style={{ transition: 'stroke 380ms ease' }}
        />
        {/* Smooth fade-out apron floor into #000000 */}
        <rect x="0" y={DECK_Y + 26} width="430" height="40" fill="#000000" />
      </g>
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

    schedule(800, () => {
      setLogs((prev) => [...prev, POST_FIX_LOGS[1]]);
    });
    schedule(1600, () => {
      setPhase('deploy');
      setLogs((prev) => [...prev, POST_FIX_LOGS[2]]);
    });
    schedule(2400, () => {
      setPhase('liftoff');
      setLogs((prev) => [...prev, POST_FIX_LOGS[3]]);
    });
  }, [clearTimers, schedule]);

  const startSequence = useCallback(() => {
    clearTimers();
    setRunId((n) => n + 1);
    setPhase('plan');
    setLogs([PRE_FAIL_LOGS[0]]);

    schedule(700, () => {
      setPhase('build');
      setLogs((prev) => [...prev, PRE_FAIL_LOGS[1]]);
    });
    schedule(1350, () => {
      setLogs((prev) => [...prev, PRE_FAIL_LOGS[2]]);
    });
    schedule(2050, () => {
      setPhase('test-run');
      setLogs((prev) => [...prev, PRE_FAIL_LOGS[3]]);
    });
    schedule(2850, () => {
      setPhase('hold');
      setLogs((prev) => [...prev, PRE_FAIL_LOGS[4], PRE_FAIL_LOGS[5]]);
    });
  }, [clearTimers, schedule]);

  const jumpToStage = useCallback(
    (stageId: PipelineStageId) => {
      clearTimers();
      if (stageId === 'plan') {
        setPhase('plan');
        setLogs(PRE_FAIL_LOGS.slice(0, 1));
      } else if (stageId === 'build') {
        setPhase('build');
        setLogs(PRE_FAIL_LOGS.slice(0, 3));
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

  // Auto-start once smoothly when scrolled into view
  useEffect(() => {
    if (staticMode) return;
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (
          entries.some((entry) => entry.isIntersecting) &&
          !hasAutoStartedRef.current
        ) {
          hasAutoStartedRef.current = true;
          startSequence();
        }
      },
      { threshold: 0.3 },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [staticMode, startSequence]);

  useEffect(() => clearTimers, [clearTimers]);

  const effectivePhase: ConsolePhase = staticMode ? 'liftoff' : phase;
  const effectiveLogs = staticMode
    ? [...PRE_FAIL_LOGS, ...POST_FIX_LOGS]
    : logs;
  const status = getStatusLine(effectivePhase);
  const showDiagnosis = effectivePhase === 'hold' || staticMode;

  return (
    <section
      ref={sectionRef}
      id="how-i-work"
      aria-labelledby="how-i-work-heading"
      className="relative w-full overflow-x-clip border-t border-[#F0EEE9]/12 bg-black py-24 sm:py-32"
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        {/* Quiet editorial header — zero nested box chrome */}
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-xl">
            <h2
              id="how-i-work-heading"
              className="font-display text-2xl font-medium tracking-tight text-[#F0EEE9] sm:text-3xl"
            >
              Mission control
            </h2>
            <p className="mt-3 max-w-[54ch] text-base leading-relaxed text-[#9CA3AF]">
              {HOW_I_WORK_SUBHEADING}
            </p>
          </div>

          <div className="flex items-center gap-6">
            <span
              className="flex items-center gap-2 text-xs font-medium"
              style={{ color: status.color }}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  effectivePhase === 'hold' && !staticMode
                    ? 'mc-alarm-glow'
                    : effectivePhase === 'plan' ||
                        effectivePhase === 'build' ||
                        effectivePhase === 'test-run' ||
                        effectivePhase === 'fix-rerun'
                      ? 'animate-pulse'
                      : ''
                }`}
                style={{ backgroundColor: status.color }}
              />
              {status.label}
            </span>

            {!staticMode && (
              <button
                type="button"
                onClick={startSequence}
                className="inline-flex cursor-pointer items-center gap-1.5 border-b border-[#F0EEE9]/35 pb-0.5 text-xs font-medium text-[#F0EEE9] transition-colors hover:border-[#7DD3D8] hover:text-[#7DD3D8]"
              >
                {effectivePhase === 'idle' ? (
                  <>
                    <Play className="h-3 w-3" aria-hidden="true" />
                    Run sequence
                  </>
                ) : (
                  <>
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    Replay
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Open, frameless asymmetric layout directly on #000000 */}
        <div className="mt-14 grid gap-12 lg:grid-cols-12 lg:items-start lg:gap-10">
          {/* LEFT: Open editorial pipeline console (no boxes inside boxes!) */}
          <div className="lg:col-span-7">
            {/* 4-stage horizontal hairline pipeline */}
            <nav
              aria-label="Pipeline stages"
              className="grid grid-cols-2 gap-x-6 gap-y-5 border-b border-[#F0EEE9]/12 pb-6 sm:grid-cols-4"
            >
              {PIPELINE_STAGES.map((stage) => {
                const light = getStageLight(stage.id, effectivePhase);
                const accent =
                  light === 'hold'
                    ? AMBER
                    : light === 'pass' || light === 'done'
                      ? GREEN
                      : light === 'running'
                        ? TEAL
                        : 'rgba(240,238,233,0.16)';

                return (
                  <button
                    key={stage.id}
                    type="button"
                    onClick={() => jumpToStage(stage.id)}
                    className="group cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#7DD3D8]"
                  >
                    <div
                      className="h-[2px] w-full transition-colors duration-300"
                      style={{
                        backgroundColor: accent,
                        boxShadow:
                          light === 'idle' ? 'none' : `0 0 12px ${accent}99`,
                      }}
                    />
                    <div className="mt-3 flex items-center gap-2">
                      <span
                        className="font-display text-base font-medium text-[#F0EEE9] transition-colors group-hover:text-[#7DD3D8]"
                      >
                        {stage.label}
                      </span>
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          light === 'hold' && !staticMode
                            ? 'mc-alarm-glow'
                            : light === 'running'
                              ? 'animate-pulse'
                              : ''
                        }`}
                        style={{
                          backgroundColor:
                            light === 'idle' ? '#374151' : accent,
                        }}
                      />
                    </div>
                    <p className="mt-1 text-xs text-[#8B93A1]">
                      {stage.subtitle}
                    </p>
                  </button>
                );
              })}
            </nav>

            {/* Open live console log stream directly on black */}
            <div
              aria-live="polite"
              className="mt-7 min-h-[168px] space-y-2 border-l border-[#F0EEE9]/12 pl-5 font-mono text-[12px] leading-relaxed"
            >
              {effectiveLogs.length === 0 ? (
                <p className="text-[#6B7280]">
                  Standing by. Run sequence to walk through the checklist.
                </p>
              ) : (
                effectiveLogs.map((line) => (
                  <p
                    key={line.id}
                    className="mc-log-line flex flex-wrap gap-x-3"
                  >
                    <span className="tabular-nums text-[#525A68]">
                      {line.time}
                    </span>
                    <span
                      className="w-14 shrink-0"
                      style={{ color: getLogTagColor(line.tag) }}
                    >
                      {line.tag}
                    </span>
                    <span className={getLogTextClass(line.tone)}>
                      {line.text}
                    </span>
                  </p>
                ))
              )}
            </div>

            {/* Diagnosis & fix block — single clean amber rule, no nested card box */}
            {showDiagnosis && (
              <div className="how-panel-in mt-9 border-l-2 border-[#D4A574] pl-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="max-w-[50ch]">
                    <p className="text-sm font-medium text-[#F0C89B]">
                      {DIAGNOSIS_INFO.title}
                    </p>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#A6AEBC]">
                      {DIAGNOSIS_INFO.summary}
                    </p>
                  </div>

                  {!staticMode && effectivePhase === 'hold' && (
                    <button
                      type="button"
                      onClick={runPostFixSequence}
                      className="inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-md bg-[#F0EEE9] px-4 py-2 text-xs font-medium text-black transition-colors hover:bg-[#7DD3D8]"
                    >
                      <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
                      Apply fix and rerun
                    </button>
                  )}
                </div>

                <pre className="mt-4 overflow-x-auto border-y border-[#F0EEE9]/10 py-3 font-mono text-[11.5px] leading-6">
                  <span className="mb-1 block text-[10.5px] text-[#6B7280]">
                    {DIAGNOSIS_INFO.file}
                  </span>
                  <code>
                    {DIAGNOSIS_INFO.diff.map((line, i) => {
                      if (line.type === 'removed') {
                        return (
                          <span
                            key={i}
                            className="block bg-[#D4A574]/14 px-2 text-[#F0C89B]"
                          >
                            - {line.code}
                          </span>
                        );
                      }
                      if (line.type === 'added') {
                        return (
                          <span
                            key={i}
                            className="block bg-[#5EEAD4]/12 px-2 text-[#9CE3E7]"
                          >
                            + {line.code}
                          </span>
                        );
                      }
                      return (
                        <span key={i} className="block px-2 text-[#8B93A1]">
                          {'  '}
                          {line.code}
                        </span>
                      );
                    })}
                  </code>
                </pre>
              </div>
            )}

            {/* Quiet working principles — hairline editorial rows, zero SaaS cards */}
            <div className="mt-12 border-t border-[#F0EEE9]/12 pt-7">
              <p className="text-xs font-medium text-[#7C8494]">
                Working principles
              </p>
              <ul className="mt-4 divide-y divide-[#F0EEE9]/8">
                {HOUSE_RULES.map((item) => (
                  <li
                    key={item.id}
                    className="grid gap-1 py-3 first:pt-0 sm:grid-cols-12 sm:gap-4"
                  >
                    <span className="text-sm font-medium text-[#F0EEE9] sm:col-span-5">
                      {item.rule}
                    </span>
                    <span className="text-xs leading-relaxed text-[#8B93A1] sm:col-span-7">
                      {item.note}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* RIGHT: Frameless atmospheric SVG Launch Complex & realistic rocket */}
          <div className="lg:col-span-5">
            <div className="relative mx-auto max-w-[430px] lg:ml-auto lg:mr-0">
              <div className="aspect-[430/500] w-full">
                <LaunchComplexSvg
                  phase={effectivePhase}
                  runId={runId}
                  staticMode={staticMode}
                />
              </div>

              <div className="mt-2 flex items-center justify-between text-xs text-[#7C8494]">
                <span>
                  {effectivePhase === 'hold'
                    ? 'Hold — waiting on patch'
                    : effectivePhase === 'deploy'
                      ? 'Swing arms retracting'
                      : effectivePhase === 'liftoff'
                        ? 'Vehicle cleared the tower'
                        : 'Pad standing by'}
                </span>
                <span className="tabular-nums">
                  {effectivePhase === 'hold'
                    ? 'HOLD'
                    : effectivePhase === 'liftoff'
                      ? 'T+00:04'
                      : effectivePhase === 'deploy'
                        ? 'T-00:01'
                        : 'T-00:10'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
