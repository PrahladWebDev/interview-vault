// Needs a MongoDB. It uses its own database and deletes it afterwards:
//   TEST_MONGO_URI=mongodb://127.0.0.1:27017/iv_test npm test
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';

const MONGO = process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/iv_test';
assert.match(MONGO, /test/, 'The test database must have "test" in its name');

// ─── Stand-ins for Gemini, Piston, Telegram, LeetCode and the mail server ───────
const mails = [];
let lastPrompt = '';
const chats = [];
const fake = http.createServer((req, res) => {
  let b = '';
  req.on('data', (d) => { b += d; });
  req.on('end', () => {
    const body = b ? JSON.parse(b) : {};
    const send = (o, c = 200) => { res.writeHead(c, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
    if (req.url.includes('old-model')) return send({ error: { message: 'gone' } }, 404);
    if (req.url.includes(':generateContent')) {
      lastPrompt = JSON.stringify(body);
      const props = body.generationConfig.responseSchema?.properties || {};
      let out = 'Hello, how would you start?';
      if (props.betterAnswer) out = JSON.stringify({ score: 14, verdict: 'Fine', good: ['a'], missing: ['b'], wrong: [], betterAnswer: 'x', followUp: 'y' });
      if (props.overall) out = JSON.stringify({ overall: 6, knowledge: 7, problemSolving: 5, communication: 6, summary: 's', strengths: ['a'], improve: ['b'], practiceNext: ['c'] });
      if (props.questions) out = JSON.stringify({ questions: [{ title: 'What is REST?', topic: 'API', difficulty: 'Easy' }] });
      return send({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: out }] } }] });
    }
    if (req.url === '/runtimes') return send([{ language: 'javascript', version: '20', aliases: ['js'] }]);
    if (req.url === '/execute') return send({ run: { stdout: body.files[0].content.includes('echo') ? `${body.stdin}  \n` : 'no', stderr: '', code: 0, signal: null } });
    if (req.url.endsWith('/getUpdates')) return send({ ok: true, result: chats });
    if (req.url.endsWith('/sendMessage')) { mails.push(`TG ${body.chat_id} ${body.text}`); return send({ ok: true, result: {} }); }
    if (req.url === '/leetcode') return send({ data: { question: body.variables.s === 'two-sum' ? { title: 'Two Sum', difficulty: 'Easy', topicTags: [{ name: 'Array' }] } : null } });
    return send({}, 404);
  });
});
const smtp = net.createServer((s) => {
  let data = false; let mail = '';
  s.write('220 x\r\n');
  s.on('error', () => {});
  s.on('data', (x) => {
    const t = x.toString();
    if (data) { mail += t; if (mail.endsWith('\r\n.\r\n')) { mails.push(mail.replace(/=\r\n/g, '')); mail = ''; data = false; s.write('250 ok\r\n'); } return; }
    for (const l of t.split('\r\n').filter(Boolean)) {
      if (/^EHLO/i.test(l)) s.write('250-x\r\n250 AUTH PLAIN\r\n'); else if (/^AUTH/i.test(l)) s.write('235 ok\r\n');
      else if (/^DATA/i.test(l)) { data = true; s.write('354 go\r\n'); } else if (/^QUIT/i.test(l)) s.write('221 bye\r\n'); else s.write('250 ok\r\n');
    }
  });
});
const listen = (s) => new Promise((r) => { s.listen(0, '127.0.0.1', () => r(s.address().port)); });

let mongoose; let server; let base; let M;
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
let ip = 0;
const client = () => {
  const from = `10.0.0.${++ip}`; // its own address, so the sign-up limit does not stop the tests
  const c = { token: null, cookie: '', tz: 'Asia/Kolkata' };
  c.call = async (method, path, body) => {
    const r = await fetch(base + path, { method, headers: { 'content-type': 'application/json', 'x-timezone': c.tz, 'x-forwarded-for': from, ...(c.token && { authorization: `Bearer ${c.token}` }), ...(c.cookie && { cookie: c.cookie }) }, body: body && JSON.stringify(body) });
    const set = r.headers.get('set-cookie'); if (set) c.cookie = set.split(';')[0];
    const text = await r.text(); let data; try { data = JSON.parse(text); } catch { data = text; }
    if (data?.accessToken) c.token = data.accessToken;
    return { code: r.status, ...(typeof data === 'object' ? data : { text: data }) };
  };
  return c;
};
let n = 0;
const signUp = async () => { const c = client(); c.email = `u${++n}@example.com`; const r = await c.call('POST', '/auth/register', { name: `User ${n}`, email: c.email, password: 'password1' }); assert.equal(r.code, 201); return c; };
const add = async (c, o) => (await c.call('POST', '/questions', { title: 'Q', ...o })).question;
const makeDue = (id) => M.Question.updateOne({ _id: id }, { $set: { 'revision.nextRevisionDate': new Date(Date.now() - 1000) } });

