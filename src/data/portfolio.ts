export interface Project {
  id: string;
  title: string;
  year: string;
  summary: string;
  problem: string;
  role: string;
  tech: string[];
  liveUrl: string;
  codeUrl: string;
  accent: 'aurora' | 'ochre';
}

export interface SkillGroup {
  name: string;
  skills: string[];
}

export const PROFILE = {
  name: 'Your Name',
  role: 'Creative developer and interactive 3D engineer',
  intro:
    'I design and build quiet, responsive interfaces and real-time WebGL experiences that stay fast on everyday devices.',
  bio: 'Replace this paragraph with a short note about how you work, what you care about building, and what you are exploring next. Alongside this text, the page will assemble a scroll-driven stardust portrait and your stylised signature.',
  location: 'Earth orbit, open to remote work',
  email: 'hello@example.com',
};

export const PROJECTS: Project[] = [
  {
    id: 'nebula-interface',
    title: 'Nebula Interface',
    year: '2026',
    summary: 'Spatial telemetry workspace designed for clarity under heavy data loads.',
    problem:
      'Operators needed to read dozens of live signals at once without competing alerts or visual fatigue.',
    role: 'Frontend architecture and shaders',
    tech: ['React', 'TypeScript', 'Tailwind CSS', 'Three.js'],
    liveUrl: '#',
    codeUrl: '#',
    accent: 'aurora',
  },
  {
    id: 'event-horizon',
    title: 'Event Horizon Study',
    year: '2026',
    summary: 'Real-time gravitational lensing experiment running smoothly in the browser.',
    problem:
      'Show how mass bends light interactively on both desktop and mobile GPUs without heavy assets.',
    role: 'Shader authoring and interaction design',
    tech: ['Three.js', 'GLSL', 'Vite', 'GSAP'],
    liveUrl: '#',
    codeUrl: '#',
    accent: 'ochre',
  },
  {
    id: 'orbital-relay',
    title: 'Orbital Relay',
    year: '2025',
    summary: 'Keyboard-first workspace and command launcher for deep-focus navigation.',
    problem:
      'Frequent users spent too much time clicking through nested menus to switch views and tasks.',
    role: 'Design and full-stack engineering',
    tech: ['React', 'TypeScript', 'Lenis', 'Node.js'],
    liveUrl: '#',
    codeUrl: '#',
    accent: 'aurora',
  },
  {
    id: 'stardust-engine',
    title: 'Stardust Engine',
    year: '2025',
    summary: 'GPU particle morphing system built for scroll-linked visual storytelling.',
    problem:
      'Keep tens of thousands of particles fluid across varied hardware while respecting reduced-motion settings.',
    role: 'Graphics programming',
    tech: ['WebGL', 'GLSL', 'React Three Fiber', 'Drei'],
    liveUrl: '#',
    codeUrl: '#',
    accent: 'ochre',
  },
];

export const SKILL_GROUPS: SkillGroup[] = [
  {
    name: 'Interface',
    skills: ['React', 'TypeScript', 'Tailwind CSS', 'Accessibility', 'Responsive layout'],
  },
  {
    name: 'Graphics and motion',
    skills: ['Three.js', 'React Three Fiber', 'Drei', 'GLSL shaders', 'GSAP', 'Lenis'],
  },
  {
    name: 'Delivery',
    skills: ['Vite', 'Git and GitHub', 'Vercel', 'Lighthouse', 'Node.js'],
  },
];

export const SOCIAL_LINKS = [
  { label: 'GitHub', href: 'https://github.com' },
  { label: 'LinkedIn', href: 'https://linkedin.com' },
];
