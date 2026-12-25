import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import ReactFlow, { Background, Controls, Handle, Position } from 'reactflow';
import 'reactflow/dist/style.css';
import { stats } from '../api/index.js';
import { computeGraphLayout } from '../lib/graphLayout.js';
import { errorText } from '../lib/toast.js';
import { Empty, LoadError, Loading, PageTitle } from '../components/ui.jsx';

const TYPES = [['topic', 'Topics', 'rgb(var(--pen))'], ['company', 'Companies', 'rgb(var(--red))'], ['collection', 'Collections', 'rgb(var(--green))']];
const COLOR = Object.fromEntries(TYPES.map(([k, , c]) => [k, c]));
const Ends = () => <><Handle type="target" position={Position.Top} className="!opacity-0" /><Handle type="source" position={Position.Bottom} className="!opacity-0" /></>;
const Hub = ({ data }) => <div className="max-w-[210px] truncate rounded-sm px-4 py-2 font-display text-lg font-semibold text-card" style={{ background: COLOR[data.type] }}><Ends />{data.label}</div>;
const Card = ({ data }) => <div className={`max-w-[190px] truncate rounded-sm border bg-card px-3 py-1.5 text-[15px] ${data.solved ? 'border-green' : 'border-rule'}`}><Ends />{data.label}</div>;
const nodeTypes = { question: Card, topic: Hub, company: Hub, collection: Hub };

export default function Map() {
  const go = useNavigate();
  const [on, setOn] = useState({ topic: true, company: true, collection: true });
  const { data, error, refetch } = useQuery({ queryKey: ['graph'], queryFn: stats.graph, refetchOnMount: 'always' });
  const { nodes, edges } = useMemo(() => {
    if (!data) return { nodes: [], edges: [] };
    const kept = data.nodes.filter((n) => n.type === 'question' || on[n.type]);
    const ids = new Set(kept.map((n) => n.id));
    const lines = data.edges.filter((e) => ids.has(e.source) && ids.has(e.target));
    return { nodes: computeGraphLayout(kept, lines).map((n) => ({ id: n.id, type: n.type, position: n.position, data: n })), edges: lines.map((e) => ({ id: e.id, source: e.source, target: e.target, style: { stroke: COLOR[e.kind], strokeOpacity: 0.35 } })) };
  }, [data, on]);
  const open = (_, n) => go(n.type === 'question' ? `/questions/${n.data.refId}` : n.type === 'collection' ? `/collections/${n.id.split(':')[1]}` : `/${n.type === 'topic' ? 'topics' : 'companies'}/${encodeURIComponent(n.data.label)}`);
  return (
    <>
      <PageTitle title="Map" text="How your questions connect. Click one to open it. A green border means solved.">{TYPES.map(([k, l, c]) => <label key={k} className="btn cursor-pointer"><input type="checkbox" className="h-[18px] w-[18px]" style={{ accentColor: c }} checked={on[k]} onChange={() => setOn((o) => ({ ...o, [k]: !o[k] }))} />{l}</label>)}</PageTitle>
      {error && !data ? <LoadError error={errorText(error)} retry={refetch} /> : !data ? <Loading /> : data.nodes.some((n) => n.type === 'question') ? <div className="sheet h-[max(420px,calc(100vh-250px))] overflow-hidden"><ReactFlow key={JSON.stringify(on)} nodes={nodes} edges={edges} nodeTypes={nodeTypes} onNodeClick={open} fitView minZoom={0.1} maxZoom={2} nodesConnectable={false} proOptions={{ hideAttribution: true }}><Background color="rgb(var(--rule))" gap={28} /><Controls showInteractive={false} /></ReactFlow></div>
        : <Empty title="Nothing to draw yet" text="Add questions with a topic or a company, and the map fills itself."><Link className="btn btn-pen" to="/add">Add a question</Link></Empty>}
    </>
  );
}