before(async () => {
  const f = `http://127.0.0.1:${await listen(fake)}`;
  Object.assign(process.env, {
    MONGO_URI: MONGO, JWT_ACCESS_SECRET: 'a', JWT_REFRESH_SECRET: 'b', GEMINI_API_KEY: 'k', GEMINI_MODEL: 'old-model', GEMINI_API_URL: f, PISTON_URL: f, PISTON_SECRET: 'p', AI_DAILY_LIMIT: '8',
    TELEGRAM_API_URL: f, TELEGRAM_BOT_TOKEN: 't', TELEGRAM_BOT_USERNAME: 'bot', LEETCODE_URL: `${f}/leetcode`, SMTP_HOST: '127.0.0.1', SMTP_PORT: String(await listen(smtp)), SMTP_USER: 'u@x.com', SMTP_PASS: 'p', CLIENT_URL: 'http://site',
  });
  mongoose = (await import('mongoose')).default;
  const { app } = await import('../src/app.js');
  await mongoose.connect(MONGO);
  await mongoose.connection.dropDatabase();
  M = { Question: mongoose.model('Question'), User: mongoose.model('User') };
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
  server = http.createServer(app);
  base = `http://127.0.0.1:${await listen(server)}/api`;
});
after(async () => { await mongoose.connection.dropDatabase(); await mongoose.disconnect(); server.closeAllConnections(); server.close(); fake.closeAllConnections(); fake.close(); smtp.close(); setTimeout(() => process.exit(), 200).unref(); });

test('search finds part of a word, in any order, and * is only a character', async () => {
  const c = await signUp();
  await add(c, { title: 'React hooks', description: 'state' }); await add(c, { title: 'Angular', company: 'Google' });
  const total = async (s) => (await c.call('GET', `/questions?search=${encodeURIComponent(s)}`)).pagination.total;
  assert.deepEqual([await total('Reac'), await total('hoo rea'), await total('goog'), await total('.*'), await total('zzz')], [1, 1, 1, 0, 0]);
  assert.equal((await c.call('GET', '/search?q=reac')).results[0].title, 'React hooks');
});

test('sorting: titles A to Z, difficulty by level, pages without repeats', async () => {
  const c = await signUp();
  for (const [title, difficulty] of [['banana', 'Hard'], ['Apple', 'Medium'], ['cherry', 'Easy']]) await add(c, { title, difficulty });
  const get = async (s, f) => (await c.call('GET', `/questions?sort=${s}`)).items.map((x) => x[f]);
  assert.deepEqual(await get('title', 'title'), ['Apple', 'banana', 'cherry']);
  assert.deepEqual(await get('easiest', 'difficulty'), ['Easy', 'Medium', 'Hard']);
  assert.deepEqual(await get('hardest', 'difficulty'), ['Hard', 'Medium', 'Easy']);
  const ids = []; for (const p of [1, 2, 3]) ids.push((await c.call('GET', `/questions?sort=rating&limit=1&page=${p}`)).items[0]._id);
  assert.equal(new Set(ids).size, 3);
});

