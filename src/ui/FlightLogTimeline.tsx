import { ArrowUpRight, Compass } from 'lucide-react';
import {
  FLIGHT_LOG_USING_SAMPLE_DATA,
  WAYPOINT_META,
  type FlightLogEntry,
  type WaypointType,
} from '../data/flightLog';

function WaypointGlyph({ type, color }: { type: WaypointType; color: string }) {
  if (type === 'education') {
    return (
      <svg aria-hidden="true" viewBox="0 0 20 20" className="h-3.5 w-3.5 shrink-0">
        <ellipse
          cx="10"
          cy="10"
          rx="8.5"
          ry="3.1"
          transform="rotate(-22 10 10)"
          fill="none"
          stroke={color}
          strokeWidth="1.25"
        />
        <circle cx="10" cy="10" r="3.6" fill={color} />
      </svg>
    );
  }
  if (type === 'work') {
    return (
      <svg aria-hidden="true" viewBox="0 0 20 20" className="h-3.5 w-3.5 shrink-0">
        <rect x="2" y="7" width="4.5" height="6" rx="0.6" fill={color} opacity="0.7" />
        <rect x="13.5" y="7" width="4.5" height="6" rx="0.6" fill={color} opacity="0.7" />
        <line x1="6.5" y1="10" x2="13.5" y2="10" stroke={color} strokeWidth="1.4" />
        <circle cx="10" cy="10" r="2.2" fill={color} />
      </svg>
    );
  }
  if (type === 'project') {
    return (
      <svg aria-hidden="true" viewBox="0 0 20 20" className="h-3.5 w-3.5 shrink-0">
        <path
          d="M10 2.5C12.2 5.2 13 8.2 13 11.2L10 14L7 11.2C7 8.2 7.8 5.2 10 2.5Z"
          fill={color}
        />
        <path d="M8.5 14.5L10 18L11.5 14.5" fill={color} opacity="0.75" />
      </svg>
    );
  }
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className="h-3.5 w-3.5 shrink-0">
      <path
        d="M10 2L11.8 8.2L18 10L11.8 11.8L10 18L8.2 11.8L2 10L8.2 8.2L10 2Z"
        fill={color}
      />
    </svg>
  );
}

export function FlightLogTimeline({ entries }: { entries: FlightLogEntry[] }) {
  return (
    <div className="mx-auto max-w-4xl px-5 py-20 sm:px-8 sm:py-28">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2
            id="flight-log-heading"
            className="font-display text-2xl font-medium tracking-tight text-[#F0EEE9] sm:text-3xl"
          >
            Flight Log
          </h2>
          <p className="mt-1.5 text-sm italic text-[#9CA3AF]">
            The trajectory so far.
          </p>
        </div>

        {FLIGHT_LOG_USING_SAMPLE_DATA && (
          <p className="inline-flex w-fit items-center gap-2 rounded-full border border-[#D4A574]/35 bg-[#D4A574]/10 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.08em] text-[#E8C59B]">
            Sample data · replace in src/data/flightLog.ts
          </p>
        )}
      </div>

      {/* Type legend so color is never the only cue */}
      <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 border-y border-[#F0EEE9]/10 py-3">
        {(['education', 'work', 'project', 'achievement'] as WaypointType[]).map(
          (type) => {
            const meta = WAYPOINT_META[type];
            return (
              <span
                key={type}
                className="inline-flex items-center gap-2 text-xs text-[#B5BAC4]"
              >
                <WaypointGlyph type={type} color={meta.accentHex} />
                <span>{meta.label}</span>
              </span>
            );
          },
        )}
      </div>

      {/* Vertical timeline (ordered past -> present to match the helix direction) */}
      <ol className="relative mt-10 space-y-8 border-l border-[#F0EEE9]/16 pl-6 sm:pl-9">
        {entries.map((entry, idx) => {
          const meta = WAYPOINT_META[entry.type];
          const isCurrent = idx === entries.length - 1;
          return (
            <li key={entry.id} className="relative">
              <span
                aria-hidden="true"
                className="absolute -left-[31px] top-1.5 flex h-3.5 w-3.5 items-center justify-center rounded-full border bg-black sm:-left-[43px]"
                style={{
                  borderColor: meta.accentHex,
                  boxShadow: isCurrent ? `0 0 12px ${meta.accentHex}` : 'none',
                }}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: meta.accentHex }}
                />
              </span>

              <article className="border border-[#F0EEE9]/12 bg-[#07090F] p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2.5 text-xs">
                    <span className="font-mono tabular-nums text-[#9CA3AF]">
                      {entry.date}
                    </span>
                    <span
                      className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.06em]"
                      style={{
                        borderColor: `${meta.accentHex}55`,
                        color: meta.rimHex,
                        backgroundColor: `${meta.coreHex}45`,
                      }}
                    >
                      <WaypointGlyph type={entry.type} color={meta.accentHex} />
                      {meta.label}
                    </span>
                  </div>

                  {isCurrent && (
                    <span className="rounded-full border border-[#7DD3D8]/45 bg-[#7DD3D8]/12 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-[#9CE3E7]">
                      Current position
                    </span>
                  )}
                </div>

                <h3 className="mt-3 font-display text-lg font-medium text-[#F0EEE9] sm:text-xl">
                  {entry.title}
                </h3>
                <p className="mt-0.5 text-sm text-[#B5BAC4]">
                  {entry.organisation}
                </p>
                <p className="mt-3 max-w-[62ch] text-sm leading-relaxed text-[#9CA3AF]">
                  {entry.summary}
                </p>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-1.5">
                    {entry.skills.map((skill) => (
                      <span
                        key={skill}
                        className="rounded-full border border-[#F0EEE9]/12 bg-black/50 px-2.5 py-0.5 font-mono text-[10px] text-[#C4C9D4]"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>

                  {entry.link && (
                    <a
                      href={entry.link.href}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#7DD3D8] transition-colors hover:text-[#D4A574]"
                    >
                      {entry.link.label}
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </article>
            </li>
          );
        })}

        {/* Dashed future continuation */}
        <li className="relative pt-2">
          <span
            aria-hidden="true"
            className="absolute -left-[31px] top-4 flex h-3.5 w-3.5 items-center justify-center rounded-full border border-dashed border-[#7DD3D8]/70 bg-black sm:-left-[43px]"
          />
          <div className="flex flex-col items-start justify-between gap-4 border border-dashed border-[#7DD3D8]/32 bg-[#06090F]/80 p-5 sm:flex-row sm:items-center sm:p-6">
            <div>
              <p className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-[#7DD3D8]">
                <Compass className="h-3 w-3" aria-hidden="true" />
                Next destination
              </p>
              <p className="mt-1.5 text-sm text-[#B5BAC4]">
                Open to thoughtful roles, collaborations, and ambitious builds.
              </p>
            </div>
            <a
              href="#contact"
              className="shrink-0 rounded-md bg-[#F0EEE9] px-4 py-2 text-xs font-medium text-black transition-colors hover:bg-[#7DD3D8]"
            >
              Go to contact
            </a>
          </div>
        </li>
      </ol>
    </div>
  );
}
