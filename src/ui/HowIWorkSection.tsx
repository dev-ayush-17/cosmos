import { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCcw, Wrench } from 'lucide-react';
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

/** Distinct Mission Control palette — cool steel blue, calm phosphor green, analog amber */
const STEEL = '#93B4E8';
const PASS = '#6EE7A8';
const WARN = '#E09F5A';
const DIFF_DEL = '#F28B82';
const IVORY = '#ECEEF2';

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
  if (phase === 'hold') return { label: 'hold at test', color: WARN };
  if (phase === 'liftoff') return { label: 'cleared tower', color: PASS };
  if (phase === 'fix-rerun') return { label: 'rerunning check', color: STEEL };
  if (phase === 'deploy') return { label: 'ignition sequence', color: STEEL };
  if (phase === 'idle') return { label: 'ready on pad', color: '#8A909E' };
  return { label: 'running checklist', color: STEEL };
}

function getLogTagColor(tag: ConsoleLogLine['tag']): string {
  if (tag === 'diag') return WARN;
  if (tag === 'fix' || tag === 'launch') return STEEL;
  if (tag === 'test') return PASS;
  return '#747B89';
}

function getLogTextClass(tone: ConsoleLogLine['tone']): string {
  if (tone === 'warn') return 'text-[#F0C999]';
  if (tone === 'pass') return 'text-[#CFEFD9]';
  if (tone === 'accent') return 'text-[#BFD4F5]';
  return 'text-[#A9B0BE]';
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

/** Realistic LC-39A inspired launch complex + slender two-stage rocket */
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

  const padAccent = isHold ? WARN : isLiftoff ? PASS : STEEL;
  const armsRetracted = isDeploying || isLiftoff;
  const showFlame = isLiftoff && !staticMode;
  const showCryo = !isLiftoff && !staticMode;

  const R_X = 236;
  const DECK_Y = 434;
  const bayYs = [138, 168, 198, 228, 258, 288, 318, 348, 378, 406];

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 430 500"
      className="h-full w-full select-none overflow-visible"
    >
      <defs>
        <radialGradient id="lc-pad-ambient" cx="55%" cy="84%" r="58%">
          <stop
            offset="0%"
            stopColor={padAccent}
            stopOpacity={isHold ? 0.32 : isLiftoff ? 0.36 : 0.14}
          />
          <stop
            offset="40%"
            stopColor={padAccent}
            stopOpacity={isHold ? 0.1 : isLiftoff ? 0.12 : 0.04}
          />
          <stop offset="100%" stopColor="#000000" stopOpacity="0" />
        </radialGradient>

        <radialGradient id="lc-ignition-bloom" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFF8EB" stopOpacity="0.96" />
          <stop offset="30%" stopColor="#F4BE76" stopOpacity="0.56" />
          <stop offset="68%" stopColor="#E09F5A" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0" />
        </radialGradient>

        <linearGradient id="lc-rocket-body" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#656D7B" />
          <stop offset="18%" stopColor="#D1D5DC" />
          <stop offset="38%" stopColor="#F6F6F4" />
          <stop offset="64%" stopColor="#DFE0DF" />
          <stop offset="86%" stopColor="#8F96A3" />
          <stop offset="100%" stopColor="#464D5B" />
        </linearGradient>

        <linearGradient id="lc-carbon" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#0B0C10" />
          <stop offset="34%" stopColor="#2A2F3A" />
          <stop offset="68%" stopColor="#171A21" />
          <stop offset="100%" stopColor="#07080B" />
        </linearGradient>

        <linearGradient id="lc-exhaust-outer" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="20%" stopColor="#FFE1A8" />
          <stop offset="56%" stopColor="#E59E56" stopOpacity="0.88" />
          <stop offset="88%" stopColor="#93B4E8" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#93B4E8" stopOpacity="0" />
        </linearGradient>

        <linearGradient id="lc-exhaust-trail" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#E4D9CB" stopOpacity="0" />
          <stop offset="55%" stopColor="#CBB293" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#FFE9C2" stopOpacity="0.46" />
        </linearGradient>

        <linearGradient id="lc-concrete" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1E232E" />
          <stop offset="100%" stopColor="#06070A" />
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

      <rect x="0" y="0" width="430" height="500" fill="url(#lc-pad-ambient)" />

      <g fill={IVORY}>
        {STARS.map((s, i) => (
          <circle key={i} cx={s.x} cy={s.y} r={s.r} opacity={s.o} />
        ))}
      </g>

      {/* Distant lightning arrestor masts & catenary cables */}
      <g stroke="#222733" strokeWidth="1" fill="none" opacity="0.85">
        <line x1="36" y1="92" x2="26" y2={DECK_Y} />
        <line x1="36" y1="92" x2="46" y2={DECK_Y} />
        <line x1="36" y1="68" x2="36" y2="92" strokeWidth="0.9" />
        {[150, 210, 270, 330, 390].map((y) => (
          <line key={`lm-${y}`} x1="29" y1={y} x2="43" y2={y} strokeOpacity="0.6" />
        ))}
        <line x1="386" y1="106" x2="376" y2={DECK_Y} />
        <line x1="386" y1="106" x2="396" y2={DECK_Y} />
        <line x1="386" y1="84" x2="386" y2="106" strokeWidth="0.9" />
        {[164, 224, 284, 344, 398].map((y) => (
          <line key={`rm-${y}`} x1="379" y1={y} x2="393" y2={y} strokeOpacity="0.6" />
        ))}
        <path d="M 36 92 Q 86 124 134 102" strokeOpacity="0.32" strokeWidth="0.7" />
        <path d="M 152 102 Q 268 138 386 106" strokeOpacity="0.28" strokeWidth="0.7" />
      </g>

      <circle
        cx="36"
        cy="68"
        r="1.9"
        fill={isHold ? WARN : '#7C8494'}
        opacity={isHold ? 0.95 : 0.4}
        className={isHold && !staticMode ? 'mc-alarm-glow' : ''}
      />
      <circle
        cx="386"
        cy="84"
        r="1.9"
        fill={isHold ? WARN : '#7C8494'}
        opacity={isHold ? 0.95 : 0.4}
        className={isHold && !staticMode ? 'mc-alarm-glow' : ''}
      />

      {/* Upward pad floodlights */}
      <g opacity={isHold ? 0.22 : isLiftoff ? 0.3 : 0.14}>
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

      {/* Fixed Service Structure (launch tower) */}
      <g>
        <rect x="131" y="138" width="14" height={DECK_Y - 138} fill="#10131A" />
        <line x1="138" y1="138" x2="138" y2={DECK_Y} stroke="#1D222D" strokeWidth="0.9" />

        <line x1="112" y1="138" x2="112" y2={DECK_Y} stroke="#3D4657" strokeWidth="2.8" />
        <line x1="164" y1="138" x2="164" y2={DECK_Y} stroke="#353E4D" strokeWidth="2.6" />
        <line x1="126" y1="138" x2="126" y2={DECK_Y} stroke="#242A36" strokeWidth="1.2" />
        <line x1="150" y1="138" x2="150" y2={DECK_Y} stroke="#242A36" strokeWidth="1.2" />

        <g stroke="#2B3242" strokeWidth="1.05" fill="none">
          {bayYs.map((y, idx) => {
            const nextY = bayYs[idx + 1] ?? DECK_Y;
            return (
              <g key={y}>
                <line x1="106" y1={y} x2="168" y2={y} stroke="#444F63" strokeWidth="1.6" />
                <line x1="112" y1={y} x2="164" y2={nextY} strokeOpacity="0.65" />
                <line x1="164" y1={y} x2="112" y2={nextY} strokeOpacity="0.52" />
              </g>
            );
          })}
        </g>

        <rect x="108" y="132" width="60" height="6" fill="#2A3140" stroke="#485368" strokeWidth="0.7" />
        <path d="M 116 132 L 138 114 L 160 132" fill="none" stroke="#394356" strokeWidth="1.2" />
        <line x1="138" y1="78" x2="138" y2="114" stroke="#5B6577" strokeWidth="1.4" />
        <circle
          cx="138"
          cy="76"
          r="3"
          fill={isHold ? WARN : isLiftoff ? PASS : isRunning ? STEEL : '#4B5563'}
          filter={isRunning ? 'url(#lc-blur-sm)' : undefined}
          className={isHold && !staticMode ? 'mc-alarm-glow' : ''}
        />
        <rect x="102" y={DECK_Y - 12} width="72" height="12" fill="#181D27" stroke="#2F3747" strokeWidth="0.8" />
      </g>

      {/* Upper Crew Access Arm */}
      <g
        style={{
          transformOrigin: '164px 206px',
          transform: armsRetracted ? 'rotate(-34deg)' : 'rotate(0deg)',
          transition: 'transform 680ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <rect x="164" y="201" width="56" height="8" fill="#171B24" stroke="#525D73" strokeWidth="0.9" />
        <line x1="176" y1="201" x2="176" y2="209" stroke="#3E4757" strokeWidth="0.8" />
        <line x1="190" y1="201" x2="190" y2="209" stroke="#3E4757" strokeWidth="0.8" />
        <line x1="204" y1="201" x2="204" y2="209" stroke="#3E4757" strokeWidth="0.8" />
        <rect x="219" y="200" width="4" height="10" rx="0.6" fill={IVORY} opacity="0.88" />
      </g>

      {/* Mid Umbilical Cryo Arm */}
      <g
        style={{
          transformOrigin: '164px 268px',
          transform: armsRetracted ? 'rotate(-28deg)' : 'rotate(0deg)',
          transition: 'transform 580ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <line x1="164" y1="268" x2="221" y2="268" stroke="#5B6577" strokeWidth="2.8" />
        <path d="M 164 268 Q 192 288 220 272" fill="none" stroke="#424B5C" strokeWidth="1.2" />
        <circle cx="221" cy="268" r="2.2" fill={padAccent} />
      </g>

      {/* Lower Strongback / Tail Service Mast */}
      <g
        style={{
          transformOrigin: '198px 420px',
          transform: armsRetracted ? 'rotate(-22deg)' : 'rotate(0deg)',
          transition: 'transform 620ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <polygon points="194,420 202,420 205,360 198,358" fill="#232936" stroke="#444E61" strokeWidth="0.8" />
        <line x1="204" y1="364" x2="222" y2="364" stroke="#5B6577" strokeWidth="1.6" />
        <line x1="202" y1="388" x2="221" y2="388" stroke="#5B6577" strokeWidth="1.6" />
      </g>

      {/* Water-deluge tank tower */}
      <g stroke="#272E3D" strokeWidth="1.1" fill="none">
        <line x1="312" y1="290" x2="312" y2={DECK_Y} strokeWidth="1.9" />
        <line x1="322" y1="290" x2="322" y2={DECK_Y} strokeWidth="1.9" />
        {[316, 344, 372, 400].map((y) => (
          <g key={`dt-${y}`}>
            <line x1="312" y1={y} x2="322" y2={y} />
            <line x1="312" y1={y} x2="322" y2={y + 24} strokeOpacity="0.55" />
          </g>
        ))}
        <rect x="307" y="274" width="20" height="16" rx="2" fill="#181D27" stroke="#444E61" strokeWidth="0.9" />
      </g>

      {/* Pre-launch cryogenic LOX vapor */}
      {showCryo && (
        <g fill="#DFE5EE" filter="url(#lc-blur-soft)">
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

      {/* Slender Two-Stage Orbital Rocket */}
      <g
        key={`rocket-${runId}`}
        className={isLiftoff && !staticMode ? 'mc-rocket-launch' : ''}
        style={{
          transform: isLiftoff && staticMode ? 'translateY(-130px)' : undefined,
        }}
      >
        {showFlame && (
          <g className="mc-plume">
            <path
              d={`M ${R_X - 18} 418 Q ${R_X} 556 ${R_X + 18} 418 Z`}
              fill="#E09F5A"
              opacity="0.34"
              filter="url(#lc-blur-soft)"
            />
            <path
              d={`M ${R_X - 11} 415 Q ${R_X} 526 ${R_X + 11} 415 Z`}
              fill="url(#lc-exhaust-outer)"
            />
            <path
              d={`M ${R_X - 5.5} 415 Q ${R_X} 472 ${R_X + 5.5} 415 Z`}
              fill="#FFFFFF"
              opacity="0.96"
            />
            <polygon points={`${R_X},424 ${R_X + 3.2},434 ${R_X},444 ${R_X - 3.2},434`} fill="#FFFFFF" opacity="0.72" />
            <polygon points={`${R_X},448 ${R_X + 2.4},456 ${R_X},464 ${R_X - 2.4},456`} fill="#FFE9C2" opacity="0.6" />
          </g>
        )}

        {/* Engine bells */}
        <g fill="#262C37" stroke="#0F131A" strokeWidth="0.4">
          <path d={`M ${R_X - 10} 404 L ${R_X - 12} 416 L ${R_X - 6} 416 L ${R_X - 7} 404 Z`} />
          <path d={`M ${R_X + 10} 404 L ${R_X + 12} 416 L ${R_X + 6} 416 L ${R_X + 7} 404 Z`} />
          <path d={`M ${R_X - 5} 404 L ${R_X - 6.2} 417 L ${R_X - 1.2} 417 L ${R_X - 1.8} 404 Z`} />
          <path d={`M ${R_X + 5} 404 L ${R_X + 6.2} 417 L ${R_X + 1.2} 417 L ${R_X + 1.8} 404 Z`} />
          <path d={`M ${R_X - 2.6} 404 L ${R_X - 3.4} 418 L ${R_X + 3.4} 418 L ${R_X + 2.6} 404 Z`} fill="#384050" />
        </g>

        <rect x={R_X - 12.5} y="399" width="25" height="6" rx="0.6" fill="url(#lc-carbon)" />
        <rect x={R_X - 12.5} y="276" width="25" height="123" fill="url(#lc-rocket-body)" />

        <g stroke="#64748B" strokeOpacity="0.34" strokeWidth="0.6">
          <line x1={R_X - 12.5} y1="304" x2={R_X + 12.5} y2="304" />
          <line x1={R_X - 12.5} y1="336" x2={R_X + 12.5} y2="336" />
          <line x1={R_X - 12.5} y1="366" x2={R_X + 12.5} y2="366" />
        </g>

        <line x1={R_X - 4} y1="226" x2={R_X - 4} y2="399" stroke="#525C6E" strokeOpacity="0.45" strokeWidth="1.2" />

        <path d={`M ${R_X - 12.5} 354 L ${R_X - 15.8} 398 L ${R_X - 12.5} 401 Z`} fill="url(#lc-carbon)" />
        <path d={`M ${R_X + 12.5} 354 L ${R_X + 15.8} 398 L ${R_X + 12.5} 401 Z`} fill="url(#lc-carbon)" />
        <rect x={R_X - 12.5} y="294" width="25" height="2.6" fill={padAccent} opacity="0.92" />

        <rect x={R_X - 12.5} y="256" width="25" height="20" fill="url(#lc-carbon)" />
        <rect x={R_X - 17} y="261" width="4.5" height="7" rx="0.5" fill="#475569" stroke="#94A3B8" strokeWidth="0.4" />
        <rect x={R_X + 12.5} y="261" width="4.5" height="7" rx="0.5" fill="#334155" stroke="#64748B" strokeWidth="0.4" />

        <rect x={R_X - 12.5} y="218" width="25" height="38" fill="url(#lc-rocket-body)" />
        <line x1={R_X - 12.5} y1="234" x2={R_X + 12.5} y2="234" stroke={STEEL} strokeOpacity="0.28" strokeWidth="0.7" />

        <path
          d={`M ${R_X - 12.5} 218 L ${R_X - 15.5} 206 L ${R_X + 15.5} 206 L ${R_X + 12.5} 218 Z`}
          fill="url(#lc-rocket-body)"
        />
        <path
          d={`M ${R_X - 15.5} 206 L ${R_X - 15.5} 182 Q ${R_X - 14.5} 152 ${R_X} 138 Q ${R_X + 14.5} 152 ${R_X + 15.5} 182 L ${R_X + 15.5} 206 Z`}
          fill="url(#lc-rocket-body)"
        />
        <line x1={R_X} y1="139" x2={R_X} y2="206" stroke="#64748B" strokeOpacity="0.32" strokeWidth="0.6" />
        <path d={`M ${R_X - 3.6} 145 Q ${R_X} 137 ${R_X + 3.6} 145 Z`} fill="#1F2937" />
      </g>

      {/* Ignition bloom & deluge clouds */}
      {showFlame && (
        <g key={`deluge-${runId}`}>
          <ellipse cx={R_X} cy={DECK_Y - 12} rx="72" ry="24" fill="url(#lc-ignition-bloom)" />
          <g fill="#D5DCE5" filter="url(#lc-smoke-blur)">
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

      {/* Pad apron & recessed flame trench */}
      <g>
        <polygon
          points={`62,${DECK_Y} 376,${DECK_Y} 404,${DECK_Y + 26} 34,${DECK_Y + 26}`}
          fill="url(#lc-concrete)"
        />
        <polygon
          points={`${R_X - 38},${DECK_Y} ${R_X + 38},${DECK_Y} ${R_X + 54},${DECK_Y + 22} ${R_X - 54},${DECK_Y + 22}`}
          fill="#030406"
        />
        <rect x={R_X - 24} y={DECK_Y - 16} width="11" height="16" fill="#1F2532" stroke="#3F485A" strokeWidth="0.7" />
        <rect x={R_X + 13} y={DECK_Y - 16} width="11" height="16" fill="#1F2532" stroke="#3F485A" strokeWidth="0.7" />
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
        {/* Clean editorial heading */}
        <div className="max-w-xl">
          <h2
            id="how-i-work-heading"
            className="font-display text-2xl font-medium tracking-tight text-[#ECEEF2] sm:text-3xl"
          >
            Mission control
          </h2>
          <p className="mt-3 max-w-[54ch] text-base leading-relaxed text-[#9399A6]">
            {HOW_I_WORK_SUBHEADING}
          </p>
        </div>

        <div className="mt-12 grid gap-12 lg:grid-cols-12 lg:items-start lg:gap-10">
          {/* LEFT: Realistic macOS Terminal window */}
          <div className="lg:col-span-7">
            <div
              className="overflow-hidden rounded-[10px] border border-[#262932] bg-[#0B0C0F]"
              style={{
                boxShadow:
                  '0 32px 80px rgba(0,0,0,0.85), inset 0 1px 0 rgba(255,255,255,0.06)',
              }}
            >
              {/* macOS Window Title Bar with 3 authentic traffic-light dots */}
              <div className="flex items-center justify-between border-b border-[#20232B] bg-[#16181D] px-4 py-2.5">
                <div className="flex items-center gap-2" aria-hidden="true">
                  <span className="h-3 w-3 rounded-full bg-[#FF5F56]/90" />
                  <span className="h-3 w-3 rounded-full bg-[#FFBD2E]/90" />
                  <span className="h-3 w-3 rounded-full bg-[#27C93F]/90" />
                </div>

                <span className="truncate px-3 font-mono text-[11px] text-[#8A909E]">
                  portfolio — zsh — 88×24
                </span>

                {!staticMode ? (
                  <button
                    type="button"
                    onClick={startSequence}
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded px-2 py-0.5 font-mono text-[10.5px] text-[#A9B0BE] transition-colors hover:bg-[#23262F] hover:text-[#ECEEF2]"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    {effectivePhase === 'idle' ? 'run' : 'replay'}
                  </button>
                ) : (
                  <span className="w-10" aria-hidden="true" />
                )}
              </div>

              {/* Terminal Body */}
              <div className="p-5 font-mono text-[12px] leading-relaxed sm:p-6">
                {/* Realistic shell prompt command */}
                <p className="flex flex-wrap items-center gap-x-2 text-[#8A909E]">
                  <span style={{ color: PASS }}>~/portfolio</span>
                  <span style={{ color: STEEL }}>(main)</span>
                  <span className="text-[#ECEEF2]">$ ./launch-check --prod</span>
                </p>

                {/* Clickable CLI checklist strip */}
                <nav
                  aria-label="Pipeline stages"
                  className="mt-4 flex flex-wrap gap-x-5 gap-y-2 border-b border-[#1E2129] pb-4 text-[11.5px]"
                >
                  {PIPELINE_STAGES.map((stage) => {
                    const light = getStageLight(stage.id, effectivePhase);
                    const glyph =
                      light === 'pass' || light === 'done'
                        ? '✓'
                        : light === 'hold'
                          ? '!'
                          : light === 'running'
                            ? '●'
                            : ' ';
                    const color =
                      light === 'hold'
                        ? WARN
                        : light === 'pass' || light === 'done'
                          ? PASS
                          : light === 'running'
                            ? STEEL
                            : '#5A6170';

                    return (
                      <button
                        key={stage.id}
                        type="button"
                        onClick={() => jumpToStage(stage.id)}
                        className="inline-flex cursor-pointer items-center gap-1.5 transition-opacity hover:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#93B4E8]"
                        style={{ color: light === 'idle' ? '#747B89' : '#ECEEF2' }}
                      >
                        <span style={{ color }}>[{glyph}]</span>
                        <span>{stage.label.toLowerCase()}</span>
                      </button>
                    );
                  })}
                </nav>

                {/* Streaming log lines */}
                <div aria-live="polite" className="mt-4 min-h-[164px] space-y-1.5">
                  {effectiveLogs.length === 0 ? (
                    <p className="text-[#636A78]">
                      # press run to execute pre-flight checks
                    </p>
                  ) : (
                    effectiveLogs.map((line) => (
                      <p
                        key={line.id}
                        className="mc-log-line flex flex-wrap gap-x-3"
                      >
                        <span className="tabular-nums text-[#4E5462]">
                          {line.time}
                        </span>
                        <span
                          className="w-12 shrink-0"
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

                  {/* Active shell cursor while idle/running */}
                  {effectivePhase !== 'hold' && !staticMode && (
                    <p className="pt-1 text-[#8A909E]">
                      <span style={{ color: status.color }}>→ {status.label}</span>
                      <span
                        aria-hidden="true"
                        className="ml-2 inline-block h-3.5 w-[7px] translate-y-[2px] animate-pulse bg-[#93B4E8]"
                      />
                    </p>
                  )}
                </div>

                {/* Realistic git diff diagnosis when Test hits HOLD */}
                {showDiagnosis && (
                  <div className="how-panel-in mt-5 border-t border-[#1E2129] pt-4">
                    <p className="text-[11px] text-[#8A909E]">
                      diff --git a/{DIAGNOSIS_INFO.file} b/{DIAGNOSIS_INFO.file}
                    </p>

                    <pre className="mt-2 overflow-x-auto rounded bg-[#07080B] py-2.5 text-[11.5px] leading-6">
                      <code>
                        {DIAGNOSIS_INFO.diff.map((line, i) => {
                          if (line.type === 'removed') {
                            return (
                              <span
                                key={i}
                                className="block px-3"
                                style={{
                                  backgroundColor: 'rgba(242,139,130,0.1)',
                                  color: DIFF_DEL,
                                }}
                              >
                                - {line.code}
                              </span>
                            );
                          }
                          if (line.type === 'added') {
                            return (
                              <span
                                key={i}
                                className="block px-3"
                                style={{
                                  backgroundColor: 'rgba(110,231,168,0.09)',
                                  color: PASS,
                                }}
                              >
                                + {line.code}
                              </span>
                            );
                          }
                          return (
                            <span key={i} className="block px-3 text-[#747B89]">
                              {'  '}
                              {line.code}
                            </span>
                          );
                        })}
                      </code>
                    </pre>

                    <div className="mt-3.5 flex flex-wrap items-center justify-between gap-4">
                      <p className="max-w-[44ch] font-sans text-xs leading-relaxed text-[#9399A6]">
                        {DIAGNOSIS_INFO.summary}
                      </p>

                      {!staticMode && effectivePhase === 'hold' && (
                        <button
                          type="button"
                          onClick={runPostFixSequence}
                          className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded bg-[#ECEEF2] px-3.5 py-2 font-sans text-xs font-medium text-[#0B0C0F] transition-colors hover:bg-[#6EE7A8]"
                        >
                          <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
                          Apply fix &amp; rerun
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Quiet working principles below the terminal — unboxed hairline rows */}
            <ul className="mt-10 divide-y divide-[#F0EEE9]/8 border-t border-[#F0EEE9]/10">
              {HOUSE_RULES.map((item) => (
                <li
                  key={item.id}
                  className="grid gap-1 py-3 sm:grid-cols-12 sm:gap-4"
                >
                  <span className="text-sm font-medium text-[#ECEEF2] sm:col-span-5">
                    {item.rule}
                  </span>
                  <span className="text-xs leading-relaxed text-[#8A909E] sm:col-span-7">
                    {item.note}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {/* RIGHT: Frameless atmospheric SVG Launch Complex & Rocket */}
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
                <span className="tabular-nums font-mono text-[11px]">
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