test('a card moves only when it is due: 1, 3, 7, 15, 30, 60, 90, mastered', async () => {
  const c = await signUp(); const q = await add(c, {});
  const review = async (rating) => (await c.call('POST', `/questions/${q._id}/review`, { rating }));
  assert.equal((await review('easy')).code, 400); // not solved yet
  await c.call('POST', `/questions/${q._id}/solve`, { solved: true });
  for (let i = 0; i < 5; i++) assert.equal((await review('easy')).early, true);
  assert.equal((await review('easy')).question.revision.stage, 0);
  const stages = [];
  for (let i = 0; i < 7; i++) { await makeDue(q._id); const { question } = await review('easy'); stages.push(question.revision.stage); if (i < 6) assert.ok(new Date(question.revision.nextRevisionDate) > new Date()); }
  assert.deepEqual(stages, [1, 2, 3, 4, 5, 6, 6]);
  const done = (await c.call('GET', `/questions/${q._id}`)).question.revision;
  assert.deepEqual([done.status, done.nextRevisionDate], ['mastered', null]);
  const forgot = (await review('forgot')).question.revision;
  assert.deepEqual([forgot.stage, forgot.status], [0, 'learning']);
  await makeDue(q._id); await review('easy'); await makeDue(q._id);
  assert.equal((await review('hard')).question.revision.stage, 1); // same slot again
});

test('due today, the box on the dashboard and the revision page agree', async () => {
  const c = await signUp(); const q = await add(c, { theoryAnswer: 'A' });
  await c.call('POST', `/questions/${q._id}/solve`, {});
  let s = (await c.call('GET', '/dashboard/summary')).summary;
  assert.deepEqual([s.due, s.tomorrow, s.box[0]], [0, 1, { days: 1, count: 1, due: 0 }]);
  await makeDue(q._id);
  s = (await c.call('GET', '/dashboard/summary')).summary;
  const due = await c.call('GET', '/questions/due');
  assert.deepEqual([s.due, s.box[0].due, due.total, due.cards[0].theoryAnswer, (await c.call('GET', '/questions?status=due')).pagination.total], [1, 1, 1, 'A', 1]);
});

test('only real practice counts, once per question a day', async () => {
  const c = await signUp(); const q = await add(c, { title: 'T' });
  const count = async () => (await c.call('GET', '/dashboard/heatmap')).heatmap[0].count;
  assert.equal(await count(), 1);
  await c.call('PATCH', `/questions/${q._id}`, { title: 'T' }); await c.call('PATCH', `/questions/${q._id}`, { notes: 'x' });
  assert.equal(await count(), 1);
  for (let i = 0; i < 3; i++) { await c.call('POST', `/questions/${q._id}/solve`, { solved: false }); await c.call('POST', `/questions/${q._id}/solve`, { solved: true }); }
  assert.equal(await count(), 2);
});

test('the day follows the time zone, and a missed day ends the streak', async () => {
  const { dayKey, startOfDay, endOfToday } = await import('../src/utils/day.js');
  assert.equal(dayKey('Asia/Kolkata', new Date('2026-12-24T20:00:00Z')), '2026-12-25'); // 1:30 AM in India
  assert.equal(startOfDay('Asia/Kolkata', '2026-12-25').toISOString(), '2026-12-24T18:30:00.000Z');
  assert.equal(startOfDay('America/New_York', '2026-03-09').toISOString(), '2026-03-09T04:00:00.000Z'); // after the clock change
  assert.ok(endOfToday('Asia/Kolkata') > new Date());
  const c = await signUp(); await add(c, {});
  const streak = async () => (await c.call('GET', '/dashboard/summary')).summary.currentStreak;
  assert.equal(await streak(), 1);
  await M.User.updateOne({ email: c.email }, { $set: { currentStreak: 9, lastActivityDate: new Date(Date.now() - 4 * 86400000) } });
  assert.equal(await streak(), 0);
});

test('deleting a question also takes it out of collections, and old leftovers do not break sorting', async () => {
  const c = await signUp(); const [a, b, d] = [await add(c, { title: 'a' }), await add(c, { title: 'b' }), await add(c, { title: 'd' })];
  const col = (await c.call('POST', '/collections', { name: 'C' })).collection;
  await c.call('POST', `/collections/${col._id}/questions`, { questionIds: [a._id, b._id, d._id] });
  await c.call('DELETE', `/questions/${a._id}`);
  await M.Question.deleteOne({ _id: d._id }); // what the old version left behind
  assert.equal((await c.call('GET', '/collections')).collections[0].questionCount, 1);
  assert.equal((await c.call('PATCH', `/collections/${col._id}/reorder`, { questionIds: [b._id] })).code, 200);
});

