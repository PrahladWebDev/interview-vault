import { useCallback, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { saveWhileClosing } from '../api/client.js';
import { questions } from '../api/index.js';
import { errorText, toast } from '../lib/toast.js';

// Saves still running for a question that was closed; opening it again waits for them
const running = new Map();
export const settled = (id) => running.get(id);

/**
 * The text on the page belongs to the page: answers from the server never overwrite it.
 * Only changed fields are sent, a moment after the last key, and one request at a time.
 */
export function useDraft(question) {
  const id = question._id;
  const qc = useQueryClient();
  const [draft, setDraft] = useState(question);
  const [state, setState] = useState('saved'); // saved | waiting | saving | error | title
  const changed = useRef({});
  const timer = useRef(null);
  const job = useRef(null);
  const sent = useRef(null); // the fields of the request that is running
  const alive = useRef(true);

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    if (job.current) return job.current.then((ok) => (ok && Object.keys(changed.current).length ? flush() : ok));
    const { title, ...rest } = changed.current;
    const noTitle = title !== undefined && !title.trim();
    const body = noTitle ? rest : changed.current;
    if (!Object.keys(body).length) { if (noTitle) setState('title'); return Promise.resolve(!noTitle); }
    changed.current = noTitle ? { title } : {};
    setState('saving');
    sent.current = body;
    job.current = questions.save(id, body).then(() => {
      if (!Object.keys(changed.current).length) setState('saved'); else setState(noTitle ? 'title' : 'waiting');
      ['questions', 'summary', 'facets', 'topics', 'companies', 'graph', 'collection'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
      return true;
    }, (e) => {
      changed.current = { ...body, ...changed.current };
      setState('error');
      toast(alive.current ? `Not saved: ${errorText(e)}` : `Your last change to “${question.title}” was not saved. ${errorText(e)}`, 'error');
      return false;
    }).finally(() => { job.current = null; sent.current = null; if (running.get(id) === mine) running.delete(id); });
    const mine = job.current;
    running.set(id, mine);
    return mine;
  }, [id, qc, question.title]);

  const set = useCallback((field, value) => {
    changed.current[field] = value;
    setDraft((d) => ({ ...d, [field]: value }));
    setState('waiting');
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, 1200);
  }, [flush]);

  // Star, solved and revision come from the server
  const merge = useCallback((q) => setDraft((d) => ({ ...d, favorite: q.favorite, solved: q.solved, revision: q.revision })), []);

  useEffect(() => {
    alive.current = true;
    const warn = (e) => { if (Object.keys(changed.current).length || job.current) { flush(); e.preventDefault(); e.returnValue = ''; } };
    // The browser stops normal requests when the page closes; this kind goes on
    const closing = () => { const body = { ...sent.current, ...changed.current }; if (body.title !== undefined && !body.title.trim()) delete body.title; if (Object.keys(body).length) saveWhileClosing(id, body); };
    const hidden = () => { if (document.visibilityState === 'hidden') flush(); };
    const keys = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); flush(); } };
    window.addEventListener('beforeunload', warn); window.addEventListener('pagehide', closing); document.addEventListener('visibilitychange', hidden); document.addEventListener('keydown', keys);
    return () => {
      alive.current = false;
      window.removeEventListener('beforeunload', warn); window.removeEventListener('pagehide', closing); document.removeEventListener('visibilitychange', hidden); document.removeEventListener('keydown', keys);
      flush();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return { draft, set, merge, flush, state };
}
