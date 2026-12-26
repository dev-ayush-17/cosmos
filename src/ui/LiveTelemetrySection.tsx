import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Minus, Square, Star, X } from 'lucide-react';
import type {
  TelemetryData,
  TelemetrySignalDay,
} from '../data/telemetry';

/**
 * Lively aurora-inspired telemetry palette — crisp luminous hues
 * grounded by deep obsidian-slate surfaces so it feels energetic yet mature.
 */
const SAGE = '#34D399';
const TEAL = '#38BDF8';
const OCHRE = '#F59E0B';

const LANGUAGE_COLOR_MAP: Record<string, string> = {
  TypeScript: '#38BDF8',         // Luminous sky blue
  JavaScript: '#2DD4BF',         // Bright turquoise
  Python: '#F59E0B',             // Rich solar amber
  'Jupyter Notebook': '#F97316', // Vivid tangerine
  CSS: '#A78BFA',                // Electric lavender
  HTML: '#FB7185',               // Warm coral rose
  Java: '#FBBF24',               // Golden amber
  Dart: '#22D3EE',               // Crisp cyan
  Go: '#34D399',                 // Vibrant emerald
  Rust: '#FB923C',               // Bright copper
  Shell: '#4ADE80',              // Mint green
  Dockerfile: '#60A5FA',         // Clear blue
  C: '#94A3B8',                  // Cool silver slate
  'C++': '#E879F9',              // Orchid magenta
  Other: '#64748B',              // Grounded slate
};

const FALLBACK_COLORS = [
  '#38BDF8',
  '#F59E0B',
  '#F97316',
  '#34D399',
  '#A78BFA',
  '#FB7185',
  '#64748B',
];

function getLanguageColor(name: string, index: number): string {
  return LANGUAGE_COLOR_MAP[name] ?? FALLBACK_COLORS[index % FALLBACK_COLORS.length];
}

function isValidTelemetry(value: unknown): value is TelemetryData {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.username === 'string' &&
    typeof candidate.syncedAt === 'string' &&
    Array.isArray(candidate.transmissions) &&
    Array.isArray(candidate.activeSystems) &&
    Array.isArray(candidate.languages)
  );
}

function formatDateShort(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso.slice(0, 10);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

function formatDateFull(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso.slice(0, 10);
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

function formatSyncedClock(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Unknown';
  const day = date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
  const time = date.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'UTC',
  });
  return `${day} · ${time} UTC`;
}

function formatRelativeAge(iso: string, referenceIso: string): string {
  const target = Date.parse(iso);
  const ref = Date.parse(referenceIso);
  if (Number.isNaN(target) || Number.isNaN(ref)) return '';
  const diffDays = Math.max(0, Math.floor((ref - target) / (1000 * 60 * 60 * 24)));
  if (diffDays === 0) return 'today';
  if (diffDays === 1) return '1d ago';
  if (diffDays < 30) return `${diffDays}d ago`;
  const months = Math.floor(diffDays / 30);
  if (months < 12) return `${months}mo ago`;
  const years = Math.floor(months / 12);
  return `${years}y ago`;
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1000) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

function getHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

/** 0..5 activity freshness score derived from real push age */
function getFreshnessTicks(iso: string, referenceIso: string): number {
  const target = Date.parse(iso);
  const ref = Date.parse(referenceIso);
  if (Number.isNaN(target) || Number.isNaN(ref)) return 1;
  const days = Math.max(0, (ref - target) / (1000 * 60 * 60 * 24));
  if (days <= 14) return 5;
  if (days <= 45) return 4;
  if (days <= 90) return 3;
  if (days <= 180) return 2;
  return 1;
}

interface SignalPoint {
  date: string;
  count: number;
}

function bucketSignalDays(
  days: TelemetrySignalDay[],
  bucketSize: number,
): SignalPoint[] {
  if (days.length === 0) return [];
  const points: SignalPoint[] = [];
  for (let i = 0; i < days.length; i += bucketSize) {
    const slice = days.slice(i, i + bucketSize);
    const count = slice.reduce((sum, d) => sum + d.count, 0);
    const last = slice[slice.length - 1];
    points.push({ date: last.date, count });
  }
  return points;
}

