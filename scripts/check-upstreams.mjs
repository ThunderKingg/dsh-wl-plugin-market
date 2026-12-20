#!/usr/bin/env node
/**
 * Check curated third-party plugins for upstream updates.
 *
 * Usage:
 *   node scripts/check-upstreams.mjs
 *   node scripts/check-upstreams.mjs --json
 *   node scripts/check-upstreams.mjs --fail-on-update
 *
 * npm plugins are compared with the registry's latest dist-tag.
 * Git plugins are compared with the HEAD of the configured upstream ref.
 * No dependencies are required; only Node.js and, for repository checks, Git.
 */
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ARGS = new Set(process.argv.slice(2));
const FAIL_ON_UPDATE = ARGS.has('--fail-on-update');
const JSON_MODE = ARGS.has('--json');
const KNOWN_ARGS = new Set(['--fail-on-update', '--json']);
const unknownArgs = [...ARGS].filter(arg => !KNOWN_ARGS.has(arg));

if (unknownArgs.length > 0) {
  console.error(`未知参数：${unknownArgs.join(' ')}`);
  process.exit(1);
}

async function readJson(relativePath) {
  return JSON.parse(await readFile(path.join(ROOT, relativePath), 'utf8'));
}

function parseSemver(input) {
  const match = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/u.exec(input);
  if (!match) throw new Error(`不是有效的 SemVer 版本：${input}`);
  return {
    core: [Number(match[1]), Number(match[2]), Number(match[3])],
    prerelease: match[4] ? match[4].split('.') : [],
  };
}

function compareSemver(left, right) {
  const a = parseSemver(left);
  const b = parseSemver(right);
  for (let i = 0; i < 3; i++) {
    if (a.core[i] !== b.core[i]) return a.core[i] < b.core[i] ? -1 : 1;
  }
  if (a.prerelease.length === 0 || b.prerelease.length === 0) {
    return a.prerelease.length === b.prerelease.length ? 0 : a.prerelease.length === 0 ? 1 : -1;
  }
  const length = Math.max(a.prerelease.length, b.prerelease.length);
  for (let i = 0; i < length; i++) {
    if (a.prerelease[i] === undefined) return -1;
    if (b.prerelease[i] === undefined) return 1;
    if (a.prerelease[i] === b.prerelease[i]) continue;
    const aNumeric = /^\d+$/u.test(a.prerelease[i]);
    const bNumeric = /^\d+$/u.test(b.prerelease[i]);
    if (aNumeric && bNumeric) return Number(a.prerelease[i]) < Number(b.prerelease[i]) ? -1 : 1;
    if (aNumeric !== bNumeric) return aNumeric ? -1 : 1;
    return a.prerelease[i] < b.prerelease[i] ? -1 : 1;
  }
  return 0;
}

function highestVersion(versions) {
  return versions.reduce((best, current) => (
    best === undefined || compareSemver(current, best) > 0 ? current : best
  ), undefined);
}

