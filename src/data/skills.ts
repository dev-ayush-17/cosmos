export type OrbitLayerId =
  | 'interface'
  | 'backend'
  | 'data'
  | 'intelligence'
  | 'deployment';

export interface StackSkill {
  id: string;
  name: string;
  kind: string;
  detail: string;
  projectIds: string[];
  /** Organic scatter offset percentages for desktop constellation layout */
  scatter: { x: number; y: number; rotate: number };
  /** Per docs/SKILLS.md: Render is held back until deployment is confirmed */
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

/**
 * Source of truth: docs/SKILLS.md.
 * Ordered in the natural engineering lifecycle of a full-stack AI application:
 *   01 Interface    -> what the user interacts with (client surface)
 *   02 Backend      -> APIs, business logic, and authentication
 *   03 Data         -> relational, vector, and graph persistence
 *   04 Intelligence -> retrieval, multi-agent orchestration, and local models
 *   05 Deployment   -> packaging and running the system in production
 *
 * Strict honesty rules:
 * - No extra skills beyond docs/SKILLS.md.
 * - No percentage bars or self-rated skill levels.
 * - Render is marked confirmed: false until deployment is confirmed.
 */
export const ORBIT_LAYERS: OrbitLayer[] = [
  {
    id: 'interface',
    order: '01',
    romanNumeral: 'I',
    name: 'Interface',
    stageLabel: 'Client Layer',
    summary:
      'Where every request begins: calm, inspectable interfaces for multi-agent workflows, candidate ranking, and document review.',
    accentHex: '#4FB3B0',
    bodyDescription: 'Ice-slate oceanic terrestrial planet',
    orbit: {
      semiMajor: 1.95,
      eccentricity: 0.055,
      inclinationDeg: 5.5,
      ascendingNodeDeg: 22,
      speed: 0.34,
      initialAngle: 0.85,
      planetRadius: 0.17,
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
      {
        id: 'react',
        name: 'React',
        kind: 'UI Library',
        detail:
          'Used to build interactive inspection dashboards for tracing agent routing decisions, retrieved sources, and escalation queues.',
        projectIds: ['agentdesk'],
        scatter: { x: -16, y: 12, rotate: -1.4 },
      },
      {
        id: 'nextjs',
        name: 'Next.js',
        kind: 'Framework',
        detail:
          'Powers the structured web application for posting roles, uploading resumes, and presenting ranked candidate breakdowns.',
        projectIds: ['talentmatch'],
        scatter: { x: 16, y: -10, rotate: 1.2 },
      },
    ],
  },
  {
    id: 'backend',
    order: '02',
    romanNumeral: 'II',
    name: 'Backend',
    stageLabel: 'Application Layer',
    summary:
      'Typed service APIs, authentication boundaries, and orchestration glue connecting user interfaces to databases and AI pipelines.',
    accentHex: '#D4A574',
    bodyDescription: 'Warm amber atmospheric world with swirling cloud bands',
    orbit: {
      semiMajor: 2.75,
      eccentricity: 0.045,
      inclinationDeg: -3.4,
      ascendingNodeDeg: 118,
      speed: 0.24,
      initialAngle: 2.65,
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
      {
        id: 'python',
        name: 'Python',
        kind: 'Language',
        detail:
          'Primary backend and AI engineering language across multi-agent workflows, graph traversal services, matching engines, and local transcription.',
        projectIds: ['agentdesk', 'chainsight', 'talentmatch', 'sonoscribe'],
        scatter: { x: -22, y: 8, rotate: -1.6 },
      },
      {
        id: 'fastapi',
        name: 'FastAPI',
        kind: 'Framework',
        detail:
          'Serves low-latency async API endpoints with typed request/response schemas for support orchestration and candidate matching.',
        projectIds: ['agentdesk', 'talentmatch'],
        scatter: { x: 8, y: -14, rotate: 1.1 },
      },
      {
        id: 'rest-apis',
        name: 'REST APIs',
        kind: 'Architecture',
        detail:
          'Clean resource-oriented contracts linking client dashboards to backend workflows, search indices, and auth-protected actions.',
        projectIds: ['agentdesk', 'talentmatch'],
        scatter: { x: -6, y: 18, rotate: -0.9 },
      },
      {
        id: 'jwt',
        name: 'JWT',
        kind: 'Authentication',
        detail:
          'Stateless token-based authorization protecting 9 FastAPI endpoints across candidate ranking, job creation, and uploads.',
        projectIds: ['talentmatch'],
        scatter: { x: 24, y: 6, rotate: 1.5 },
      },
    ],
  },
  {
    id: 'data',
    order: '03',
    romanNumeral: 'III',
    name: 'Data',
    stageLabel: 'Persistence Layer',
    summary:
      'Relational schemas, in-database vector indices, and multi-tier knowledge graphs built for explainable retrieval.',
    accentHex: '#9E8EC9',
    bodyDescription: 'Deep violet crystalline world with subtle polar haze',
    orbit: {
      semiMajor: 3.65,
      eccentricity: 0.05,
      inclinationDeg: 4.2,
      ascendingNodeDeg: 215,
      speed: 0.17,
      initialAngle: 4.55,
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
      {
        id: 'postgresql',
        name: 'PostgreSQL',
        kind: 'Database',
        detail:
          'Indexed relational storage backing structured support tickets, knowledge base metadata, job postings, and candidate records.',
        projectIds: ['agentdesk', 'talentmatch'],
        scatter: { x: -20, y: -12, rotate: -1.3 },
      },
      {
        id: 'pgvector',
        name: 'pgvector',
        kind: 'Vector Extension',
        detail:
          'Co-locates dense document embeddings inside PostgreSQL for grounded similarity search across 100+ indexed support documents.',
        projectIds: ['agentdesk'],
        scatter: { x: 14, y: 14, rotate: 1.4 },
      },
      {
        id: 'neo4j',
        name: 'Neo4j',
        kind: 'Graph Database',
        detail:
          'Models suppliers, components, and multi-tier dependencies to surface indirect ripple risks in supply chains.',
        projectIds: ['chainsight'],
        scatter: { x: -4, y: 16, rotate: -0.8 },
      },
      {
        id: 'cypher',
        name: 'Cypher',
        kind: 'Query Language',
        detail:
          'Expresses multi-hop graph traversals across supplier tiers before merging structural context with vector retrieval.',
        projectIds: ['chainsight'],
        scatter: { x: 22, y: -8, rotate: 1.1 },
      },
    ],
  },
  {
    id: 'intelligence',
    order: '04',
    romanNumeral: 'IV',
    name: 'Intelligence',
    stageLabel: 'AI & Retrieval Layer',
    summary:
      'Grounded reasoning, multi-agent routing, semantic retrieval, and fully local speech-to-summary pipelines.',
    accentHex: '#7DD3D8',
    bodyDescription: 'Ice cyan ringed gas giant with faint equatorial bands',
    orbit: {
      semiMajor: 4.85,
      eccentricity: 0.04,
      inclinationDeg: -2.6,
      ascendingNodeDeg: 310,
      speed: 0.12,
      initialAngle: 0.35,
      planetRadius: 0.32,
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
      {
        id: 'langgraph',
        name: 'LangGraph',
        kind: 'Agent Orchestration',
        detail:
          'Coordinates router, retriever, responder, and escalation agents with explicit state transitions and confidence gating.',
        projectIds: ['agentdesk'],
        scatter: { x: -24, y: 6, rotate: -1.6 },
      },
      {
        id: 'rag',
        name: 'RAG',
        kind: 'Retrieval Pattern',
        detail:
          'Grounds support answers in retrieved knowledge base chunks and routes low-confidence queries to a human queue.',
        projectIds: ['agentdesk'],
        scatter: { x: 2, y: -14, rotate: 0.9 },
      },
      {
        id: 'graph-rag',
        name: 'Graph RAG',
        kind: 'Hybrid Retrieval',
        detail:
          'Combines Neo4j multi-tier dependency traversals with vector search so LLM impact assessments stay traceable.',
        projectIds: ['chainsight'],
        scatter: { x: 22, y: -6, rotate: 1.5 },
      },
      {
        id: 'embeddings-vector-retrieval',
        name: 'Embeddings and vector retrieval',
        kind: 'Semantic Search',
        detail:
          'Chunked embeddings tuned for relevance across support documents, supplier impact records, and resume-to-role matching.',
        projectIds: ['agentdesk', 'chainsight', 'talentmatch'],
        scatter: { x: -12, y: 16, rotate: -1.0 },
      },
      {
        id: 'whisper',
        name: 'Whisper',
        kind: 'Speech Recognition',
        detail:
          'Local audio transcription converting meeting recordings into structured text without sending audio to cloud APIs.',
        projectIds: ['sonoscribe'],
        scatter: { x: 16, y: 14, rotate: 1.2 },
      },
      {
        id: 'ollama-local-llms',
        name: 'Ollama and local LLMs',
        kind: 'Local Runtime',
        detail:
          'Runs on-device language models to summarize transcripts privately with zero paid external API dependency.',
        projectIds: ['sonoscribe'],
        scatter: { x: -2, y: -2, rotate: -0.7 },
      },
    ],
  },
  {
    id: 'deployment',
    order: '05',
    romanNumeral: 'V',
    name: 'Deployment',
    stageLabel: 'Runtime Layer',
    summary:
      'Reproducible container packaging so the entire stack moves reliably from local development into hosted environments.',
    accentHex: '#C46B48',
    bodyDescription: 'Rust-ochre rocky outer planet with dusty terminator',
    orbit: {
      semiMajor: 5.85,
      eccentricity: 0.06,
      inclinationDeg: 3.1,
      ascendingNodeDeg: 68,
      speed: 0.085,
      initialAngle: 3.45,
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
      {
        id: 'docker',
        name: 'Docker',
        kind: 'Containerization',
        detail:
          'Packages API, dependencies, and runtime configuration into repeatable containers prepared for cloud deployment.',
        projectIds: ['agentdesk'],
        scatter: { x: -8, y: 4, rotate: -1.1 },
      },
      {
        id: 'render',
        name: 'Render',
        kind: 'Hosting Platform',
        detail:
          'Configured as the deployment target for AgentDesk containers (pending live deployment confirmation).',
        projectIds: ['agentdesk'],
        scatter: { x: 14, y: -8, rotate: 1.0 },
        confirmed: false,
      },
    ],
  },
];

export function getVisibleSkills(layer: OrbitLayer): StackSkill[] {
  return layer.skills.filter((skill) => skill.confirmed !== false);
}
