import { useEffect, useRef, useState } from 'react';
import { Mic, Square } from 'lucide-react';
import { toast } from '../lib/toast.js';

const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;

// Speech to text by the browser itself. Not shown where the browser has none (Firefox).
export default function MicButton({ onText, label = 'Speak' }) {
  const [on, setOn] = useState(false);
  const rec = useRef(null);
  const cb = useRef(onText);
  cb.current = onText;
  useEffect(() => () => { if (rec.current) { rec.current.onend = null; rec.current.abort(); } }, []);
  if (!Recognition) return null;
  const start = () => {
    const r = new Recognition();
    r.lang = navigator.language?.startsWith('en') ? navigator.language : 'en-IN';
    r.continuous = true;
    r.onresult = (e) => { for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) cb.current(e.results[i][0].transcript.trim()); };
    r.onerror = (e) => { if (e.error === 'not-allowed') toast('Allow the microphone in your browser to speak.', 'error'); else if (e.error !== 'no-speech' && e.error !== 'aborted') toast('The microphone stopped. Try again or type.', 'error'); };
    r.onend = () => setOn(false);
    rec.current = r;
    try { r.start(); setOn(true); } catch { setOn(false); }
  };
  return <button type="button" className={`btn ${on ? 'border-red text-red' : ''}`} aria-pressed={on} onClick={() => (on ? rec.current.stop() : start())}>{on ? <Square size={17} /> : <Mic size={18} />}{on ? 'Stop' : label}</button>;
}