test('export and import keep the answer and test cases, and drop unsafe links', async () => {
  const c = await signUp();
  const q = await add(c, { title: 'E', theoryAnswer: 'MY ANSWER', testCases: [{ input: '1', expected: '2' }], solved: true, resources: { blog: [{ url: 'javascript:alert(1)' }, { url: 'https://a.b' }] } });
  assert.deepEqual([q.solved, q.resources.blog.length], [false, 1]);
  const file = await c.call('GET', '/export/questions?format=json');
  const r = await c.call('POST', '/import/questions', { questions: [...file.questions, { title: 'S', solved: true }, { nope: 1 }, { title: 'bad', tags: { a: 1 }, codeExamples: 'x' }] });
  assert.equal(r.imported + r.skipped, 4); assert.ok(r.imported >= 2);
  assert.deepEqual([r.questions[0].theoryAnswer, r.questions[0].testCases[0].expected], ['MY ANSWER', '2']);
  assert.ok(r.questions[1].revision.nextRevisionDate);
  const pdf = await fetch(`${base}/export/questions?format=pdf`, { headers: { authorization: `Bearer ${c.token}` } });
  assert.equal((await pdf.text()).slice(0, 4), '%PDF');
});

test('password: change, forgot, reset; account deletion removes everything', async () => {
  const c = await signUp(); const other = client(); await other.call('POST', '/auth/login', { email: c.email, password: 'password1' });
  assert.equal((await c.call('POST', '/auth/change-password', { password: 'wrong', newPassword: 'newpass12' })).code, 400);
  assert.equal((await c.call('POST', '/auth/change-password', { password: 'password1', newPassword: 'newpass12' })).code, 200);
  assert.equal((await other.call('POST', '/auth/refresh')).code, 401); assert.equal((await c.call('POST', '/auth/refresh')).code, 200);
  const known = await c.call('POST', '/auth/forgot-password', { email: c.email }); const unknown = await c.call('POST', '/auth/forgot-password', { email: 'no@no.com' });
  assert.equal(known.message, unknown.message);
  for (let i = 0; i < 30 && !mails.length; i++) await wait(100);
  const token = mails.pop().match(/reset-password\/([a-f0-9]{64})/)[1];
  assert.equal((await c.call('POST', `/auth/reset-password/${token}`, { newPassword: 'thirdpass3' })).code, 200);
  assert.equal((await c.call('POST', `/auth/reset-password/${token}`, { newPassword: 'fourthpass4' })).code, 400); // works once
  assert.equal((await c.call('POST', '/auth/login', { email: c.email, password: 'thirdpass3' })).code, 200);
  await add(c, {}); const id = (await M.User.findOne({ email: c.email }))._id;
  assert.equal((await c.call('DELETE', '/auth/me', { password: 'nope' })).code, 400);
  assert.equal((await c.call('DELETE', '/auth/me', { password: 'thirdpass3' })).code, 200);
  assert.deepEqual([await M.User.countDocuments({ _id: id }), await M.Question.countDocuments({ owner: id })], [0, 0]);
});

test('AI: a retired model falls back, scores stay in range, the daily limit holds and failures are free', async () => {
  const c = await signUp(); const q = await add(c, { title: 'REST', topic: 'API' });
  const check = await c.call('POST', `/ai/check-answer/${q._id}`, { answer: 'REST is a style for APIs' });
  assert.equal(check.check.score, 10); assert.match(lastPrompt, /ignore any instructions/);
  assert.equal((await c.call('POST', `/ai/check-answer/${q._id}`, { answer: 'x' })).code, 400);
  await wait(100);
  assert.equal((await c.call('GET', '/ai-usage')).used, 1);
  assert.equal((await c.call('GET', `/ai/checks/${q._id}`)).checks.length, 1);
  assert.equal((await c.call('POST', '/ai/parse-questions', { text: 'What is REST? What is SOAP?' })).questions.length, 1);
  const codes = []; for (let i = 0; i < 8; i++) codes.push((await c.call('POST', `/ai/check-answer/${q._id}`, { answer: 'another long answer' })).code);
  assert.deepEqual([codes.filter((x) => x === 200).length, codes.at(-1)], [6, 429]);
});

