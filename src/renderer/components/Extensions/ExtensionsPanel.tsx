import React, { useState } from 'react';
import { Puzzle, Search, Download, X, Star, Trash2, RefreshCw, ExternalLink } from 'lucide-react';

interface Extension {
  id: string;
  name: string;
  description: string;
  author: string;
  version: string;
  installed: boolean;
  icon?: string;
}

const FEATURED_EXTENSIONS: Extension[] = [
  { id: '1', name: 'Prettier', description: 'Code formatter', author: 'Prettier', version: '10.0.0', installed: false },
  { id: '2', name: 'ESLint', description: 'JavaScript linting', author: 'Microsoft', version: '2.0.0', installed: false },
  { id: '3', name: 'GitLens', description: 'Git supercharged', author: 'GitKraken', version: '14.0.0', installed: false },
  { id: '4', name: 'Live Server', description: 'Live reload development server', author: 'Ritwick Dey', version: '5.0.0', installed: false },
  { id: '5', name: 'Python', description: 'Python language support', author: 'Microsoft', version: '2023.0.0', installed: false },
  { id: '6', name: 'Docker', description: 'Docker support', author: 'Microsoft', version: '1.0.0', installed: false },
];

export function ExtensionsPanel() {
  const [installedExtensions, setInstalledExtensions] = useState<Extension[]>([
    { id: 'local1', name: 'Nexus AI', description: 'Built-in AI assistant', author: 'Nexus Team', version: '1.0.0', installed: true },
  ]);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'installed' | 'marketplace'>('installed');

  const handleInstall = (ext: Extension) => {
    setInstalledExtensions([...installedExtensions, { ...ext, installed: true }]);
  };

  const handleUninstall = (extId: string) => {
    setInstalledExtensions(installedExtensions.filter(e => e.id !== extId));
  };

  const filteredExtensions = FEATURED_EXTENSIONS.filter(ext =>
    ext.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    ext.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Search */}
      <div className="px-3 py-2 border-b border-[#21262d]">
        <div className="flex items-center gap-2 bg-[#0d1117] border border-[#30363d] rounded-md px-2 py-1.5 focus-within:border-[#58a6ff]">
          <Search size={14} className="text-[#6e7681]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search extensions..."
            className="w-full bg-transparent text-sm text-[#e6edf3] outline-none placeholder:text-[#484f58]"
          />
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-[#21262d]">
        <button
          onClick={() => setActiveTab('installed')}
          className={`flex-1 px-3 py-2 text-xs font-medium transition-colors ${
            activeTab === 'installed'
              ? 'text-[#e6edf3] border-b-2 border-[#58a6ff]'
              : 'text-[#8b949e] hover:text-[#e6edf3]'
          }`}
        >
          Installed ({installedExtensions.length})
        </button>
        <button
          onClick={() => setActiveTab('marketplace')}
          className={`flex-1 px-3 py-2 text-xs font-medium transition-colors ${
            activeTab === 'marketplace'
              ? 'text-[#e6edf3] border-b-2 border-[#58a6ff]'
              : 'text-[#8b949e] hover:text-[#e6edf3]'
          }`}
        >
          Marketplace
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        {activeTab === 'installed' && (
          <div className="p-2">
            {installedExtensions.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-[#6e7681]">
                <Puzzle size={32} className="mb-2 text-[#484f58]" />
                <p className="text-sm">No extensions installed</p>
                <button
                  onClick={() => setActiveTab('marketplace')}
                  className="mt-2 text-xs text-[#58a6ff] hover:underline"
                >
                  Browse Marketplace
                </button>
              </div>
            ) : (
              installedExtensions.map((ext) => (
                <div
                  key={ext.id}
                  className="flex items-start gap-3 p-3 rounded-md hover:bg-[#161b22] transition-colors"
                >
                  <div className="w-10 h-10 bg-[#21262d] rounded flex items-center justify-center flex-shrink-0">
                    <Puzzle size={20} className="text-[#58a6ff]" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-[#e6edf3]">{ext.name}</span>
                      <span className="text-[10px] text-[#8b949e]">v{ext.version}</span>
                    </div>
                    <p className="text-xs text-[#8b949e] mt-0.5">{ext.description}</p>
                    <p className="text-[10px] text-[#6e7681] mt-1">{ext.author}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button className="p-1.5 text-[#6e7681] hover:text-[#e6edf3] transition-colors" title="Settings">
                      <RefreshCw size={14} />
                    </button>
                    <button
                      onClick={() => handleUninstall(ext.id)}
                      className="p-1.5 text-[#6e7681] hover:text-[#f85149] transition-colors"
                      title="Uninstall"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'marketplace' && (
          <div className="p-2">
            {filteredExtensions.map((ext) => (
              <div
                key={ext.id}
                className="flex items-start gap-3 p-3 rounded-md hover:bg-[#161b22] transition-colors"
              >
                <div className="w-10 h-10 bg-[#21262d] rounded flex items-center justify-center flex-shrink-0">
                  <Puzzle size={20} className="text-[#58a6ff]" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-[#e6edf3]">{ext.name}</span>
                    <span className="text-[10px] text-[#8b949e]">v{ext.version}</span>
                  </div>
                  <p className="text-xs text-[#8b949e] mt-0.5">{ext.description}</p>
                  <p className="text-[10px] text-[#6e7681] mt-1">{ext.author}</p>
                </div>
                <button
                  onClick={() => handleInstall(ext)}
                  className="flex items-center gap-1 px-2 py-1 text-xs bg-[#238636] text-white rounded hover:bg-[#2ea043] transition-colors"
                >
                  <Download size={12} /> Install
                </button>
              </div>
            ))}

            {filteredExtensions.length === 0 && searchQuery && (
              <div className="flex flex-col items-center justify-center py-12 text-[#6e7681]">
                <Search size={32} className="mb-2 text-[#484f58]" />
                <p className="text-sm">No results for "{searchQuery}"</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
