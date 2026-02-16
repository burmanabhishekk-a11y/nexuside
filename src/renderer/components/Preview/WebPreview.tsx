import React, { useState, useEffect } from 'react';
import { X, RefreshCw, ExternalLink, Copy, Check } from 'lucide-react';
import { useLayoutStore } from '../../store/layoutStore';

interface WebPreviewProps {
  url?: string;
  onClose?: () => void;
}

export function WebPreview({ url, onClose }: WebPreviewProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleReload = () => {
    setLoading(true);
    setError(null);
  };

  const handleCopyUrl = () => {
    if (url) {
      navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleOpenExternal = () => {
    if (url) {
      window.electronAPI?.shell?.openExternal?.(url);
    }
  };

  if (!url) {
    return (
      <div className="h-full flex items-center justify-center bg-[#0d1117] text-[#6e7681]">
        <div className="text-center">
          <ExternalLink size={48} className="mx-auto mb-4 opacity-50" />
          <p>No URL to preview</p>
          <p className="text-sm mt-2">Enter a URL or select a link</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-[#0d1117]">
      {/* Preview Header */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-[#21262d] bg-[#161b22]">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <ExternalLink size={14} className="text-[#58a6ff] flex-shrink-0" />
          <span className="text-xs text-[#8b949e] truncate">{url}</span>
        </div>
        <div className="flex items-center gap-1 ml-2">
          <button
            onClick={handleCopyUrl}
            className="p-1 hover:bg-[#21262d] rounded text-[#8b949e] hover:text-[#e6edf3]"
            title="Copy URL"
          >
            {copied ? <Check size={14} /> : <Copy size={14} />}
          </button>
          <button
            onClick={handleOpenExternal}
            className="p-1 hover:bg-[#21262d] rounded text-[#8b949e] hover:text-[#e6edf3]"
            title="Open in Browser"
          >
            <ExternalLink size={14} />
          </button>
          <button
            onClick={handleReload}
            className="p-1 hover:bg-[#21262d] rounded text-[#8b949e] hover:text-[#e6edf3]"
            title="Reload"
          >
            <RefreshCw size={14} />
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

      {/* Preview Frame */}
      <div className="flex-1 overflow-hidden">
        {loading && (
          <div className="h-full flex items-center justify-center">
            <RefreshCw size={24} className="animate-spin text-[#58a6ff]" />
          </div>
        )}
        {error ? (
          <div className="h-full flex items-center justify-center text-[#f85149]">
            <div className="text-center">
              <p>Failed to load preview</p>
              <p className="text-sm mt-2">{error}</p>
            </div>
          </div>
        ) : (
          <iframe
            src={url}
            className="w-full h-full border-0"
            sandbox="allow-scripts allow-same-origin allow-forms"
            onLoad={() => setLoading(false)}
            onError={() => {
              setLoading(false);
              setError('Failed to load the URL');
            }}
          />
        )}
      </div>
    </div>
  );
}