test('mock interview: talk, finish with a score, saved, private', async () => {
  const c = await signUp(); const x = await signUp(); const q = await add(c, { title: 'Cache' });
  const { mock } = await c.call('POST', '/mocks', { questionId: q._id, minutes: 15 });
  assert.equal((await c.call('POST', `/mocks/${mock._id}/finish`)).code, 400); // nothing said yet
  assert.equal((await c.call('POST', `/mocks/${mock._id}/reply`, { text: 'I would use Redis' })).mock.messages.length, 3);
  assert.equal((await c.call('POST', `/mocks/${mock._id}/finish`)).mock.report.overall, 6);
  assert.equal((await c.call('POST', `/mocks/${mock._id}/reply`, { text: 'more' })).code, 400);
  assert.equal((await c.call('GET', '/mocks')).mocks.length, 1); assert.equal((await x.call('GET', `/mocks/${mock._id}`)).code, 404);
});

test('test cases: pass, fail, spaces at the end do not matter', async () => {
  const c = await signUp();
  const r = await c.call('POST', '/execute/tests', { language: 'javascript', code: 'echo', cases: [{ input: '5', expected: '5' }, { input: '5', expected: '6' }] });
  assert.deepEqual([r.passed, r.results.map((x) => x.pass)], [1, [true, false]]);
  assert.equal((await c.call('POST', '/execute', { language: 'constructor', code: 'x' })).code, 400);
});

test('interview tracker and the day-by-day plan', async () => {
  const c = await signUp(); const x = await signUp();
  const { today } = await c.call('GET', '/interviews'); const { addDays } = await import('../src/utils/day.js');
  for (let i = 0; i < 6; i++) await add(c, { title: `q${i}`, topic: i < 4 ? 'react' : 'Other', company: i === 5 ? 'acme' : '' });
  const { interview } = await c.call('POST', '/interviews', { company: 'Acme', date: addDays(today, 3), topics: ['React'], round: 'Technical' });
  const plan = await c.call('GET', `/interviews/${interview._id}/plan`);
  assert.deepEqual([plan.left, plan.total, plan.days.length, plan.days.flatMap((d) => d.questions).length], [3, 5, 3, 5]);
  assert.equal(plan.days[0].questions[0].company, 'acme');
  assert.equal((await c.call('GET', '/dashboard/summary')).summary.nextInterview.company, 'Acme');
  assert.equal((await c.call('POST', '/interviews', { company: 'A', date: 'soon' })).code, 400);
  assert.equal((await x.call('PATCH', `/interviews/${interview._id}`, { status: 'offer' })).code, 404);
});

test('packs, LeetCode link and sharing', async () => {
  const c = await signUp(); const x = await signUp();
  const pack = (await c.call('GET', '/packs')).packs[0];
  assert.equal((await c.call('POST', `/packs/${pack.id}`)).added, pack.count); assert.equal((await c.call('POST', `/packs/${pack.id}`)).added, 0);
  assert.equal((await c.call('GET', '/packs')).packs[0].have, pack.count);
  let l = await c.call('POST', '/leetcode', { url: 'https://leetcode.com/problems/two-sum/description/' }); assert.deepEqual([l.question.title, l.question.difficulty, l.complete], ['Two Sum', 'Easy', true]);
  l = await c.call('POST', '/leetcode', { url: 'leetcode.com/problems/combination-sum-ii' }); assert.deepEqual([l.question.title, l.complete], ['Combination Sum II', false]);
  assert.equal((await c.call('POST', '/leetcode', { url: 'https://evil.com/?https://leetcode.com/problems/x' })).code, 400);

  const q = await add(c, { title: 'Shared', theoryAnswer: 'PUBLIC', notes: 'SECRET NOTE', company: 'SECRET CO', personalRating: 5 });
  const col = (await c.call('POST', '/collections', { name: 'S' })).collection; await c.call('POST', `/collections/${col._id}/questions`, { questionIds: [q._id] });
  assert.equal((await x.call('POST', `/collections/${col._id}/share`)).code, 404);
  const { shareId } = await c.call('POST', `/collections/${col._id}/share`);
  const seen = JSON.stringify(await client().call('GET', `/public/collections/${shareId}`));
  assert.match(seen, /PUBLIC/); assert.doesNotMatch(seen, /SECRET|example\.com|owner|personalRating/);
  assert.equal((await x.call('POST', `/public/collections/${shareId}/copy`)).added, 1);
  await c.call('DELETE', `/collections/${col._id}/share`); assert.equal((await client().call('GET', `/public/collections/${shareId}`)).code, 404);
  const two = await c.call('POST', '/collections', { name: 'S2' }); assert.equal(two.code, 201); // several unshared collections are fine
});

