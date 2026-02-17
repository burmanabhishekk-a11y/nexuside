# Nexus IDE - Backend Architecture Documentation

## Overview

Nexus IDE is an AI-powered desktop IDE built on Electron with a multi-process architecture. The application is structured into three main layers:

1. **Main Process** (`src/main/`) - Electron main process handling IPC, window management, and system integration
2. **Backend Services** (`src/backend/`) - Core business logic services (AI, Terminal, Database, Extensions)
3. **Renderer** (`src/renderer/`) - React-based UI layer
4. **Shared** (`src/shared/`) - Common types and constants

---
## Directory Structure
```text
nexus-ide/src/
├── main/                    # Electron Main Process
│   ├── index.ts            # Entry point, window creation, IPC handlers
│   └── preload.ts          # Context bridge API exposure
│
├── backend/                # Backend Services (Node.js)
│   ├── ai/                 # AI Engine & Providers
│   │   ├── engine.ts       # AI Engine main class
│   │   ├── types.ts        # AI type definitions
│   │   ├── agents/         # AI Agent system
│   │   │   ├── agent-manager.ts
│   │   │   ├── base-agent.ts
│   │   │   ├── task-queue.ts
│   │   │   ├── specialized/  # Specialized agents
│   │   │   │   ├── coder-agent.ts
│   │   │   │   └── architect-agent.ts
│   │   │   ├── tools/      # Agent tools
│   │   │   └── workflows/  # Workflow definitions
│   │   ├── providers/      # AI Provider implementations
│   │   │   ├── openai.ts
│   │   │   ├── anthropic.ts
│   │   │   ├── google.ts
│   │   │   ├── ollama.ts
│   │   │   ├── local.ts
│   │   │   ├── circuit-breaker.ts  # Fault tolerance
│   │   │   └── n8n.ts
│   │   └── embeddings/     # Code embeddings & RAG
│   │
│   ├── terminal/           # Terminal Emulator
│   │   ├── pty-manager.ts # PTY process management
│   │   ├── command-history.ts
│   │   └── environment-manager.ts
│   │
│   ├── database/            # Database Services
│   │   └── pool-manager.ts # Connection pooling
│   │
│   ├── session/            # Session Management
│   │   └── session-store.ts # Session persistence
│   │
│   ├── extensions/         # Extension System
│   │   ├── extension-manager.ts
│   │   └── vscode-shim.ts  # VSCode API compatibility
│   │
│   └── n8n/                # Workflow Integration
│       └── workflow-service.ts
│
├── renderer/               # React UI Layer
│   ├── components/         # UI Components
│   │   ├── Editor/        # Monaco Editor
│   │   ├── Terminal/     # Terminal Panel
│   │   ├── AI/           # AI Panel
│   │   ├── Database/     # Database Panel
│   │   ├── Git/          # Git Panel
│   │   └── Layout/       # Layout Components
│   └── store/             # Zustand State Stores
│
└── shared/                 # Shared Types & Constants
    ├── types/
    │   ├── ai.types.ts
    │   ├── agent.types.ts
    │   ├── terminal.types.ts
    │   ├── database.types.ts
    │   └── editor.types.ts
    └── constants/
        ├── ai-models.ts
        ├── keybindings.ts
        └── languages.ts
```

---

## Main Process Architecture

### Entry Point (`src/main/index.ts`)

The main process is the backbone of the Electron application:

```typescript
class NexusIDE {
  private mainWindow: BrowserWindow | null = null;
  
  // 1. Initialize Electron app
  // 2. Initialize extensions
  // 3. Create main window
  // 4. Register IPC handlers
  // 5. Handle lifecycle events
}
```

**Key Responsibilities:**

- Window creation and management
- Single instance lock
- IPC handler registration
- App lifecycle management

### IPC Handler Categories

| Category | Handlers |
|----------|----------|
| **File System** | `fs:readDir`, `fs:readFile`, `fs:writeFile`, `fs:createFile`, `fs:createDir`, `fs:delete`, `fs:rename`, `fs:stat`, `fs:copyFile`, `fs:exists` |
| **Dialog** | `dialog:openFolder`, `dialog:openFile` |
| **Shell** | `shell:openExternal`, `shell:showItemInFolder` |
| **Clipboard** | `clipboard:read`, `clipboard:write` |
| **Git** | `git:status`, `git:log`, `git:branch`, `git:add`, `git:commit`, `git:isRepo` |
| **Database** | `db:sqlite:*`, `db:postgres:*`, `db:mysql:*` |
| **Terminal** | `terminal:create`, `terminal:write`, `terminal:resize`, `terminal:close` |
| **AI** | `ai:getProviders`, `ai:chat`, `ai:streamChat`, etc. |
| **Extensions** | `extension:list`, `extension:install`, `extension:uninstall` |

