// ===== Terminal Panel Component =====
// Main terminal panel using xterm.js with PTY support

import React, { useEffect, useRef, useCallback, useState } from 'react';
import { Terminal, IDisposable } from '@xterm/xterm';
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
  const dataHandlerRef = useRef<IDisposable | null>(null);
  const mountedRef = useRef(true);
  const [initError, setInitError] = useState<string | null>(null);

  const {
    writeToTerminal,
    resizeTerminal,
  } = useTerminalStore();

  // Track mount state to prevent race conditions
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Initialize xterm with proper error handling and cleanup
  useEffect(() => {
    // Prevent multiple initializations
    if (!terminalRef.current || xtermRef.current) return;

    let terminal: Terminal | null = null;
    let fitAddon: FitAddon | null = null;
    let searchAddon: SearchAddon | null = null;
    let webLinksAddon: WebLinksAddon | null = null;
    let resizeObserver: ResizeObserver | null = null;

    const initTerminal = async () => {
      try {
        // Create xterm terminal
        terminal = new Terminal({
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
        fitAddon = new FitAddon();
        searchAddon = new SearchAddon();
        webLinksAddon = new WebLinksAddon();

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
        if (!terminalRef.current || !mountedRef.current) {
          terminal.dispose();
          return;
        }

        terminal.open(terminalRef.current);
        fitAddon.fit();

        // Store refs
        xtermRef.current = terminal;
        fitAddonRef.current = fitAddon;
        searchAddonRef.current = searchAddon;

        // Set up data handler with proper cleanup
        dataHandlerRef.current = terminal.onData((data) => {
          if (mountedRef.current) {
            writeToTerminal(terminalId, data);
          }
        });

        // Handle resize with null check
        const handleResize = () => {
          if (!mountedRef.current) return;
          if (fitAddonRef.current && xtermRef.current) {
            fitAddonRef.current.fit();
            const { cols, rows } = xtermRef.current;
            resizeTerminal(terminalId, cols, rows);
          }
        };

        // Initial fit
        handleResize();

        // Set up resize observer
        resizeObserver = new ResizeObserver(handleResize);
        if (terminalRef.current) {
          resizeObserver.observe(terminalRef.current);
        }

        // Focus terminal
        terminal.focus();
      } catch (error) {
        console.error('Failed to initialize terminal:', error);
        if (mountedRef.current) {
          setInitError(error instanceof Error ? error.message : 'Failed to initialize terminal');
        }
        // Cleanup on error
        terminal?.dispose();
      }
    };

    initTerminal();

    // Cleanup function
    return () => {
      mountedRef.current = false;

      // Disconnect resize observer
      if (resizeObserver) {
        resizeObserver.disconnect();
      }

      // Remove data handler
      if (dataHandlerRef.current) {
        dataHandlerRef.current.dispose();
        dataHandlerRef.current = null;
      }

      // Dispose terminal
      if (terminal) {
        terminal.dispose();
      }

      // Clear refs
      xtermRef.current = null;
      fitAddonRef.current = null;
      searchAddonRef.current = null;
    };
  }, [terminalId, writeToTerminal, resizeTerminal]);

  // Handle terminal data from PTY
  useEffect(() => {
    if (!xtermRef.current || !isActive) return;

    const handleData = (data: { terminalId: string; data?: string; type?: string; exitCode?: number }) => {
      if (data.terminalId === terminalId && data.data && xtermRef.current) {
        xtermRef.current.write(data.data);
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
    if (isActive && fitAddonRef.current && xtermRef.current) {
      const timeoutId = setTimeout(() => {
        if (mountedRef.current && fitAddonRef.current && xtermRef.current) {
          fitAddonRef.current.fit();
          xtermRef.current.focus();
        }
      }, 10);

      return () => clearTimeout(timeoutId);
    }
  }, [isActive]);

  // Show error state
  if (initError) {
    return (
      <div className="h-full flex items-center justify-center bg-[#0d1117] text-[#f85149]">
        <div className="text-center p-4">
          <p className="font-medium">Terminal Error</p>
          <p className="text-sm mt-2">{initError}</p>
          <button
            type="button"
            className="mt-4 px-3 py-1 text-sm bg-[#21262d] rounded hover:bg-[#30363d] transition-colors"
            onClick={() => window.location.reload()}
          >
            Reload
          </button>
        </div>
      </div>
    );
  }

  // Don't render if not active (but keep terminal running in background)
  if (!isActive) {
    return null;
  }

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
