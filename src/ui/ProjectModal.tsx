import { useEffect, useRef } from 'react';
import { Code2, ExternalLink, X } from 'lucide-react';
import type { Project } from '../data/portfolio';

interface ProjectModalProps {
  project: Project | null;
  onClose: () => void;
}

export function ProjectModal({ project, onClose }: ProjectModalProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!project) return;
    closeButtonRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [project, onClose]);

  if (!project) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#03050d]/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="scan-report-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl border border-cyan-400/35 bg-[#0a1026] p-6 shadow-2xl shadow-cyan-950/50 sm:p-7"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-cyan-400/15 pb-4">
          <div>
            <p className="font-display text-xs tracking-[0.25em] text-amber-400 uppercase">
              Scan Report · {project.code}
            </p>
            <h3
              id="scan-report-title"
              className="mt-1 text-xl font-bold text-slate-50 sm:text-2xl"
            >
              {project.title}
            </h3>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close scan report"
            className="rounded-lg border border-cyan-400/25 p-2 text-slate-300 transition-colors hover:border-cyan-300 hover:text-cyan-200"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 space-y-4 text-sm leading-relaxed text-slate-300">
          <div>
            <h4 className="font-display text-xs tracking-widest text-cyan-300 uppercase">
              Problem
            </h4>
            <p className="mt-1">{project.problem}</p>
          </div>

          <div>
            <h4 className="font-display text-xs tracking-widest text-cyan-300 uppercase">
              Role
            </h4>
            <p className="mt-1 text-slate-200">{project.role}</p>
          </div>

          <div>
            <h4 className="font-display text-xs tracking-widest text-cyan-300 uppercase">
              Tech Used
            </h4>
            <ul className="mt-2 flex flex-wrap gap-2">
              {project.tech.map((item) => (
                <li
                  key={item}
                  className="rounded-full border border-cyan-400/25 bg-cyan-950/35 px-3 py-1 text-xs text-cyan-100"
                >
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-3 border-t border-cyan-400/15 pt-4">
          <a
            href={project.liveUrl}
            className="inline-flex items-center gap-2 rounded-lg bg-cyan-300 px-4 py-2 text-xs font-semibold tracking-wide text-[#050814] uppercase transition-colors hover:bg-amber-300"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            Live Demo
          </a>
          <a
            href={project.codeUrl}
            className="inline-flex items-center gap-2 rounded-lg border border-cyan-400/35 px-4 py-2 text-xs font-semibold tracking-wide text-cyan-200 uppercase transition-colors hover:border-amber-400/60 hover:text-amber-200"
          >
            <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
            Source Code
          </a>
        </div>
      </div>
    </div>
  );
}
