import { useRef, useState } from 'react';
import Editor from '@monaco-editor/react';
import { Play, Plus, Trash2 } from 'lucide-react';
import { questions, ai } from '../api/index.js';
import { useDark } from '../lib/theme.js';
import { errorText } from '../lib/toast.js';
import { LANGUAGES } from '../lib/words.js';
import Markdown from './Markdown.jsx';
import { Menu, MenuItem } from './ui.jsx';

const nameOf = Object.fromEntries(LANGUAGES);
const Out = ({ label, children, tone = '' }) => <div className="min-w-0"><span className="block text-[15px] text-soft">{label}</span><pre className={`max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-card border border-rule bg-well p-2 font-mono text-[15px] leading-normal ${tone}`}>{children}</pre></div>;

export default function CodeTab({ draft, set, flush }) {
  const dark = useDark();
  const examples = draft.codeExamples || [];
  const cases = draft.testCases || [];
  const [lang, setLang] = useState(examples[0]?.language || '');
  const [stdin, setStdin] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [tests, setTests] = useState(null);
  const [text, setText] = useState('');
  const current = examples.find((c) => c.language === lang);
  const latest = useRef(); latest.current = { examples, lang };

  const change = (code) => { const { examples: e, lang: l } = latest.current; set('codeExamples', e.map((c) => (c.language === l ? { language: l, code: code || '' } : c))); };
  const pick = (l) => { setLang(l); setResult(null); setTests(null); setText(''); };
  const add = (l) => { set('codeExamples', [...examples, { language: l, code: '' }]); pick(l); };
  const remove = () => { if (current.code.trim() && !window.confirm(`Delete the ${nameOf[lang]} code?`)) return; const rest = examples.filter((c) => c.language !== lang); set('codeExamples', rest); pick(rest[0]?.language || ''); };
  const setCase = (i, k, v) => { setTests(null); set('testCases', cases.map((c, n) => (n === i ? { ...c, [k]: v } : c))); };
  const job = (name, fn) => async () => { if (busy) return; setBusy(name); setError(''); try { await fn(); } catch (e) { setError(errorText(e)); } setBusy(''); };

  const run = job('run', async () => { setTests(null); setResult(await questions.run({ language: lang, code: current.code, stdin })); });
  const test = job('test', async () => { setResult(null); setTests(await questions.test({ language: lang, code: current.code, cases })); });
  const explain = job('explain', async () => { await flush(); setText(await ai.explain(draft._id, lang)); });
  const left = LANGUAGES.filter(([l]) => !examples.some((c) => c.language === l));
  const failed = result && (result.compile?.code || result.run?.code || result.run?.signal);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        {examples.map((c) => <button key={c.language} type="button" aria-pressed={c.language === lang} onClick={() => pick(c.language)} className={`btn ${c.language === lang ? 'border-ink bg-mark text-[#14223d]' : ''}`}>{nameOf[c.language]}</button>)}
        {left.length > 0 && <Menu label={examples.length ? 'Language' : 'Add your solution'} icon={<Plus size={17} />} align="left" className={`btn ${examples.length ? '' : 'btn-pen'}`}>{(close) => left.map(([l, n]) => <MenuItem key={l} onClick={() => { add(l); close(); }}>{n}</MenuItem>)}</Menu>}
        {current && <button type="button" className="btn btn-plain btn-icon ml-auto text-soft" onClick={remove} aria-label={`Delete the ${nameOf[lang]} code`}><Trash2 size={18} /></button>}
      </div>
      {!current && <p className="text-soft">Write a solution here and run it. You can keep one for each language.</p>}
      {current && <>
        <div className="overflow-hidden rounded-card border border-rule">
          <Editor key={lang} height="380px" language={lang} value={current.code} onChange={change} theme={dark ? 'vs-dark' : 'light'} loading={<span className="text-soft">Opening the editor</span>}
            options={{ minimap: { enabled: false }, fontSize: 15, fontFamily: '"JetBrains Mono Variable", monospace', scrollBeyondLastLine: false, automaticLayout: true, tabSize: 2, padding: { top: 12, bottom: 12 }, ariaLabel: `${nameOf[lang]} code` }} />
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-pen" onClick={run} disabled={!!busy || !current.code.trim()}><Play size={16} />{busy === 'run' ? 'Running' : 'Run'}</button>
          {cases.length > 0 && <button type="button" className="btn" onClick={test} disabled={!!busy || !current.code.trim()}>{busy === 'test' ? 'Testing' : `Run ${cases.length} test ${cases.length === 1 ? 'case' : 'cases'}`}</button>}
          <button type="button" className="btn" onClick={explain} disabled={!!busy || !current.code.trim()}>{busy === 'explain' ? 'Reading your code' : 'Explain this code'}</button>
        </div>
        <details><summary className="cursor-pointer font-semibold text-pen">Input for the program</summary><textarea className="input mt-2 font-mono text-[15px]" rows={3} value={stdin} onChange={(e) => setStdin(e.target.value)} aria-label="Input for the program" placeholder="What the program reads from standard input" /></details>
        <div aria-live="polite" className="space-y-3">
          {error && <p className="text-red">{error}</p>}
          {result && <div className="space-y-2">
            <p className={`font-semibold ${failed ? 'text-red' : 'text-green'}`}>{result.run?.signal === 'SIGKILL' ? 'Stopped: it ran too long or used too much memory' : failed ? 'It ended with an error' : 'It ran'}</p>
            {result.compile?.code ? <Out label="Compiler" tone="text-red">{result.compile.stderr || result.compile.stdout}</Out> : <><Out label="Output">{result.run?.stdout || '(nothing printed)'}</Out>{result.run?.stderr && <Out label="Errors" tone="text-red">{result.run.stderr}</Out>}</>}
          </div>}
          {tests?.compileError && <Out label="It does not compile" tone="text-red">{tests.compileError}</Out>}
          {tests && !tests.compileError && <p className={`font-display text-xl font-semibold ${tests.passed === cases.length ? 'text-green' : 'text-red'}`}>{tests.passed} of {tests.results.length} passed</p>}
        </div>
        {text && <div className="border-l-4 border-mark pl-4"><Markdown>{text}</Markdown></div>}
      </>}
      <section className="border-t border-rule pt-4">
        <h3 className="text-lg">Test cases</h3>
        <p className="mb-3 text-[15px] text-soft">Your program reads the input and prints the answer. Spaces at the end of a line do not matter.</p>
        <ol className="space-y-4">
          {cases.map((c, i) => {
            const r = tests?.results?.[i];
            return (
              <li key={i} className={`border-l-4 pl-3 ${r ? (r.pass ? 'border-green' : 'border-red') : 'border-rule'}`}>
                <div className="flex items-center gap-3"><span className="font-semibold">Case {i + 1}</span>{r && <span className={`font-semibold ${r.pass ? 'text-green' : 'text-red'}`}>{r.pass ? 'Passed' : 'Failed'}</span>}
                  <button type="button" className="ml-auto p-1.5 text-soft hover:text-red" onClick={() => { setTests(null); set('testCases', cases.filter((_, n) => n !== i)); }} aria-label={`Delete case ${i + 1}`}><Trash2 size={17} /></button></div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {[['input', 'Input'], ['expected', 'Expected output']].map(([k, l]) => <label key={k} className="text-[15px] text-soft">{l}<textarea className="input font-mono text-[15px]" rows={2} maxLength={5000} value={c[k]} onChange={(e) => setCase(i, k, e.target.value)} /></label>)}
                </div>
                {r && !r.pass && <div className="mt-2">{r.error ? <Out label="Error" tone="text-red">{r.error}</Out> : <Out label="Your program printed">{r.actual || '(nothing)'}</Out>}</div>}
              </li>
            );
          })}
        </ol>
        {cases.length < 10 && <button type="button" className="btn mt-3" onClick={() => { setTests(null); set('testCases', [...cases, { input: '', expected: '' }]); }}><Plus size={17} />Test case</button>}
      </section>
    </div>
  );
}
