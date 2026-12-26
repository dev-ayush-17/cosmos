export type WorkflowStageId = 'frame' | 'build' | 'break' | 'debug' | 'ship';

export interface WorkflowStage {
  id: WorkflowStageId;
  /** Zero-padded sequence index (01–05) */
  order: string;
  title: string;
  /** Short verb label placed beside the orbital station */
  orbitLabel: string;
  /** The question or mindset that drives this step */
  mindset: string;
  /** Concrete description of how the work actually happens */
  whatIDo: string;
  /** Realistic, specific developer actions during this stage */
  inPractice: readonly string[];
  /** Angle on the orbital ellipse in degrees */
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
  /** Ordered beats of the incident, mirroring a real debug log */
  steps: readonly {
    phase: string;
    detail: string;
  }[];
  before: string;
  after: string;
  takeaway: string;
}

export const HOW_I_WORK_SUBHEADING = 'Read. Build. Break. Ship.';

export const HOW_I_WORK_INTRO =
  'Most bugs happen before a single line of code is written. I slow down to understand the problem, move fast with AI on the mechanical work, then try to break my own build before anyone else does.';

export const WORKFLOW_STAGES: readonly WorkflowStage[] = [
  {
    id: 'frame',
    order: '01',
    title: 'Frame the problem',
    orbitLabel: 'Frame',
    mindset: 'What actually needs to work — and what is just noise?',
    whatIDo:
      'Before opening an editor, I read the existing code, write down what "done" looks like, and cut the task into pieces small enough to verify one at a time.',
    inPractice: [
      'Read the surrounding files and constraints first',
      'List edge cases early: empty states, slow networks, small screens',
      'Write a short plan before touching code',
    ],
    angleDeg: -90,
  },
  {
    id: 'build',
    order: '02',
    title: 'Build in small slices',
    orbitLabel: 'Build',
    mindset: 'Keep every diff small enough to read in one sitting.',
    whatIDo:
      'I use AI agents to handle boilerplate and fast iteration, while I steer architecture, check library APIs, and review every changed line before moving on.',
    inPractice: [
      'One feature or fix per commit, clean naming and types',
      'Check actual installed versions instead of guessing APIs',
      'Delete unnecessary abstractions the moment they stop helping',
    ],
    angleDeg: -18,
  },
  {
    id: 'break',
    order: '03',
    title: 'Try to break it',
    orbitLabel: 'Break',
    mindset: 'Assume the happy path is lying to you.',
    whatIDo:
      'Once it works on my screen, I actively try to make it fail: bad input, offline reloads, keyboard-only navigation, reduced motion, and cramped phone widths.',
    inPractice: [
      'Test offline, slow throttling, and failed API responses',
      'Navigate purely with Tab, Arrow keys, and Escape',
      'Check console warnings, mobile layouts, and strict drivers',
    ],
    angleDeg: 54,
  },
  {
    id: 'debug',
    order: '04',
    title: 'Find the root cause',
    orbitLabel: 'Debug',
    mindset: 'Patching symptoms just schedules the same bug for next week.',
    whatIDo:
      'When something fails, I isolate the smallest reproduction, trace why it actually happened, fix the cause directly, and write down the lesson so it stays fixed.',
    inPractice: [
      'Reproduce reliably before changing code',
      'Read the real error message and trace the data or math',
      'Record the gotcha in notes or a regression check',
    ],
    angleDeg: 126,
  },
  {
    id: 'ship',
    order: '05',
    title: 'Ship and verify live',
    orbitLabel: 'Ship',
    mindset: 'A green local build is only halfway done.',
    whatIDo:
      'I run the production build, check the preview URL, deploy, and test the live site myself. Anything worth improving loops straight back into Frame.',
    inPractice: [
      'Run typecheck and production build cleanly',
      'Inspect the deployed URL, not just localhost',
      'Feed what I learn back into the next iteration',
    ],
    angleDeg: 198,
  },
];

export const HOUSE_RULES: readonly HouseRule[] = [
  {
    id: 'simple',
    rule: 'Working and readable beats clever.',
    note: 'If a teammate (or future me) has to decode a trick at midnight, it needs to be simpler.',
  },
  {
    id: 'explain',
    rule: "If I can't explain it, I don't ship it.",
    note: 'AI speeds up typing. Ownership and understanding still stay with me.',
  },
  {
    id: 'secrets',
    rule: 'Secrets stay out of code and chat.',
    note: 'API keys live in environment variables — never pasted into commits or prompts.',
  },
];

/**
 * Grounded example story based on real engineering lessons recorded in this project.
 * Edit freely whenever you want to swap in another incident from your own work.
 */
export const DEVELOPER_STORY: DeveloperStory = {
  label: 'Story from the log',
  title: 'The black hole that looked perfect on desktop — and broke on mobile',
  context:
    'During a routine build, the interactive shader rendered smoothly on desktop Chrome. Checking it on a stricter GPU driver told a different story: dark bands appeared where the light bending should have been continuous.',
  steps: [
    {
      phase: 'Notice',
      detail:
        'Instead of shrugging it off as a device quirk, we tested across stricter ANGLE/Metal shader compilation paths.',
    },
    {
      phase: 'Trace',
      detail:
        'Signed vertical coordinates were occasionally going slightly negative before hitting pow(x, 2.0). Desktop drivers silently clamped it; strict drivers evaluated it as NaN.',
    },
    {
      phase: 'Fix',
      detail:
        'Replaced every potentially negative pow(x, 2.0) with plain x * x, removed fixed-step marching through the thin disk, and sampled at the exact plane crossing instead.',
    },
  ],
  before: 'pow(signedValue, 2.0) passed locally, evaluated to NaN on strict mobile GPUs.',
  after: 'x * x and exact plane crossings rendered cleanly everywhere — and ran faster.',
  takeaway:
    'Local comfort is not verification. Test where drivers, networks, and screens are least forgiving, then write the rule down.',
};
