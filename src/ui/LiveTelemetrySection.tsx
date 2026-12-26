import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Star } from 'lucide-react';
import type {
  TelemetryData,
  TelemetrySignalDay,
} from '../data/telemetry';

/**
 * Ground-station instrument palette — intentionally distinct from generic neon HUDs:
 * carbon graphite, warm aluminum ink, P31 phosphor green, and tungsten amber.
 */
const PHOSPHOR = '#9BD18B';
const TUNGSTEN = '#D9A066';
const INK = '#E6E2D8';
const LANGUAGE_SWATCHES = [
  '#E6E2D8', // Aluminum ink
  '#9BD18B', // Phosphor green
  '#D9A066', // Tungsten amber
  '#8BA9C9', // Cool steel
  '#A895B8', // Muted plum
  '#6E737B', // Graphite
];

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
  return `${day} at ${time} UTC`;
}

function formatRelativeAge(iso: string, referenceIso: string): string {
  const target = Date.parse(iso);
  const ref = Date.parse(referenceIso);
  if (Number.isNaN(target) || Number.isNaN(ref)) return '';
  const diffDays = Math.max(0, Math.floor((ref - target) / (1000 * 60 * 60 * 24)));
  if (diffDays === 0) return 'same day';
  if (diffDays === 1) return '1 day ago';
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

function getHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

interface StripChartProps {
  points: SignalPoint[];
  total: number;
  windowLabel: string;
  gradientId: string;
  viewBoxWidth: number;
  viewBoxHeight: number;
}

/**
 * Interactive oscilloscope strip-chart recorder.
 * Hover or focus-scrub across the waveform to read exact bucket counts.
 */
function StripChart({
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
  const padTop = 18;
  const padBottom = 14;
  const chartW = viewBoxWidth - padLeft - padRight;
  const chartH = viewBoxHeight - padTop - padBottom;
  const maxVal = Math.max(1, ...points.map((p) => p.count));
  const midVal = Math.round(maxVal / 2);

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

  const inspectedIdx = activeIndex ?? coords.length - 1;
  const inspected = coords[inspectedIdx];
  const last = coords[coords.length - 1];

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <div className="flex items-baseline gap-3">
          <span className="font-display text-3xl font-medium tracking-tight text-[#E6E2D8] tabular-nums sm:text-4xl">
            {total.toLocaleString()}
          </span>
          <span className="text-sm text-[#8A8D91]">
            public contributions ({windowLabel})
          </span>
        </div>

        <div className="flex items-baseline gap-2.5 text-xs tabular-nums">
          <span className="text-[#8A8D91]">
            {activeIndex === null ? 'Latest' : 'Sample'}
          </span>
          <span className="font-mono text-[#E6E2D8]">
            {formatDateFull(inspected.date)}
          </span>
          <span style={{ color: TUNGSTEN }} className="font-mono">
            {inspected.count} {inspected.count === 1 ? 'hit' : 'hits'}
          </span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${viewBoxWidth} ${viewBoxHeight}`}
        className="h-44 w-full cursor-crosshair select-none overflow-visible sm:h-52"
        role="img"
        aria-label={`Contribution signal trace showing ${total} public contributions over ${windowLabel}`}
        onPointerMove={handlePointerMove}
        onPointerLeave={() => setActiveIndex(null)}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={PHOSPHOR} stopOpacity="0.22" />
            <stop offset="100%" stopColor={PHOSPHOR} stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {/* Calibrated horizontal graticule */}
        {[
          { y: padTop, label: String(maxVal) },
          { y: padTop + chartH / 2, label: String(midVal) },
          { y: baselineY, label: '0' },
        ].map((line) => (
          <g key={line.y}>
            <line
              x1={padLeft}
              y1={line.y}
              x2={viewBoxWidth - padRight}
              y2={line.y}
              stroke="rgba(230, 226, 216, 0.08)"
              strokeWidth="1"
            />
            <text
              x={padLeft - 8}
              y={line.y + 3.5}
              textAnchor="end"
              fill="#6E737B"
              fontSize="10"
              fontFamily="ui-monospace, SFMono-Regular, monospace"
            >
              {line.label}
            </text>
          </g>
        ))}

        {/* Vertical vernier tick marks along baseline */}
        {coords.map((c, idx) => {
          const isMajor = idx === 0 || idx === coords.length - 1 || idx % 4 === 0;
          if (!isMajor) return null;
          return (
            <line
              key={c.date}
              x1={c.x}
              y1={baselineY}
              x2={c.x}
              y2={baselineY + (idx === 0 || idx === coords.length - 1 ? 6 : 3)}
              stroke="rgba(230, 226, 216, 0.22)"
              strokeWidth="1"
            />
          );
        })}

        <path d={areaPath} fill={`url(#${gradientId})`} />

        <path
          d={linePath}
          fill="none"
          stroke={PHOSPHOR}
          strokeWidth="1.75"
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {/* Interactive crosshair */}
        {activeIndex !== null && (
          <g>
            <line
              x1={inspected.x}
              y1={padTop}
              x2={inspected.x}
              y2={baselineY}
              stroke="rgba(230, 226, 216, 0.28)"
              strokeWidth="1"
              strokeDasharray="2 3"
            />
            <circle cx={inspected.x} cy={inspected.y} r="4" fill={INK} />
          </g>
        )}

        {/* Latest point — tungsten amber pulse */}
        <circle
          cx={last.x}
          cy={last.y}
          r="9"
          fill="none"
          stroke={TUNGSTEN}
          strokeWidth="1.2"
          className="telemetry-pulse-ring"
        />
        <circle cx={last.x} cy={last.y} r="3.2" fill={TUNGSTEN} />
      </svg>

      <div className="mt-2 flex items-center justify-between pl-9 font-mono text-[11px] text-[#6E737B]">
        <span>{formatDateShort(coords[0].date)}</span>
        {coords.length > 4 && (
          <span>{formatDateShort(coords[Math.floor(coords.length / 2)].date)}</span>
        )}
        <span style={{ color: TUNGSTEN }}>
          {formatDateShort(last.date)}
        </span>
      </div>
    </div>
  );
}

export function LiveTelemetrySection() {
  const [data, setData] = useState<TelemetryData | null>(null);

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
        // Hide the section cleanly when telemetry data is unavailable.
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

  return (
    <section
      id="telemetry"
      className="border-t border-[#E6E2D8]/10 bg-black py-24 sm:py-32"
      aria-labelledby="telemetry-heading"
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        {/* Open editorial header */}
        <div className="flex flex-col gap-6 pb-10 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-xl">
            <h2
              id="telemetry-heading"
              className="text-3xl font-medium tracking-tight text-[#E6E2D8] sm:text-4xl"
            >
              Live Telemetry
            </h2>
            <p className="mt-2.5 text-base text-[#8A8D91]">
              Signals from the workshop.
            </p>
          </div>

          <div className="flex flex-col items-start gap-1 text-xs sm:items-end">
            <a
              href={`https://github.com/${encodeURIComponent(data.username)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex items-center gap-1.5 text-sm font-medium text-[#E6E2D8] transition-colors hover:text-[#9BD18B]"
            >
              <span>github.com/{data.username}</span>
              <ArrowUpRight
                className="h-4 w-4 text-[#8A8D91] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#9BD18B]"
                aria-hidden="true"
              />
            </a>
            <p className="text-[#6E737B] tabular-nums">
              Synced {formatSyncedClock(data.syncedAt)}
            </p>
          </div>
        </div>

        {/* Centerpiece strip-chart recorder (shown when GraphQL signal data is present) */}
        {hasSignal && data.signal && (
          <div className="mb-16 border-y border-[#E6E2D8]/12 py-8 sm:py-10">
            <div className="hidden sm:block">
              <StripChart
                points={yearPoints}
                total={data.signal.totalContributions}
                windowLabel="past 12 months"
                gradientId="dsn-signal-year"
                viewBoxWidth={960}
                viewBoxHeight={190}
              />
            </div>
            <div className="sm:hidden">
              <StripChart
                points={quarterPoints}
                total={quarterTotal}
                windowLabel="past 3 months"
                gradientId="dsn-signal-quarter"
                viewBoxWidth={350}
                viewBoxHeight={160}
              />
            </div>
          </div>
        )}

        {/* Asymmetric open ledger — zero boxed bento cards */}
        <div className="grid gap-14 border-t border-[#E6E2D8]/12 pt-12 lg:grid-cols-12 lg:gap-16">
          {/* Left: Flight recorder commit tape */}
          {hasTransmissions && (
            <div className={hasSystems || hasLanguages ? 'lg:col-span-7' : 'lg:col-span-12'}>
              <div className="mb-8 flex items-baseline justify-between gap-4">
                <h3 className="font-display text-lg font-medium text-[#E6E2D8]">
                  Latest transmissions
                </h3>
                <span className="text-xs text-[#6E737B]">
                  Recent public commits
                </span>
              </div>

              <ol className="relative border-l border-[#E6E2D8]/14 pl-6 sm:pl-8">
                {data.transmissions.map((commit, idx) => {
                  const isLatest = idx === 0;
                  const age = formatRelativeAge(commit.date, data.syncedAt);
                  return (
                    <li
                      key={`${commit.repo}-${commit.sha}`}
                      className="group relative pb-8 last:pb-0"
                    >
                      {/* Precision timeline node on the left rail */}
                      <span
                        aria-hidden="true"
                        className="absolute -left-[29px] top-1.5 flex h-2.5 w-2.5 items-center justify-center rounded-full sm:-left-[37px]"
                        style={{
                          backgroundColor: isLatest ? TUNGSTEN : '#0C0E11',
                          border: `1.5px solid ${isLatest ? TUNGSTEN : '#6E737B'}`,
                        }}
                      />

                      <a
                        href={commit.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block rounded-sm focus-visible:outline-offset-4"
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                          <div className="flex items-baseline gap-2.5 text-xs">
                            <span className="font-medium text-[#E6E2D8]">
                              {commit.repo}
                            </span>
                            {commit.sha && (
                              <span className="font-mono text-[11px] text-[#6E737B] transition-colors group-hover:text-[#9BD18B]">
                                {commit.sha}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2 text-xs text-[#6E737B] tabular-nums">
                            <time dateTime={commit.date}>
                              {formatDateShort(commit.date)}
                            </time>
                            {age && <span className="text-[#555961]">({age})</span>}
                            <ArrowUpRight
                              className="h-3.5 w-3.5 opacity-0 transition-opacity group-hover:opacity-100"
                              style={{ color: PHOSPHOR }}
                              aria-hidden="true"
                            />
                          </div>
                        </div>

                        <p className="mt-1.5 max-w-[62ch] text-[15px] leading-relaxed text-[#C9C6BE] transition-colors group-hover:text-[#E6E2D8]">
                          {commit.message}
                        </p>
                      </a>
                    </li>
                  );
                })}
              </ol>
            </div>
          )}

          {/* Right: Active systems + Machined vernier language spectrum */}
          {(hasSystems || hasLanguages) && (
            <div
              className={`space-y-14 ${
                hasTransmissions ? 'lg:col-span-5' : 'lg:col-span-12'
              }`}
            >
              {hasSystems && (
                <div>
                  <div className="mb-6 flex items-baseline justify-between gap-4">
                    <h3 className="font-display text-lg font-medium text-[#E6E2D8]">
                      Active systems
                    </h3>
                    <span className="text-xs text-[#6E737B]">
                      Featured public repos
                    </span>
                  </div>

                  <ul className="divide-y divide-[#E6E2D8]/10 border-y border-[#E6E2D8]/10">
                    {data.activeSystems.map((repo) => {
                      const pushedAge = formatRelativeAge(
                        repo.pushedAt,
                        data.syncedAt,
                      );
                      return (
                        <li key={repo.name} className="py-5">
                          <div className="flex items-baseline justify-between gap-4">
                            <a
                              href={repo.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="group inline-flex min-w-0 items-center gap-1.5 font-display text-base font-medium text-[#E6E2D8] transition-colors hover:text-[#9BD18B]"
                            >
                              <span className="truncate">{repo.name}</span>
                              <ArrowUpRight
                                className="h-3.5 w-3.5 shrink-0 text-[#6E737B] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#9BD18B]"
                                aria-hidden="true"
                              />
                            </a>

                            <div className="flex shrink-0 items-center gap-3 text-xs tabular-nums">
                              {repo.stars > 0 && (
                                <span
                                  className="inline-flex items-center gap-1"
                                  style={{ color: TUNGSTEN }}
                                >
                                  <Star className="h-3 w-3" aria-hidden="true" />
                                  {repo.stars}
                                </span>
                              )}
                              {repo.homepage && (
                                <a
                                  href={repo.homepage}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 text-[#9BD18B] transition-opacity hover:opacity-80"
                                  title={getHostname(repo.homepage)}
                                >
                                  <span
                                    aria-hidden="true"
                                    className="h-1.5 w-1.5 rounded-full"
                                    style={{ backgroundColor: PHOSPHOR }}
                                  />
                                  Live
                                </a>
                              )}
                            </div>
                          </div>

                          {repo.description && (
                            <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-[#8A8D91]">
                              {repo.description}
                            </p>
                          )}

                          <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#6E737B] tabular-nums">
                            {repo.language && <span>{repo.language}</span>}
                            {pushedAge && <span>Updated {pushedAge}</span>}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {hasLanguages && (
                <div>
                  <div className="mb-5 flex items-baseline justify-between gap-4">
                    <h3 className="font-display text-lg font-medium text-[#E6E2D8]">
                      Language mix
                    </h3>
                    {totalBytes > 0 && (
                      <span className="font-mono text-xs text-[#6E737B] tabular-nums">
                        {formatBytes(totalBytes)} indexed
                      </span>
                    )}
                  </div>

                  {/* Machined vernier spectrum bar */}
                  <div
                    className="flex h-3 w-full gap-px bg-black"
                    role="img"
                    aria-label={`Code distribution: ${data.languages
                      .map((l) => `${l.name} ${l.percent}%`)
                      .join(', ')}`}
                  >
                    {data.languages.map((lang, idx) => (
                      <span
                        key={lang.name}
                        style={{
                          width: `${lang.percent}%`,
                          backgroundColor:
                            LANGUAGE_SWATCHES[idx % LANGUAGE_SWATCHES.length],
                        }}
                        className="h-full"
                        title={`${lang.name}: ${lang.percent}% (${formatBytes(lang.bytes)})`}
                      />
                    ))}
                  </div>

                  {/* Precision scale ticks */}
                  <div
                    aria-hidden="true"
                    className="mt-1.5 flex items-center justify-between border-t border-[#E6E2D8]/16 pt-1 font-mono text-[10px] text-[#555961] tabular-nums"
                  >
                    <span>0</span>
                    <span>25</span>
                    <span>50</span>
                    <span>75</span>
                    <span>100%</span>
                  </div>

                  {/* Clean tabular legend with real byte weights */}
                  <ul className="mt-5 space-y-2.5 text-sm">
                    {data.languages.map((lang, idx) => (
                      <li
                        key={lang.name}
                        className="flex items-baseline justify-between gap-4"
                      >
                        <span className="inline-flex min-w-0 items-center gap-2.5 text-[#C9C6BE]">
                          <span
                            aria-hidden="true"
                            className="h-2.5 w-2.5 shrink-0"
                            style={{
                              backgroundColor:
                                LANGUAGE_SWATCHES[idx % LANGUAGE_SWATCHES.length],
                            }}
                          />
                          <span className="truncate">{lang.name}</span>
                        </span>

                        <span className="flex shrink-0 items-baseline gap-4 font-mono text-xs tabular-nums">
                          <span className="text-[#555961]">
                            {formatBytes(lang.bytes)}
                          </span>
                          <span className="w-11 text-right text-[#E6E2D8]">
                            {lang.percent}%
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
