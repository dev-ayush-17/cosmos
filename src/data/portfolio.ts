export interface Project {
  id: string;
  code: string;
  title: string;
  summary: string;
  problem: string;
  role: string;
  tech: string[];
  liveUrl: string;
  codeUrl: string;
  sectorColor: 'cyan' | 'amber';
}

export interface SkillGroup {
  name: string;
  skills: string[];
}

export const PILOT_PROFILE = {
  callsign: 'COMMANDER',
  name: 'Your Name',
  tagline: 'Creative Developer & Interactive 3D Engineer',
  bio: 'Placeholder pilot log: Replace this with your short story once your final content is ready. This section will pair with the scroll-driven stardust face particle cloud and stylised signature SVG.',
  location: 'Sector 01 · Earth Orbit',
};

export const PROJECTS: Project[] = [
  {
    id: 'nebula-ui',
    code: 'PRJ-01',
    title: 'Nebula HUD System',
    summary: 'Modular telemetry interface for real-time spatial data.',
    problem: 'Operators needed low-latency visual status across dozens of live sensors without visual clutter.',
    role: 'Lead Frontend & Shader Engineer',
    tech: ['React', 'TypeScript', 'Tailwind CSS', 'Three.js'],
    liveUrl: '#',
    codeUrl: '#',
    sectorColor: 'cyan',
  },
  {
    id: 'event-horizon',
    code: 'PRJ-02',
    title: 'Event Horizon Sim',
    summary: 'Interactive gravitational lensing shader experiment.',
    problem: 'Make orbital mechanics and light-bending intuition accessible directly in the browser at 60 FPS.',
    role: 'Creative Technologist',
    tech: ['Three.js', 'GLSL', 'Vite', 'GSAP'],
    liveUrl: '#',
    codeUrl: '#',
    sectorColor: 'amber',
  },
  {
    id: 'orbital-relay',
    code: 'PRJ-03',
    title: 'Orbital Relay',
    summary: 'Minimal command palette and keyboard-first workspace.',
    problem: 'Power users wanted instant section jumps and zero-mouse navigation across complex views.',
    role: 'Full-Stack Developer',
    tech: ['React', 'TypeScript', 'Lenis', 'Node.js'],
    liveUrl: '#',
    codeUrl: '#',
    sectorColor: 'cyan',
  },
  {
    id: 'stardust-engine',
    code: 'PRJ-04',
    title: 'Stardust Engine',
    summary: 'GPU particle morphing pipeline for scroll storytelling.',
    problem: 'Morph tens of thousands of particles smoothly on both desktop and mobile GPUs.',
    role: 'Graphics Programmer',
    tech: ['WebGL', 'GLSL', 'React Three Fiber', 'Drei'],
    liveUrl: '#',
    codeUrl: '#',
    sectorColor: 'amber',
  },
];

export const SKILL_GROUPS: SkillGroup[] = [
  {
    name: 'Navigation & UI',
    skills: ['React', 'TypeScript', 'Tailwind CSS', 'Accessibility', 'Responsive Design'],
  },
  {
    name: 'Propulsion & 3D',
    skills: ['Three.js', 'React Three Fiber', 'Drei', 'GLSL Shaders', 'GSAP', 'Lenis'],
  },
  {
    name: 'Telemetry & Ops',
    skills: ['Vite', 'Git & GitHub', 'Vercel', 'Lighthouse', 'Node.js'],
  },
];

export const CONTACT_LINKS = {
  email: 'mailto:hello@example.com',
  github: 'https://github.com',
  linkedin: 'https://linkedin.com',
};