function sliceLastMonths(
  days: TelemetrySignalDay[],
  months: number,
): TelemetrySignalDay[] {
  if (days.length === 0) return [];
  const latest = new Date(days[days.length - 1].date);
  if (Number.isNaN(latest.getTime())) return days.slice(-90);
  const cutoff = new Date(latest);
  cutoff.setUTCMonth(cutoff.getUTCMonth() - months);
  const cutoffTime = cutoff.getTime();
  return days.filter((d) => {
    const t = Date.parse(d.date);
    return !Number.isNaN(t) && t >= cutoffTime;
  });
}

/**
 * Refined ECG heartbeat monitor in calm sage phosphor.
 */
function HeartbeatMonitor({
  lastActivityIso,
  syncedAt,
}: {
  lastActivityIso: string | null;
  syncedAt: string;
}) {
  const ecgPath =
    'M 0 22 L 34 22 L 42 18 L 49 22 L 62 22 L 68 27 L 75 6 L 83 36 L 90 15 L 96 22 L 122 22 L 130 17 L 137 22 L 160 22 L 166 26 L 173 9 L 181 34 L 188 16 L 194 22 L 240 22';

  const lastAge = lastActivityIso
    ? formatRelativeAge(lastActivityIso, syncedAt)
    : null;

  return (
    <div className="flex items-center gap-4 border border-[#34D399]/20 bg-[#0A1014] px-4 py-2.5 shadow-[0_0_24px_rgba(52,211,153,0.06)]">
      <div className="flex items-center gap-2.5">
        <span className="relative flex h-2 w-2 shrink-0">
          <span
            aria-hidden="true"
            className="telemetry-live-ping absolute inline-flex h-full w-full rounded-full"
            style={{ backgroundColor: SAGE }}
          />
          <span
            className="relative inline-flex h-2 w-2 rounded-full"
            style={{ backgroundColor: SAGE }}
          />
        </span>
        <div className="leading-tight">
          <p className="text-xs font-medium text-[#E6E4DF]">
            Building in workshop
          </p>
          {lastAge && (
            <p className="font-mono text-[11px] text-[#787F8C]">
              last push {lastAge}
            </p>
          )}
        </div>
      </div>

      <svg
        viewBox="0 0 240 42"
        className="h-7 w-24 shrink-0 overflow-visible sm:w-32"
        role="img"
        aria-label="Heartbeat pulse indicating active development"
      >
        <path
          d={ecgPath}
          fill="none"
          stroke="rgba(52, 211, 153, 0.22)"
          strokeWidth="1.25"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d={ecgPath}
          fill="none"
          stroke={SAGE}
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="telemetry-ecg-trace"
        />
      </svg>
    </div>
  );
}

interface StripChartProps {
  points: SignalPoint[];
  total: number;
  windowLabel: string;
  gradientId: string;
  viewBoxWidth: number;
  viewBoxHeight: number;
}

