export type WorkflowStageId = 'frame' | 'build' | 'break' | 'debug' | 'ship';

export interface WorkflowStage {
  id: WorkflowStageId;
  /** Zero-padded sequence index (01–05) */
  order: string;
  title: string;
  /** Short callout label positioned along the orbital diagram */
  orbitLabel: string;
  /** Compact orbital readout tag inside the mission dossier */
  telemetryState: string;
  /** One-line mindset driving this stage */
  mindset: string;
  /** Concrete description of how the work actually happens */
  whatIDo: string;
  /** Realistic, specific developer actions during this stage */
  inPractice: readonly string[];
  /** Angle on the tilted orbital ellipse in degrees */
  angleDeg: number;
}

export interface HouseRule {
  id: string;
  rule: string;
  note: string;
}

export interface DeveloperStory {
  label: string;
  title: string;
  context: string;
  fileHint: string;
  diff: readonly {
    type: 'context' | 'removed' | 'added';
    code: string;
  }[];
  steps: readonly {
    phase: string;
    detail: string;
  }[];
  takeaway: string;
}

export const HOW_I_WORK_SUBHEADING = 'Read. Build. Break. Ship.';

export const HOW_I_WORK_INTRO =
  'Most bugs happen before a single line of code is written. I slow down to understand the problem, let AI handle the mechanical heavy lifting, then try to break my own build before anyone else sees it.';

export const WORKFLOW_STAGES: readonly WorkflowStage[] = [
  {
    id: 'frame',
    order: '01',
    title: 'Frame the problem',
    orbitLabel: 'Frame',
    telemetryState: 'Trajectory locked',
    mindset: 'What actually needs to work — and what is just noise?',
    whatIDo:
      'Before opening an editor, I read the existing code, define what "done" means, and split the work into small pieces I can verify one at a time.',
    inPractice: [
      'Read surrounding files, constraints, and existing patterns first',
      'Spot edge cases early: empty states, slow networks, small screens',
      'Write a tight plan before touching a single component',
    ],
    angleDeg: -102,
  },
  {
    id: 'build',
    order: '02',
    title: 'Build in small slices',
    orbitLabel: 'Build',
    telemetryState: 'In transit',
    mindset: 'Keep every diff small enough to read in one sitting.',
    whatIDo:
      'I steer AI agents on boilerplate and rapid iteration while I own architecture, check real library APIs, and inspect every changed line.',
    inPractice: [
      'One focused feature or fix per commit with clean types',
      'Verify APIs against installed package versions, never guesses',
      'Cut clever abstractions the moment simple code reads better',
    ],
    angleDeg: -22,
  },
  {
    id: 'break',
    order: '03',
    title: 'Try to break it',
    orbitLabel: 'Break',
    telemetryState: 'Fault injection',
    mindset: 'Assume the happy path is lying to you.',
    whatIDo:
      'Once it looks good on my laptop, I go hunting for failure modes: bad input, offline reloads, keyboard-only navigation, reduced motion, and cramped phone viewports.',
    inPractice: [
      'Throttle networks, cut connection, and test failed requests',
      'Navigate purely with Tab, Arrow keys, Enter, and Escape',
      'Watch console warnings, mobile layouts, and strict GPU drivers',
    ],
    angleDeg: 38,
  },
  {
    id: 'debug',
    order: '04',
    title: 'Find the root cause',
    orbitLabel: 'Debug',
    telemetryState: 'Orbit stabilized',
    mindset: 'Patching symptoms just schedules the same bug for next week.',
    whatIDo:
      'When something cracks, I shrink it to the smallest reproduction, trace why it really happened, fix the source, and record the lesson so it stays dead.',
    inPractice: [
      'Reproduce reliably before writing a single patch',
      'Read the actual error stack and inspect the math or data flow',
      'Document the gotcha so the mistake never ships twice',
    ],
    angleDeg: 132,
  },
  {
    id: 'ship',
    order: '05',
    title: 'Ship and verify live',
    orbitLabel: 'Ship',
    telemetryState: 'Release burn',
    mindset: 'A green local build is only halfway done.',
    whatIDo:
      'I build for production, verify the live deployed URL myself, and feed what I learn straight back into the next loop.',
    inPractice: [
      'Pass typecheck and production build with zero ignored errors',
      'Check the deployed link directly — never assume localhost matches',
      'Close the loop and roll improvements into the next Frame',
    ],
    angleDeg: 204,
  },
];

export const HOUSE_RULES: readonly HouseRule[] = [
  {
    id: 'simple',
    rule: 'Working and readable beats clever.',
    note: 'A clear solution I can debug at midnight wins over an abstraction.',
  },
  {
    id: 'explain',
    rule: "If I can't explain it, I don't ship it.",
    note: 'AI speeds up typing. Ownership and judgment stay with me.',
  },
  {
    id: 'secrets',
    rule: 'Secrets stay out of code and chat.',
    note: 'Keys live in environment variables, never in commits or prompts.',
  },
];

/**
 * Grounded example story based on real engineering lessons recorded in docs/LESSONS.md.
 * Edit freely whenever you want to swap in another incident from your own work.
 */
export const DEVELOPER_STORY: DeveloperStory = {
  label: 'Incident log · real repo lesson',
  title: 'The black hole that looked fine on desktop — and broke on mobile',
  context:
    'A custom shader passed every visual check on desktop Chrome. Under stricter GPU compilation rules on mobile and Metal, dark NaN bands tore straight through the light bending.',
  fileHint: 'src/scene/shaders/blackHole.ts',
  diff: [
    { type: 'context', code: 'float vertical = pos.y * invRadius;' },
    { type: 'removed', code: 'float warp = pow(vertical, 2.0); // NaN when vertical < 0' },
    { type: 'added', code: 'float warp = vertical * vertical; // safe on every GPU' },
  ],
  steps: [
    {
      phase: 'Notice',
      detail:
        'Checked beyond my primary machine instead of calling desktop Chrome "done". Strict ANGLE/Metal drivers surfaced black patches where light should curve smoothly.',
    },
    {
      phase: 'Trace',
      detail:
        'Signed vertical coordinates dipped below zero before hitting pow(x, 2.0). Desktop silently clamped it; strict GLSL ES drivers evaluated it as NaN.',
    },
    {
      phase: 'Fix',
      detail:
        'Replaced signed pow(x, 2.0) calls with x * x, removed fixed-step marching through the thin disk, and sampled at exact plane crossings instead.',
    },
  ],
  takeaway:
    'Local comfort is not verification. Test where drivers, networks, and screens are least forgiving — then write the lesson down.',
};
