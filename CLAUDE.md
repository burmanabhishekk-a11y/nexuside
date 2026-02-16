# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

NEXUS IDE is an AI-Powered IDE with Multi-Agent Orchestration - a production-grade desktop application that rivals Cursor/Windsurf. It features multi-agent AI orchestration, integrated terminal, file system management, local database support, VS Code compatibility, and support for both cloud and local AI models.

## Commands

```bash
# Development
npm run dev              # Run both main and renderer in development mode
npm run dev:main        # Run main process only
npm run dev:renderer    # Run renderer only

# Building
npm run build           # Full build (Vite + electron-vite + tsc backend)
npm run build:win       # Build Windows executable
npm run build:mac       # Build macOS app
npm run build:linux     # Build Linux AppImage

# Running
npm run start           # Run the built Electron app

# Code Quality
npm run typecheck       # TypeScript type checking
npm run lint            # ESLint
npm run test            # Vitest unit tests
npm run test:e2e        # Playwright end-to-end tests
```

## Architecture

```
src/
├── main/               # Electron main process
│   ├── index.ts        # Main entry, window management, IPC handlers
│   └── preload.ts      # Preload script for context bridge
├── renderer/          # React frontend
│   ├── components/    # UI components
│   │   ├── AIPanel/   # AI chat panel, agent orchestrator
│   │   ├── Database/  # Database explorer, query editor
│   │   ├── Editor/    # Monaco editor, tabs, diff viewer
│   │   ├── FileExplorer/  # File tree, git status
│   │   ├── Git/       # Git panel, branch manager
│   │   ├── Layout/    # MainLayout, Sidebar, StatusBar, CommandCenter
│   │   ├── Preview/   # WebPreview, MarkdownPreview, ImagePreview
│   │   ├── Search/    # Search panel
│   │   ├── Settings/  # Settings UI
│   │   ├── Terminal/  # xterm.js terminal
│   │   └── UI/        # Shared UI components
│   └── store/         # Zustand state management
├── backend/           # Backend services (compiled separately)
│   ├── ai/           # AI engine with multiple providers
│   │   ├── engine.ts # Main AI engine with circuit breakers
│   │   ├── providers/ # OpenAI, Anthropic, Google, Ollama
│   │   ├── agents/   # Multi-agent orchestration
│   │   └── embeddings/ # Vector embeddings, code indexing
│   ├── database/      # Database pool manager (PostgreSQL, MySQL, MongoDB, SQLite)
│   └── terminal/     # PTY process management
└── shared/           # Shared types and constants
    └── types/        # TypeScript interfaces
```

## Build System

The project uses a multi-step build process:
1. `vite build` - Builds the renderer (React frontend)
2. `electron-vite build` - Builds main process and preload
3. `tsc -p tsconfig.backend.json` - Compiles backend TypeScript to `out/backend/`

## Key Technologies

- **Framework**: Electron 31 + React 18 + TypeScript 5.5
- **Build**: electron-vite + Vite 5 + electron-builder + tsc
- **UI**: Tailwind CSS 3.4, Radix UI, Framer Motion, react-resizable-panels, cmdk, sonner
- **Editor**: Monaco Editor with code lens, inline completion, diff viewer, minimap
- **Terminal**: xterm.js + node-pty
- **State**: Zustand
- **Themes**: Dark/Light, Cyberpunk, Solarized
- **AI Providers**: OpenAI, Anthropic, Google Gemini, Ollama
- **Database**: PostgreSQL, MySQL, MongoDB, SQLite (via knex, better-sqlite3)
- **Git**: isomorphic-git

## IPC Communication - Full API

All main process functionality is exposed via IPC handlers in preload.ts:

**File System (fs:*)** - ✅ Working
- `fs:readDir` - Read directory contents
- `fs:readFile` - Read file content
- `fs:writeFile` - Write file
- `fs:createFile` - Create new file
- `fs:createDir` - Create directory
- `fs:delete` - Delete file/directory
- `fs:rename` - Rename file/directory
- `fs:stat` - Get file stats

**Dialogs** - ✅ Working
- `dialog:openFolder` - Open folder dialog
- `dialog:openFile` - Open file dialog

**Shell** - ✅ Working
- `shell:openExternal` - Open URL externally
- `shell:showItemInFolder` - Show file in explorer
- `shell:execute` - Execute command

**Terminal** - ✅ Working (bundled backend)
- `terminal:getShells` - List available shells
- `terminal:getDefaultShell` - Get default shell
- `terminal:create` - Create PTY
- `terminal:write` - Write to PTY
- `terminal:resize` - Resize PTY
- `terminal:close` - Close PTY

**Git** - ✅ Working
- `git:status` - Get git status
- `git:log` - Get commit log
- `git:branch` - Get branches
- `git:add` - Stage files
- `git:commit` - Commit changes
- `git:isRepo` - Check if git repo

**Database** - ✅ Working (bundled backend)
- `db:sqlite:*` - SQLite operations
- `db:postgres:*` - PostgreSQL operations
- `db:mysql:*` - MySQL operations
- `db:pool:stats` - Pool statistics

**AI** - ✅ Working (bundled backend)
- `ai:getProviders` - List AI providers
- `ai:getModels` - List models
- `ai:initializeProvider` - Initialize provider
- `ai:createSession` - Create chat session
- `ai:chat` - Send chat message
- `ai:streamChat` - Stream chat response
- Circuit breaker controls

## Frontend Components

**Layout** (✅ Working):
- MainLayout - Main app layout
- Sidebar - Left sidebar with panels
- ActivityBar - Left activity icons
- StatusBar - Bottom status bar
- BottomPanel - Terminal/Output panel
- CommandCenter - Ctrl+Shift+P command palette

**Editor** (✅ Working):
- EditorArea - Tabbed editor with welcome screen
- MonacoEditor - Monaco editor integration

**FileExplorer** (✅ Working):
- File tree with expand/collapse
- Context menu (new file, rename, delete)
- Click to open files

**Terminal** (✅ Working):
- TerminalPanel - xterm.js terminal UI
- ShellSelector - Shell selection

**AIPanel** (✅ Working):
- Chat interface
- Model selector

## Current Implementation Status

### Fully Working:
- ✅ Electron main process startup
- ✅ File system operations (read, write, create, delete)
- ✅ Folder/file dialogs
- ✅ Git operations (status, log, branch, commit)
- ✅ Monaco Editor with tabs
- ✅ Welcome screen with "Open Folder" button
- ✅ Command palette (Ctrl+Shift+P)
- ✅ Sidebar navigation
- ✅ Keyboard shortcuts
- ✅ Terminal PTY (backend bundled)
- ✅ Database pool manager (backend bundled)
- ✅ AI Engine (backend bundled)

### Missing Components:
- ✅ Preview components added (WebPreview, MarkdownPreview, ImagePreview)
- ✅ VSCode extension compatibility layer added
- ✅ LSP client integration added

## Important Notes

- Tailwind CSS must be v3.4 (do not upgrade to v4)
- Context isolation is enabled - use IPC for main process communication
- Sandbox is disabled for node-pty compatibility
- Backend modules are compiled separately via `tsconfig.backend.json`
- Create `.env` from `.env.example` for API keys
