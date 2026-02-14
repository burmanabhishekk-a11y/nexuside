import React, { useState, useEffect, useRef } from 'react';
import { Terminal, Plus, X, ChevronUp } from 'lucide-react';
import { useTerminalStore } from '../../store/terminalStore';
import { useEditorStore } from '../../store/editorStore';
import { useLayoutStore } from '../../store/layoutStore';

export function BottomPanel() {
  const { activeBottomTab, setBottomPanelTab, toggleBottomPanel, bottomPanelVisible } = useLayoutStore();
  const { terminals, activeTerminalId, addTerminal, removeTerminal, setActiveTerminal } = useTerminalStore();
  const { workspacePath } = useEditorStore();

  useEffect(() => {
    // Create initial terminal if none exist
    if (terminals.length === 0 && workspacePath) {
      addTerminal(workspacePath);
    }
  }, [workspacePath]);

  const handleNewTerminal = () => {
    addTerminal(workspacePath || process.cwd?.() || 'C:\\');
  };

  return (
    <div className="h-full flex flex-col bg-[#0d1117]">
      {/* Tab bar */}
      <div className="flex items-center justify-between border-b border-[#21262d] bg-[#010409]">
        <div className="flex items-center">
          <button
            onClick={() => setBottomPanelTab('terminal')}
            className={`
              flex items-center gap-1.5 px-3 py-1.5 text-xs transition-colors border-b-2
              ${activeBottomTab === 'terminal'
                ? 'text-[#e6edf3] border-[#58a6ff] bg-[#0d1117]'
                : 'text-[#8b949e] border-transparent hover:text-[#e6edf3]'
              }
            `}
          >
            <Terminal size={13} />
            <span className="uppercase tracking-wide">Terminal</span>
          </button>
          <button
            onClick={() => setBottomPanelTab('output')}
            className={`
              flex items-center gap-1.5 px-3 py-1.5 text-xs transition-colors border-b-2
              ${activeBottomTab === 'output'
                ? 'text-[#e6edf3] border-[#58a6ff] bg-[#0d1117]'
                : 'text-[#8b949e] border-transparent hover:text-[#e6edf3]'
              }
            `}
          >
            <span className="uppercase tracking-wide">Output</span>
          </button>
          <button
            onClick={() => setBottomPanelTab('problems')}
            className={`
              flex items-center gap-1.5 px-3 py-1.5 text-xs transition-colors border-b-2
              ${activeBottomTab === 'problems'
                ? 'text-[#e6edf3] border-[#58a6ff] bg-[#0d1117]'
                : 'text-[#8b949e] border-transparent hover:text-[#e6edf3]'
              }
            `}
          >
            <span className="uppercase tracking-wide">Problems</span>
          </button>
        </div>
        <div className="flex items-center gap-1 pr-1">
          {activeBottomTab === 'terminal' && (
            <button
              onClick={handleNewTerminal}
              title="New Terminal"
              className="p-1 text-[#6e7681] hover:text-[#e6edf3] transition-colors rounded"
            >
              <Plus size={14} />
            </button>
          )}
          <button
            onClick={toggleBottomPanel}
            title="Close Panel"
            className="p-1 mr-1 text-[#6e7681] hover:text-[#e6edf3] transition-colors rounded"
          >
            <ChevronUp size={14} />
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-hidden">
        {activeBottomTab === 'terminal' && (
          <TerminalView
            terminals={terminals}
            activeTerminalId={activeTerminalId}
            onTabSelect={setActiveTerminal}
            onTabClose={removeTerminal}
            onNewTerminal={handleNewTerminal}
          />
        )}
        {activeBottomTab === 'output' && (
          <div className="h-full flex items-center justify-center text-[#6e7681] text-sm">
            <div className="text-center">
              <p>No output</p>
              <p className="text-xs mt-1 text-[#484f58]">Output will appear here</p>
            </div>
          </div>
        )}
        {activeBottomTab === 'problems' && (
          <div className="h-full flex items-center justify-center text-[#6e7681] text-sm">
            <div className="text-center">
              <p>No problems detected</p>
              <p className="text-xs mt-1 text-[#484f58]">Problems will appear here</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function TerminalView({
  terminals,
  activeTerminalId,
  onTabSelect,
  onTabClose,
  onNewTerminal,
}: {
  terminals: any[];
  activeTerminalId: string | null;
  onTabSelect: (id: string) => void;
  onTabClose: (id: string) => void;
  onNewTerminal: () => void;
}) {
  const [input, setInput] = useState('');
  const [output, setOutput] = useState<string[]>([]);
  const [history, setHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const outputRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Auto-scroll to bottom
    if (outputRef.current) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
    }
  }, [output]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;

    // Add to history
    setHistory(prev => [...prev, input]);
    setHistoryIndex(-1);

    // Add command to output
    setOutput(prev => [...prev, `$ ${input}`]);

    // Simulate command execution (in real app, this would go to PTY)
    const cmd = input.trim().toLowerCase();

    if (cmd === 'clear') {
      setOutput([]);
    } else if (cmd === 'help') {
      setOutput(prev => [...prev,
        'Available commands:',
        '  clear  - Clear terminal',
        '  help   - Show this help',
        '  date   - Show current date',
        '  pwd    - Print working directory',
        '  echo   - Echo text',
      ]);
    } else if (cmd === 'date') {
      setOutput(prev => [...prev, new Date().toString()]);
    } else if (cmd === 'pwd') {
      setOutput(prev => [...prev, 'C:\\Users\\tradingview_pc']);
    } else if (cmd.startsWith('echo ')) {
      setOutput(prev => [...prev, input.substring(5)]);
    } else {
      setOutput(prev => [...prev, `Command not found: ${input}`]);
    }

    setInput('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (history.length > 0) {
        const newIndex = historyIndex === -1 ? history.length - 1 : Math.max(0, historyIndex - 1);
        setHistoryIndex(newIndex);
        setInput(history[newIndex]);
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIndex !== -1) {
        const newIndex = historyIndex + 1;
        if (newIndex >= history.length) {
          setHistoryIndex(-1);
          setInput('');
        } else {
          setHistoryIndex(newIndex);
          setInput(history[newIndex]);
        }
      }
    }
  };

  if (terminals.length === 0) {
    return (
      <div className="h-full flex flex-col">
        <div className="flex items-center justify-center py-4">
          <button
            onClick={onNewTerminal}
            className="flex items-center gap-2 px-3 py-1.5 text-xs bg-[#238636] text-white rounded hover:bg-[#2ea043]"
          >
            <Plus size={12} /> New Terminal
          </button>
        </div>
        <div className="flex-1 flex items-center justify-center text-[#6e7681]">
          <div className="text-center">
            <Terminal size={32} className="mx-auto mb-2 text-[#3fb950]" />
            <p>No terminal open</p>
            <p className="text-xs mt-1 text-[#484f58]">Click + to create a new terminal</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      {/* Terminal tabs */}
      <div className="flex items-center bg-[#010409] border-b border-[#21262d] overflow-x-auto">
        {terminals.map((term) => (
          <div
            key={term.id}
            className={`
              flex items-center gap-1 px-3 py-1 text-xs cursor-pointer border-r border-[#21262d]
              ${activeTerminalId === term.id
                ? 'bg-[#0d1117] text-[#e6edf3]'
                : 'text-[#8b949e] hover:bg-[#161b22] hover:text-[#e6edf3]'
              }
            `}
            onClick={() => onTabSelect(term.id)}
          >
            <Terminal size={12} />
            <span>{term.name}</span>
            <button
              onClick={(e) => { e.stopPropagation(); onTabClose(term.id); }}
              className="ml-1 hover:text-[#f85149]"
            >
              <X size={10} />
            </button>
          </div>
        ))}
      </div>

      {/* Terminal output */}
      <div
        ref={outputRef}
        className="flex-1 overflow-y-auto p-2 font-mono text-xs text-[#e6edf3]"
      >
        {output.map((line, i) => (
          <div key={i} className="whitespace-pre-wrap">{line}</div>
        ))}
      </div>

      {/* Terminal input */}
      <form onSubmit={handleSubmit} className="border-t border-[#21262d] p-2">
        <div className="flex items-center gap-2 font-mono text-xs">
          <span className="text-[#3fb950]">$</span>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            className="flex-1 bg-transparent text-[#e6edf3] outline-none"
            placeholder="Type a command..."
            autoFocus
          />
        </div>
      </form>
    </div>
  );
}
