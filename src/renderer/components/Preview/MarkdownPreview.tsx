import React, { useMemo } from 'react';
import { X, ExternalLink, Copy, Check, FileText } from 'lucide-react';

interface MarkdownPreviewProps {
  content: string;
  filePath?: string;
  onClose?: () => void;
}

// Simple markdown to HTML converter
function parseMarkdown(md: string): string {
  let html = md;

  // Code blocks (must be first)
  html = html.replace(/```(\w*)\n([\s\S]*?)```/g, (_match, lang, code) => {
    return `<pre class="code-block" data-language="${lang}"><code>${escapeHtml(code.trim())}</code></pre>`;
  });

  // Inline code
  html = html.replace(/`([^`]+)`/g, '<code class="inline-code">$1</code>');

  // Headers
  html = html.replace(/^### (.*)$/gm, '<h3>$1</h3>');
  html = html.replace(/^## (.*)$/gm, '<h2>$1</h2>');
  html = html.replace(/^# (.*)$/gm, '<h1>$1</h1>');

  // Bold
  html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/__([^_]+)__/g, '<strong>$1</strong>');

  // Italic
  html = html.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  html = html.replace(/_([^_]+)_/g, '<em>$1</em>');

  // Strikethrough
  html = html.replace(/~~([^~]+)~~/g, '<del>$1</del>');

  // Links
  html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" class="md-link" target="_blank" rel="noopener">$1</a>');

  // Images
  html = html.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1" class="md-image" />');

  // Unordered lists
  html = html.replace(/^- (.*)$/gm, '<li>$1</li>');
  html = html.replace(/(<li>.*<\/li>\n?)+/g, '<ul>$&</ul>');

  // Ordered lists
  html = html.replace(/^\d+\. (.*)$/gm, '<li>$1</li>');

  // Blockquotes
  html = html.replace(/^> (.*)$/gm, '<blockquote>$1</blockquote>');

  // Horizontal rules
  html = html.replace(/^---$/gm, '<hr />');

  // Paragraphs
  html = html.replace(/\n\n/g, '</p><p>');
  html = '<p>' + html + '</p>';

  // Clean up empty paragraphs
  html = html.replace(/<p>\s*<\/p>/g, '');
  html = html.replace(/<p>\s*(<h[1-6]>)/g, '$1');
  html = html.replace(/(<\/h[1-6]>)\s*<\/p>/g, '$1');
  html = html.replace(/<p>\s*(<ul>)/g, '$1');
  html = html.replace(/(<\/ul>)\s*<\/p>/g, '$1');
  html = html.replace(/<p>\s*(<pre>)/g, '$1');
  html = html.replace(/(<\/pre>)\s*<\/p>/g, '$1');
  html = html.replace(/<p>\s*(<blockquote>)/g, '$1');
  html = html.replace(/(<\/blockquote>)\s*<\/p>/g, '$1');
  html = html.replace(/<p>\s*(<hr \/>)/g, '$1');
  html = html.replace(/(<hr \/>)\s*<\/p>/g, '$1');

  return html;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function MarkdownPreview({ content, filePath, onClose }: MarkdownPreviewProps) {
  const html = useMemo(() => parseMarkdown(content || ''), [content]);

  const handleCopyContent = () => {
    navigator.clipboard.writeText(content);
  };

  const handleOpenInBrowser = () => {
    // For local files, we can't really open in browser easily
    // Just copy the content
    console.log('Open in browser not supported for local files');
  };

  return (
    <div className="h-full flex flex-col bg-[#0d1117]">
      {/* Preview Header */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-[#21262d] bg-[#161b22]">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <FileText size={14} className="text-[#58a6ff] flex-shrink-0" />
          <span className="text-xs text-[#8b949e] truncate">
            {filePath || 'Markdown Preview'}
          </span>
        </div>
        <div className="flex items-center gap-1 ml-2">
          <button
            onClick={handleCopyContent}
            className="p-1 hover:bg-[#21262d] rounded text-[#8b949e] hover:text-[#e6edf3]"
            title="Copy Content"
          >
            <Copy size={14} />
          </button>
          {onClose && (
            <button
              onClick={onClose}
              className="p-1 hover:bg-[#21262d] rounded text-[#8b949e] hover:text-[#e6edf3]"
              title="Close"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Markdown Content */}
      <div className="flex-1 overflow-auto p-6">
        <article
          className="markdown-body prose prose-invert max-w-none"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      </div>

      <style>{`
        .markdown-body {
          color: #c9d1d9;
          font-size: 14px;
          line-height: 1.6;
        }
        .markdown-body h1 {
          font-size: 2em;
          font-weight: 600;
          border-bottom: 1px solid #21262d;
          padding-bottom: 0.3em;
          margin: 0.67em 0;
          color: #f0f6fc;
        }
        .markdown-body h2 {
          font-size: 1.5em;
          font-weight: 600;
          border-bottom: 1px solid #21262d;
          padding-bottom: 0.3em;
          margin: 1em 0 0.5em;
          color: #f0f6fc;
        }
        .markdown-body h3 {
          font-size: 1.25em;
          font-weight: 600;
          margin: 1em 0 0.5em;
          color: #f0f6fc;
        }
        .markdown-body p {
          margin: 0 0 16px;
        }
        .markdown-body a {
          color: #58a6ff;
          text-decoration: none;
        }
        .markdown-body a:hover {
          text-decoration: underline;
        }
        .markdown-body code {
          background: #161b22;
          padding: 0.2em 0.4em;
          border-radius: 3px;
          font-family: ui-monospace, SFMono-Regular, SF Mono, Menlo, Consolas, Liberation Mono, monospace;
          font-size: 85%;
        }
        .markdown-body pre {
          background: #161b22;
          padding: 16px;
          border-radius: 6px;
          overflow: auto;
          margin: 16px 0;
        }
        .markdown-body pre code {
          background: none;
          padding: 0;
          font-size: 100%;
        }
        .markdown-body blockquote {
          border-left: 4px solid #21262d;
          padding-left: 16px;
          color: #8b949e;
          margin: 16px 0;
        }
        .markdown-body ul, .markdown-body ol {
          padding-left: 2em;
          margin: 16px 0;
        }
        .markdown-body li {
          margin: 4px 0;
        }
        .markdown-body hr {
          border: none;
          border-top: 1px solid #21262d;
          margin: 24px 0;
        }
        .markdown-body img {
          max-width: 100%;
          border-radius: 6px;
        }
        .markdown-body strong {
          font-weight: 600;
          color: #f0f6fc;
        }
        .markdown-body em {
          font-style: italic;
        }
        .markdown-body del {
          text-decoration: line-through;
          color: #8b949e;
        }
      `}</style>
    </div>
  );
}
