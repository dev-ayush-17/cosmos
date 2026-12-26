export type PlanetVariant =
  | 'agentdesk'
  | 'chainsight'
  | 'talentmatch'
  | 'sonoscribe'
  | 'mechupp'
  | 'chronicle'
  | 'codeatlas'
  | 'helix'
  | 'webmorph';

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
  name: 'Ayush',
  role: 'Student builder exploring AI systems & interactive web',
  intro:
    'I am Ayush — a student still figuring things out by building, breaking, and fixing real projects in public. From multi-agent AI tools and Graph RAG experiments to full-stack web apps and GLSL shaders, everything here is what I picked up by shipping fast and sharpening the craft one bug at a time.',
  bio: 'I am not done learning — that is the fun part. Every project in this portfolio started as a question I wanted to answer by hand: how do agents know when to ask a human, how do graphs trace hidden risk, how do shaders bend light in the browser? I learn by writing the code, hitting the edge case, debugging it properly, and pushing the next version a little cleaner than the last.',
  location: 'Operating from Earth orbit · github.com/dev-ayush-17',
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
  {
    id: 'chronicle',
    index: '06',
    title: 'Chronicle',
    category: 'Immutable evidence lodging platform',
    pitch: 'Tamper-evident, timestamped records for journalists, activists, and whistleblowers.',
    mission:
      'Preserve sensitive evidence with cryptographic integrity and clear verification trails.',
    systems: [
      'Immutable timestamped lodging workflow for critical submissions',
      'Clean TypeScript web interface deployed on Vercel',
      'Structured record verification designed for high-trust reporting',
    ],
    stack: ['TypeScript', 'React', 'Vercel'],
    links: [
      { label: 'Live site', href: 'https://chronicle-web-ten.vercel.app', kind: 'live' },
      { label: 'Source', href: 'https://github.com/dev-ayush-17/Chronicle', kind: 'code' },
    ],
    variant: 'chronicle',
    planetDescription: 'Ice-blue pulsar beacon marking verified archival timestamps',
    accentHex: '#38BDF8',
    coreHex: '#183C54',
    rimHex: '#7DD3FC',
  },
  {
    id: 'codeatlas',
    index: '07',
    title: 'CodeAtlas',
    category: 'AI GitHub repository intelligence assistant',
    pitch: 'Clone any repository, index its codebase, and converse with it using RAG.',
    mission:
      'Turn unfamiliar, sprawling repositories into navigable knowledge you can query in plain language.',
    systems: [
      'Automated repository cloning and source code indexing pipeline',
      'Retrieval-Augmented Generation (RAG) for grounded codebase Q&A',
      'TypeScript interface built for rapid developer onboarding',
    ],
    stack: ['TypeScript', 'RAG', 'GitHub'],
    links: [
      { label: 'Source', href: 'https://github.com/dev-ayush-17/CodeAtlas', kind: 'code' },
    ],
    variant: 'codeatlas',
    planetDescription: 'Emerald cartographic star charting repository constellations',
    accentHex: '#34D399',
    coreHex: '#144434',
    rimHex: '#6EE7B7',
  },
  {
    id: 'helix',
    index: '08',
    title: 'Helix',
    category: 'Local-first AI engineering platform',
    pitch: 'Autonomous developer workflows and code understanding running locally.',
    mission:
      'Give engineers intelligent software development assistance without locking workflows to the cloud.',
    systems: [
      'Local-first AI engine for code comprehension and task execution',
      'Autonomous multi-step engineering workflow orchestration',
      'Python-powered modular tooling designed for privacy and control',
    ],
    stack: ['Python', 'Local AI', 'Autonomous Workflows'],
    links: [
      { label: 'Source', href: 'https://github.com/dev-ayush-17/Helix', kind: 'code' },
    ],
    variant: 'helix',
    planetDescription: 'Golden twin-helix binary star orbiting a quiet local core',
    accentHex: '#F59E0B',
    coreHex: '#593A0A',
    rimHex: '#FCD34D',
  },
  {
    id: 'webmorph',
    index: '09',
    title: 'WebMorph',
    category: 'Self-healing web scraper wrapper',
    pitch: 'Resilient niche-site scraping with one-line command execution.',
    mission:
      'Eliminate brittle selector maintenance by wrapping auto-healing scrapers behind a single CLI command.',
    systems: [
      'Auto-healing scraper layer built around resilient extraction patterns',
      'One-line command wrapper for fast repeatable execution',
      'Live web interface deployed on Vercel',
    ],
    stack: ['JavaScript', 'Web Scraping', 'Vercel'],
    links: [
      { label: 'Live site', href: 'https://web-morph-ruby.vercel.app', kind: 'live' },
      { label: 'Source', href: 'https://github.com/dev-ayush-17/WebMorph', kind: 'code' },
    ],
    variant: 'webmorph',
    planetDescription: 'Rose-magenta variable star adapting to shifting outer orbits',
    accentHex: '#FB7185',
    coreHex: '#5A1E2A',
    rimHex: '#FDA4AF',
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
  { label: 'GitHub', href: 'https://github.com/dev-ayush-17' },
  { label: 'LinkedIn', href: 'https://linkedin.com' },
];
