import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = resolve(__dirname, '..');
const OUTPUT_PATH = resolve(ROOT_DIR, 'public', 'telemetry.json');

const GITHUB_USERNAME = (process.env.GITHUB_USERNAME || 'dev-ayush-17').trim();
const GITHUB_TOKEN = (process.env.GITHUB_TOKEN || '').trim();
const API_BASE = 'https://api.github.com';
const GRAPHQL_URL = 'https://api.github.com/graphql';
const API_VERSION = '2022-11-28';
const REQUEST_TIMEOUT_MS = 12_000;

const FEATURED_PROJECT_KEYS = [
  'agentdesk',
  'chainsight',
  'talentmatch',
  'sonoscribe',
  'mechupp',
];

const FEATURED_REPOS_ENV = parseCsvEnv(process.env.TELEMETRY_FEATURED_REPOS);
const HIDDEN_REPOS_ENV = parseCsvEnv(process.env.TELEMETRY_HIDDEN_REPOS);

function parseCsvEnv(value) {
  if (!value) return [];
  return value
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

function normalizeKey(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function buildHeaders(includeJsonContent = false) {
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'portfolio-live-telemetry',
    'X-GitHub-Api-Version': API_VERSION,
  };
  if (includeJsonContent) {
    headers['Content-Type'] = 'application/json';
  }
  if (GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${GITHUB_TOKEN}`;
  }
  return headers;
}

async function fetchJson(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} for ${url}`);
  }
  return response.json();
}

