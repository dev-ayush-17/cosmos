export interface TelemetrySignalDay {
  date: string;
  count: number;
}

export interface TelemetrySignal {
  totalContributions: number;
  from: string;
  to: string;
  days: TelemetrySignalDay[];
}

export interface TelemetryCommit {
  repo: string;
  sha: string;
  message: string;
  date: string;
  url: string;
}

export interface TelemetryRepo {
  name: string;
  description: string | null;
  url: string;
  homepage: string | null;
  language: string | null;
  stars: number;
  pushedAt: string;
  topics: string[];
}

export interface TelemetryLanguage {
  name: string;
  bytes: number;
  percent: number;
}

export interface TelemetryData {
  username: string;
  syncedAt: string;
  signal: TelemetrySignal | null;
  transmissions: TelemetryCommit[];
  activeSystems: TelemetryRepo[];
  languages: TelemetryLanguage[];
  languageRepoCount?: number;
}
