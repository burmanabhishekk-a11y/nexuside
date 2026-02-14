import React from 'react';
import { useLayoutStore } from '../../store/layoutStore';
import { FileExplorer } from '../FileExplorer/FileExplorer';
import { SearchPanel } from '../Search/SearchPanel';
import { GitPanel } from '../Git/GitPanel';
import { DatabasePanel } from '../Database/DatabasePanel';
import { ExtensionsPanel } from '../Extensions/ExtensionsPanel';
import { SettingsPanel } from '../Settings/SettingsPanel';

const SIDEBAR_TITLES: Record<string, string> = {
  explorer: 'EXPLORER',
  search: 'SEARCH',
  git: 'SOURCE CONTROL',
  database: 'DATABASE',
  extensions: 'EXTENSIONS',
  ai: 'AI ASSISTANT',
  settings: 'SETTINGS',
};

export function Sidebar() {
  const { activeSidebarView } = useLayoutStore();

  return (
    <div className="h-full flex flex-col bg-[#0d1117] overflow-hidden">
      {/* Header */}
      <div className="flex items-center px-4 py-2 min-h-[36px]">
        <span className="text-[11px] font-semibold text-[#8b949e] tracking-wider uppercase">
          {SIDEBAR_TITLES[activeSidebarView] || activeSidebarView}
        </span>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-hidden">
        {activeSidebarView === 'explorer' && <FileExplorer />}
        {activeSidebarView === 'search' && <SearchPanel />}
        {activeSidebarView === 'git' && <GitPanel />}
        {activeSidebarView === 'database' && <DatabasePanel />}
        {activeSidebarView === 'extensions' && <ExtensionsPanel />}
        {activeSidebarView === 'settings' && <SettingsPanel />}
      </div>
    </div>
  );
}
