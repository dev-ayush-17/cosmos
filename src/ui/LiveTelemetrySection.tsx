import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Minus, Square, Star, X } from 'lucide-react';
import type {
  TelemetryData,
  TelemetrySignalDay,
} from '../data/telemetry';

/**
 * Bright, authentic per-language colors (official ecosystem hues tuned for dark canvas).
 */
const LANGUAGE_COLOR_MAP: Record<string, string> = {
  'Jupyter Notebook': '#FF6B2B',
  Python: '#FFD43B',
  TypeScript: '#38BDF8',
  JavaScript: '#FACC15',
  CSS: '#C084FC',
  HTML: '#FB7185',
  Shell: '#4ADE80',
  Dockerfile: '#22D3EE',
  SQL: '#60A5FA',
  Go: '#2DD4BF',
  Rust: '#F97316',
  C: '#94A3B8',
  'C++': '#F472B6',
  Java: '#F59E0B',
  Other: '#34D399',
};

const FALLBACK_COLORS = [
  '#FF6B2B',
  '#FFD43B',
  '#38BDF8',
  '#C084FC',
  '#34D399',
  '#FB7185',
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
 * Live developer heartbeat — ECG oscilloscope waveform showing ongoing build activity.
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
    <div className="flex items-center gap-4 border border-[#F0EEE9]/12 bg-[#0A0C0F] px-4 py-2.5">
      <div className="flex items-center gap-2.5">
        <span className="relative flex h-2.5 w-2.5 shrink-0">
          <span
            aria-hidden="true"
            className="telemetry-live-ping absolute inline-flex h-full w-full rounded-full bg-[#4ADE80]"
          />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#4ADE80]" />
        </span>
        <div className="leading-tight">
          <p className="text-xs font-medium text-[#F0EEE9]">
            Building in workshop
          </p>
          {lastAge && (
            <p className="font-mono text-[11px] text-[#8A94A3]">
              last push {lastAge}
            </p>
          )}
        </div>
      </div>

      <svg
        viewBox="0 0 240 42"
        className="h-8 w-28 shrink-0 overflow-visible sm:w-36"
        role="img"
        aria-label="Heartbeat pulse indicating active development"
      >
        <defs>
          <filter id="ecg-glow" x="-20%" y="-40%" width="140%" height="180%">
            <feGaussianBlur stdDeviation="1.8" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <path
          d={ecgPath}
          fill="none"
          stroke="rgba(74, 222, 128, 0.2)"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d={ecgPath}
          fill="none"
          stroke="#4ADE80"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          filter="url(#ecg-glow)"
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

/** GraphQL contribution signal line (rendered only when GITHUB_TOKEN provides real data) */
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
    <div className="mb-10 border border-[#F0EEE9]/10 bg-[#0A0C0F] p-5 sm:p-7">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-4">
        <div className="flex items-baseline gap-3">
          <span className="font-display text-2xl font-medium text-[#F0EEE9] tabular-nums sm:text-3xl">
            {total.toLocaleString()}
          </span>
          <span className="text-sm text-[#8A94A3]">
            contributions ({windowLabel})
          </span>
        </div>
        <p className="font-mono text-xs tabular-nums">
          <span className="text-[#8A94A3]">
            {formatDateFull(inspected.date)}{' '}
          </span>
          <span className="text-[#F59E0B]">
            {inspected.count} {inspected.count === 1 ? 'commit' : 'commits'}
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
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.26" />
            <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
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
          fill="#6E7681"
          fontSize="10"
          fontFamily="ui-monospace, SFMono-Regular, monospace"
        >
          {maxVal}
        </text>
        <text
          x={padLeft - 8}
          y={baselineY + 3.5}
          textAnchor="end"
          fill="#6E7681"
          fontSize="10"
          fontFamily="ui-monospace, SFMono-Regular, monospace"
        >
          0
        </text>

        <path d={areaPath} fill={`url(#${gradientId})`} />
        <path
          d={linePath}
          fill="none"
          stroke="#38BDF8"
          strokeWidth="1.85"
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
            <circle cx={inspected.x} cy={inspected.y} r="4" fill="#F0EEE9" />
          </>
        )}

        <circle
          cx={last.x}
          cy={last.y}
          r="9"
          fill="none"
          stroke="#F59E0B"
          strokeWidth="1.25"
          className="telemetry-pulse-ring"
        />
        <circle cx={last.x} cy={last.y} r="3.4" fill="#F59E0B" />
      </svg>

      <div className="mt-2 flex items-center justify-between pl-9 font-mono text-[11px] text-[#6E7681]">
        <span>{formatDateShort(coords[0].date)}</span>
        {coords.length > 4 && (
          <span>{formatDateShort(coords[Math.floor(coords.length / 2)].date)}</span>
        )}
        <span className="text-[#F59E0B]">{formatDateShort(last.date)}</span>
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

  const hasSignal = yearPoints.length > 0;
  const hasTransmissions = data.transmissions.length > 0;
  const hasSystems = data.activeSystems.length > 0;
  const hasLanguages = data.languages.length > 0;

  const latestActivityIso = data.transmissions[0]?.date ?? data.activeSystems[0]?.pushedAt ?? null;

  return (
    <section
      id="telemetry"
      className="border-t border-[#F0EEE9]/12 bg-black py-24 sm:py-32"
      aria-labelledby="telemetry-heading"
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        {/* Header with live developer heartbeat monitor */}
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
                className="inline-flex items-center gap-1 font-medium text-[#F0EEE9] transition-colors hover:text-[#4ADE80]"
              >
                @{data.username}
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
              <p className="font-mono text-[11px] text-[#6E7681]">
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
                gradientId="telemetry-ecg-year"
                viewBoxWidth={960}
                viewBoxHeight={175}
              />
            </div>
            <div className="sm:hidden">
              <SignalStripChart
                points={quarterPoints}
                total={quarterTotal}
                windowLabel="last 3 months"
                gradientId="telemetry-ecg-quarter"
                viewBoxWidth={350}
                viewBoxHeight={150}
              />
            </div>
          </>
        )}

        {/* Main Row: Realistic Linux Terminal (left) + Top Repos Active Systems (right) */}
        <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
          {/* Left: Authentic Linux Terminal for Latest Transmissions */}
          {hasTransmissions && (
            <div
              className={`overflow-hidden rounded-md border border-[#30363D] bg-[#0D1117] shadow-[0_24px_60px_rgba(0,0,0,0.65)] ${
                hasSystems ? 'lg:col-span-7' : 'lg:col-span-12'
              }`}
            >
              {/* Linux Terminal Titlebar */}
              <div className="flex items-center justify-between border-b border-[#21262D] bg-[#161B22] px-3.5 py-2.5">
                <div className="flex items-center gap-2 font-mono text-[11px] text-[#8B949E]">
                  <span className="inline-block h-2 w-2 rounded-full bg-[#4ADE80]/80" aria-hidden="true" />
                  <span className="truncate">
                    ayush@workshop: ~/telemetry
                  </span>
                </div>

                {/* Realistic Linux window controls */}
                <div
                  aria-hidden="true"
                  className="flex items-center gap-3 text-[#6E7681]"
                >
                  <Minus className="h-3 w-3" />
                  <Square className="h-2.5 w-2.5" />
                  <X className="h-3 w-3" />
                </div>
              </div>

              {/* Terminal Body */}
              <div className="p-4 font-mono text-[12px] leading-relaxed sm:p-5 sm:text-[12.5px]">
                {/* Shell Command */}
                <p className="mb-4 break-words">
                  <span className="font-semibold text-[#4ADE80]">
                    ayush@workshop
                  </span>
                  <span className="text-[#8B949E]">:</span>
                  <span className="font-semibold text-[#38BDF8]">
                    ~/telemetry
                  </span>
                  <span className="text-[#8B949E]">$ </span>
                  <span className="text-[#E6EDF3]">
                    git log --all --no-merges -n {data.transmissions.length} --pretty=short
                  </span>
                </p>

                {/* Real Commit Output */}
                <ul className="space-y-3.5">
                  {data.transmissions.map((commit) => {
                    const age = formatRelativeAge(commit.date, data.syncedAt);
                    return (
                      <li key={`${commit.repo}-${commit.sha}`}>
                        <a
                          href={commit.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="group block rounded px-2 py-1.5 -mx-2 transition-colors hover:bg-[#161B22]"
                        >
                          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                            <span className="text-[#FACC15]">
                              {commit.sha}
                            </span>
                            <span className="text-[#38BDF8]">
                              [{commit.repo}]
                            </span>
                            <span className="text-[#6E7681]">
                              {formatDateShort(commit.date)}
                              {age ? ` · ${age}` : ''}
                            </span>
                            <ArrowUpRight
                              className="ml-auto h-3.5 w-3.5 text-[#6E7681] opacity-0 transition-opacity group-hover:text-[#4ADE80] group-hover:opacity-100"
                              aria-hidden="true"
                            />
                          </div>
                          <p className="mt-0.5 pl-0 text-[#E6EDF3] transition-colors group-hover:text-white sm:pl-2">
                            {commit.message}
                          </p>
                        </a>
                      </li>
                    );
                  })}
                </ul>

                {/* Live Prompt with Blinking Block Cursor */}
                <p className="mt-5 flex items-center gap-1 border-t border-[#21262D] pt-3.5">
                  <span className="font-semibold text-[#4ADE80]">
                    ayush@workshop
                  </span>
                  <span className="text-[#8B949E]">:</span>
                  <span className="font-semibold text-[#38BDF8]">
                    ~/telemetry
                  </span>
                  <span className="text-[#8B949E]">$</span>
                  <span
                    aria-hidden="true"
                    className="telemetry-cursor ml-1 inline-block h-4 w-2 bg-[#4ADE80]"
                  />
                </p>
              </div>
            </div>
          )}

          {/* Right: Active Systems — Top Repos */}
          {hasSystems && (
            <div className={hasTransmissions ? 'lg:col-span-5' : 'lg:col-span-12'}>
              <div className="mb-4 flex items-baseline justify-between">
                <h3 className="font-display text-lg font-medium text-[#F0EEE9]">
                  Active systems
                </h3>
                <span className="text-xs text-[#6E7681]">Top repos</span>
              </div>

              <div className="space-y-3">
                {data.activeSystems.map((repo, idx) => {
                  const accent = repo.language
                    ? getLanguageColor(repo.language, idx)
                    : '#38BDF8';
                  const age = formatRelativeAge(repo.pushedAt, data.syncedAt);

                  return (
                    <article
                      key={repo.name}
                      className="group relative border border-[#F0EEE9]/10 bg-[#0A0C0F] p-4 transition-colors hover:border-[#F0EEE9]/25 sm:p-5"
                      style={{ borderLeftWidth: '3px', borderLeftColor: accent }}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <a
                          href={repo.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-w-0 items-center gap-1.5 font-display text-base font-medium text-[#F0EEE9] transition-colors group-hover:text-white"
                        >
                          <span className="truncate">{repo.name}</span>
                          <ArrowUpRight
                            className="h-3.5 w-3.5 shrink-0 text-[#6E7681] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                            style={{ color: accent }}
                            aria-hidden="true"
                          />
                        </a>

                        <div className="flex shrink-0 items-center gap-3 text-xs tabular-nums">
                          {repo.stars > 0 && (
                            <span className="inline-flex items-center gap-1 text-[#FFD43B]">
                              <Star className="h-3 w-3" aria-hidden="true" />
                              {repo.stars}
                            </span>
                          )}
                          {repo.homepage && (
                            <a
                              href={repo.homepage}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-sm border border-[#4ADE80]/30 bg-[#4ADE80]/10 px-2 py-0.5 text-[11px] font-medium text-[#4ADE80] transition-colors hover:bg-[#4ADE80]/20"
                              title={getHostname(repo.homepage)}
                            >
                              <span
                                aria-hidden="true"
                                className="h-1.5 w-1.5 rounded-full bg-[#4ADE80]"
                              />
                              Live
                            </a>
                          )}
                        </div>
                      </div>

                      {repo.description && (
                        <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#9CA3AF]">
                          {repo.description}
                        </p>
                      )}

                      <div className="mt-3 flex items-center justify-between gap-2 text-[11px] tabular-nums">
                        <span className="inline-flex items-center gap-2 text-[#C9D1D9]">
                          <span
                            aria-hidden="true"
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: accent }}
                          />
                          {repo.language ?? 'Code'}
                        </span>
                        {age && (
                          <span className="font-mono text-[#6E7681]">
                            pushed {age}
                          </span>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Bottom Full-Width Row: Bright & Vibrant Language Mix Chart */}
        {hasLanguages && (
          <div className="mt-10 border border-[#F0EEE9]/12 bg-[#0A0C0F] p-5 sm:p-7">
            <div className="mb-5 flex flex-wrap items-baseline justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-medium text-[#F0EEE9]">
                  Language spectrum
                </h3>
                <p className="mt-0.5 text-xs text-[#8A94A3]">
                  Byte share across active systems
                </p>
              </div>
              {totalBytes > 0 && (
                <span className="font-mono text-xs text-[#C9D1D9] tabular-nums">
                  {formatBytes(totalBytes)} total
                </span>
              )}
            </div>

            {/* Vibrant interactive segmented bar */}
            <div
              className="flex h-5 w-full gap-1 overflow-hidden rounded-sm bg-black p-0.5"
              role="img"
              aria-label={`Language breakdown: ${data.languages
                .map((l) => `${l.name} ${l.percent}%`)
                .join(', ')}`}
            >
              {data.languages.map((lang, idx) => {
                const color = getLanguageColor(lang.name, idx);
                const dimmed = hoveredLang !== null && hoveredLang !== lang.name;
                return (
                  <button
                    key={lang.name}
                    type="button"
                    onMouseEnter={() => setHoveredLang(lang.name)}
                    onMouseLeave={() => setHoveredLang(null)}
                    onFocus={() => setHoveredLang(lang.name)}
                    onBlur={() => setHoveredLang(null)}
                    aria-label={`${lang.name}: ${lang.percent}% (${formatBytes(lang.bytes)})`}
                    style={{
                      width: `${Math.max(lang.percent, 1.2)}%`,
                      backgroundColor: color,
                      opacity: dimmed ? 0.28 : 1,
                      boxShadow: hoveredLang === lang.name ? `0 0 18px ${color}88` : 'none',
                    }}
                    className="h-full cursor-pointer rounded-[2px] transition-all duration-200 focus-visible:outline-offset-2"
                  />
                );
              })}
            </div>

            {/* Bright interactive legend cards */}
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {data.languages.map((lang, idx) => {
                const color = getLanguageColor(lang.name, idx);
                const isActive = hoveredLang === lang.name;
                const dimmed = hoveredLang !== null && !isActive;

                return (
                  <div
                    key={lang.name}
                    onMouseEnter={() => setHoveredLang(lang.name)}
                    onMouseLeave={() => setHoveredLang(null)}
                    style={{
                      borderColor: isActive ? color : 'rgba(240, 238, 233, 0.1)',
                      opacity: dimmed ? 0.45 : 1,
                    }}
                    className="cursor-default border bg-black/50 px-3 py-2.5 transition-all duration-200"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{
                          backgroundColor: color,
                          boxShadow: `0 0 10px ${color}66`,
                        }}
                      />
                      <span className="truncate text-xs font-medium text-[#F0EEE9]">
                        {lang.name}
                      </span>
                    </div>
                    <div className="mt-2 flex items-baseline justify-between gap-2 font-mono tabular-nums">
                      <span
                        className="text-base font-semibold"
                        style={{ color }}
                      >
                        {lang.percent}%
                      </span>
                      <span className="text-[11px] text-[#6E7681]">
                        {formatBytes(lang.bytes)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
