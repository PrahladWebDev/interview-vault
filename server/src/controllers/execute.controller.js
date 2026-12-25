import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';

// Wires up real "Run code" execution using Piston (https://github.com/engineer-man/piston),
// a free, sandboxed multi-language execution API. Points at our own self-hosted
// instance, which sits behind Nginx requiring an X-Compiler-Key header (see
// PISTON_SECRET). We resolve a runtime version dynamically (and cache it) instead
// of hardcoding version numbers that go stale.
const PISTON_BASE = process.env.PISTON_URL || 'https://compiler.prahladsingh.in/api/v2';
const PISTON_SECRET = process.env.PISTON_SECRET;

if (!PISTON_SECRET) {
  console.warn('[execute] PISTON_SECRET is not set — requests to the compiler will get a 403.');
}

function pistonHeaders(extra = {}) {
  return {
    ...extra,
    ...(PISTON_SECRET ? { 'X-Compiler-Key': PISTON_SECRET } : {}),
  };
}

const LANGUAGE_HINTS = {
  javascript: ['javascript', 'node', 'js'],
  typescript: ['typescript', 'ts'],
  python: ['python', 'py'],
  java: ['java'],
  cpp: ['cpp', 'c++'],
  go: ['go', 'golang'],
  rust: ['rust', 'rs'],
};

const FILE_NAMES = {
  javascript: 'main.js',
  typescript: 'main.ts',
  python: 'main.py',
  java: 'Main.java',
  cpp: 'main.cpp',
  go: 'main.go',
  rust: 'main.rs',
};

const MAX_CODE_LENGTH = 20000;
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

let runtimesCache = null;
let runtimesCacheAt = 0;

async function readErrorDetail(response) {
  try {
    const text = await response.text();
    try {
      const json = JSON.parse(text);
      return json.message || text;
    } catch {
      return text;
    }
  } catch {
    return '';
  }
}

async function getRuntimes() {
  const now = Date.now();
  if (runtimesCache && now - runtimesCacheAt < CACHE_TTL_MS) return runtimesCache;

  let response;
  try {
    response = await fetch(`${PISTON_BASE}/runtimes`, { headers: pistonHeaders(), signal: AbortSignal.timeout(10000) });
  } catch (err) {
    console.error('[execute] Failed to reach Piston runtimes endpoint:', err.message);
    throw new ApiError(502, 'Could not reach the code execution service. Try again in a moment.');
  }
  if (response.status === 403) {
    console.error('[execute] Piston rejected the runtimes request (403) — check PISTON_SECRET matches the Nginx config.');
    throw new ApiError(502, 'The code execution service rejected the request. Check server configuration.');
  }
  if (!response.ok) {
    const detail = await readErrorDetail(response);
    console.error(`[execute] Piston runtimes fetch failed (${response.status}):`, detail);
    throw new ApiError(502, 'Could not reach the code execution service. Try again in a moment.');
  }

  const data = await response.json();
  runtimesCache = data;
  runtimesCacheAt = now;
  return data;
}

function resolveRuntime(runtimes, language) {
  const hints = LANGUAGE_HINTS[language];
  if (!hints) return null;
  return runtimes.find(
    (rt) => hints.includes(rt.language) || (rt.aliases || []).some((alias) => hints.includes(alias))
  );
}

async function run(runtime, language, code, stdin) {
  let res;
  try {
    res = await fetch(`${PISTON_BASE}/execute`, {
      method: 'POST',
      headers: pistonHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        language: runtime.language, version: runtime.version, files: [{ name: FILE_NAMES[language] || 'main.txt', content: code }], stdin, compile_timeout: 3000, run_timeout: 3000,
      }),
      signal: AbortSignal.timeout(20000),
    });
  } catch {
    throw new ApiError(502, 'The code execution service is unreachable right now.');
  }
  if (res.status === 429) throw new ApiError(429, 'The code execution service is busy. Wait a few seconds and try again.');
  if (res.status === 403) {
    console.error('[execute] Piston rejected the request (403): check PISTON_SECRET matches the Nginx config.');
    throw new ApiError(502, 'The code execution service rejected the request. Check server configuration.');
  }
  if (!res.ok) {
    const detail = await readErrorDetail(res);
    console.error(`[execute] Piston execute failed (${res.status}) for ${language}:`, detail);
    throw new ApiError(502, `The code execution service returned an error${detail ? `: ${detail.slice(0, 200)}` : ` (status ${res.status}).`}`);
  }
  const r = await res.json();
  return {
    compile: r.compile ? { stdout: r.compile.stdout ?? '', stderr: r.compile.stderr ?? '', code: r.compile.code ?? null } : null,
    run: { stdout: r.run?.stdout ?? '', stderr: r.run?.stderr ?? '', output: r.run?.output ?? '', code: r.run?.code ?? null, signal: r.run?.signal ?? null },
  };
}

async function prepare({ language, code }) {
  if (!language || !Object.hasOwn(LANGUAGE_HINTS, language)) throw ApiError.badRequest(`Unsupported language: ${language}`);
  if (typeof code !== 'string' || !code.trim()) throw ApiError.badRequest('Code must not be empty.');
  if (code.length > MAX_CODE_LENGTH) throw ApiError.badRequest(`Code is too long to run (max ${MAX_CODE_LENGTH} characters).`);
  const runtime = resolveRuntime(await getRuntimes(), language);
  if (!runtime) throw new ApiError(503, `No execution runtime is currently available for ${language}.`);
  return runtime;
}

export const executeCode = asyncHandler(async (req, res) => {
  const { language, code, stdin = '' } = req.body;
  if (typeof stdin !== 'string') throw ApiError.badRequest('stdin must be a string.');
  const runtime = await prepare(req.body);
  res.json({ success: true, result: { language: runtime.language, version: runtime.version, ...(await run(runtime, language, code, stdin)) } });
});

// Spaces at line ends and empty lines at the end do not make an answer wrong
const tidy = (s) => String(s).replace(/\r/g, '').split('\n').map((l) => l.trimEnd()).join('\n').trimEnd();

export const runTests = asyncHandler(async (req, res) => {
  const { language, code } = req.body;
  const cases = Array.isArray(req.body.cases) ? req.body.cases.slice(0, 10) : [];
  if (!cases.length) throw ApiError.badRequest('Add at least one test case.');
  const runtime = await prepare(req.body);
  const results = [];
  for (const c of cases) { // one by one: the sandbox is shared with other projects
    const r = await run(runtime, language, code, String(c.input ?? ''));
    if (r.compile && r.compile.code) return res.json({ success: true, compileError: r.compile.stderr || r.compile.stdout, results: [], passed: 0 });
    const error = r.run.signal === 'SIGKILL' ? 'Stopped: it ran too long or used too much memory' : r.run.stderr;
    results.push({ pass: r.run.code === 0 && tidy(r.run.stdout) === tidy(c.expected ?? ''), actual: r.run.stdout.slice(0, 5000), error: String(error || '').slice(0, 2000) });
  }
  return res.json({ success: true, results, passed: results.filter((r) => r.pass).length });
});
