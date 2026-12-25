import { api, refreshSession, setAccessToken } from './client.js';

const get = (url, params) => api.get(url, { params }).then((r) => r.data);
const post = (url, body) => api.post(url, body).then((r) => r.data);
const patch = (url, body) => api.patch(url, body).then((r) => r.data);
const del = (url, data) => api.delete(url, { data }).then((r) => r.data);
const signedIn = (d) => { setAccessToken(d.accessToken); return d.user; };

export const auth = {
  register: (b) => post('/auth/register', b).then(signedIn),
  login: (b) => post('/auth/login', b).then(signedIn),
  restore: () => refreshSession().then((r) => signedIn(r.data)),
  logout: () => post('/auth/logout').finally(() => setAccessToken(null)),
  save: (b) => patch('/auth/me', b).then((d) => d.user),
  forgot: (email) => post('/auth/forgot-password', { email }),
  reset: (token, newPassword) => post(`/auth/reset-password/${token}`, { newPassword }),
  changePassword: (b) => post('/auth/change-password', b),
  deleteAccount: (password) => del('/auth/me', { password }),
  sessions: () => get('/auth/sessions').then((d) => d.sessions),
  endSession: (id) => del(`/auth/sessions/${id}`),
  endOthers: () => del('/auth/sessions/other'),
  reminder: () => get('/auth/reminder').then((d) => d.reminder),
  saveReminder: (b) => patch('/auth/reminder', b).then((d) => d.reminder),
  linkTelegram: () => post('/auth/reminder/telegram').then((d) => d.link),
  confirmTelegram: () => post('/auth/reminder/telegram/confirm').then((d) => d.reminder),
  testReminder: () => post('/auth/reminder/test'),
};

export const questions = {
  list: (params) => get('/questions', params),
  one: (id) => get(`/questions/${id}`).then((d) => d.question),
  due: () => get('/questions/due'),
  facets: () => get('/questions/facets'),
  add: (b) => post('/questions', b).then((d) => d.question),
  save: (id, b) => patch(`/questions/${id}`, b).then((d) => d.question),
  remove: (id) => del(`/questions/${id}`),
  star: (id) => post(`/questions/${id}/favorite`).then((d) => d.question),
  solve: (id, solved) => post(`/questions/${id}/solve`, { solved }).then((d) => d.question),
  review: (id, rating) => post(`/questions/${id}/review`, { rating }),
  search: (q) => get('/search', { q }).then((d) => d.results),
  run: (b) => post('/execute', b).then((d) => d.result),
  test: (b) => post('/execute/tests', b),
  import: (list, collection) => post('/import/questions', { questions: list, collection }),
  leetcode: (url) => post('/leetcode', { url }),
};

export const ai = {
  usage: () => get('/ai-usage'),
  explain: (id, language) => post(`/ai/explain-code/${id}`, { language }).then((d) => d.explanation),
  similar: (id) => post(`/ai/similar-questions/${id}`).then((d) => d.questions),
  summary: (id) => post(`/ai/summarize-notes/${id}`).then((d) => d.summary),
  quiz: (b) => post('/ai/quiz', b).then((d) => d.quiz),
  check: (id, answer) => post(`/ai/check-answer/${id}`, { answer }).then((d) => d.check),
  checks: (id) => get(`/ai/checks/${id}`).then((d) => d.checks),
  parse: (text) => post('/ai/parse-questions', { text }).then((d) => d.questions),
};

export const mocks = {
  list: () => get('/mocks').then((d) => d.mocks),
  one: (id) => get(`/mocks/${id}`).then((d) => d.mock),
  start: (questionId, minutes) => post('/mocks', { questionId, minutes }).then((d) => d.mock),
  reply: (id, text) => post(`/mocks/${id}/reply`, { text }).then((d) => d.mock),
  finish: (id) => post(`/mocks/${id}/finish`).then((d) => d.mock),
  remove: (id) => del(`/mocks/${id}`),
};

export const interviews = {
  list: () => get('/interviews'),
  add: (b) => post('/interviews', b),
  save: (id, b) => patch(`/interviews/${id}`, b),
  remove: (id) => del(`/interviews/${id}`),
  plan: (id) => get(`/interviews/${id}/plan`),
};

export const collections = {
  list: () => get('/collections').then((d) => d.collections),
  one: (id) => get(`/collections/${id}`).then((d) => d.collection),
  read: (id) => get(`/collections/${id}`, { full: 1 }).then((d) => d.collection),
  forQuestion: (id) => get(`/collections/for-question/${id}`).then((d) => d.collections),
  add: (b) => post('/collections', b).then((d) => d.collection),
  save: (id, b) => patch(`/collections/${id}`, b).then((d) => d.collection),
  remove: (id) => del(`/collections/${id}`),
  put: (id, questionIds) => post(`/collections/${id}/questions`, { questionIds }),
  take: (id, qid) => del(`/collections/${id}/questions/${qid}`),
  order: (id, questionIds) => patch(`/collections/${id}/reorder`, { questionIds }),
  share: (id) => post(`/collections/${id}/share`).then((d) => d.shareId),
  unshare: (id) => del(`/collections/${id}/share`),
  shared: (shareId) => get(`/public/collections/${shareId}`).then((d) => d.collection),
  copyShared: (shareId) => post(`/public/collections/${shareId}/copy`),
};

export const packs = { list: () => get('/packs').then((d) => d.packs), add: (id) => post(`/packs/${id}`) };

export const stats = {
  summary: () => get('/dashboard/summary').then((d) => d.summary),
  heatmap: (days) => get('/dashboard/heatmap', { days }).then((d) => d.heatmap),
  topics: () => get('/dashboard/topics').then((d) => d.topics.map((t) => ({ ...t, name: t.topic }))),
  companies: () => get('/dashboard/companies').then((d) => d.companies.map((t) => ({ ...t, name: t.company }))),
  activity: () => get('/dashboard/activity', { limit: 12 }).then((d) => d.activity),
  analytics: (period) => get('/analytics', { period }),
  weak: () => get('/weak-topics').then((d) => d.topics),
  graph: () => get('/graph'),
};
