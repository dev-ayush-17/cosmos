export type OrbitLayerId =
  | 'languages'
  | 'frontend'
  | 'backend'
  | 'data'
  | 'intelligence'
  | 'infra';

export interface StackSkill {
  id: string;
  name: string;
  kind: string;
  detail: string;
  projectIds: string[];
  /** Organic scatter offset percentages for desktop constellation layout */
  scatter: { x: number; y: number; rotate: number };
  confirmed?: boolean;
}

export interface OrbitLayer {
  id: OrbitLayerId;
  order: string;
  name: string;
  romanNumeral: string;
  stageLabel: string;
  summary: string;
  accentHex: string;
  /** Subtle planetary appearance descriptor for accessibility */
  bodyDescription: string;
  /** Orbital parameters in scene units (Keplerian-inspired ellipse) */
  orbit: {
    semiMajor: number;
    eccentricity: number;
    inclinationDeg: number;
    ascendingNodeDeg: number;
    /** Angular speed multiplier; inner orbits revolve faster */
    speed: number;
    initialAngle: number;
    planetRadius: number;
    hasRing?: boolean;
    moonCount?: number;
  };
  /** Procedural surface palette used by the planet canvas texture generator */
  palette: {
    base: string;
    mid: string;
    high: string;
    atmosphere: string;
    style: 'silicate' | 'cloud' | 'crystalline' | 'banded' | 'iron';
  };
  skills: StackSkill[];
}

