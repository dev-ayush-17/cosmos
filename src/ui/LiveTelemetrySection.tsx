import { useEffect, useState } from 'react';
import { ArrowUpRight, GitCommitHorizontal, Star } from 'lucide-react';
import type {
  TelemetryData,
  TelemetrySignalDay,
} from '../data/telemetry';

const LANGUAGE_COLORS = [
  '#7DD3D8', // Aurora cyan
  '#D4A574', // Solar amber
  '#9E8EC9', // Violet
  '#4FB3B0', // Teal
  '#C46B48', // Rust
  '#7C8494', // Muted slate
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

function formatSyncedAt(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Unknown';
  return `${date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })} · ${date.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'UTC',
  })} UTC`;
}

interface SignalPoint {
  label: string;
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
    points.push({ label: last.date, count });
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

interface SignalChartProps {
  points: SignalPoint[];
  gradientId: string;
  viewBoxWidth: number;
  viewBoxHeight: number;
  ariaLabel: string;
}

function SignalChart({
  points,
  gradientId,
  viewBoxWidth,
  viewBoxHeight,
  ariaLabel,
}: SignalChartProps) {
  if (points.length === 0) return null;

  const padX = 12;
  const padTop = 14;
  const padBottom = 10;
  const chartW = viewBoxWidth - padX * 2;
  const chartH = viewBoxHeight - padTop - padBottom;
  const maxVal = Math.max(1, ...points.map((p) => p.count));

  const coords = points.map((pt, index) => {
    const x =
      points.length === 1
        ? padX + chartW / 2
        : padX + (index / (points.length - 1)) * chartW;
    const y = padTop + chartH - (pt.count / maxVal) * chartH;
    return { x, y, ...pt };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(2)} ${c.y.toFixed(2)}`)
    .join(' ');

  const baselineY = padTop + chartH;
  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(2)} ${baselineY.toFixed(2)} L ${coords[0].x.toFixed(2)} ${baselineY.toFixed(2)} Z`;

  const lastPoint = coords[coords.length - 1];
  const gridRatios = [0.25, 0.5, 0.75, 1];

  return (
    <svg
      viewBox={`0 0 ${viewBoxWidth} ${viewBoxHeight}`}
      className="h-36 w-full overflow-visible sm:h-44"
      role="img"
      aria-label={ariaLabel}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#7DD3D8" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#7DD3D8" stopOpacity="0.0" />
        </linearGradient>
      </defs>

      {gridRatios.map((ratio) => {
        const y = padTop + chartH * (1 - ratio);
        return (
          <line
            key={ratio}
            x1={padX}
            y1={y}
            x2={viewBoxWidth - padX}
            y2={y}
            stroke="rgba(240, 238, 233, 0.08)"
            strokeWidth="1"
            strokeDasharray="3 4"
          />
        );
      })}

      <path d={areaPath} fill={`url(#${gradientId})`} />

      <path
        d={linePath}
        fill="none"
        stroke="#7DD3D8"
        strokeWidth="1.75"
        strokeLinejoin="round"
        strokeLinecap="round"
      />

      {/* Latest data point — amber pulse */}
      <circle
        cx={lastPoint.x}
        cy={lastPoint.y}
        r="9"
        fill="none"
        stroke="#D4A574"
        strokeWidth="1.25"
        className="telemetry-pulse-ring"
      />
      <circle cx={lastPoint.x} cy={lastPoint.y} r="3.5" fill="#D4A574" />
    </svg>
  );
}

export function LiveTelemetrySection() {
  const [data, setData] = useState<TelemetryData | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const url = `${import.meta.env.BASE_URL}telemetry.json`;

    fetch(url, { signal: controller.signal, cache: 'no-cache' })
      .then((res) => {
        if (!res.ok) return null;
        return res.json();
      })
      .then((json: unknown) => {
        if (!isValidTelemetry(json)) return;
        const hasContent =
          Boolean(json.signal?.days?.length) ||
          json.transmissions.length > 0 ||
          json.activeSystems.length > 0 ||
          json.languages.length > 0;
        if (hasContent) {
          setData(json);
        }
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

  const hasSignal = yearPoints.length > 0;
  const hasTransmissions = data.transmissions.length > 0;
  const hasSystems = data.activeSystems.length > 0;
  const hasLanguages = data.languages.length > 0;

  return (
    <section
      id="telemetry"
      className="border-t border-[#F0EEE9]/12 bg-black py-20 sm:py-28"
      aria-labelledby="telemetry-heading"
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2
              id="telemetry-heading"
              className="text-2xl font-medium tracking-tight text-[#F0EEE9] sm:text-3xl"
            >
              Live Telemetry
            </h2>
            <p className="mt-2 text-sm text-[#9CA3AF]">
              Signals from the workshop.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#9CA3AF]">
            <span className="inline-flex items-center gap-2 font-mono text-[11px] text-[#B5BAC4]">
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full bg-[#D4A574]"
              />
              Last synced {formatSyncedAt(data.syncedAt)}
            </span>
            <a
              href={`https://github.com/${encodeURIComponent(data.username)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 border-b border-[#F0EEE9]/25 pb-0.5 text-[#F0EEE9]/85 transition-colors hover:border-[#7DD3D8] hover:text-[#7DD3D8]"
            >
              @{data.username}
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>

        {/* Console frame */}
        <div className="mt-10 grid gap-px border border-[#F0EEE9]/12 bg-[#F0EEE9]/12 lg:grid-cols-12">
          {/* Signal line — full width */}
          {hasSignal && data.signal && (
            <div className="bg-[#08090D] p-5 sm:p-7 lg:col-span-12">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h3 className="font-mono text-xs tracking-wide text-[#7DD3D8]">
                    Signal line
                  </h3>
                  <p className="mt-1 text-xs text-[#9CA3AF]">
                    <span className="hidden sm:inline">
                      Public contributions over the last year
                    </span>
                    <span className="sm:hidden">
                      Public contributions over the last 3 months
                    </span>
                  </p>
                </div>

                <p className="font-mono text-xs text-[#F0EEE9]">
                  <span className="hidden sm:inline">
                    {data.signal.totalContributions.toLocaleString()} signals
                  </span>
                  <span className="sm:hidden">
                    {quarterTotal.toLocaleString()} signals
                  </span>
                </p>
              </div>

              {/* Desktop: 12-month signal line */}
              <div className="mt-4 hidden sm:block">
                <SignalChart
                  points={yearPoints}
                  gradientId="telemetry-signal-grad-year"
                  viewBoxWidth={880}
                  viewBoxHeight={160}
                  ariaLabel={`Contribution signal line showing ${data.signal.totalContributions} public contributions over the last year`}
                />
                <div className="mt-2 flex items-center justify-between font-mono text-[11px] text-[#7C8494]">
                  <span>{formatDateShort(yearPoints[0].label)}</span>
                  <span>
                    {formatDateShort(
                      yearPoints[Math.floor(yearPoints.length / 2)].label,
                    )}
                  </span>
                  <span className="text-[#D4A574]">
                    {formatDateShort(yearPoints[yearPoints.length - 1].label)}
                  </span>
                </div>
              </div>

              {/* Mobile: last 3 months */}
              <div className="mt-4 sm:hidden">
                <SignalChart
                  points={quarterPoints}
                  gradientId="telemetry-signal-grad-quarter"
                  viewBoxWidth={340}
                  viewBoxHeight={140}
                  ariaLabel={`Contribution signal line showing ${quarterTotal} public contributions over the last 3 months`}
                />
                <div className="mt-2 flex items-center justify-between font-mono text-[11px] text-[#7C8494]">
                  <span>{formatDateShort(quarterPoints[0].label)}</span>
                  <span className="text-[#D4A574]">
                    {formatDateShort(
                      quarterPoints[quarterPoints.length - 1].label,
                    )}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Latest transmissions — terminal log */}
          {hasTransmissions && (
            <div
              className={`bg-[#08090D] p-5 sm:p-7 ${
                hasSystems || hasLanguages ? 'lg:col-span-7' : 'lg:col-span-12'
              }`}
            >
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-mono text-xs tracking-wide text-[#7DD3D8]">
                  Latest transmissions
                </h3>
                <span className="font-mono text-[11px] text-[#7C8494]">
                  {data.transmissions.length} commits
                </span>
              </div>

              <ol className="mt-5 divide-y divide-[#F0EEE9]/8 font-mono text-xs">
                {data.transmissions.map((commit) => (
                  <li key={`${commit.repo}-${commit.sha}`} className="py-3 first:pt-0 last:pb-0">
                    <a
                      href={commit.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group flex items-start justify-between gap-3 transition-colors"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#7C8494]">
                          <span aria-hidden="true" className="text-[#7DD3D8]">
                            &gt;
                          </span>
                          <span className="text-[#D4A574]">{commit.repo}</span>
                          {commit.sha && (
                            <span className="inline-flex items-center gap-1">
                              <GitCommitHorizontal
                                className="h-3 w-3"
                                aria-hidden="true"
                              />
                              {commit.sha}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 truncate font-sans text-sm text-[#F0EEE9]/90 transition-colors group-hover:text-[#7DD3D8]">
                          {commit.message}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5 pt-0.5 text-[11px] text-[#7C8494]">
                        <time dateTime={commit.date}>
                          {formatDateShort(commit.date)}
                        </time>
                        <ArrowUpRight
                          className="h-3.5 w-3.5 opacity-60 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#7DD3D8] group-hover:opacity-100"
                          aria-hidden="true"
                        />
                      </div>
                    </a>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {/* Language mix + Active systems column */}
          {(hasLanguages || hasSystems) && (
            <div
              className={`flex flex-col gap-px bg-[#F0EEE9]/12 ${
                hasTransmissions ? 'lg:col-span-5' : 'lg:col-span-12'
              }`}
            >
              {hasLanguages && (
                <div className="bg-[#08090D] p-5 sm:p-7">
                  <h3 className="font-mono text-xs tracking-wide text-[#7DD3D8]">
                    Language mix
                  </h3>
                  <p className="mt-1 text-xs text-[#9CA3AF]">
                    Share of code across active systems
                  </p>

                  {/* Segmented bar */}
                  <div
                    className="mt-4 flex h-2 w-full overflow-hidden bg-[#F0EEE9]/8"
                    role="img"
                    aria-label={`Language breakdown: ${data.languages
                      .map((l) => `${l.name} ${l.percent}%`)
                      .join(', ')}`}
                  >
                    {data.languages.map((lang, idx) => (
                      <span
                        key={lang.name}
                        style={{
                          width: `${lang.percent}%`,
                          backgroundColor:
                            LANGUAGE_COLORS[idx % LANGUAGE_COLORS.length],
                        }}
                        className="h-full transition-opacity"
                        title={`${lang.name}: ${lang.percent}%`}
                      />
                    ))}
                  </div>

                  {/* Legend */}
                  <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                    {data.languages.map((lang, idx) => (
                      <li
                        key={lang.name}
                        className="flex items-center justify-between gap-2"
                      >
                        <span className="inline-flex min-w-0 items-center gap-2 text-[#B5BAC4]">
                          <span
                            aria-hidden="true"
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{
                              backgroundColor:
                                LANGUAGE_COLORS[idx % LANGUAGE_COLORS.length],
                            }}
                          />
                          <span className="truncate">{lang.name}</span>
                        </span>
                        <span className="font-mono text-[11px] text-[#7C8494]">
                          {lang.percent}%
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {hasSystems && (
                <div className="flex-1 bg-[#08090D] p-5 sm:p-7">
                  <h3 className="font-mono text-xs tracking-wide text-[#7DD3D8]">
                    Active systems
                  </h3>

                  <ul className="mt-4 divide-y divide-[#F0EEE9]/8">
                    {data.activeSystems.map((repo) => (
                      <li key={repo.name} className="py-3 first:pt-0 last:pb-0">
                        <div className="flex items-start justify-between gap-3">
                          <a
                            href={repo.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="group inline-flex min-w-0 items-center gap-1.5 text-sm font-medium text-[#F0EEE9] transition-colors hover:text-[#7DD3D8]"
                          >
                            <span className="truncate">{repo.name}</span>
                            <ArrowUpRight
                              className="h-3.5 w-3.5 shrink-0 opacity-60 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100"
                              aria-hidden="true"
                            />
                          </a>

                          <div className="flex shrink-0 items-center gap-3 font-mono text-[11px] text-[#7C8494]">
                            {repo.stars > 0 && (
                              <span className="inline-flex items-center gap-1 text-[#D4A574]">
                                <Star className="h-3 w-3" aria-hidden="true" />
                                {repo.stars}
                              </span>
                            )}
                            {repo.homepage && (
                              <a
                                href={repo.homepage}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="border-b border-[#F0EEE9]/25 text-[#B5BAC4] transition-colors hover:border-[#7DD3D8] hover:text-[#7DD3D8]"
                              >
                                Live
                              </a>
                            )}
                          </div>
                        </div>

                        {repo.description && (
                          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#9CA3AF]">
                            {repo.description}
                          </p>
                        )}

                        {repo.language && (
                          <p className="mt-1.5 font-mono text-[11px] text-[#7C8494]">
                            {repo.language}
                          </p>
                        )}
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
