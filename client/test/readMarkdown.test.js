import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readMarkdown } from '../src/lib/readMarkdown.js';

const titles = (t, f) => readMarkdown(t, f).questions.map((q) => q.title);

test('headings become cards with their topic; the contents list is skipped', () => {
  const r = readMarkdown('# My prep\r\n> read daily\n\n---\n## Table of Contents\n1. [x](#x)\n\n## 1. JavaScript (core)\nintro\n\n### Q1. `var` or `let`?\n| a | b |\n|---|---|\n\n---\n\n### Q2 (Vue). What is `ref`?\nIt is...\n## 8. DevOps\n### 8.2 Linux (important)\n#### Q1. What is SSH?\nkeys\n');
  assert.equal(r.name, 'My prep');
  assert.deepEqual(r.questions.map((q) => [q.title, q.topic, q.tags.join()]), [['My prep: notes', 'My prep', ''], ['JavaScript (core): notes', 'JavaScript', ''], ['var or let?', 'JavaScript', ''], ['What is ref? (Vue)', 'JavaScript', ''], ['What is SSH?', 'Linux', 'devops']]);
  assert.equal(r.questions[2].theoryAnswer, '| a | b |\n|---|---|');
});
test('a # inside a code block is not a heading', () => {
  const r = readMarkdown('# T\n## A script\n```bash\n# deploy.sh\nset -e\n```\n~~~\n# x\n~~~\n## Next\ny');
  assert.deepEqual(r.questions.map((q) => q.title), ['A script', 'Next']);
  assert.match(r.questions[0].theoryAnswer, /# deploy\.sh[\s\S]*# x/);
});
test('an answer with headings of its own stays one card', () => {
  const r = readMarkdown('# T\n## What is Docker?\nBoxes\n### Example\nrun it\n## What is Git?\nx');
  assert.equal(r.questions.length, 2); assert.match(r.questions[0].theoryAnswer, /### Example\nrun it/);
});
test('files without headings, and bold questions under a heading', () => {
  assert.deepEqual(titles('Q1. What is REST?\nAns: a style\n\nQ2: What is SOAP?\nold'), ['What is REST?', 'What is SOAP?']);
  assert.equal(readMarkdown('Q1. What is REST?\nAns: a style\nQ2. b c?\nd').questions[0].theoryAnswer, 'a style');
  assert.deepEqual(titles('1. What is a pod?\nsmall\n2. What is a node?\nbig'), ['What is a pod?', 'What is a node?']);
  assert.deepEqual(readMarkdown('# K8s\n**What is a pod?**\nsmall\n\n**What is a node?**\nbig').questions.map((q) => q.topic), ['K8s', 'K8s']);
  assert.deepEqual(titles('just some text', 'my-notes.md'), ['my notes']);
  assert.deepEqual(titles('  \n'), []);
});
test('the same question twice gets two different titles; long ones are kept whole', () => {
  assert.deepEqual(titles('# T\n## A\n### Commands\nx\n## B\n### Commands\ny\n### Commands\nz'), ['Commands', 'Commands (B)', 'Commands (B 2)']);
  const long = `Why ${'very '.repeat(60)}long?`;
  const q = readMarkdown(`# T\n## ${long}\nx`).questions[0];
  assert.equal(q.title.length, 200); assert.equal(q.description, long);
});
