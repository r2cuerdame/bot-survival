import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const HOME = os.homedir();
const STATE = path.join(HERE, 'state');
const OUT = path.join(STATE, 'usage.json');
const LAST_GOOD = path.join(STATE, 'last-good.json');

const readJson = (p) => { try { return JSON.parse(fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, '')); } catch { return null; } };
const localAccounts = readJson(path.join(HERE, 'accounts.json'));
const CLAUDE_ACCOUNTS = Array.isArray(localAccounts?.claude) && localAccounts.claude.length
  ? localAccounts.claude
  : [{ id: 'claude-1', name: 'Claude', dir: '.claude' }];

const READERS = [
  { id: 'codex', file: 'codex.ps1', prefix: '', placeholder: ['Codex'] },
  { id: 'agy', file: 'agy.ps1', prefix: 'agy · ', placeholder: ['Gemini Models', 'Claude and GPT models'] },
];

const READER_ERRORS = {
  no_sessions: '세션 폴더 없음',
  no_record: '최근 한도 기록 없음',
  access_denied: '접근 거부',
  locked: '로그 사용 중 · 잠시 뒤 다시',
  not_found: '실행 파일·파일 없음',
  run_failed: '실행 실패',
  timeout: '읽기 시간 초과',
  no_data: '사용량 항목 없음',
  read_failed: '읽기 실패',
};
const readerError = (e) => (e ? (Object.hasOwn(READER_ERRORS, String(e)) ? READER_ERRORS[String(e)] : '읽기 실패') : null);

const clampPct = (n) => Math.max(0, Math.min(100, Math.round(n)));

function claudeWindow(kind, label, w) {
  if (!w || typeof w.utilization !== 'number') return null;
  const used = typeof w.utilization_precise === 'number' ? w.utilization_precise : w.utilization;
  const remainingPct = clampPct(100 - used);
  const blocked = remainingPct <= 0 || !!w.locked_reason;
  return { kind, label, remainingPct, resetsAt: w.resets_at ? new Date(w.resets_at).toISOString() : null, state: blocked ? 'blocked' : 'ok' };
}

async function readClaude(acc) {
  const base = { id: acc.id, name: acc.name, windows: [], error: null };
  const dir = path.join(HOME, acc.dir);
  if (!fs.existsSync(dir)) return acc.optional ? null : { ...base, error: '폴더 없음' };
  const cred = readJson(path.join(dir, '.credentials.json'))?.claudeAiOauth;
  if (!cred?.accessToken) return { ...base, error: '로그인 정보 없음' };
  if (cred.expiresAt && cred.expiresAt < Date.now()) return { ...base, error: '토큰 만료 · 그 계정 CLI 켜면 갱신' };
  let res;
  try {
    res = await fetch('https://api.anthropic.com/api/oauth/usage', {
      headers: { Authorization: `Bearer ${cred.accessToken}`, 'anthropic-beta': 'oauth-2025-04-20', 'User-Agent': 'llm-usage-widget/1.0' },
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    return { ...base, error: '네트워크 오류' };
  }
  if (res.status === 401 || res.status === 403) return { ...base, error: '인증 만료 · 그 계정 CLI 켜면 갱신' };
  if (res.status === 429) return { ...base, error: '조회 제한 · 잠시 뒤 다시' };
  if (!res.ok) return { ...base, error: `조회 실패 (${res.status})` };
  let j;
  try { j = await res.json(); } catch { return { ...base, error: '응답 해석 실패' }; }
  const wins = [claudeWindow('week', '주간', j.seven_day), claudeWindow('5h', '5시간', j.five_hour)];
  for (const l of Array.isArray(j.limits) ? j.limits : []) {
    if (l?.kind !== 'weekly_scoped' || !(l.percent > 0)) continue;
    const model = l.scope?.model?.display_name || l.scope_key || '모델';
    wins.push(claudeWindow('week', `주간·${model}`, { utilization: l.percent, utilization_precise: l.percent_precise, resets_at: l.resets_at }));
  }
  return { ...base, windows: wins.filter(Boolean) };
}

function runReader(r) {
  const file = path.join(HERE, 'readers', r.file);
  if (!fs.existsSync(file)) return Promise.resolve(r.placeholder.map((name, i) => ({ id: `${r.id}-${i}`, name: r.prefix + name, windows: [], error: null, pending: true })));
  return new Promise((resolve) => {
    const fail = (msg) => resolve(r.placeholder.map((name, i) => ({ id: `${r.id}-${i}`, name: r.prefix + name, windows: [], error: msg })));
    let out = '';
    let done = false;
    const p = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', file], { windowsHide: true, cwd: HERE });
    const timer = setTimeout(() => { if (!done) { done = true; try { p.kill(); } catch {} fail('읽기 시간 초과'); } }, 30000);
    p.stdout.on('data', (d) => { out += d.toString('utf8'); });
    p.stderr.on('data', () => {});
    p.on('error', () => { if (!done) { done = true; clearTimeout(timer); fail('읽기 스크립트 실행 실패'); } });
    p.on('close', () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      let arr;
      try { arr = JSON.parse(out.replace(/^\uFEFF/, '').trim()); } catch { return fail('읽기 결과 해석 실패'); }
      if (!Array.isArray(arr)) arr = [arr];
      resolve(arr.map((a, i) => ({
        id: `${r.id}-${i}`,
        name: r.prefix + String(a?.name ?? r.placeholder[i] ?? r.id).slice(0, 40),
        windows: (Array.isArray(a?.windows) ? a.windows : []).map((w) => ({
          kind: w?.kind === '5h' ? '5h' : 'week',
          label: w?.label ? String(w.label).slice(0, 16) : (w?.kind === '5h' ? '5시간' : '주간'),
          remainingPct: typeof w?.remainingPct === 'number' ? clampPct(w.remainingPct) : null,
          resetsAt: w?.resetsAt && !Number.isNaN(Date.parse(w.resetsAt)) ? new Date(w.resetsAt).toISOString() : null,
          state: ['ok', 'blocked', 'disabled'].includes(w?.state) ? w.state : 'ok',
        })).sort((x, y) => (x.kind === y.kind ? 0 : x.kind === 'week' ? -1 : 1)),
        observedAt: a?.observedAt && !Number.isNaN(Date.parse(a.observedAt)) ? new Date(a.observedAt).toISOString() : null,
        error: readerError(a?.error),
      })));
    });
  });
}

const readAt = new Date().toISOString();
const groups = await Promise.all([
  ...CLAUDE_ACCOUNTS.map(readClaude),
  ...READERS.map(runReader),
]);
const accounts = groups.flat().filter(Boolean);

const lastGood = readJson(LAST_GOOD) || {};
for (const a of accounts) {
  if (!a.error && !a.pending && a.windows.length) lastGood[a.id] = { readAt, windows: a.windows };
  else if (a.error && lastGood[a.id]) a.stale = lastGood[a.id];
}

fs.mkdirSync(STATE, { recursive: true });
const write = (p, obj) => { const tmp = `${p}.tmp`; fs.writeFileSync(tmp, JSON.stringify(obj, null, 1), 'utf8'); fs.renameSync(tmp, p); };
write(LAST_GOOD, lastGood);
write(OUT, { readAt, accounts });
