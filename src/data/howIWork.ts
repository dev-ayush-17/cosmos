export type PipelineStageId = 'plan' | 'build' | 'test' | 'deploy';

export interface PipelineStage {
  id: PipelineStageId;
  order: string;
  label: string;
  subtitle: string;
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

export const HOW_I_WORK_SUBHEADING =
  'I learn the hard way on purpose: scope a small idea, build it fast, break it on an edge case, figure out why, fix it cleanly, and ship what actually works.';

export const PIPELINE_STAGES: readonly PipelineStage[] = [
  {
    id: 'plan',
    order: '01',
    label: 'Plan',
    subtitle: 'Scope and edge cases',
  },
  {
    id: 'build',
    order: '02',
    label: 'Build',
    subtitle: 'Small reviewed diffs',
  },
  {
    id: 'test',
    order: '03',
    label: 'Test',
    subtitle: 'Real failure modes',
  },
  {
    id: 'deploy',
    order: '04',
    label: 'Deploy',
    subtitle: 'Verify the live URL',
  },
];

export const DIAGNOSIS_INFO = {
  title: 'Strict GPU shader check failed',
  file: 'src/scene/shaders/blackHole.ts',
  summary:
    'Signed vertical coordinates dipped below zero before hitting pow(x, 2.0). Desktop Chrome clamped it silently; strict mobile and Metal drivers evaluated it as NaN.',
  diff: [
    { type: 'context' as const, code: 'float vertical = pos.y * invRadius;' },
    { type: 'removed' as const, code: 'float warp = pow(vertical, 2.0);' },
    { type: 'added' as const, code: 'float warp = vertical * vertical;' },
  ],
};

export const PRE_FAIL_LOGS: readonly ConsoleLogLine[] = [
  {
    id: 'p1',
    time: '00.2s',
    tag: 'plan',
    text: 'scope locked — single feature, edge cases listed',
    tone: 'neutral',
  },
  {
    id: 'b1',
    time: '01.1s',
    tag: 'build',
    text: 'tsc --noEmit passed with 0 errors',
    tone: 'pass',
  },
  {
    id: 'b2',
    time: '01.9s',
    tag: 'build',
    text: 'production bundle built cleanly (1.82s)',
    tone: 'pass',
  },
  {
    id: 't1',
    time: '02.6s',
    tag: 'test',
    text: 'keyboard navigation and reduced motion passed',
    tone: 'pass',
  },
  {
    id: 't2',
    time: '03.2s',
    tag: 'test',
    text: 'mobile GPU shader compilation failed — NaN output',
    tone: 'warn',
  },
  {
    id: 'd1',
    time: '03.5s',
    tag: 'diag',
    text: 'holding launch — signed value passed into pow(x, 2.0)',
    tone: 'warn',
  },
];

export const POST_FIX_LOGS: readonly ConsoleLogLine[] = [
  {
    id: 'f1',
    time: '05.0s',
    tag: 'fix',
    text: 'replaced pow(vertical, 2.0) with vertical * vertical',
    tone: 'accent',
  },
  {
    id: 't3',
    time: '05.7s',
    tag: 'test',
    text: 'strict shader check passed — 0 NaN pixels',
    tone: 'pass',
  },
  {
    id: 'dp1',
    time: '06.5s',
    tag: 'deploy',
    text: 'deployed and smoke-checked on live URL',
    tone: 'pass',
  },
  {
    id: 'l1',
    time: '07.1s',
    tag: 'launch',
    text: 'checks green — clearing the tower',
    tone: 'accent',
  },
];

export const HOUSE_RULES: readonly HouseRule[] = [
  {
    id: 'simple',
    rule: 'Working and readable beats clever.',
    note: 'If I have to decode a trick at midnight, it should be simpler.',
  },
  {
    id: 'explain',
    rule: "If I can't explain it, I don't ship it.",
    note: 'AI speeds up typing. Understanding and ownership stay mine.',
  },
  {
    id: 'secrets',
    rule: 'Secrets stay out of code and chat.',
    note: 'Keys belong in environment variables, never in commits or prompts.',
  },
];