async function fetchJson(url) {
  const response = await fetch(url, {
    headers: {
      accept: 'application/json',
      'user-agent': 'dsh-wl-plugin-market-upstream-check',
    },
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status} ${url}`);
  return response.json();
}

function remoteHead(repository, ref) {
  const target = ref === 'HEAD' || ref.startsWith('refs/') ? ref : `refs/heads/${ref}`;
  let lastError;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const output = execFileSync('git', ['ls-remote', repository, target], {
        encoding: 'utf8',
        timeout: 30_000,
        env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
        stdio: ['ignore', 'pipe', 'pipe'],
      }).trim();
      if (output === '') throw new Error(`未找到上游引用 ${target}`);
      return {
        ref: target,
        commit: output.split(/\s+/u)[0],
      };
    } catch (error) {
      lastError = error;
      if (attempt < 3) {
        // Give a transient network failure a short pause before retrying.
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1_500);
      }
    }
  }
  const detail = lastError?.stderr?.toString().trim() || lastError?.message || String(lastError);
  throw new Error(detail);
}

async function checkPlugin(tracked, indexPlugin) {
  const indexedVersion = highestVersion(indexPlugin.versions.map(version => version.version));
  const indexed = indexPlugin.versions.find(version => version.version === indexedVersion);
  const registry = tracked.registry
    ?? indexed.source.registry
    ?? 'https://registry.npmjs.org/';
  const repository = tracked.repository
    ?? (indexed.source.type === 'git' ? indexed.source.url : undefined);
  const ref = tracked.ref ?? 'HEAD';
  const result = {
    name: indexPlugin.name,
    ownership: tracked.ownership,
    indexedVersion,
    indexedCommit: indexed.source.type === 'git' ? indexed.source.commit : undefined,
    status: 'up-to-date',
    updateAvailable: false,
    latestVersion: undefined,
    releaseTime: undefined,
    registry: indexed.source.type === 'npm' ? registry : undefined,
    repository,
    ref,
    head: undefined,
    warnings: [],
  };

  if (indexed.source.type === 'npm') {
    const base = registry.endsWith('/') ? registry : `${registry}/`;
    const packageUrl = new URL(indexPlugin.name.replace('/', '%2F'), base).href;
    const metadata = await fetchJson(packageUrl);
    const latest = metadata['dist-tags']?.latest;
    if (typeof latest !== 'string') throw new Error('npm registry 未返回 latest dist-tag');
    result.latestVersion = latest;
    result.releaseTime = metadata.time?.[latest];
    result.updateAvailable = compareSemver(latest, indexedVersion) > 0;
    result.status = result.updateAvailable ? 'update-available' : 'up-to-date';
  } else if (indexed.source.type === 'git') {
    if (!repository) throw new Error('缺少上游 Git 仓库地址');
    const head = remoteHead(repository, ref);
    result.head = head;
    result.updateAvailable = head.commit !== indexed.source.commit;
    result.status = result.updateAvailable ? 'commits-ahead' : 'up-to-date';
  } else {
    throw new Error(`不支持的索引来源类型：${String(indexed.source.type)}`);
  }

  // For npm plugins the repository HEAD is informational: an upstream may
  // commit before publishing a version. Failure to read it does not fail the check.
  if (indexed.source.type === 'npm' && repository) {
    try {
      result.head = remoteHead(repository, ref);
    } catch (error) {
      result.warnings.push(`无法读取上游仓库 HEAD：${error.message}`);
    }
  }
  return result;
}

function printHuman(report) {
  console.log('DSH 插件上游检查');
  console.log(`时间：${report.checkedAt}`);
  for (const result of report.results) {
    console.log('');
    console.log(result.name);
    console.log(`  索引已收录：${result.indexedVersion ?? '无'}`);
    if (result.latestVersion) {
      console.log(`  npm 最新版本：${result.latestVersion}${result.releaseTime ? `（${result.releaseTime}）` : ''}`);
    }
    if (result.head) {
      console.log(`  上游仓库：${result.repository} ${result.head.ref}@${result.head.commit.slice(0, 12)}`);
    }
    if (result.updateAvailable) {
      if (result.status === 'update-available') {
        console.log('  状态：发现新版本。请先确认兼容性并测试，再更新 index.json。');
      } else {
        console.log('  状态：上游有新提交。请确认是否影响该插件，再决定是否更新 index.json。');
      }
    } else {
      console.log('  状态：已是最新收录版本。');
    }
    for (const warning of result.warnings) console.log(`  提示：${warning}`);
  }
  for (const failure of report.failures) {
    console.log('');
    console.log(`${failure.name}：检查失败 - ${failure.error}`);
  }
  console.log('');
  if (report.failures.length > 0) console.log(`有 ${report.failures.length} 项检查失败。`);
  if (report.updates.length > 0) console.log(`共发现 ${report.updates.length} 项上游更新。`);
  else if (report.failures.length === 0) console.log('没有发现上游更新。');
}

try {
  const index = await readJson('index.json');
  const upstreams = await readJson('upstreams.json');
  if (!Array.isArray(upstreams.plugins)) throw new Error('upstreams.json 缺少 plugins 数组');

  const results = [];
  const failures = [];
  for (const tracked of upstreams.plugins) {
    const indexPlugin = index.plugins.find(plugin => plugin.name === tracked.name);
    if (!indexPlugin) {
      failures.push({ name: tracked.name, error: '该插件不在 index.json 中' });
      continue;
    }
    try {
      results.push(await checkPlugin(tracked, indexPlugin));
    } catch (error) {
      failures.push({ name: tracked.name, error: error.message });
    }
  }

  const report = {
    checkedAt: new Date().toISOString(),
    results,
    updates: results.filter(result => result.updateAvailable),
    failures,
  };
  if (JSON_MODE) console.log(JSON.stringify(report, null, 2));
  else printHuman(report);

  if (failures.length > 0) process.exitCode = 1;
  else if (report.updates.length > 0 && FAIL_ON_UPDATE) process.exitCode = 2;
} catch (error) {
  console.error(`检查失败：${error.message}`);
  process.exitCode = 1;
}
