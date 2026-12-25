import { api } from './client.js';
import { readMarkdown } from '../lib/readMarkdown.js';

const EXTENSIONS = { json: 'json', markdown: 'md', pdf: 'pdf' };

// The API needs the in-memory access token on the Authorization header, so a
// plain <a href> download won't authenticate. Instead we fetch as a blob via
// axios (which attaches the token) and trigger the save ourselves.
function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export async function exportQuestions({ format = 'json', ids } = {}) {
  const { data } = await api.get('/export/questions', {
    params: { format, ids: ids?.length ? ids.join(',') : undefined },
    responseType: 'blob',
  });
  triggerDownload(data, `interviewvault-questions.${EXTENSIONS[format]}`);
}

export async function exportCollection(collectionId, collectionName, { format = 'json' } = {}) {
  const { data } = await api.get(`/export/collections/${collectionId}`, {
    params: { format },
    responseType: 'blob',
  });
  const slug = (collectionName || 'collection').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  triggerDownload(data, `interviewvault-${slug || 'collection'}.${EXTENSIONS[format]}`);
}

// Reads an uploaded file: { name, questions }. JSON from the export has no name.
export async function readFile(file) {
  if (/\.(pdf|docx?|pptx?|xlsx?|png|jpe?g)$/i.test(file.name)) throw new Error('Only Markdown (.md), text and JSON files can be read. Save it as .md or .txt first.');
  if (file.size > 1.5e6) throw new Error('This file is over 1.5 MB. Split it into smaller files.');
  const text = await file.text();
  if (!/\.json$/i.test(file.name)) {
    if (/^Exported .+ question\(s\)$/m.test(text)) throw new Error('This is a Markdown download from InterviewVault. Download it as JSON instead: that keeps everything.');
    const found = readMarkdown(text, file.name);
    if (!found.questions.length) throw new Error('This file is empty.');
    return found;
  }
  let parsed;
  try { parsed = JSON.parse(text); } catch { throw new Error('This JSON file is broken and cannot be read.'); }
  const questions = Array.isArray(parsed) ? parsed : parsed?.questions;
  if (!Array.isArray(questions) || !questions.length) throw new Error('There are no questions in this file.');
  return { name: '', questions };
}
