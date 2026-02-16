// ===== Terminal Types =====

export interface TerminalOptions {
  shell?: string;
  cwd?: string;
  env?: Record<string, string>;
  cols?: number;
  rows?: number;
}

export interface TerminalInstance {
  id: string;
  shell: string;
  cwd: string;
  title: string;
  createdAt: Date;
  isActive: boolean;
}

export interface ShellInfo {
  name: string;
  path: string;
}

export interface PTYData {
  type: 'data' | 'exit' | 'resize';
  terminalId: string;
  data?: string;
  exitCode?: number;
  cols?: number;
  rows?: number;
}

export interface TerminalTab {
  id: string;
  name: string;
  cwd: string;
  shell: string;
  active: boolean;
  createdAt: Date;
}

export interface CommandHistoryEntry {
  command: string;
  cwd: string;
  timestamp: number;
  duration?: number;
  exitCode?: number;
}

export interface TerminalSettings {
  defaultShell: string;
  fontSize: number;
  fontFamily: string;
  cursorStyle: 'block' | 'underline' | 'bar';
  cursorBlink: boolean;
  scrollback: number;
  cursorWidth: number;
  lineHeight: number;
  letterSpacing: number;
  theme: TerminalTheme;
}

export interface TerminalTheme {
  background: string;
  foreground: string;
  cursor: string;
  cursorAccent: string;
  selection: string;
  black: string;
  red: string;
  green: string;
  yellow: string;
  blue: string;
  magenta: string;
  cyan: string;
  white: string;
  brightBlack: string;
  brightRed: string;
  brightGreen: string;
  brightYellow: string;
  brightBlue: string;
  brightMagenta: string;
  brightCyan: string;
  brightWhite: string;
}

// Default terminal theme (Nexus IDE Dark)
export const DEFAULT_TERMINAL_THEME: TerminalTheme = {
  background: '#0d1117',
  foreground: '#e6edf3',
  cursor: '#58a6ff',
  cursorAccent: '#0d1117',
  selection: 'rgba(56, 139, 253, 0.4)',
  black: '#484f58',
  red: '#ff7b72',
  green: '#3fb950',
  yellow: '#d29922',
  blue: '#58a6ff',
  magenta: '#bc8cff',
  cyan: '#39c5cf',
  white: '#b1bac4',
  brightBlack: '#6e7681',
  brightRed: '#ffa198',
  brightGreen: '#56d364',
  brightYellow: '#e3b341',
  brightBlue: '#79c0ff',
  brightMagenta: '#d2a8ff',
  brightCyan: '#56d4dd',
  brightWhite: '#f0f6fc',
};
