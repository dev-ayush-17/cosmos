export type WaypointType = 'education' | 'work' | 'project' | 'achievement';

export interface FlightLogLink {
  label: string;
  href: string;
}

export interface FlightLogEntry {
  id: string;
  /** Display date or range, e.g. "2023" or "Jun 2024 – Aug 2024" */
  date: string;
  /** Compact year label used on the jump rail */
  year: string;
  type: WaypointType;
  title: string;
  organisation: string;
  /** Up to two concise lines on what you did or learned */
  summary: string;
  skills: string[];
  link?: FlightLogLink;
  /** Marks the entry as clearly labelled development sample data */
  isSample?: boolean;
}

export interface WaypointMeta {
  label: string;
  shapeLabel: string;
  accentHex: string;
  coreHex: string;
  rimHex: string;
}

export const WAYPOINT_META: Record<WaypointType, WaypointMeta> = {
  education: {
    label: 'Education',
    shapeLabel: 'Ringed planet',
    accentHex: '#9E8EC9',
    coreHex: '#3B3159',
    rimHex: '#C1B5E3',
  },
  work: {
    label: 'Work / Internship',
    shapeLabel: 'Space station',
    accentHex: '#D4A574',
    coreHex: '#5E3D22',
    rimHex: '#E8C59B',
  },
  project: {
    label: 'Project launch',
    shapeLabel: 'Rocket flare',
    accentHex: '#7DD3D8',
    coreHex: '#275963',
    rimHex: '#9CE3E7',
  },
  achievement: {
    label: 'Achievement',
    shapeLabel: 'Pulsing star',
    accentHex: '#E8C96D',
    coreHex: '#6A5216',
    rimHex: '#F7E39E',
  },
};

/**
 * Set to false once all entries below are replaced with your real history.
 */
export const FLIGHT_LOG_USING_SAMPLE_DATA = false;

/**
 * Ordered from past (index 0, bottom of helix) to present (last index, top of helix).
 */
export const FLIGHT_LOG_ENTRIES: FlightLogEntry[] = [
  {
    id: 'nit-patna-btech',
    date: '2025 – 2029',
    year: '2025',
    type: 'education',
    title: 'B.Tech in Computer Science & Engineering',
    organisation: 'National Institute of Technology, Patna',
    summary:
      'Launched undergraduate journey in CSE, building strong foundations in computer systems, software engineering, and analytical problem-solving.',
    skills: ['Computer Science', 'Systems', 'Problem Solving'],
  },
  {
    id: 'dsa-fundamentals',
    date: '2025',
    year: 'DSA',
    type: 'education',
    title: 'DSA & Programming Fundamentals',
    organisation: 'NIT Patna · Core Foundations',
    summary:
      'Dived deep into data structures, algorithmic thinking, and time–space complexity to turn clean logic into reliable, efficient code.',
    skills: ['DSA', 'Algorithms', 'Python', 'C++'],
  },
  {
    id: 'fullstack-web',
    date: '2025 – Present',
    year: 'WEB',
    type: 'project',
    title: 'Full-Stack Web Engineering',
    organisation: 'Independent Builds',
    summary:
      'Mastered end-to-end web development—from responsive React & Next.js interfaces to FastAPI backends, PostgreSQL schemas, and containerised deployment.',
    skills: ['React', 'Next.js', 'FastAPI', 'PostgreSQL', 'Docker'],
    link: { label: 'Explore projects', href: '#nebula' },
  },
  {
    id: 'ml-genai',
    date: '2025 – Present',
    year: 'AI / ML',
    type: 'project',
    title: 'Machine Learning & Generative AI',
    organisation: 'AgentDesk · ChainSight · TalentMatch · SonoScribe',
    summary:
      'Built multi-agent LangGraph copilots, Neo4j Graph RAG pipelines, explainable embedding matchers, and private on-device Whisper + Ollama tools.',
    skills: ['Machine Learning', 'Gen AI', 'LangGraph', 'Graph RAG', 'pgvector'],
    link: { label: 'Inspect AI nebula', href: '#nebula' },
  },
  {
    id: 'blockchain-exploration',
    date: '2025 – Present',
    year: 'WEB3',
    type: 'work',
    title: 'Blockchain Technology & Architecture',
    organisation: 'Applied Engineering & Exploration',
    summary:
      'Mastered core blockchain concepts, smart contract workflows, and decentralized trust models—expanding from web apps into verifiable systems.',
    skills: ['Blockchain', 'Smart Contracts', 'Distributed Systems', 'Web3'],
  },
  {
    id: 'cil-imin-hackathon',
    date: '1st Prize',
    year: 'WIN',
    type: 'achievement',
    title: 'Winner — CIL-iMIN Hackathon (1st Prize)',
    organisation: 'CIL-iMIN Hackathon',
    summary:
      'Secured 1st prize by architecting, shipping, and pitching a high-impact solution under tight hackathon constraints—validating full-stack and AI craft.',
    skills: ['1st Prize', 'Rapid Prototyping', 'System Design', 'Teamwork'],
    link: { label: 'Connect with me', href: '#contact' },
  },
];
