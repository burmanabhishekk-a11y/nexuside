import React, { useState, useMemo } from 'react';
import { X, ZoomIn, ZoomOut, RotateCw, Download, ExternalLink, Image as ImageIcon } from 'lucide-react';

interface ImagePreviewProps {
  filePath?: string;
  content?: string; // Base64 or file path
  onClose?: () => void;
}

export function ImagePreview({ filePath, content, onClose }: ImagePreviewProps) {
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);

  const imageSrc = useMemo(() => {
    if (content) return content;
    if (filePath) return `file://${filePath}`;
    return null;
  }, [content, filePath]);

  const handleZoomIn = () => setZoom(z => Math.min(z + 0.25, 5));
  const handleZoomOut = () => setZoom(z => Math.max(z - 0.25, 0.25));
  const handleRotate = () => setRotation(r => (r + 90) % 360);
  const handleReset = () => {
    setZoom(1);
    setRotation(0);
  };

  const handleDownload = () => {
    if (filePath && window.electronAPI?.shell?.showItemInFolder) {
      window.electronAPI.shell.showItemInFolder(filePath);
    }
  };

  const handleOpenExternal = () => {
    if (filePath && window.electronAPI?.shell?.openExternal) {
      window.electronAPI.shell.openExternal(`file://${filePath}`);
    }
  };

  if (!imageSrc) {
    return (
      <div className="h-full flex items-center justify-center bg-[#0d1117] text-[#6e7681]">
        <div className="text-center">
          <ImageIcon size={48} className="mx-auto mb-4 opacity-50" />
          <p>No image to preview</p>
          <p className="text-sm mt-2">Select an image file</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-[#0d1117]">
      {/* Preview Header */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-[#21262d] bg-[#161b22]">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <ImageIcon size={14} className="text-[#58a6ff] flex-shrink-0" />
          <span className="text-xs text-[#8b949e] truncate">
            {filePath || 'Image Preview'}
          </span>
        </div>
        <div className="flex items-center gap-1 ml-2">
          <button
            onClick={handleZoomOut}
            className="p-1 hover:bg-[#21262d] rounded text-[#8b949e] hover:text-[#e6edf3]"
            title="Zoom Out"
            disabled={zoom <= 0.25}
          >
            <ZoomOut size={14} />
          </button>
          <span className="text-xs text-[#8b949e] min-w-[40px] text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            onClick={handleZoomIn}
            className="p-1 hover:bg-[#21262d] rounded text-[#8b949e] hover:text-[#e6edf3]"
            title="Zoom In"
            disabled={zoom >= 5}
          >
            <ZoomIn size={14} />
          </button>
          <button
            onClick={handleRotate}
            className="p-1 hover:bg-[#21262d] rounded text-[#8b949e] hover:text-[#e6edf3]"
            title="Rotate"
          >
            <RotateCw size={14} />
          </button>
          <button
            onClick={handleReset}
            className="p-1 hover:bg-[#21262d] rounded text-[#8b949e] hover:text-[#e6edf3]"
            title="Reset"
          >
            Reset
          </button>
          {filePath && (
            <>
              <button
                onClick={handleDownload}
                className="p-1 hover:bg-[#21262d] rounded text-[#8b949e] hover:text-[#e6edf3]"
                title="Show in Folder"
              >
                <Download size={14} />
              </button>
              <button
                onClick={handleOpenExternal}
                className="p-1 hover:bg-[#21262d] rounded text-[#8b949e] hover:text-[#e6edf3]"
                title="Open in Default App"
              >
                <ExternalLink size={14} />
              </button>
            </>
          )}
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

      {/* Image Container */}
      <div className="flex-1 overflow-auto flex items-center justify-center p-4 bg-[#0d1117]">
        <div
          className="relative transition-transform duration-200"
          style={{
            transform: `scale(${zoom}) rotate(${rotation}deg)`,
          }}
        >
          <img
            src={imageSrc}
            alt={filePath || 'Preview'}
            className="max-w-none"
            style={{
              maxHeight: 'calc(100vh - 100px)',
              maxWidth: '100%',
              objectFit: 'contain',
            }}
            onError={(e) => {
              console.error('Failed to load image:', e);
            }}
          />
        </div>
      </div>

      {/* Status Bar */}
      <div className="flex items-center justify-between px-4 py-1 border-t border-[#21262d] bg-[#161b22] text-xs text-[#8b949e]">
        <span>{filePath ? filePath.split(/[/\\]/).pop() : 'Image'}</span>
        <span>{Math.round(zoom * 100)}% | {rotation}°</span>
      </div>
    </div>
  );
}
