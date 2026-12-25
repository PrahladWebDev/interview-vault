// Every topic is a stack: its name on top and its questions below. The stacks stand in
// columns, companies are above them and collections below, so no box covers another.
const COL = 250;
const ROW = 52;
const GAP = 70;

export function computeGraphLayout(nodes, edges) {
  const topicOf = new Map(edges.filter((e) => e.kind === 'topic').map((e) => [e.target, e.source]));
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const stacks = new Map(nodes.filter((n) => n.type === 'topic').map((n) => [n.id, []]));
  const rest = [];
  nodes.filter((n) => n.type === 'question').forEach((n) => (stacks.get(topicOf.get(n.id)) || rest).push(n));

  const all = [...stacks].sort((a, b) => b[1].length - a[1].length).map(([id, list]) => [byId.get(id), ...list]);
  for (let i = 0; i < rest.length; i += 12) all.push(rest.slice(i, i + 12)); // without a topic

  const cards = all.reduce((s, x) => s + x.length + 1, 0);
  const columns = Math.max(1, Math.min(all.length, Math.round(Math.sqrt((cards * ROW) / COL) * 1.35)));
  const height = Array(columns).fill(0);
  const place = new Map();
  for (const stack of all) {
    const c = height.indexOf(Math.min(...height)); // the shortest column takes the next stack
    stack.forEach((n, i) => place.set(n.id, { x: c * COL + (i ? 16 : 0), y: height[c] + i * ROW + (i ? 8 : 0) }));
    height[c] += stack.length * ROW + GAP;
  }

  const row = (type, y, dir) => {
    const list = nodes.filter((n) => n.type === type);
    list.forEach((n, i) => {
      const inRow = Math.min(columns, list.length);
      const start = ((columns - inRow) * COL) / 2;
      place.set(n.id, { x: start + (i % columns) * COL, y: y + dir * Math.floor(i / columns) * 80 });
    });
  };
  row('company', -170, -1);
  row('collection', Math.max(...height, 0) + 90, 1);
  return nodes.map((n) => ({ ...n, position: place.get(n.id) || { x: 0, y: 0 } }));
}