### Preload Script (`src/main/preload.ts`)

Exposes a secure API to the renderer via `contextBridge`:

```typescript
contextBridge.exposeInMainWorld('electronAPI', {
  invoke: (channel: string, ...args: unknown[]) => ipcRenderer.invoke(channel, ...args),
  // ... specialized endpoints
});
```

---

## Backend Services

### 1. AI Engine (`src/backend/ai/`)

**Architecture Overview:**

```
┌─────────────────────────────────────────────────────────────┐
│                      AIEngine                               │
│  ┌─────────────────────────────────────────────────────┐   │
│  │              CircuitBreakerProvider                 │   │
│  │  (Fault tolerance with automatic failover)         │   │
│  └─────────────────────────────────────────────────────┘   │
│                           │                                  │
│     ┌──────────┬──────────┼──────────┬──────────┐         │
│     ▼          ▼          ▼          ▼          ▼         │
│  OpenAI    Anthropic   Google    Ollama    Local      │
│  Provider  Provider    Provider  Provider  Provider   │
└─────────────────────────────────────────────────────────────┘
```

**Key Components:**

| Component | File | Purpose |
|-----------|------|---------|
| AIEngine | `engine.ts` | Main orchestrator for AI providers and sessions |
| CircuitBreaker | `providers/circuit-breaker.ts` | Fault tolerance with automatic failover |
| AgentManager | `agents/agent-manager.ts` | Manages AI agents lifecycle |
| Embeddings | `embeddings/` | Code indexing and semantic search |

**Supported Providers:**
- OpenAI (GPT-4, GPT-3.5)
- Anthropic (Claude)
- Google (Gemini)
- Ollama (Local)
- Local AI providers
- n8n integration

**Circuit Breaker Features:**
- Failure threshold tracking
- Automatic failover to fallback providers
- Half-open state for recovery
- Configurable retry logic

### 2. Terminal Service (`src/backend/terminal/`)

**Architecture:**

```
┌─────────────────┐     ┌─────────────────┐
│   PTY Manager  │────▶│   node-pty      │
│                 │     │  (spawns shell) │
└─────────────────┘     └─────────────────┘
        │
        ▼
┌─────────────────┐     ┌─────────────────┐
│ Command History│     │Environment Mgr  │
└─────────────────┘     └─────────────────┘
```

**Features:**
- Multi-shell support (PowerShell, cmd.exe, zsh, bash, fish)
- PTY-based terminal emulation via `node-pty`
- Command history with search
- Environment variable management

**Supported Shells by Platform:**

| Platform | Shells |
|----------|--------|
| Windows | PowerShell, Command Prompt, Windows Terminal |
| macOS | zsh, bash, fish |
| Linux | bash, zsh, fish |

### 3. Database Service (`src/backend/database/`)

**Connection Pool Manager:**

```
┌──────────────────────────────────────────┐
│           PoolManager                    │
│  ┌────────────────────────────────────┐ │
│  │    SQLitePool / PostgresPool       │ │
│  │  ┌─────┐ ┌─────┐ ┌─────┐ ┌─────┐  │ │
│  │  │ Conn│ │ Conn│ │ Conn│ │ Conn│  │ │
│  │  └─────┘ └─────┘ └─────┘ └─────┘  │ │
│  └────────────────────────────────────┘ │
└──────────────────────────────────────────┘
```

**Supported Databases:**
- **SQLite** - Local file-based (using `better-sqlite3`)
- **PostgreSQL** - Using `pg` client
- **MySQL** - Using `mysql2/promise`

**Pool Features:**
- Configurable min/max connections
- Idle connection timeout
- Health check intervals
- Automatic reconnection

### 4. Session Store (`src/backend/session/`)

**Storage Backends:**

| Type | Description |
|------|-------------|
| Memory | In-memory session storage (default) |
| File | File-based persistence |
| Redis | Redis-backed distributed sessions |

**Features:**
- TTL (Time-to-Live) support
- Auto-save capability
- Session expiration handling

### 5. Extension System (`src/backend/extensions/`)

**Architecture:**