/** GraphQL contribution signal line (shown automatically once GITHUB_TOKEN is set in Vercel) */
function SignalStripChart({
  points,
  total,
  windowLabel,
  gradientId,
  viewBoxWidth,
  viewBoxHeight,
}: StripChartProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const padLeft = 36;
  const padRight = 14;
  const padTop = 16;
  const padBottom = 12;
  const chartW = viewBoxWidth - padLeft - padRight;
  const chartH = viewBoxHeight - padTop - padBottom;
  const maxVal = Math.max(1, ...points.map((p) => p.count));

  const coords = useMemo(
    () =>
      points.map((pt, index) => {
        const x =
          points.length === 1
            ? padLeft + chartW / 2
            : padLeft + (index / (points.length - 1)) * chartW;
        const y = padTop + chartH - (pt.count / maxVal) * chartH;
        return { x, y, ...pt };
      }),
    [points, padLeft, padTop, chartW, chartH, maxVal],
  );

  const handlePointerMove = useCallback(
    (event: React.PointerEvent<SVGSVGElement>) => {
      if (coords.length === 0) return;
      const rect = event.currentTarget.getBoundingClientRect();
      const relX = ((event.clientX - rect.left) / rect.width) * viewBoxWidth;
      const clamped = Math.max(padLeft, Math.min(viewBoxWidth - padRight, relX));
      const ratio = chartW > 0 ? (clamped - padLeft) / chartW : 0;
      const idx = Math.round(ratio * (coords.length - 1));
      setActiveIndex(Math.max(0, Math.min(coords.length - 1, idx)));
    },
    [coords.length, viewBoxWidth, padLeft, padRight, chartW],
  );

  if (coords.length === 0) return null;

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(2)} ${c.y.toFixed(2)}`)
    .join(' ');
  const baselineY = padTop + chartH;
  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(2)} ${baselineY.toFixed(2)} L ${coords[0].x.toFixed(2)} ${baselineY.toFixed(2)} Z`;

  const inspected = coords[activeIndex ?? coords.length - 1];
  const last = coords[coords.length - 1];

  return (
    <div className="mb-8 border border-[#F0EEE9]/10 bg-[#080A0D] p-5 sm:p-7">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-4">
        <div className="flex items-baseline gap-3">
          <span className="font-display text-2xl font-medium text-[#E6E4DF] tabular-nums sm:text-3xl">
            {total.toLocaleString()}
          </span>
          <span className="text-sm text-[#787F8C]">
            contributions ({windowLabel})
          </span>
        </div>
        <p className="font-mono text-xs tabular-nums">
          <span className="text-[#787F8C]">
            {formatDateFull(inspected.date)}{' '}
          </span>
          <span style={{ color: OCHRE }}>
            {inspected.count} {inspected.count === 1 ? 'hit' : 'hits'}
          </span>
        </p>
      </div>

      <svg
        viewBox={`0 0 ${viewBoxWidth} ${viewBoxHeight}`}
        className="h-36 w-full cursor-crosshair select-none overflow-visible sm:h-44"
        role="img"
        aria-label={`Contribution signal line showing ${total} public contributions over ${windowLabel}`}
        onPointerMove={handlePointerMove}
        onPointerLeave={() => setActiveIndex(null)}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={TEAL} stopOpacity="0.22" />
            <stop offset="100%" stopColor={TEAL} stopOpacity="0" />
          </linearGradient>
        </defs>

        {[padTop, padTop + chartH / 2, baselineY].map((y, idx) => (
          <line
            key={idx}
            x1={padLeft}
            y1={y}
            x2={viewBoxWidth - padRight}
            y2={y}
            stroke="rgba(240, 238, 233, 0.08)"
            strokeWidth="1"
            strokeDasharray="3 4"
          />
        ))}

        <text
          x={padLeft - 8}
          y={padTop + 3.5}
          textAnchor="end"
          fill="#68707D"
          fontSize="10"
          fontFamily="ui-monospace, SFMono-Regular, monospace"
        >
          {maxVal}
        </text>
        <text
          x={padLeft - 8}
          y={baselineY + 3.5}
          textAnchor="end"
          fill="#68707D"
          fontSize="10"
          fontFamily="ui-monospace, SFMono-Regular, monospace"
        >
          0
        </text>

        <path d={areaPath} fill={`url(#${gradientId})`} />
        <path
          d={linePath}
          fill="none"
          stroke={TEAL}
          strokeWidth="1.7"
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {activeIndex !== null && (
          <>
            <line
              x1={inspected.x}
              y1={padTop}
              x2={inspected.x}
              y2={baselineY}
              stroke="rgba(240, 238, 233, 0.25)"
              strokeWidth="1"
            />
            <circle cx={inspected.x} cy={inspected.y} r="3.6" fill="#E6E4DF" />
          </>
        )}

        <circle
          cx={last.x}
          cy={last.y}
          r="9"
          fill="none"
          stroke={OCHRE}
          strokeWidth="1.2"
          className="telemetry-pulse-ring"
        />
        <circle cx={last.x} cy={last.y} r="3.2" fill={OCHRE} />
      </svg>

      <div className="mt-2 flex items-center justify-between pl-9 font-mono text-[11px] text-[#68707D]">
        <span>{formatDateShort(coords[0].date)}</span>
        {coords.length > 4 && (
          <span>{formatDateShort(coords[Math.floor(coords.length / 2)].date)}</span>
        )}
        <span style={{ color: OCHRE }}>{formatDateShort(last.date)}</span>
      </div>
    </div>
  );
}

