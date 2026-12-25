import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm'; // tables, tick lists

export default function Markdown({ children }) {
  return <div className="prose-card"><ReactMarkdown remarkPlugins={[remarkGfm]}>{children}</ReactMarkdown></div>;
}