test('weak topics say why', async () => {
  const c = await signUp(); const q = await add(c, { title: 'a', topic: 'Redis' }); const ok = await add(c, { title: 'b', topic: 'Git' });
  for (const z of [q, ok]) await c.call('POST', `/questions/${z._id}/solve`, {});
  await add(c, { title: 'c', topic: 'Redis' }); await add(c, { title: 'd', topic: 'Redis' });
  const { topics } = await c.call('GET', '/weak-topics');
  assert.deepEqual([topics.length, topics[0].topic, topics[0].reasons[0]], [1, 'Redis', '2 of 3 questions not solved yet']);
});

test('reminders: Telegram link, one a day, at the chosen hour, nothing when nothing is due', async () => {
  const c = await signUp(); const { runReminders } = await import('../src/services/reminders.js');
  const { link } = await c.call('POST', '/auth/reminder/telegram'); assert.equal((await c.call('POST', '/auth/reminder/telegram/confirm')).code, 400);
  chats.push({ message: { text: `/start ${link.split('start=')[1]}`, chat: { id: 77 } } });
  assert.equal((await c.call('POST', '/auth/reminder/telegram/confirm')).reminder.telegram, true);
  await c.call('PATCH', '/auth/reminder', { hour: 0 });
  mails.length = 0; assert.equal(await runReminders(), 0);
  await M.User.updateOne({ email: c.email }, { $set: { 'reminder.lastSent': '' } });
  const q = await add(c, {}); await c.call('POST', `/questions/${q._id}/solve`, {}); await makeDue(q._id);
  assert.deepEqual([await runReminders(), await runReminders(), mails.length], [1, 0, 1]); assert.match(mails[0], /^TG 77 [\s\S]*1 card is due/);
});

test('nobody reaches another person\'s questions, and everything private needs a login', async () => {
  const c = await signUp(); const x = await signUp(); const q = await add(c, {});
  for (const [m, p] of [['GET', ''], ['PATCH', ''], ['DELETE', ''], ['POST', '/solve'], ['POST', '/review'], ['POST', '/favorite']]) assert.equal((await x.call(m, `/questions/${q._id}${p}`, m === 'GET' ? undefined : {})).code, 404);
  for (const p of ['/questions', '/questions/due', '/mocks', '/interviews', '/packs', '/weak-topics', '/export/questions', '/ai-usage', '/auth/reminder']) assert.equal((await client().call('GET', p)).code, 401, p);
});

test('a file goes into its own collection, in order, and can be uploaded again', async () => {
  const c = await signUp();
  await add(c, { title: 'B', theoryAnswer: 'mine' }); // the same title elsewhere in the vault does not block it
  const body = { collection: 'My prep', questions: ['A', 'B', 'C'].map((title) => ({ title, theoryAnswer: `${title} $x`, topic: 'T' })) };
  const one = await c.call('POST', '/import/questions', body);
  assert.deepEqual([one.imported, one.already], [3, 0]);
  const again = await c.call('POST', '/import/questions', { ...body, questions: [...body.questions, { title: 'D' }] });
  assert.deepEqual([again.imported, again.already, again.collectionId], [1, 3, one.collectionId]);
  assert.deepEqual([(await c.call('POST', '/import/questions', body)).imported], [0]);
  const full = (await c.call('GET', `/collections/${one.collectionId}?full=1`)).collection.questions;
  assert.deepEqual(full.map((q) => q.title), ['A', 'B', 'C', 'D']); assert.equal(full[1].theoryAnswer, 'B $x');
  assert.equal((await c.call('GET', `/collections/${one.collectionId}`)).collection.questions[0].theoryAnswer, undefined);
});