/** Precision SVG Radial Ring Chart for overall language distribution */
function LanguageRadialChart({
  languages,
  totalBytes,
  repoCount,
  hoveredLang,
  onHover,
}: {
  languages: TelemetryData['languages'];
  totalBytes: number;
  repoCount: number;
  hoveredLang: string | null;
  onHover: (name: string | null) => void;
}) {
  const size = 240;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 84;
  const strokeWidth = 14;
  const circumference = 2 * Math.PI * radius;
  const gapPx = languages.length > 1 ? 3.5 : 0;

  let cumulativeOffset = 0;
  const segments = languages.map((lang, idx) => {
    const rawLen = (lang.percent / 100) * circumference;
    const drawLen = Math.max(2, rawLen - gapPx);
    const seg = {
      ...lang,
      color: getLanguageColor(lang.name, idx),
      drawLen,
      dashOffset: -cumulativeOffset,
    };
    cumulativeOffset += rawLen;
    return seg;
  });

  const active = hoveredLang
    ? segments.find((s) => s.name === hoveredLang) ?? null
    : null;

  return (
    <div className="relative mx-auto flex h-[240px] w-[240px] items-center justify-center">
      {/* Soft atmospheric halo behind the ring */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-6 rounded-full opacity-35 blur-2xl transition-colors duration-300"
        style={{
          background: active
            ? `radial-gradient(circle, ${active.color} 0%, transparent 72%)`
            : 'radial-gradient(circle, #38BDF8 0%, #34D399 42%, transparent 74%)',
        }}
      />
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="relative z-10 h-full w-full -rotate-90 overflow-visible"
        role="img"
        aria-label={`Overall language ring chart across ${repoCount} public repositories`}
      >
        {/* Outer subtle calibration hairline */}
        <circle
          cx={cx}
          cy={cy}
          r={radius + 17}
          fill="none"
          stroke="rgba(240, 238, 233, 0.08)"
          strokeWidth="1"
          strokeDasharray="2 6"
        />

        {/* Subtle quadrant tick marks */}
        {[0, 90, 180, 270].map((deg) => {
          const rad = (deg * Math.PI) / 180;
          const x1 = cx + Math.cos(rad) * (radius + 13);
          const y1 = cy + Math.sin(rad) * (radius + 13);
          const x2 = cx + Math.cos(rad) * (radius + 21);
          const y2 = cy + Math.sin(rad) * (radius + 21);
          return (
            <line
              key={deg}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="rgba(240, 238, 233, 0.22)"
              strokeWidth="1"
            />
          );
        })}

        {/* Track */}
        <circle
          cx={cx}
          cy={cy}
          r={radius}
          fill="none"
          stroke="rgba(240, 238, 233, 0.06)"
          strokeWidth={strokeWidth}
        />

        {/* Arc segments */}
        {segments.map((seg) => {
          const isHovered = hoveredLang === seg.name;
          const isDimmed = hoveredLang !== null && !isHovered;
          return (
            <circle
              key={seg.name}
              cx={cx}
              cy={cy}
              r={radius}
              fill="none"
              stroke={seg.color}
              strokeWidth={isHovered ? strokeWidth + 4 : strokeWidth}
              strokeDasharray={`${seg.drawLen} ${circumference}`}
              strokeDashoffset={seg.dashOffset}
              opacity={isDimmed ? 0.26 : 1}
              className="cursor-pointer transition-all duration-200"
              onMouseEnter={() => onHover(seg.name)}
              onMouseLeave={() => onHover(null)}
            />
          );
        })}
      </svg>

      {/* Center Readout */}
      <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center px-8 text-center">
        {active ? (
          <>
            <span
              className="font-mono text-2xl font-medium tabular-nums"
              style={{ color: active.color }}
            >
              {active.percent}%
            </span>
            <span className="mt-1 text-xs font-medium text-[#E6E4DF]">
              {active.name}
            </span>
            <span className="mt-0.5 font-mono text-[11px] text-[#68707D] tabular-nums">
              {formatBytes(active.bytes)}
            </span>
          </>
        ) : (
          <>
            <span className="font-display text-2xl font-medium text-[#E6E4DF] tabular-nums">
              {formatBytes(totalBytes)}
            </span>
            <span className="mt-1 text-xs text-[#787F8C]">
              {repoCount} public repos
            </span>
          </>
        )}
      </div>
    </div>
  );
}

export function LiveTelemetrySection() {
  const [data, setData] = useState<TelemetryData | null>(null);
  const [hoveredLang, setHoveredLang] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const url = `${import.meta.env.BASE_URL}telemetry.json`;

    fetch(url, { signal: controller.signal, cache: 'no-cache' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: unknown) => {
        if (!isValidTelemetry(json)) return;
        const hasContent =
          Boolean(json.signal?.days?.length) ||
          json.transmissions.length > 0 ||
          json.activeSystems.length > 0 ||
          json.languages.length > 0;
        if (hasContent) setData(json);
      })
      .catch(() => {
        // Hide cleanly if telemetry data is unavailable.
      });

    return () => controller.abort();
  }, []);

  if (!data) return null;

  const yearDays = data.signal?.days ?? [];
  const quarterDays = sliceLastMonths(yearDays, 3);
  const yearPoints = bucketSignalDays(yearDays, 7);
  const quarterPoints = bucketSignalDays(quarterDays, 3);
  const quarterTotal = quarterDays.reduce((sum, d) => sum + d.count, 0);
  const totalBytes = data.languages.reduce((sum, l) => sum + l.bytes, 0);
  const maxLangBytes = Math.max(1, ...data.languages.map((l) => l.bytes));
  const repoCount = data.languageRepoCount ?? data.activeSystems.length;

  const hasSignal = yearPoints.length > 0;
  const hasTransmissions = data.transmissions.length > 0;
  const hasSystems = data.activeSystems.length > 0;
  const hasLanguages = data.languages.length > 0;
  const latestActivityIso =
    data.transmissions[0]?.date ?? data.activeSystems[0]?.pushedAt ?? null;

  return (
    <section
      id="telemetry"
      className="relative overflow-hidden border-t border-[#F0EEE9]/12 bg-black py-24 sm:py-32"
      aria-labelledby="telemetry-heading"
    >
      {/* Subtle aurora backdrop glow for liveliness */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px] opacity-20"
        style={{
          background:
            'radial-gradient(ellipse 55% 60% at 18% 0%, rgba(56,189,248,0.28), transparent 70%), radial-gradient(ellipse 45% 55% at 85% 10%, rgba(52,211,153,0.22), transparent 72%)',
        }}
      />
      <div className="relative mx-auto max-w-6xl px-5 sm:px-8">
        {/* Header with subtle heartbeat monitor */}
        <div className="mb-12 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2
              id="telemetry-heading"
              className="text-3xl font-medium tracking-tight text-[#F0EEE9] sm:text-4xl"
            >
              Live Telemetry
            </h2>
            <p className="mt-2.5 text-base text-[#8A94A3]">
              Signals from the workshop.
            </p>
          </div>

          <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:gap-5">
            <HeartbeatMonitor
              lastActivityIso={latestActivityIso}
              syncedAt={data.syncedAt}
            />
            <div className="text-xs leading-relaxed sm:text-right">
              <a
                href={`https://github.com/${encodeURIComponent(data.username)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-[#E6E4DF] transition-colors hover:text-[#6AB8C2]"
              >
                @{data.username}
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
              <p className="font-mono text-[11px] text-[#68707D]">
                {formatSyncedClock(data.syncedAt)}
              </p>
            </div>
          </div>
        </div>

        {/* Signal line (appears automatically once GITHUB_TOKEN is configured in Vercel) */}
        {hasSignal && data.signal && (
          <>
            <div className="hidden sm:block">
              <SignalStripChart
                points={yearPoints}
                total={data.signal.totalContributions}
                windowLabel="last 12 months"
                gradientId="telemetry-signal-year"
                viewBoxWidth={960}
                viewBoxHeight={175}
              />
            </div>
            <div className="sm:hidden">
              <SignalStripChart
                points={quarterPoints}
                total={quarterTotal}
                windowLabel="last 3 months"
                gradientId="telemetry-signal-quarter"
                viewBoxWidth={350}
                viewBoxHeight={150}
              />
            </div>
          </>
        )}

        {/* Main Row: Linux Terminal (left) + Repository Manifest (right) */}
        <div className="grid gap-6 lg:grid-cols-12 lg:items-stretch">
          {/* Left: Authentic Linux Terminal */}
          {hasTransmissions && (
            <div
              className={`flex flex-col overflow-hidden rounded-md border border-[#2B313B] bg-[#0B0E13] ${
                hasSystems ? 'lg:col-span-7' : 'lg:col-span-12'
              }`}
            >
              <div className="flex items-center justify-between border-b border-[#1E232B] bg-[#12161D] px-3.5 py-2.5">
                <div className="flex items-center gap-2 font-mono text-[11px] text-[#7D8590]">
                  <span
                    className="inline-block h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: SAGE }}
                    aria-hidden="true"
                  />
                  <span className="truncate">lbyarinth@workshop: ~/telemetry</span>
                </div>
                <div
                  aria-hidden="true"
                  className="flex items-center gap-3 text-[#5C6370]"
                >
                  <Minus className="h-3 w-3" />
                  <Square className="h-2.5 w-2.5" />
                  <X className="h-3 w-3" />
                </div>
              </div>

              <div className="flex flex-1 flex-col p-4 font-mono text-[12px] leading-relaxed sm:p-5 sm:text-[12.5px]">
                <p className="mb-4 break-words">
                  <span className="font-semibold" style={{ color: SAGE }}>
                    lbyarinth@workshop
                  </span>
                  <span className="text-[#7D8590]">:</span>
                  <span className="font-semibold" style={{ color: TEAL }}>
                    ~/telemetry
                  </span>
                  <span className="text-[#7D8590]">$ </span>
                  <span className="text-[#D8DCE3]">
                    git log --all --no-merges -n {data.transmissions.length} --oneline
                  </span>
                </p>

                <ul className="space-y-3">
                  {data.transmissions.map((commit) => {
                    const age = formatRelativeAge(commit.date, data.syncedAt);
                    return (
                      <li key={`${commit.repo}-${commit.sha}`}>
                        <a
                          href={commit.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="group -mx-2 block rounded px-2 py-1.5 transition-colors hover:bg-[#141922]"
                        >
                          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                            <span style={{ color: OCHRE }}>{commit.sha}</span>
                            <span style={{ color: TEAL }}>[{commit.repo}]</span>
                            <span className="text-[#5C6370]">
                              {formatDateShort(commit.date)}
                              {age ? ` · ${age}` : ''}
                            </span>
                            <ArrowUpRight
                              className="ml-auto h-3.5 w-3.5 opacity-0 transition-opacity group-hover:opacity-100"
                              style={{ color: SAGE }}
                              aria-hidden="true"
                            />
                          </div>
                          <p className="mt-0.5 text-[#D8DCE3] transition-colors group-hover:text-white sm:pl-2">
                            {commit.message}
                          </p>
                        </a>
                      </li>
                    );
                  })}
                </ul>

                <p className="mt-auto flex items-center gap-1 border-t border-[#1E232B] pt-4">
                  <span className="font-semibold" style={{ color: SAGE }}>
                    lbyarinth@workshop
                  </span>
                  <span className="text-[#7D8590]">:</span>
                  <span className="font-semibold" style={{ color: TEAL }}>
                    ~/telemetry
                  </span>
                  <span className="text-[#7D8590]">$</span>
                  <span
                    aria-hidden="true"
                    className="telemetry-cursor ml-1 inline-block h-3.5 w-2"
                    style={{ backgroundColor: SAGE }}
                  />
                </p>
              </div>
            </div>
          )}

          {/* Right: Active Systems — Realistic Repository Manifest */}
          {hasSystems && (
            <div
              className={`flex flex-col border border-[#F0EEE9]/12 bg-[#090D14] ${
                hasTransmissions ? 'lg:col-span-5' : 'lg:col-span-12'
              }`}
            >
              <div className="flex items-baseline justify-between border-b border-[#F0EEE9]/10 px-5 py-3.5">
                <h3 className="font-display text-sm font-medium text-[#E6E4DF]">
                  Active systems
                </h3>
                <span className="font-mono text-[11px] text-[#68707D]">
                  {data.activeSystems.length} featured repos
                </span>
              </div>

              <ul className="flex flex-1 flex-col divide-y divide-[#F0EEE9]/8">
                {data.activeSystems.map((repo, idx) => {
                  const langColor = repo.language
                    ? getLanguageColor(repo.language, idx)
                    : '#68707D';
                  const age = formatRelativeAge(repo.pushedAt, data.syncedAt);
                  const ticks = getFreshnessTicks(repo.pushedAt, data.syncedAt);

                  return (
                    <li
                      key={repo.name}
                      className="group flex flex-1 flex-col justify-between px-5 py-4 transition-colors hover:bg-[#101622]"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-3">
                          <a
                            href={repo.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-w-0 items-center gap-2 font-display text-[15px] font-medium text-[#E6E4DF] transition-colors group-hover:text-white"
                          >
                            <span
                              aria-hidden="true"
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{
                                backgroundColor: repo.homepage ? SAGE : 'transparent',
                                border: `1.5px solid ${repo.homepage ? SAGE : '#5C6370'}`,
                              }}
                            />
                            <span className="truncate">{repo.name}</span>
                          </a>

                          <div className="flex shrink-0 items-center gap-3 text-[11px] tabular-nums">
                            {repo.stars > 0 && (
                              <span
                                className="inline-flex items-center gap-1"
                                style={{ color: OCHRE }}
                              >
                                <Star className="h-3 w-3" aria-hidden="true" />
                                {repo.stars}
                              </span>
                            )}
                            {repo.homepage ? (
                              <a
                                href={repo.homepage}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-mono text-[#7D8590] transition-colors hover:text-[#6FB892]"
                                title={`Open ${getHostname(repo.homepage)}`}
                              >
                                <span className="hidden max-w-[130px] truncate xl:inline">
                                  {getHostname(repo.homepage)}
                                </span>
                                <span className="xl:hidden">live</span>
                                <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                              </a>
                            ) : (
                              <span className="font-mono text-[#525864]">
                                source
                              </span>
                            )}
                          </div>
                        </div>

                        {repo.description && (
                          <p className="mt-1.5 line-clamp-2 pl-4 text-xs leading-relaxed text-[#7D8590]">
                            {repo.description}
                          </p>
                        )}
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-3 pl-4 text-[11px]">
                        <span className="inline-flex items-center gap-2 text-[#9AA2AE]">
                          <span
                            aria-hidden="true"
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ backgroundColor: langColor }}
                          />
                          {repo.language ?? 'Code'}
                        </span>

                        <div className="flex items-center gap-2.5">
                          <span
                            aria-label={`Recency ${ticks} out of 5`}
                            className="inline-flex items-center gap-0.5"
                          >
                            {[1, 2, 3, 4, 5].map((n) => (
                              <span
                                key={n}
                                aria-hidden="true"
                                className="h-2 w-1"
                                style={{
                                  backgroundColor:
                                    n <= ticks
                                      ? langColor
                                      : 'rgba(240, 238, 233, 0.1)',
                                }}
                              />
                            ))}
                          </span>
                          {age && (
                            <span className="font-mono text-[#68707D] tabular-nums">
                              {age}
                            </span>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>

        {/* Bottom Row: Overall Language Composition (Radial Ring + Ranked Precision Table) */}
        {hasLanguages && (
          <div className="mt-6 border border-[#F0EEE9]/12 bg-[#090D14] p-5 sm:p-8">
            <div className="mb-8 flex flex-wrap items-baseline justify-between gap-3 border-b border-[#F0EEE9]/8 pb-4">
              <div>
                <h3 className="font-display text-base font-medium text-[#E6E4DF]">
                  Language distribution
                </h3>
                <p className="mt-1 text-xs text-[#787F8C]">
                  Aggregate code volume across {repoCount} public repositories
                </p>
              </div>
              <span className="font-mono text-xs text-[#68707D] tabular-nums">
                {formatBytes(totalBytes)} indexed
              </span>
            </div>

            <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
              {/* Left: Precision Radial Ring */}
              <div className="lg:col-span-5">
                <LanguageRadialChart
                  languages={data.languages}
                  totalBytes={totalBytes}
                  repoCount={repoCount}
                  hoveredLang={hoveredLang}
                  onHover={setHoveredLang}
                />
              </div>

              {/* Right: Clean Ranked Breakdown Table */}
              <div className="lg:col-span-7">
                <div className="mb-2 grid grid-cols-12 gap-3 px-2 font-mono text-[10px] text-[#5C6370]">
                  <span className="col-span-5 sm:col-span-4">language</span>
                  <span className="col-span-3 hidden sm:block">proportion</span>
                  <span className="col-span-4 text-right sm:col-span-3">volume</span>
                  <span className="col-span-3 text-right sm:col-span-2">share</span>
                </div>

                <ul className="divide-y divide-[#F0EEE9]/8 border-t border-[#F0EEE9]/8">
                  {data.languages.map((lang, idx) => {
                    const color = getLanguageColor(lang.name, idx);
                    const relWidth = Math.max(
                      3,
                      Math.round((lang.bytes / maxLangBytes) * 100),
                    );
                    const isHovered = hoveredLang === lang.name;
                    const isDimmed = hoveredLang !== null && !isHovered;

                    return (
                      <li
                        key={lang.name}
                        onMouseEnter={() => setHoveredLang(lang.name)}
                        onMouseLeave={() => setHoveredLang(null)}
                        style={{ opacity: isDimmed ? 0.42 : 1 }}
                        className={`grid grid-cols-12 items-center gap-3 px-2 py-3 text-sm transition-all duration-200 ${
                          isHovered ? 'bg-[#111827]' : ''
                        }`}
                      >
                        <span className="col-span-5 flex min-w-0 items-center gap-2.5 sm:col-span-4">
                          <span
                            aria-hidden="true"
                            className="h-2.5 w-2.5 shrink-0 rounded-[2px]"
                            style={{ backgroundColor: color }}
                          />
                          <span className="truncate text-[#D8DCE3]">
                            {lang.name}
                          </span>
                        </span>

                        <span className="col-span-3 hidden sm:block">
                          <span className="block h-1.5 w-full overflow-hidden bg-[#F0EEE9]/8">
                            <span
                              className="block h-full transition-all duration-300"
                              style={{
                                width: `${relWidth}%`,
                                backgroundColor: color,
                              }}
                            />
                          </span>
                        </span>

                        <span className="col-span-4 text-right font-mono text-xs text-[#68707D] tabular-nums sm:col-span-3">
                          {formatBytes(lang.bytes)}
                        </span>

                        <span
                          className="col-span-3 text-right font-mono text-xs font-medium tabular-nums sm:col-span-2"
                          style={{ color: isHovered ? color : '#E6E4DF' }}
                        >
                          {lang.percent}%
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
