// ===== Shell Selector Component =====
// Dropdown to select the shell for new terminals

import React, { useState, useEffect } from 'react';
import { ChevronDown, Terminal } from 'lucide-react';
import { useTerminalStore } from '../../store/terminalStore';

interface ShellSelectorProps {
  onShellSelect?: (shell: string) => void;
}

export function ShellSelector({ onShellSelect }: ShellSelectorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const { availableShells, defaultShell, loadAvailableShells, setDefaultShell } = useTerminalStore();

  useEffect(() => {
    loadAvailableShells();
  }, [loadAvailableShells]);

  const handleShellSelect = (shellPath: string) => {
    setDefaultShell(shellPath);
    onShellSelect?.(shellPath);
    setIsOpen(false);
  };

  const currentShell = availableShells.find(s => s.path === defaultShell);

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="
          flex items-center gap-1.5 px-2 py-1 
          text-xs text-[#8b949e] hover:text-[#e6edf3]
          bg-transparent hover:bg-[#21262d] rounded
          transition-colors
        "
        title="Select Shell"
      >
        <Terminal size={12} />
        <span className="hidden sm:inline">{currentShell?.name || 'Shell'}</span>
        <ChevronDown size={10} className={`transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <>
          {/* Backdrop */}
          <div 
            className="fixed inset-0 z-10" 
            onClick={() => setIsOpen(false)} 
          />
          
          {/* Dropdown */}
          <div className="absolute bottom-full left-0 mb-1 w-48 bg-[#161b22] border border-[#30363d] rounded-md shadow-lg z-20 overflow-hidden">
            <div className="px-2 py-1.5 text-[10px] text-[#6e7681] uppercase tracking-wider border-b border-[#30363d]">
              Available Shells
            </div>
            {availableShells.map((shell) => (
              <button
                key={shell.path}
                onClick={() => handleShellSelect(shell.path)}
                className={`
                  w-full flex items-center gap-2 px-3 py-2 text-sm text-left
                  transition-colors
                  ${shell.path === defaultShell 
                    ? 'bg-[#21262d] text-[#58a6ff]' 
                    : 'text-[#c9d1d9] hover:bg-[#21262d]'
                  }
                `}
              >
                <Terminal size={14} />
                <div className="flex flex-col">
                  <span>{shell.name}</span>
                  <span className="text-[10px] text-[#6e7681] truncate max-w-[150px]">{shell.path}</span>
                </div>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export default ShellSelector;
