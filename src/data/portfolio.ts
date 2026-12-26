export type PlanetVariant =
  | 'agentdesk'
  | 'chainsight'
  | 'talentmatch'
  | 'sonoscribe'
  | 'mechupp';

export interface ProjectLink {
  label: string;
  href: string;
  kind: 'live' | 'code' | 'case-study' | 'demo';
}

export interface ProjectMedia {
  src: string;
  alt: string;
  kind: 'image' | 'video';
  poster?: string;
}

export interface Project {
  id: string;
  index: string;
  title: string;
  category: string;
  pitch: string;
  mission: string;
  systems: string[];
  flightData?: string;
  stack?: string[];
  status?: string;
  role?: string;
  links?: ProjectLink[];
  media?: ProjectMedia;
  variant: PlanetVariant;
  planetDescription: string;
  accentHex: string;
  coreHex: string;
  rimHex: string;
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

/**
 * Source of truth: docs/PROJECTS.md.
 * Strict honesty rule: omit any field marked TODO rather than inventing values.
 * Filling optional fields (status, role, flightData, stack, links, media) here
 * automatically enables their corresponding scan report sections.
 */
export const PROJECTS: Project[] = [
  {
    id: 'agentdesk',
    index: '01',
    title: 'AgentDesk',
    category: 'Multi-agent customer support copilot',
    pitch: 'Four AI agents that answer support queries and know when to call a human.',
    mission:
      'Answer queries from a knowledge base without guessing when confidence is low.',
    systems: [
      'LangGraph workflow with router, retriever, responder and escalation agents',
      'RAG answers, with low-confidence cases sent to a human queue',
      'FastAPI REST endpoints and a React dashboard to inspect agent decisions',
      'Containerised with Docker for Render',
    ],
    flightData:
      '100+ documents embedded with pgvector; chunk size and confidence threshold tuned on 50 labelled queries',
    stack: ['Python', 'LangGraph', 'FastAPI', 'PostgreSQL', 'pgvector', 'React', 'Docker'],
    variant: 'agentdesk',
    planetDescription: 'Ice cyan world with four orbiting moons, one per agent',
    accentHex: '#7DD3D8',
    coreHex: '#275963',
    rimHex: '#9CE3E7',
  },
  {
    id: 'chainsight',
    index: '02',
    title: 'ChainSight',
    category: 'Graph RAG supply chain risk copilot',
    pitch: "Traces how one supplier's disruption can ripple across tiers.",
    mission: 'Reveal risk hidden in indirect supplier dependencies.',
    systems: [
      'Neo4j knowledge graph of suppliers, components and dependencies',
      'Cypher traversals across multiple supplier tiers',
      'Graph results combined with vector retrieval, then passed to an LLM for a grounded impact assessment',
    ],
    stack: ['Python', 'Neo4j', 'Cypher', 'Graph RAG', 'vector retrieval'],
    variant: 'chainsight',
    planetDescription: 'Warm amber world wrapped in a network of connected nodes',
    accentHex: '#D4A574',
    coreHex: '#5E3D22',
    rimHex: '#E8C59B',
  },
  {
    id: 'talentmatch',
    index: '03',
    title: 'TalentMatch',
    category: 'AI resume and job matching platform',
    pitch: 'Ranks candidates and shows why, skill by skill.',
    mission: 'Make resume matching explainable instead of a black-box score.',
    systems: [
      'Skill extraction, embeddings and ranking with matched and missing skills',
      'Indexed PostgreSQL schema and 9 JWT-secured FastAPI endpoints',
      'Next.js interface for posting jobs, ranking candidates and uploading resumes',
    ],
    flightData: 'Tested on 50 sample resumes and 15 job descriptions, with responses under 200 ms',
    stack: ['Python', 'FastAPI', 'PostgreSQL', 'Next.js', 'JWT'],
    variant: 'talentmatch',
    planetDescription: 'Violet world encircled by twin inclined rings',
    accentHex: '#9E8EC9',
    coreHex: '#3B3159',
    rimHex: '#C1B5E3',
  },
  {
    id: 'sonoscribe',
    index: '04',
    title: 'SonoScribe',
    category: 'AI meeting assistant, open source',
    pitch: 'Meeting notes that never leave your machine.',
    mission: 'Transcribe and summarise meetings privately, without paid cloud APIs.',
    systems: [
      'Audio capture',
      'Whisper transcription',
      'Summaries from a local LLM through Ollama',
    ],
    flightData: 'Runs fully on-device; no paid cloud API needed',
    stack: ['Python', 'Whisper', 'Ollama', 'local LLM'],
    variant: 'sonoscribe',
    planetDescription: 'Teal world framed by pulsing acoustic wave rings',
    accentHex: '#4FB3B0',
    coreHex: '#1B4B4B',
    rimHex: '#84D4D0',
  },
  {
    id: 'mechupp',
    index: '05',
    title: 'MechUpp',
    category: 'City-specific service marketplace, full-stack web',
    pitch: 'Find and request local services within one city.',
    mission: 'Connect users with local service providers.',
    systems: [
      'Service discovery and category filtering',
      'Booking request workflow',
      'Provider profile management with a relational database',
    ],
    flightData: 'A focused, limited-feature version built for a single-city model',
    variant: 'mechupp',
    planetDescription: 'Rust orange world accompanied by small orbiting satellites',
    accentHex: '#C46B48',
    coreHex: '#4D2618',
    rimHex: '#E09776',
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
