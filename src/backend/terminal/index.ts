// ===== Terminal Backend Index =====
// Exports all terminal-related modules

export { ptyManager, PTYManager } from './pty-manager';
export { commandHistory, CommandHistoryManager } from './command-history';
export { environmentManager, EnvironmentManager } from './environment-manager';

export type { PTYProcess, PTYData } from './pty-manager';
export type { CommandHistoryEntry } from './command-history';
export type { EnvironmentConfig, TerminalEnvironment } from './environment-manager';
