import ReactMarkdown from 'react-markdown';

export default function Markdown({ children }) {
  return <div className="prose-card"><ReactMarkdown>{children}</ReactMarkdown></div>;
}
