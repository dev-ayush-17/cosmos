export type PipelineStageId = 'plan' | 'build' | 'test' | 'deploy';

export interface PipelineStage {
  id: PipelineStageId;
  order: string;
  label: string;
  subtitle: string;
  command: string;
}

export interface ConsoleLogLine {
  id: string;
  time: string;
  tag: 'plan' | 'build' | 'test' | 'diag' | 'fix' | 'deploy' | 'launch';
  text: string;
  tone: 'neutral' | 'pass' | 'warn' | 'accent';
}

export interface HouseRule {
  id: string;
  rule: string;
  note: string;
}

export const HOW_I_WORK_SUBHEADING = 'Plan. Build. Test. Deploy.';

export const HOW_I_WORK_INTRO =
  'Every feature runs the same flight checklist. Most of it goes green fast — until one real-world test refuses to pass. I trace the cause, fix it cleanly, rerun the check, and only then ship.';

export const PIPELINE_STAGES: readonly PipelineStage[] = [
  {
    id: 'plan',
    order: '01',
    label: 'Plan',
    subtitle: 'Scope, edge cases & constraints',
    command: 'define scope && list edge cases',
  },
  {
    id: 'build',
    order: '02',
    label: 'Build',
    subtitle: 'Small diffs, reviewed line by line',
    command: 'tsc -b && vite build',
  },
  {
    id: 'test',
    order: '03',
    label: 'Test',
    subtitle: 'Bad input, mobile GPUs & offline',
    command: 'verify --strict-drivers --a11y',
  },
  {
    id: 'deploy',
    order: '04',
    label: 'Deploy',
    subtitle: 'Release & verify the live URL',
    command: 'deploy --prod && smoke-check',
  },
];

export const DIAGNOSIS_INFO = {
  title: 'Test failed: strict GPU shader compilation',
  file: 'src/scene/shaders/blackHole.ts',
  summary:
    'Signed vertical coordinates dipped below zero before hitting pow(x, 2.0). Desktop Chrome clamped it silently; strict mobile ANGLE/Metal drivers evaluated it as NaN.',
  diff: [
    { type: 'context' as const, code: 'float vertical = pos.y * invRadius;' },
    { type: 'removed' as const, code: 'float warp = pow(vertical, 2.0);' },
    { type: 'added' as const, code: 'float warp = vertical * vertical;' },
  ],
};

/** Scripted launch log lines keyed to the live simulation step */
export const PRE_FAIL_LOGS: readonly ConsoleLogLine[] = [
  {
    id: 'p1',
    time: '00.2s',
    tag: 'plan',
    text: 'scope locked: 1 feature, 3 edge cases noted',
    tone: 'neutral',
  },
  {
    id: 'p2',
    time: '00.8s',
    tag: 'plan',
    text: 'checklist ready — handoff to build',
    tone: 'pass',
  },
  {
    id: 'b1',
    time: '01.4s',
    tag: 'build',
    text: 'tsc --noEmit → 0 errors',
    tone: 'pass',
  },
  {
    id: 'b2',
    time: '02.1s',
    tag: 'build',
    text: 'vite build → dist/ ready (1.82s)',
    tone: 'pass',
  },
  {
    id: 't1',
    time: '02.8s',
    tag: 'test',
    text: 'keyboard focus & reduced motion → pass',
    tone: 'pass',
  },
  {
    id: 't2',
    time: '03.4s',
    tag: 'test',
    text: 'strict GPU shader check → HOLD (NaN detected)',
    tone: 'warn',
  },
  {
    id: 'd1',
    time: '03.6s',
    tag: 'diag',
    text: 'root cause: pow(neg, 2.0) in blackHole.ts',
    tone: 'warn',
  },
];

export const POST_FIX_LOGS: readonly ConsoleLogLine[] = [
  {
    id: 'f1',
    time: '05.0s',
    tag: 'fix',
    text: 'patched: replaced signed pow(x, 2.0) with x * x',
    tone: 'accent',
  },
  {
    id: 't3',
    time: '05.8s',
    tag: 'test',
    text: 'rerun: strict GPU shader check → pass (0 NaN)',
    tone: 'pass',
  },
  {
    id: 'dp1',
    time: '06.6s',
    tag: 'deploy',
    text: 'production build live & smoke-checked',
    tone: 'pass',
  },
  {
    id: 'l1',
    time: '07.2s',
    tag: 'launch',
    text: 'all checks nominal — liftoff',
    tone: 'accent',
  },
];

export const HOUSE_RULES: readonly HouseRule[] = [
  {
    id: 'simple',
    rule: 'Working and readable beats clever.',
    note: 'A boring solution I can debug at midnight wins over an abstraction.',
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
