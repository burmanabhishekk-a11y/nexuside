import { create } from 'zustand';

export interface TerminalTab {
  id: string;
  name: string;
  cwd: string;
  shell: string;
  active: boolean;
  createdAt: Date;
}

interface TerminalState {
  terminals: TerminalTab[];
  activeTerminalId: string | null;
  isTerminalRunning: boolean;
  availableShells: { name: string; path: string }[];
  defaultShell: string | null;

  // Actions
  addTerminal: (cwd: string, shell?: string) => Promise<void>;
  removeTerminal: (id: string) => Promise<void>;
  setActiveTerminal: (id: string) => void;
  updateTerminalCwd: (id: string, cwd: string) => void;
  setTerminalRunning: (running: boolean) => void;
  
  // PTY-specific actions
  writeToTerminal: (terminalId: string, data: string) => Promise<void>;
  resizeTerminal: (terminalId: string, cols: number, rows: number) => Promise<void>;
  createPtyTerminal: (cwd: string, shell?: string) => Promise<string>;
  closePtyTerminal: (terminalId: string) => Promise<void>;
  
  // Shell management
  loadAvailableShells: () => Promise<void>;
  setDefaultShell: (shell: string) => void;
}

export const useTerminalStore = create<TerminalState>((set, get) => ({
  terminals: [],
  activeTerminalId: null,
  isTerminalRunning: false,
  availableShells: [],
  defaultShell: null,

  addTerminal: async (cwd: string, shell?: string) => {
    const { terminals, defaultShell } = get();
    const shellToUse = shell || defaultShell || 'powershell.exe';
    const id = crypto.randomUUID();
    
    const newTerminal: TerminalTab = {
      id,
      name: terminals.length === 0 ? 'Terminal' : `Terminal ${terminals.length + 1}`,
      cwd,
      shell: shellToUse,
      active: true,
      createdAt: new Date(),
    };
    
    // Deactivate other terminals
    const updatedTerminals = terminals.map(t => ({ ...t, active: false }));
    
    // Create PTY in backend
    try {
      await window.electronAPI?.terminal?.create(id, {
        shell: shellToUse,
        cwd,
        cols: 120,
        rows: 30,
      });
    } catch (err) {
      console.error('Failed to create PTY:', err);
    }
    
    set({
      terminals: [...updatedTerminals, newTerminal],
      activeTerminalId: id,
    });
  },

  removeTerminal: async (id: string) => {
    const { terminals, activeTerminalId } = get();
    
    // Close PTY in backend
    try {
      await window.electronAPI?.terminal?.close(id);
    } catch (err) {
      console.error('Failed to close PTY:', err);
    }
    
    const newTerminals = terminals.filter(t => t.id !== id);
    let newActiveId = activeTerminalId;

    if (activeTerminalId === id) {
      if (newTerminals.length > 0) {
        newActiveId = newTerminals[newTerminals.length - 1].id;
      } else {
        newActiveId = null;
      }
    }

    set({
      terminals: newTerminals,
      activeTerminalId: newActiveId,
    });
  },

  setActiveTerminal: (id: string) => {
    const { terminals } = get();
    const updatedTerminals = terminals.map(t => ({
      ...t,
      active: t.id === id,
    }));
    set({
      terminals: updatedTerminals,
      activeTerminalId: id,
    });
  },

  updateTerminalCwd: (id: string, cwd: string) => {
    const { terminals } = get();
    const updatedTerminals = terminals.map(t =>
      t.id === id ? { ...t, cwd } : t
    );
    set({ terminals: updatedTerminals });
  },

  setTerminalRunning: (running: boolean) => {
    set({ isTerminalRunning: running });
  },

  // PTY-specific actions
  writeToTerminal: async (terminalId: string, data: string) => {
    try {
      await window.electronAPI?.terminal?.write(terminalId, data);
    } catch (err) {
      console.error('Failed to write to terminal:', err);
    }
  },

  resizeTerminal: async (terminalId: string, cols: number, rows: number) => {
    try {
      await window.electronAPI?.terminal?.resize(terminalId, cols, rows);
    } catch (err) {
      console.error('Failed to resize terminal:', err);
    }
  },

  createPtyTerminal: async (cwd: string, shell?: string) => {
    const id = crypto.randomUUID();
    const { terminals, defaultShell } = get();
    const shellToUse = shell || defaultShell || 'powershell.exe';
    
    const newTerminal: TerminalTab = {
      id,
      name: terminals.length === 0 ? 'Terminal' : `Terminal ${terminals.length + 1}`,
      cwd,
      shell: shellToUse,
      active: true,
      createdAt: new Date(),
    };

    // Create PTY in backend
    await window.electronAPI?.terminal?.create(id, {
      shell: shellToUse,
      cwd,
      cols: 120,
      rows: 30,
    });

    const updatedTerminals = terminals.map(t => ({ ...t, active: false }));
    set({
      terminals: [...updatedTerminals, newTerminal],
      activeTerminalId: id,
    });

    return id;
  },

  closePtyTerminal: async (terminalId: string) => {
    await window.electronAPI?.terminal?.close(terminalId);
    get().removeTerminal(terminalId);
  },

  // Shell management
  loadAvailableShells: async () => {
    try {
      const shells = await window.electronAPI?.terminal?.getShells();
      const defaultShell = await window.electronAPI?.terminal?.getDefaultShell();
      set({
        availableShells: shells || [],
        defaultShell: defaultShell?.path || null,
      });
    } catch (err) {
      console.error('Failed to load shells:', err);
    }
  },

  setDefaultShell: (shell: string) => {
    set({ defaultShell: shell });
  },
}));
