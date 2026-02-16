import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Terminal, Plus, X, ChevronUp, Loader2, Zap } from 'lucide-react';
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

// Terminal output line type
interface OutputLine {
  id: string;
  type: 'command' | 'stdout' | 'stderr' | 'system' | 'error' | 'success';
  content: string;
  timestamp: number;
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
  const [output, setOutput] = useState<OutputLine[]>([]);
  const [history, setHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [isRunning, setIsRunning] = useState(false);
  const [currentCommand, setCurrentCommand] = useState('');
  const outputRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Auto-scroll to bottom
  useEffect(() => {
    if (outputRef.current) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
    }
  }, [output]);

  // Focus input on mount
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Get active terminal's cwd
  const activeTerminal = terminals.find(t => t.id === activeTerminalId);
  const cwd = activeTerminal?.cwd || 'C:\\';

  // Add output line helper
  const addOutput = useCallback((type: OutputLine['type'], content: string) => {
    setOutput(prev => [...prev, {
      id: crypto.randomUUID(),
      type,
      content,
      timestamp: Date.now(),
    }]);
  }, []);

  // Handle shell execution
  const executeCommand = async (cmd: string) => {
    if (!cmd.trim() || isRunning) return;

    const trimmedCmd = cmd.trim();
    
    // Add to history
    setHistory(prev => [...prev, trimmedCmd]);
    setHistoryIndex(-1);

    // Add command to output
    addOutput('command', `$ ${trimmedCmd}`);
    setCurrentCommand(trimmedCmd);
    setIsRunning(true);

    try {
      // Use real shell execution
      const result = await window.electronAPI?.shell?.execute(trimmedCmd, cwd);
      
      if (result?.error) {
        addOutput('error', result.error);
      }
      
      if (result?.stdout) {
        addOutput('stdout', result.stdout);
      }
      
      if (result?.stderr) {
        addOutput('stderr', result.stderr);
      }

      // Show exit code
      if (result?.code !== undefined && result.code !== 0) {
        addOutput('system', `Process exited with code ${result.code}`);
      } else if (result?.code === 0) {
        addOutput('success', `✓ Command completed successfully`);
      }
    } catch (err: any) {
      addOutput('error', `Execution error: ${err.message}`);
    } finally {
      setIsRunning(false);
      setCurrentCommand('');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isRunning) return;
    executeCommand(input);
    setInput('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (isRunning) return;
      if (history.length > 0) {
        const newIndex = historyIndex === -1 ? history.length - 1 : Math.max(0, historyIndex - 1);
        setHistoryIndex(newIndex);
        setInput(history[newIndex]);
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (isRunning) return;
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
    } else if (e.key === 'c' && e.ctrlKey) {
      // Cancel running command
      if (isRunning) {
        addOutput('system', '^C');
        setIsRunning(false);
        setCurrentCommand('');
      }
    } else if (e.key === 'l' && e.ctrlKey) {
      // Clear terminal
      e.preventDefault();
      setOutput([]);
    }
  };

  // Quick commands
  const quickCommands = [
    { cmd: 'clear', label: 'Clear' },
    { cmd: 'pwd', label: 'PWD' },
    { cmd: 'dir', label: 'List' },
    { cmd: 'node --version', label: 'Node' },
  ];

  const handleQuickCommand = (cmd: string) => {
    if (isRunning) return;
    executeCommand(cmd);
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
              title="Close terminal"
            >
              <X size={10} />
            </button>
          </div>
        ))}
      </div>

      {/* Quick command bar */}
      <div className="flex items-center gap-1 px-2 py-1 bg-[#010409] border-b border-[#21262d] text-xs">
        <span className="text-[#6e7681] mr-1">Quick:</span>
        {quickCommands.map(({ cmd, label }) => (
          <button
            key={cmd}
            onClick={() => handleQuickCommand(cmd)}
            disabled={isRunning}
            title={cmd}
            className="px-2 py-0.5 text-[#8b949e] hover:text-[#e6edf3] hover:bg-[#21262d] rounded disabled:opacity-50 transition-colors"
          >
            {label}
          </button>
        ))}
        <div className="flex-1" />
        <span className="text-[#484f58]" title={cwd}>{cwd}</span>
      </div>

      {/* Terminal output */}
      <div
        ref={outputRef}
        className="flex-1 overflow-y-auto p-2 font-mono text-xs"
      >
        {output.map((line) => (
          <div 
            key={line.id} 
            className={`
              whitespace-pre-wrap break-all py-0.5
              ${line.type === 'command' ? 'text-[#e6edf3] font-semibold' : ''}
              ${line.type === 'stdout' ? 'text-[#e6edf3]' : ''}
              ${line.type === 'stderr' ? 'text-[#f85149]' : ''}
              ${line.type === 'error' ? 'text-[#f85149]' : ''}
              ${line.type === 'system' ? 'text-[#8b949e] italic' : ''}
              ${line.type === 'success' ? 'text-[#3fb950]' : ''}
            `}
          >
            {line.content}
          </div>
        ))}
        {isRunning && (
          <div className="flex items-center gap-2 text-[#58a6ff]">
            <Loader2 size={12} className="animate-spin" />
            <span>Executing: {currentCommand}</span>
          </div>
        )}
      </div>

      {/* Terminal input */}
      <form onSubmit={handleSubmit} className="border-t border-[#21262d] p-2">
        <div className="flex items-center gap-2 font-mono text-xs">
          <span className="text-[#3fb950]">$</span>
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            className="flex-1 bg-transparent text-[#e6edf3] outline-none placeholder:text-[#484f58]"
            placeholder={isRunning ? 'Command running...' : 'Type a command...'}
            disabled={isRunning}
            autoFocus
          />
          {isRunning ? (
            <Loader2 size={14} className="text-[#58a6ff] animate-spin" />
          ) : (
            <button 
              type="submit" 
              disabled={!input.trim()}
              className="text-[#3fb950] hover:text-[#7ee787] disabled:opacity-50 disabled:cursor-not-allowed"
              title="Execute command"
            >
              <Zap size={14} />
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
