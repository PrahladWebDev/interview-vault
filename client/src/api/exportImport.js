import { api } from './client.js';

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

// Reads a JSON file made by the export and gives back its questions
export async function readExportFile(file) {
  let parsed;
  try { parsed = JSON.parse(await file.text()); } catch { throw new Error('This file is not a JSON export. Markdown and PDF files cannot be imported.'); }
  const questions = Array.isArray(parsed) ? parsed : parsed?.questions;
  if (!Array.isArray(questions) || !questions.length) throw new Error('There are no questions in this file.');
  return questions;
}
