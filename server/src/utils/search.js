const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// "rea hoo" finds "React hooks": every word must appear somewhere, whole or part
export function searchFilter(text, fields) {
  const words = String(text || '').trim().slice(0, 100).split(/\s+/).filter(Boolean).slice(0, 6);
  if (!words.length) return null;
  return { $and: words.map((w) => ({ $or: fields.map((f) => ({ [f]: { $regex: escapeRegex(w), $options: 'i' } })) })) };
}
export { escapeRegex };
