// Turns a Markdown file with interview preparation into question cards.
// Every heading that has text below it becomes a card; the heading above it is the topic.

const NUMBER = /^(?:(?:Q|S|Question)\s*\d*\s*(\([^)]*\))?\s*[.:)]\s*|\d+(?:\.\d+)*[.)]\s+|\d+\.\d+(?:\.\d+)*\s+)/i;
const ASKED = /^(?:Q|S|Question)\s*\d*\s*(?:\([^)]*\))?\s*[.:)]/i;
const CONTENTS = /^(table of )?contents$|^toc$|^index$/i;

const plain = (s) => s.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\*\*|`/g, '').replace(/\s+/g, ' ').trim();
function titleOf(raw) {
  const t = plain(raw);
  const extra = t.match(NUMBER)?.[1]; // "Q17 (Vue). computed or watch?" keeps "(Vue)"
  const text = t.replace(NUMBER, '').replace(/^["“]([^"“”]+)["”]$/, '$1') || t;
  return extra ? `${text} ${extra}` : text;
}
const topicOf = (raw) => titleOf(raw).replace(/\s*\([^)]*\)\s*$/, '').slice(0, 80);
const tidy = (lines) => lines.join('\n').replace(/^(\s*\n)+/, '').replace(/(\n\s*(-{3,}|\*{3,}|_{3,})?\s*)+$/, '').replace(/^\s*(-{3,}|\*{3,}|_{3,})\s*$/, '').trimEnd();

// Calls fn for each line, and says if the line is inside a ``` block, where # is not a heading
function walk(lines, fn) {
  let fence = null;
  lines.forEach((line, i) => {
    const mark = line.match(/^\s{0,3}(`{3,}|~{3,})(.*)$/);
    const inside = !!fence;
    if (mark && !fence) fence = mark[1];
    else if (mark && mark[1][0] === fence[0] && mark[1].length >= fence.length && !mark[2].trim()) fence = null;
    fn(line, inside || !!mark, i);
  });
}

function tree(lines) {
  const root = { level: 0, raw: '', body: [], children: [] };
  const path = [root];
  walk(lines, (line, code, i) => {
    let level = 0; let raw = '';
    if (!code) {
      const h = line.match(/^ {0,3}(#{1,6})\s+(.+?)\s*#*\s*$/);
      if (h) { level = h[1].length; raw = h[2]; }
      // The other way to write a heading: a line of = or - under the text
      else if (/^=+\s*$/.test(line) && lines[i - 1]?.trim()) { level = 1; raw = path.at(-1).body.pop(); }
      if (level && !raw?.trim()) level = 0;
    }
    if (!level) { path.at(-1).body.push(line); return; }
    while (path.at(-1).level >= level) path.pop();
    const node = { level, raw, line, body: [], children: [] };
    path.at(-1).children.push(node); path.push(node);
  });
  return root;
}

// Questions written as a bold line or "Q1. ..." instead of a heading
function split(lines, numbers) {
  const at = [];
  walk(lines, (line, code, i) => {
    const t = line.trim();
    const bold = t.match(/^(?:\d+[.)]\s*)?\*\*(.+?)\*\*:?$/)?.[1];
    if (!code && (ASKED.test(plain(t)) && plain(t).length > 5 || (bold && /\?$/.test(bold)) || (numbers && /^\d+[.)]\s.+\?\**$/.test(t)))) at.push(i);
  });
  if (at.length < 2) return null;
  return { before: lines.slice(0, at[0]), parts: at.map((n, k) => ({ raw: lines[n], body: lines.slice(n + 1, at[k + 1]).map((l, j) => (j ? l : l.replace(/^\s*(\*\*)?(A|Ans|Answer)\s*[.:]\s*(\*\*)?\s*/i, ''))) })) };
}

export function readMarkdown(text, fileName = '') {
  const lines = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').replace(/^---\n[\s\S]*?\n---\n/, '').split('\n');
  const root = tree(lines);
  // One big title at the top is the name of the file, not a topic
  const single = root.children.length === 1 && root.children[0].level === 1 && root.children[0].children.length ? root.children[0] : null;
  const top = single || root;
  const fromFile = fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  const name = ((single && titleOf(single.raw)) || fromFile || 'Uploaded questions').slice(0, 100);

  const cards = [];
  const seen = new Set();
  const add = (raw, body, topics) => {
    const theoryAnswer = tidy(body);
    const full = titleOf(raw);
    if (!full) return;
    const topic = topics.at(-1) || name.slice(0, 80);
    let title = full.slice(0, 200);
    if (seen.has(title.toLowerCase())) title = `${full.slice(0, 110)} (${topic})`;
    for (let n = 2; seen.has(title.toLowerCase()); n++) title = `${full.slice(0, 110)} (${topic} ${n})`;
    seen.add(title.toLowerCase());
    cards.push({ title, topic, theoryAnswer, description: full.length > 200 ? full : '', tags: topics.slice(0, -1).map((t) => t.toLowerCase()) });
  };
  const asked = (n) => /\?\W*$/.test(plain(n.raw)) || ASKED.test(plain(n.raw));
  const anyAsked = (n) => n.children.some((c) => asked(c) || anyAsked(c));
  const all = (n) => [...n.body, ...n.children.flatMap((c) => [c.line || `# ${c.raw}`, ...all(c)])];
  const leaf = (raw, body, topics) => {
    const inner = split(body, false);
    if (!inner) { if (tidy(body)) add(raw, body, topics); return; }
    if (tidy(inner.before)) add(`${titleOf(raw)}: notes`, inner.before, [...topics, topicOf(raw)]);
    inner.parts.forEach((p) => add(p.raw, p.body, [...topics, topicOf(raw)]));
  };
  const visit = (n, topics) => {
    if (CONTENTS.test(titleOf(n.raw))) return;
    // A question whose answer has headings of its own stays one card
    if (!n.children.length) leaf(n.raw, n.body, topics);
    else if (asked(n) && !anyAsked(n)) add(n.raw, all(n), topics);
    else {
      const inside = [...topics, topicOf(n.raw)];
      if (tidy(n.body)) add(`${titleOf(n.raw)}: notes`, n.body, inside);
      n.children.forEach((c) => visit(c, inside));
    }
  };

  if (!root.children.length) { // no headings at all
    const parts = split(lines, true);
    if (parts) { if (tidy(parts.before)) add('Notes', parts.before, []); parts.parts.forEach((p) => add(p.raw, p.body, [])); }
    else if (tidy(lines)) add(name, lines, []);
  } else {
    if (tidy(top.body)) add(`${name}: notes`, top.body, []);
    top.children.forEach((c) => visit(c, []));
  }
  return { name, questions: cards };
}