```
┌─────────────────────┐
│  ExtensionManager  │
│  - initialize()    │
│  - loadExtension() │
│  - install()       │
└─────────┬───────────┘
          │
          ▼
┌─────────────────────┐     ┌─────────────────────┐
│   VSCode Shim      │◀───▶│  Extension Host     │
│  (VSCode API compat)│     │  (Renderer process)│
└─────────────────────┘     └─────────────────────┘
```

**VSCode Shim Features:**
- `vscode.commands` - Command registration/execution
- `vscode.window` - Output channels, dialogs
- `vscode.workspace` - File system access
- `vscode.extensions` - Extension management
- `vscode.env` - Environment info

---

## Data Flow

### 1. AI Chat Flow

```
Renderer (React)
    │
    │ electronAPI.ai.chat()
    ▼
IPC: 'ai:chat'
    │
Main Process
    │
    ▼
AIEngine.chat()
    │
    ├──▶ CircuitBreakerProvider
    │         │
    │         ▼
    │    Provider (OpenAI/Anthropic/etc)
    │
    ▼
SessionStore (optional persistence)
    │
    ▼
Response back to renderer (stream or sync)
```

### 2. Terminal Flow

```
Renderer Terminal Component
    │
    │ electronAPI.terminal.create()
    ▼
IPC: 'terminal:create'
    │
Main Process
    │
    ▼
PTYManager.spawn()
    │
    ├──▶ node-pty (spawns shell process)
    │
    ▼
Data events via IPC: 'terminal:data'
    │
Renderer Terminal
```

### 3. Database Query Flow

```
Renderer Database Panel
    │
    │ electronAPI.db.sqlite.query()
    ▼
IPC: 'db:sqlite:query'
    │
Main Process
    │
    ├──▶ SQLite Connection Pool
    │         │
    │         ▼
    │    better-sqlite3
    │
    ▼
Result back to renderer
```

---

## IPC Communication Patterns

### Request-Response Pattern

```typescript
// Renderer
const result = await window.electronAPI.fs.readFile('/path/to/file');

// Main
ipcMain.handle('fs:readFile', async (event, filePath) => {
  return fs.readFileSync(filePath, 'utf-8');
});
```

### Event-Based Pattern (Streaming)

```typescript
// Renderer - Subscribe to terminal data
window.electronAPI.terminal.onData((data) => {
  terminal.write(data);
});

// Main - Emit data events
pty.onData((data) => {
  mainWindow.webContents.send('terminal:data', data);
});
```

---

## Security Model

### Context Isolation

- `contextIsolation: true` - Renderer cannot access Node.js
- `nodeIntegration: false` - No Node.js in renderer
- All communication via `contextBridge`

### IPC Channel Validation

- Whitelisted channels only
- Input validation in handlers
- Error handling with typed errors

---

## State Management

### Backend State (Main Process)

| Service | State Storage |
|---------|---------------|
| AIEngine | `Map<sessionId, ChatSession>` |
| PTYManager | `Map<terminalId, PTYProcess>` |
| SessionStore | `Map<sessionId, SessionData>` |
| Extensions | `Map<extensionId, Extension>` |

### Frontend State (Renderer)

Using Zustand stores:
- `editorStore` - Editor state, open files
- `layoutStore` - UI layout state
- `terminalStore` - Terminal instances

---

## Agent Manager Resolved Issues

The following issues were previously identified and have been resolved:

1. Memory leak - automatic cleanup with maxTaskHistory limit
2. Agent status properly updated from 'idle' to 'working' during tasks
3. AbortController signal now passed to AI provider
4. Task timeout mechanism implemented
5. JSON.stringify now handles circular references safely
6. Singleton now properly initializes with AIEngine

---

## Technology Stack

| Layer | Technology |
|-------|------------|
| Framework | Electron + electron-vite |
| UI | React + TypeScript |
| Styling | Tailwind CSS |
| Editor | Monaco Editor |
| Terminal | node-pty |
| AI | OpenAI SDK, Anthropic SDK |
| Database | better-sqlite3, pg, mysql2 |
| Git | isomorphic-git |
| State | Zustand |
| Build | electron-builder |

---

## Conclusion

Nexus IDE follows a modular, service-oriented architecture in the backend with clear separation of concerns:

1. **Main Process** handles system integration and IPC routing
2. **AI Engine** provides multi-provider AI with fault tolerance
3. **Terminal** offers PTY-based shell integration
4. **Database** supports multiple DB types with connection pooling
5. **Extensions** provides VSCode-compatible extension system

The architecture enables flexible AI provider switching, persistent sessions, and extensible functionality through the extension system.
