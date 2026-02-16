// ===== Terminal Panel Component =====
// Main terminal panel using xterm.js with PTY support

// ===== CURRENT PROBLEMS =====
// TODO: Missing dependencies in useEffect - fitAddon, searchAddon, webLinksAddon used but not listed in deps array
// TODO: Non-null assertion xtermRef.current! on line 85 could throw if terminal is disposed
// TODO: Terminal.onData handler (line 77) has no cleanup - cannot be removed
// TODO: Component returns null when !isActive (line 135) but terminal may not be properly disposed
// TODO: No error boundary for terminal initialization failures
// TODO: Race condition possible - check on line 32 could miss cleanup on rapid re-renders

import React, { useEffect, useRef, useCallback } from 'react';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import { SearchAddon } from '@xterm/addon-search';
import { WebLinksAddon } from '@xterm/addon-web-links';
import { WebglAddon } from '@xterm/addon-webgl';
import '@xterm/xterm/css/xterm.css';
import { useTerminalStore } from '../../store/terminalStore';
import { DEFAULT_TERMINAL_THEME } from '../../../shared/types/terminal.types';

interface TerminalPanelProps {
  terminalId: string;
  isActive: boolean;
}

export function TerminalPanel({ terminalId, isActive }: TerminalPanelProps) {
  const terminalRef = useRef<HTMLDivElement>(null);
  const xtermRef = useRef<Terminal | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);
  const searchAddonRef = useRef<SearchAddon | null>(null);
  
  const { 
    writeToTerminal, 
    resizeTerminal, 
  } = useTerminalStore();

  // Initialize xterm
  useEffect(() => {
    if (!terminalRef.current || xtermRef.current) return;

    // Create xterm terminal
    const terminal = new Terminal({
      theme: DEFAULT_TERMINAL_THEME,
      fontSize: 13,
      fontFamily: 'Consolas, "Courier New", monospace',
      cursorStyle: 'block',
      cursorBlink: true,
      cursorWidth: 8,
      allowTransparency: false,
      scrollback: 10000,
      rows: 30,
      cols: 120,
      convertEol: true,
    });

    // Create addons
    const fitAddon = new FitAddon();
    const searchAddon = new SearchAddon();
    const webLinksAddon = new WebLinksAddon();
    
    // Load addons
    terminal.loadAddon(fitAddon);
    terminal.loadAddon(searchAddon);
    terminal.loadAddon(webLinksAddon);

    // Try to load webgl addon (may fail on some systems)
    try {
      const webglAddon = new WebglAddon();
      terminal.loadAddon(webglAddon);
    } catch (e) {
      console.warn('WebGL addon not available:', e);
    }

    // Open terminal in container
    terminal.open(terminalRef.current);
    fitAddon.fit();

    // Store refs
    xtermRef.current = terminal;
    fitAddonRef.current = fitAddon;
    searchAddonRef.current = searchAddon;

    // Set up data handler
    terminal.onData((data) => {
      writeToTerminal(terminalId, data);
    });

    // Handle resize
    const handleResize = () => {
      if (fitAddonRef.current) {
        fitAddonRef.current.fit();
        const { cols, rows } = xtermRef.current!;
        resizeTerminal(terminalId, cols, rows);
      }
    };

    // Initial fit
    handleResize();

    // Set up resize observer
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(terminalRef.current);

    // Focus terminal
    terminal.focus();

    return () => {
      resizeObserver.disconnect();
      terminal.dispose();
      xtermRef.current = null;
    };
  }, [terminalId, writeToTerminal, resizeTerminal]);

  // Handle terminal data from PTY
  useEffect(() => {
    if (!xtermRef.current || !isActive) return;

    const handleData = (data: { terminalId: string; data?: string; type?: string; exitCode?: number }) => {
      if (data.terminalId === terminalId && data.data) {
        xtermRef.current?.write(data.data);
      }
    };

    // Subscribe to terminal data
    const unsubscribe = window.electronAPI?.terminal?.onData?.(handleData);

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [terminalId, isActive]);

  // Handle fit on active state change
  useEffect(() => {
    if (isActive && fitAddonRef.current) {
      setTimeout(() => {
        fitAddonRef.current?.fit();
        xtermRef.current?.focus();
      }, 10);
    }
  }, [isActive]);

  if (!isActive) return null;

  return (
    <div className="h-full flex flex-col bg-[#0d1117]">
      {/* Terminal container */}
      <div 
        ref={terminalRef} 
        className="flex-1 overflow-hidden p-1"
        style={{ minHeight: '200px' }}
      />
    </div>
  );
}

export default TerminalPanel;
