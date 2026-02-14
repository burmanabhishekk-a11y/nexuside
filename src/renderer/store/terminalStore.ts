import { create } from 'zustand';

export interface TerminalTab {
  id: string;
  name: string;
  cwd: string;
  active: boolean;
}

interface TerminalState {
  terminals: TerminalTab[];
  activeTerminalId: string | null;
  isTerminalRunning: boolean;

  addTerminal: (cwd: string) => void;
  removeTerminal: (id: string) => void;
  setActiveTerminal: (id: string) => void;
  updateTerminalCwd: (id: string, cwd: string) => void;
  setTerminalRunning: (running: boolean) => void;
}

export const useTerminalStore = create<TerminalState>((set, get) => ({
  terminals: [],
  activeTerminalId: null,
  isTerminalRunning: false,

  addTerminal: (cwd: string) => {
    const id = crypto.randomUUID();
    const { terminals } = get();
    const newTerminal: TerminalTab = {
      id,
      name: terminals.length === 0 ? 'Terminal' : `Terminal ${terminals.length + 1}`,
      cwd,
      active: true,
    };
    // Deactivate other terminals
    const updatedTerminals = terminals.map(t => ({ ...t, active: false }));
    set({
      terminals: [...updatedTerminals, newTerminal],
      activeTerminalId: id,
    });
  },

  removeTerminal: (id: string) => {
    const { terminals, activeTerminalId } = get();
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
}));
