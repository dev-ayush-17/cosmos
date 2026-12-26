import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-lg border border-[#F0EEE9]/15 bg-[#08090D] p-6 sm:p-8"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-6 border-b border-[#F0EEE9]/10 pb-5">
          <div>
            <p className="text-xs text-[#9CA3AF]">
              Project report, {project.year}
            </p>
            <h3
              id="project-modal-title"
              className="mt-1.5 text-2xl font-medium tracking-tight text-[#F0EEE9]"
            >
              {project.title}
            </h3>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close project report"
            className="rounded-md border border-[#F0EEE9]/15 p-2 text-[#9CA3AF] transition-colors hover:border-[#F0EEE9]/40 hover:text-[#F0EEE9]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-6 space-y-5 text-sm leading-relaxed text-[#9CA3AF]">
          <div>
            <h4 className="font-medium text-[#F0EEE9]">Problem</h4>
            <p className="mt-1.5">{project.problem}</p>
          </div>

          <div>
            <h4 className="font-medium text-[#F0EEE9]">Role</h4>
            <p className="mt-1.5">{project.role}</p>
          </div>

          <div>
            <h4 className="font-medium text-[#F0EEE9]">Tools</h4>
            <p className="mt-1.5 text-[#F0EEE9]/85">
              {project.tech.join(', ')}
            </p>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-6 border-t border-[#F0EEE9]/10 pt-5 text-sm">
          <a
            href={project.liveUrl}
            className="border-b border-[#7DD3D8] pb-0.5 font-medium text-[#7DD3D8] transition-colors hover:border-[#D4A574] hover:text-[#D4A574]"
          >
            Open live site
          </a>
          <a
            href={project.codeUrl}
            className="border-b border-[#F0EEE9]/30 pb-0.5 text-[#F0EEE9]/85 transition-colors hover:border-[#F0EEE9] hover:text-[#F0EEE9]"
          >
            View source
          </a>
        </div>
      </div>
    </div>
  );
}