async function readExistingTelemetry() {
  try {
    const raw = await readFile(OUTPUT_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && parsed.syncedAt) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

async function fetchAllPublicRepos(username) {
  const repos = [];
  const maxPages = 5;
  for (let page = 1; page <= maxPages; page += 1) {
    const url = `${API_BASE}/users/${encodeURIComponent(
      username,
    )}/repos?type=owner&sort=pushed&per_page=100&page=${page}`;
    const batch = await fetchJson(url, { headers: buildHeaders() });
    if (!Array.isArray(batch) || batch.length === 0) break;
    repos.push(...batch);
    if (batch.length < 100) break;
  }
  return repos;
}

function scoreRepo(repo, nowMs) {
  const nameLower = String(repo.name || '').toLowerCase();
  const normalized = normalizeKey(repo.name);

  if (FEATURED_REPOS_ENV.includes(nameLower)) {
    return 10_000 + (repo.stargazers_count || 0);
  }

  let score = 0;

  // Strongly prioritize repos tied to flagship portfolio projects
  if (FEATURED_PROJECT_KEYS.some((key) => normalized.includes(key))) {
    score += 500;
  }

  // Stars & forks show external interest
  score += Math.min(repo.stargazers_count || 0, 50) * 12;
  score += Math.min(repo.forks_count || 0, 20) * 5;

  // Presentation quality ("flashy" signals)
  if (repo.homepage && String(repo.homepage).trim().length > 0) score += 80;
  if (repo.description && String(repo.description).trim().length > 10) score += 45;
  if (Array.isArray(repo.topics) && repo.topics.length > 0) {
    score += Math.min(repo.topics.length, 6) * 8;
  }
  if (repo.language) score += 10;
  if (!repo.archived) score += 30;

  // Gentle recency boost (up to ~60 pts over 180 days)
  const pushedMs = Date.parse(repo.pushed_at || repo.updated_at || '');
  if (!Number.isNaN(pushedMs)) {
    const daysAgo = Math.max(0, (nowMs - pushedMs) / (1000 * 60 * 60 * 24));
    score += Math.max(0, 60 - daysAgo / 3);
  }

  return score;
}

function selectActiveSystems(repos) {
  const nowMs = Date.now();
  const filtered = repos.filter((repo) => {
    if (!repo || repo.fork || repo.private) return false;
    const nameLower = String(repo.name || '').toLowerCase();
    // Skip profile README repo from active systems cards
    if (nameLower === GITHUB_USERNAME.toLowerCase()) return false;
    if (HIDDEN_REPOS_ENV.includes(nameLower)) return false;
    return true;
  });

  filtered.sort((a, b) => scoreRepo(b, nowMs) - scoreRepo(a, nowMs));

  return filtered.slice(0, 4).map((repo) => ({
    name: String(repo.name),
    description: repo.description ? String(repo.description).trim() : null,
    url: String(repo.html_url),
    homepage:
      repo.homepage && /^https?:\/\//i.test(String(repo.homepage).trim())
        ? String(repo.homepage).trim()
        : null,
    language: repo.language ? String(repo.language) : null,
    stars: Number.isFinite(repo.stargazers_count) ? repo.stargazers_count : 0,
    pushedAt: String(repo.pushed_at || repo.updated_at || ''),
    topics: Array.isArray(repo.topics) ? repo.topics.slice(0, 3).map(String) : [],
  }));
}

function isMergeCommit(commit) {
  const parents = commit?.parents;
  if (Array.isArray(parents) && parents.length > 1) return true;
  const firstLine = String(commit?.commit?.message || '').split('\n')[0].trim();
  return /^merge\b/i.test(firstLine);
}

async function fetchLatestTransmissions(username, repos) {
  // Query up to 6 most recently pushed non-fork repos via REST commits endpoint
  const candidates = repos
    .filter(
      (repo) =>
        repo &&
        !repo.fork &&
        !repo.private &&
        !HIDDEN_REPOS_ENV.includes(String(repo.name || '').toLowerCase()),
    )
    .sort(
      (a, b) =>
        Date.parse(b.pushed_at || b.updated_at || '0') -
        Date.parse(a.pushed_at || a.updated_at || '0'),
    )
    .slice(0, 6);

  const allCommits = [];

  for (const repo of candidates) {
    const repoName = String(repo.name);
    const url = `${API_BASE}/repos/${encodeURIComponent(
      username,
    )}/${encodeURIComponent(repoName)}/commits?per_page=15`;
    try {
      const commits = await fetchJson(url, { headers: buildHeaders() });
      if (!Array.isArray(commits)) continue;

      for (const item of commits) {
        if (isMergeCommit(item)) continue;
        const rawMessage = String(item?.commit?.message || '').trim();
        const message = rawMessage.split('\n')[0].trim();
        if (!message) continue;
        const date = String(
          item?.commit?.committer?.date || item?.commit?.author?.date || '',
        );
        if (!date || Number.isNaN(Date.parse(date))) continue;
        const sha = String(item?.sha || '').slice(0, 7);
        const htmlUrl = String(item?.html_url || repo.html_url);

        // Public commit summary only — never include email addresses.
        allCommits.push({
          repo: repoName,
          sha,
          message,
          date,
          url: htmlUrl,
        });
      }
    } catch (err) {
      console.warn(`[telemetry] Skipping commits for ${repoName}: ${err.message}`);
    }
  }

  allCommits.sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
  return allCommits.slice(0, 5);
}

async function fetchLanguageMix(username, repos) {
  const targetRepos = repos.filter(
    (repo) =>
      repo &&
      !repo.fork &&
      !repo.private &&
      !HIDDEN_REPOS_ENV.includes(String(repo.name || '').toLowerCase()),
  );

  const totals = new Map();
  let scannedCount = 0;

  // Fetch in small parallel batches to stay fast and polite to GitHub rate limits
  const batchSize = 6;
  for (let i = 0; i < targetRepos.length; i += batchSize) {
    const batch = targetRepos.slice(i, i + batchSize);
    await Promise.all(
      batch.map(async (repo) => {
        const url = `${API_BASE}/repos/${encodeURIComponent(
          username,
        )}/${encodeURIComponent(repo.name)}/languages`;
        try {
          const langs = await fetchJson(url, { headers: buildHeaders() });
          if (!langs || typeof langs !== 'object') return;
          scannedCount += 1;
          for (const [language, bytes] of Object.entries(langs)) {
            if (typeof bytes !== 'number' || bytes <= 0) continue;
            totals.set(language, (totals.get(language) || 0) + bytes);
          }
        } catch (err) {
          console.warn(
            `[telemetry] Skipping languages for ${repo.name}: ${err.message}`,
          );
        }
      }),
    );
  }

  const grandTotal = [...totals.values()].reduce((sum, n) => sum + n, 0);
  if (grandTotal <= 0) return { items: [], repoCount: scannedCount };

  const sorted = [...totals.entries()].sort((a, b) => b[1] - a[1]);
  const top = sorted.slice(0, 6);
  const restBytes = sorted.slice(6).reduce((sum, [, bytes]) => sum + bytes, 0);

  const items = top.map(([name, bytes]) => ({
    name,
    bytes,
    percent: Number(((bytes / grandTotal) * 100).toFixed(1)),
  }));

  if (restBytes > 0) {
    const restPercent = Number(((restBytes / grandTotal) * 100).toFixed(1));
    if (restPercent > 0) {
      items.push({ name: 'Other', bytes: restBytes, percent: restPercent });
    }
  }

  return { items, repoCount: scannedCount };
}

async function fetchContributionSignal(username) {
  if (!GITHUB_TOKEN) {
    console.warn(
      '[telemetry] GITHUB_TOKEN not set; skipping GraphQL contributionsCollection.',
    );
    return null;
  }

  const to = new Date();
  const from = new Date(to);
  from.setUTCFullYear(from.getUTCFullYear() - 1);

  const query = `
    query($login: String!, $from: DateTime!, $to: DateTime!) {
      user(login: $login) {
        contributionsCollection(from: $from, to: $to) {
          contributionCalendar {
            totalContributions
            weeks {
              contributionDays {
                date
                contributionCount
              }
            }
          }
        }
      }
    }
  `;

  const result = await fetchJson(GRAPHQL_URL, {
    method: 'POST',
    headers: buildHeaders(true),
    body: JSON.stringify({
      query,
      variables: {
        login: username,
        from: from.toISOString(),
        to: to.toISOString(),
      },
    }),
  });

  if (Array.isArray(result?.errors) && result.errors.length > 0) {
    const firstMsg = result.errors[0]?.message || 'Unknown GraphQL error';
    throw new Error(`GraphQL error: ${firstMsg}`);
  }

  const calendar =
    result?.data?.user?.contributionsCollection?.contributionCalendar;
  if (!calendar || !Array.isArray(calendar.weeks)) {
    return null;
  }

  const days = [];
  for (const week of calendar.weeks) {
    if (!Array.isArray(week?.contributionDays)) continue;
    for (const day of week.contributionDays) {
      if (!day?.date || typeof day.contributionCount !== 'number') continue;
      days.push({
        date: String(day.date),
        count: day.contributionCount,
      });
    }
  }

  return {
    totalContributions:
      typeof calendar.totalContributions === 'number'
        ? calendar.totalContributions
        : days.reduce((sum, d) => sum + d.count, 0),
    from: from.toISOString().slice(0, 10),
    to: to.toISOString().slice(0, 10),
    days,
  };
}

async function main() {
  const existing = await readExistingTelemetry();
  const forceRefresh = process.argv.includes('--force');

  // Avoid burning unauthenticated GitHub rate limits (60 req/hr) during repeated local builds
  if (
    !GITHUB_TOKEN &&
    !forceRefresh &&
    existing &&
    existing.username === GITHUB_USERNAME &&
    existing.languageRepoCount > 0 &&
    Date.now() - Date.parse(existing.syncedAt) < 15 * 60 * 1000
  ) {
    console.log(
      `[telemetry] Using recent cached telemetry.json for ${GITHUB_USERNAME} (no GITHUB_TOKEN; pass --force to refetch).`,
    );
    return;
  }

  try {
    const repos = await fetchAllPublicRepos(GITHUB_USERNAME);
    const activeSystems = selectActiveSystems(repos);
    const [transmissions, languageResult, signal] = await Promise.all([
      fetchLatestTransmissions(GITHUB_USERNAME, repos),
      fetchLanguageMix(GITHUB_USERNAME, repos),
      fetchContributionSignal(GITHUB_USERNAME).catch((err) => {
        console.warn(`[telemetry] Signal line unavailable: ${err.message}`);
        return null;
      }),
    ]);

    const nonForkCount = repos.filter((r) => r && !r.fork && !r.private).length;
    const languagesComplete = languageResult.repoCount >= Math.max(1, nonForkCount * 0.6);

    // If unauthenticated rate limits truncated /languages, fall back to repo.language weighted by repo.size
    let languages = languageResult.items;
    let languageRepoCount = languageResult.repoCount;

    if (!languagesComplete) {
      if (
        existing &&
        existing.username === GITHUB_USERNAME &&
        Array.isArray(existing.languages) &&
        existing.languages.length > 0 &&
        (existing.languageRepoCount || 0) > languageResult.repoCount
      ) {
        languages = existing.languages;
        languageRepoCount = existing.languageRepoCount;
        console.warn(
          `[telemetry] /languages rate-limited (${languageResult.repoCount}/${nonForkCount}); keeping broader cached breakdown (${languageRepoCount} repos).`,
        );
      } else {
        // Zero-API-call fallback using primary repo.language weighted by repo.size across all repos
        const fallbackTotals = new Map();
        let fallbackCount = 0;
        for (const repo of repos) {
          if (!repo || repo.fork || repo.private || !repo.language) continue;
          if (HIDDEN_REPOS_ENV.includes(String(repo.name || '').toLowerCase())) continue;
          const weight = Math.max(1, Number(repo.size) || 1) * 1024;
          fallbackTotals.set(repo.language, (fallbackTotals.get(repo.language) || 0) + weight);
          fallbackCount += 1;
        }
        const totalWeight = [...fallbackTotals.values()].reduce((s, n) => s + n, 0);
        if (totalWeight > 0) {
          const sorted = [...fallbackTotals.entries()].sort((a, b) => b[1] - a[1]);
          const top = sorted.slice(0, 6);
          const rest = sorted.slice(6).reduce((s, [, b]) => s + b, 0);
          languages = top.map(([name, bytes]) => ({
            name,
            bytes,
            percent: Number(((bytes / totalWeight) * 100).toFixed(1)),
          }));
          if (rest > 0) {
            const restPct = Number(((rest / totalWeight) * 100).toFixed(1));
            if (restPct > 0) languages.push({ name: 'Other', bytes: rest, percent: restPct });
          }
          languageRepoCount = fallbackCount;
          console.warn(
            `[telemetry] /languages partially rate-limited (${languageResult.repoCount}/${nonForkCount}); used primary language weights across ${fallbackCount} repos.`,
          );
        }
      }
    }

    const resolvedTransmissions =
      transmissions.length > 0
        ? transmissions
        : existing &&
            existing.username === GITHUB_USERNAME &&
            Array.isArray(existing.transmissions)
          ? existing.transmissions
          : [];

    const resolvedSignal =
      signal ??
      (existing &&
      existing.username === GITHUB_USERNAME &&
      existing.signal?.days?.length > 0
        ? existing.signal
        : null);

    const hasAnyData =
      Boolean(resolvedSignal?.days?.length) ||
      transmissions.length > 0 ||
      activeSystems.length > 0 ||
      languages.length > 0;

    if (!hasAnyData) {
      if (existing) {
        console.warn(
          '[telemetry] No fresh telemetry data returned; keeping last good telemetry.json.',
        );
      } else {
        console.warn(
          '[telemetry] No telemetry data returned and no cache available; panel will stay hidden.',
        );
      }
      return;
    }

    const payload = {
      username: GITHUB_USERNAME,
      syncedAt: new Date().toISOString(),
      signal: resolvedSignal,
      transmissions: resolvedTransmissions,
      activeSystems,
      languages,
      languageRepoCount,
    };

    await mkdir(dirname(OUTPUT_PATH), { recursive: true });
    await writeFile(OUTPUT_PATH, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
    console.log(
      `[telemetry] Wrote telemetry.json for ${GITHUB_USERNAME}: ${
        activeSystems.length
      } systems, ${transmissions.length} commits, ${languages.length} languages, signal=${
        resolvedSignal ? resolvedSignal.totalContributions : 'unavailable'
      }`,
    );
  } catch (err) {
    console.warn(`[telemetry] Fetch failed: ${err.message}`);
    if (existing) {
      console.warn(
        '[telemetry] Keeping existing public/telemetry.json from last successful sync.',
      );
    } else {
      console.warn(
        '[telemetry] No previous telemetry.json found; continuing build with panel hidden.',
      );
    }
    // Never break the build on a GitHub outage or rate limit.
    process.exitCode = 0;
  }
}

main();