export const ORBIT_LAYERS: OrbitLayer[] = [
  {
    id: 'languages',
    order: '01',
    romanNumeral: 'I',
    name: 'Languages',
    stageLabel: '01 / Languages',
    summary:
      'Core languages powering typed web systems, AI orchestration, high-speed backends, and smart contracts.',
    accentHex: '#38BDF8',
    bodyDescription: 'Bright blue silicate world in the innermost orbit',
    orbit: {
      semiMajor: 1.75,
      eccentricity: 0.05,
      inclinationDeg: 5.2,
      ascendingNodeDeg: 18,
      speed: 0.36,
      initialAngle: 0.65,
      planetRadius: 0.16,
      moonCount: 1,
    },
    palette: {
      base: '#123044',
      mid: '#226C9C',
      high: '#7DD3FC',
      atmosphere: '#38BDF8',
      style: 'silicate',
    },
    skills: [
      { id: 'typescript', name: 'TypeScript', kind: 'Language', detail: 'Primary language across React, Next.js, and full-stack web apps.', projectIds: ['chronicle', 'codeatlas'], scatter: { x: -24, y: -12, rotate: -1.3 } },
      { id: 'javascript', name: 'JavaScript', kind: 'Language', detail: 'Modern ES modules, browser tooling, and automation scripts.', projectIds: ['webmorph'], scatter: { x: 2, y: -18, rotate: 0.8 } },
      { id: 'python', name: 'Python', kind: 'Language', detail: 'Core language for AI agents, Graph RAG, FastAPI, and local LLMs.', projectIds: ['agentdesk', 'chainsight', 'talentmatch', 'sonoscribe', 'helix'], scatter: { x: 24, y: -8, rotate: 1.4 } },
      { id: 'java', name: 'Java', kind: 'Language', detail: 'Object-oriented systems and event management platforms.', projectIds: [], scatter: { x: -18, y: 14, rotate: -1.1 } },
      { id: 'cpp', name: 'C++', kind: 'Language', detail: 'Performance-critical algorithms and systems fundamentals.', projectIds: [], scatter: { x: 6, y: 16, rotate: 0.9 } },
      { id: 'solidity', name: 'Solidity', kind: 'Smart Contracts', detail: 'Decentralized contract logic for Web3 dApps on Ethereum.', projectIds: [], scatter: { x: 26, y: 12, rotate: 1.2 } },
    ],
  },
  {
    id: 'frontend',
    order: '02',
    romanNumeral: 'II',
    name: 'Frontend & UI',
    stageLabel: '02 / Frontend & UI',
    summary:
      'Responsive interfaces, crisp motion choreography, and automated end-to-end verification.',
    accentHex: '#4FB3B0',
    bodyDescription: 'Oceanic teal world with luminous equatorial bands',
    orbit: {
      semiMajor: 2.5,
      eccentricity: 0.045,
      inclinationDeg: -3.2,
      ascendingNodeDeg: 95,
      speed: 0.28,
      initialAngle: 2.1,
      planetRadius: 0.19,
      moonCount: 1,
    },
    palette: {
      base: '#16353A',
      mid: '#2E7275',
      high: '#7DC8C5',
      atmosphere: '#4FB3B0',
      style: 'silicate',
    },
    skills: [
      { id: 'react-19', name: 'React 19', kind: 'UI Library', detail: 'Interactive dashboards, 3D R3F canvases, and state-driven UIs.', projectIds: ['agentdesk', 'chronicle'], scatter: { x: -24, y: -10, rotate: -1.2 } },
      { id: 'nextjs-16', name: 'Next.js 16', kind: 'Framework', detail: 'Full-stack React routing, server actions, and production deploys.', projectIds: ['talentmatch'], scatter: { x: 4, y: -16, rotate: 1.0 } },
      { id: 'tailwind', name: 'Tailwind CSS', kind: 'Styling', detail: 'Utility-first design systems and responsive dark interfaces.', projectIds: ['chronicle'], scatter: { x: 26, y: -6, rotate: 1.3 } },
      { id: 'vite', name: 'Vite', kind: 'Build Tool', detail: 'Fast HMR and optimized bundling for React and WebGL apps.', projectIds: [], scatter: { x: -20, y: 14, rotate: -1.0 } },
      { id: 'framer-motion', name: 'Framer Motion', kind: 'Motion', detail: 'Fluid micro-interactions, layout transitions, and gesture physics.', projectIds: [], scatter: { x: 4, y: 16, rotate: 0.8 } },
      { id: 'playwright', name: 'Playwright', kind: 'Testing', detail: 'Automated end-to-end browser verification across viewports.', projectIds: [], scatter: { x: 24, y: 14, rotate: 1.1 } },
    ],
  },
  {
    id: 'backend',
    order: '03',
    romanNumeral: 'III',
    name: 'Backend & Real-Time',
    stageLabel: '03 / Backend & Real-Time',
    summary:
      'High-throughput APIs, real-time sockets, monorepo tooling, and typed service boundaries.',
    accentHex: '#D4A574',
    bodyDescription: 'Warm ochre atmospheric world with sweeping cloud bands',
    orbit: {
      semiMajor: 3.3,
      eccentricity: 0.045,
      inclinationDeg: 3.8,
      ascendingNodeDeg: 172,
      speed: 0.21,
      initialAngle: 3.9,
      planetRadius: 0.22,
      moonCount: 1,
    },
    palette: {
      base: '#4C301A',
      mid: '#9C6C3E',
      high: '#E8C59B',
      atmosphere: '#D4A574',
      style: 'cloud',
    },
    skills: [
      { id: 'nodejs', name: 'Node.js', kind: 'Runtime', detail: 'Server runtime for APIs, build scripts, and telemetry pipelines.', projectIds: ['webmorph'], scatter: { x: -24, y: -12, rotate: -1.3 } },
      { id: 'express', name: 'Express', kind: 'Framework', detail: 'Minimal REST middleware and service routing.', projectIds: ['mechupp'], scatter: { x: -2, y: -16, rotate: 0.7 } },
      { id: 'django', name: 'Django', kind: 'Framework', detail: 'Batteries-included Python web backend and admin tooling.', projectIds: [], scatter: { x: 22, y: -10, rotate: 1.2 } },
      { id: 'fastapi', name: 'FastAPI', kind: 'Framework', detail: 'Low-latency typed Python APIs backing AI agents and matching.', projectIds: ['agentdesk', 'talentmatch'], scatter: { x: -22, y: 12, rotate: -1.0 } },
      { id: 'socketio', name: 'Socket.IO', kind: 'Real-Time', detail: 'Bidirectional event streams for live collaborative apps.', projectIds: [], scatter: { x: 0, y: 16, rotate: 0.9 } },
      { id: 'turborepo', name: 'Turborepo', kind: 'Monorepo', detail: 'Cached builds and workspace orchestration across packages.', projectIds: [], scatter: { x: 20, y: 12, rotate: 1.1 } },
      { id: 'pnpm', name: 'pnpm', kind: 'Package Manager', detail: 'Fast, disk-efficient dependency management.', projectIds: [], scatter: { x: 28, y: 2, rotate: -0.6 } },
    ],
  },
  {
    id: 'data',
    order: '04',
    romanNumeral: 'IV',
    name: 'Data & Storage',
    stageLabel: '04 / Data & Storage',
    summary:
      'Relational databases, in-memory caches, modern ORMs, and multi-tier knowledge graphs.',
    accentHex: '#9E8EC9',
    bodyDescription: 'Deep violet crystalline world with polar haze',
    orbit: {
      semiMajor: 4.15,
      eccentricity: 0.05,
      inclinationDeg: -4.1,
      ascendingNodeDeg: 238,
      speed: 0.16,
      initialAngle: 5.2,
      planetRadius: 0.25,
      moonCount: 2,
    },
    palette: {
      base: '#241B3E',
      mid: '#5B4B8A',
      high: '#B8A9E0',
      atmosphere: '#9E8EC9',
      style: 'crystalline',
    },
    skills: [
      { id: 'postgresql', name: 'PostgreSQL', kind: 'SQL Database', detail: 'Indexed relational storage with pgvector for RAG embeddings.', projectIds: ['agentdesk', 'talentmatch'], scatter: { x: -26, y: -14, rotate: -1.3 } },
      { id: 'mongodb', name: 'MongoDB', kind: 'NoSQL', detail: 'Document storage for flexible full-stack schemas.', projectIds: [], scatter: { x: -6, y: -18, rotate: 0.8 } },
      { id: 'redis', name: 'Redis', kind: 'Cache / Store', detail: 'In-memory caching, queues, and session state.', projectIds: [], scatter: { x: 14, y: -14, rotate: 1.1 } },
      { id: 'prisma', name: 'Prisma', kind: 'ORM', detail: 'Type-safe schema migrations and query generation.', projectIds: [], scatter: { x: 28, y: -4, rotate: 1.2 } },
      { id: 'drizzle', name: 'Drizzle ORM', kind: 'ORM', detail: 'Lightweight SQL-first TypeScript ORM.', projectIds: [], scatter: { x: -26, y: 6, rotate: -0.9 } },
      { id: 'supabase', name: 'Supabase', kind: 'BaaS', detail: 'Managed Postgres, auth, and storage.', projectIds: [], scatter: { x: -8, y: 12, rotate: 0.7 } },
      { id: 'firebase', name: 'Firebase', kind: 'BaaS', detail: 'Realtime database and hosted auth workflows.', projectIds: [], scatter: { x: 10, y: 16, rotate: -0.8 } },
      { id: 'mysql', name: 'MySQL', kind: 'SQL Database', detail: 'Structured relational persistence for web services.', projectIds: ['mechupp'], scatter: { x: 26, y: 12, rotate: 1.0 } },
      { id: 'neo4j', name: 'Neo4j', kind: 'Graph Database', detail: 'Multi-tier supply chain and dependency knowledge graphs.', projectIds: ['chainsight'], scatter: { x: -16, y: 20, rotate: -1.1 } },
      { id: 'cypher', name: 'Cypher', kind: 'Query Language', detail: 'Multi-hop graph traversals paired with vector retrieval.', projectIds: ['chainsight'], scatter: { x: 4, y: 2, rotate: 0.6 } },
    ],
  },
  {
    id: 'intelligence',
    order: '05',
    romanNumeral: 'V',
    name: 'AI, Agents & Web3',
    stageLabel: '05 / AI, Agents & Web3',
    summary:
      'Multi-agent orchestration, hybrid Graph RAG retrieval, local LLMs, and Ethereum decentralized apps.',
    accentHex: '#7DD3D8',
    bodyDescription: 'Ice cyan ringed gas giant with luminous bands',
    orbit: {
      semiMajor: 5.05,
      eccentricity: 0.04,
      inclinationDeg: 2.6,
      ascendingNodeDeg: 312,
      speed: 0.115,
      initialAngle: 0.25,
      planetRadius: 0.31,
      hasRing: true,
      moonCount: 2,
    },
    palette: {
      base: '#1B434E',
      mid: '#3F8E9B',
      high: '#B8EFF2',
      atmosphere: '#7DD3D8',
      style: 'banded',
    },
    skills: [
      { id: 'claude-mcp', name: 'Claude / MCP', kind: 'AI & Protocol', detail: 'Model Context Protocol tool integrations and agent workflows.', projectIds: ['helix'], scatter: { x: -26, y: -12, rotate: -1.4 } },
      { id: 'openai', name: 'OpenAI', kind: 'LLM API', detail: 'Structured generation, embeddings, and reasoning pipelines.', projectIds: ['agentdesk', 'talentmatch'], scatter: { x: -4, y: -18, rotate: 0.9 } },
      { id: 'gemini', name: 'Gemini', kind: 'Multimodal AI', detail: 'Long-context reasoning and multimodal developer tools.', projectIds: [], scatter: { x: 18, y: -12, rotate: 1.2 } },
      { id: 'langchain', name: 'LangChain', kind: 'Framework', detail: 'Composable chains, retrievers, and LLM tool wrappers.', projectIds: ['agentdesk', 'codeatlas'], scatter: { x: -22, y: 12, rotate: -1.1 } },
      { id: 'langgraph', name: 'LangGraph', kind: 'Agent Orchestration', detail: 'Stateful router, retriever, responder, and escalation graphs.', projectIds: ['agentdesk'], scatter: { x: -2, y: 16, rotate: 0.8 } },
      { id: 'graph-rag', name: 'Graph RAG', kind: 'Hybrid Retrieval', detail: 'Fuses Neo4j traversals with vector search for grounded impact analysis.', projectIds: ['chainsight'], scatter: { x: 20, y: 10, rotate: 1.4 } },
      { id: 'ollama', name: 'Ollama', kind: 'Local Runtime', detail: 'Private on-device LLM inference for zero-cloud meeting summaries.', projectIds: ['sonoscribe', 'helix'], scatter: { x: -10, y: 0, rotate: -0.7 } },
      { id: 'ethereum', name: 'Ethereum', kind: 'Web3', detail: 'Smart contract networks and decentralized application state.', projectIds: [], scatter: { x: 14, y: 0, rotate: 1.0 } },
    ],
  },
  {
    id: 'infra',
    order: '06',
    romanNumeral: 'VI',
    name: 'Cloud & Infra',
    stageLabel: '06 / Cloud & Infra',
    summary:
      'Containerized packaging, CI/CD automation, Linux environments, and global edge deployments.',
    accentHex: '#C46B48',
    bodyDescription: 'Rust-ochre rocky outer world patrolling the rim',
    orbit: {
      semiMajor: 5.95,
      eccentricity: 0.055,
      inclinationDeg: -2.9,
      ascendingNodeDeg: 58,
      speed: 0.085,
      initialAngle: 3.3,
      planetRadius: 0.21,
      moonCount: 1,
    },
    palette: {
      base: '#3D1E12',
      mid: '#8A4329',
      high: '#E09776',
      atmosphere: '#C46B48',
      style: 'iron',
    },
    skills: [
      { id: 'docker', name: 'Docker', kind: 'Containers', detail: 'Reproducible multi-service container builds for production.', projectIds: ['agentdesk'], scatter: { x: -24, y: -10, rotate: -1.2 } },
      { id: 'linux', name: 'Linux', kind: 'OS', detail: 'Daily dev environment, shell automation, and server ops.', projectIds: [], scatter: { x: 0, y: -16, rotate: 0.8 } },
      { id: 'git', name: 'Git', kind: 'Version Control', detail: 'Branch workflows, clean commits, and release management.', projectIds: [], scatter: { x: 24, y: -8, rotate: 1.2 } },
      { id: 'actions', name: 'Actions', kind: 'CI/CD', detail: 'Scheduled workflows, automated deploys, and build checks.', projectIds: [], scatter: { x: -18, y: 14, rotate: -1.0 } },
      { id: 'vercel', name: 'Vercel', kind: 'Hosting', detail: 'Production edge deployments and live preview builds.', projectIds: ['chronicle', 'webmorph'], scatter: { x: 6, y: 16, rotate: 0.9 } },
      { id: 'railway', name: 'Railway', kind: 'Hosting', detail: 'Managed backend containers and database services.', projectIds: [], scatter: { x: 26, y: 12, rotate: 1.1 } },
    ],
  },
];

export function getVisibleSkills(layer: OrbitLayer): StackSkill[] {
  return layer.skills.filter((skill) => skill.confirmed !== false);
}
