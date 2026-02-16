// ===== Session Persistence Store =====
// Supports Redis, File-based, and In-memory storage

import { EventEmitter } from 'events';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

export interface SessionData {
  id: string;
  data: Record<string, any>;
  createdAt: number;
  updatedAt: number;
  expiresAt?: number;
}

export interface SessionStoreConfig {
  type: 'redis' | 'file' | 'memory';
  redis?: {
    host?: string;
    port?: number;
    password?: string;
    db?: number;
    keyPrefix?: string;
  };
  file?: {
    directory: string;
  };
  ttl?: number; // default TTL in seconds
  autoSave?: boolean;
}

const DEFAULT_CONFIG: SessionStoreConfig = {
  type: 'memory',
  ttl: 86400, // 24 hours
  autoSave: true,
};

// ===== Memory Store =====
class MemorySessionStore extends EventEmitter {
  private sessions: Map<string, SessionData> = new Map();
  private config: SessionStoreConfig;

  constructor(config: SessionStoreConfig) {
    super();
    this.config = config;
  }

  async get(id: string): Promise<SessionData | null> {
    const session = this.sessions.get(id);
    if (!session) return null;

    // Check expiration
    if (session.expiresAt && Date.now() > session.expiresAt) {
      await this.delete(id);
      return null;
    }

    return session;
  }

  async set(id: string, data: Record<string, any>, ttl?: number): Promise<void> {
    const now = Date.now();
    const session: SessionData = {
      id,
      data,
      createdAt: this.sessions.get(id)?.createdAt || now,
      updatedAt: now,
      expiresAt: ttl ? now + ttl * 1000 : undefined,
    };

    // Apply default TTL if set
    if (!session.expiresAt && this.config.ttl) {
      session.expiresAt = now + this.config.ttl * 1000;
    }

    this.sessions.set(id, session);
    this.emit('set', session);
  }

  async delete(id: string): Promise<boolean> {
    const result = this.sessions.delete(id);
    if (result) {
      this.emit('delete', id);
    }
    return result;
  }

  async clear(): Promise<void> {
    this.sessions.clear();
    this.emit('clear');
  }

  async *entries(): AsyncGenerator<[string, SessionData]> {
    for (const [id, session] of this.sessions) {
      if (session.expiresAt && Date.now() > session.expiresAt) {
        await this.delete(id);
        continue;
      }
      yield [id, session];
    }
  }

  async size(): Promise<number> {
    let count = 0;
    for await (const [_id] of this.entries()) {
      count++;
    }
    return count;
  }
}

// ===== File Store =====
class FileSessionStore extends EventEmitter {
  private config: SessionStoreConfig;
  private directory: string;
  private sessions: Map<string, SessionData> = new Map();
  private saveTimer?: NodeJS.Timeout;
  private dirty = new Set<string>();

  constructor(config: SessionStoreConfig) {
    super();
    this.config = config;
    this.directory = config.file?.directory || './sessions';
    this.ensureDirectory();
    this.loadAll();
  }

  private ensureDirectory(): void {
    if (!fs.existsSync(this.directory)) {
      fs.mkdirSync(this.directory, { recursive: true });
    }
  }

  private sessionPath(id: string): string {
    return path.join(this.directory, `${id}.json`);
  }

  private loadAll(): void {
    try {
      const files = fs.readdirSync(this.directory);
      for (const file of files) {
        if (!file.endsWith('.json')) continue;
        try {
          const content = fs.readFileSync(path.join(this.directory, file), 'utf-8');
          const session: SessionData = JSON.parse(content);

          // Check expiration
          if (session.expiresAt && Date.now() > session.expiresAt) {
            fs.unlinkSync(path.join(this.directory, file));
            continue;
          }

          this.sessions.set(session.id, session);
        } catch (e) {
          // Skip invalid files
        }
      }
    } catch (e) {
      console.warn('[FileSessionStore] Failed to load sessions:', e);
    }
  }

  private scheduleSave(id: string): void {
    this.dirty.add(id);

    if (this.config.autoSave !== false) {
      if (this.saveTimer) {
        clearTimeout(this.saveTimer);
      }
      this.saveTimer = setTimeout(() => {
        this.flush();
      }, 1000);
    }
  }

  private async flush(): Promise<void> {
    for (const id of this.dirty) {
      const session = this.sessions.get(id);
      if (session) {
        try {
          fs.writeFileSync(this.sessionPath(id), JSON.stringify(session), 'utf-8');
        } catch (e) {
          console.error(`[FileSessionStore] Failed to save session ${id}:`, e);
        }
      }
      this.dirty.delete(id);
    }
  }

  async get(id: string): Promise<SessionData | null> {
    const session = this.sessions.get(id);
    if (!session) return null;

    if (session.expiresAt && Date.now() > session.expiresAt) {
      await this.delete(id);
      return null;
    }

    return session;
  }

  async set(id: string, data: Record<string, any>, ttl?: number): Promise<void> {
    const now = Date.now();
    const session: SessionData = {
      id,
      data,
      createdAt: this.sessions.get(id)?.createdAt || now,
      updatedAt: now,
      expiresAt: ttl ? now + ttl * 1000 : undefined,
    };

    if (!session.expiresAt && this.config.ttl) {
      session.expiresAt = now + this.config.ttl * 1000;
    }

    this.sessions.set(id, session);
    this.scheduleSave(id);
    this.emit('set', session);
  }

  async delete(id: string): Promise<boolean> {
    const session = this.sessions.get(id);
    const result = this.sessions.delete(id);
    this.dirty.delete(id);

    if (session) {
      try {
        fs.unlinkSync(this.sessionPath(id));
      } catch (e) {
        // File might not exist
      }
    }

    if (result) {
      this.emit('delete', id);
    }
    return result;
  }

  async clear(): Promise<void> {
    for (const id of this.sessions.keys()) {
      await this.delete(id);
    }
    this.sessions.clear();
    this.emit('clear');
  }

  async *entries(): AsyncGenerator<[string, SessionData]> {
    for (const [id, session] of this.sessions) {
      if (session.expiresAt && Date.now() > session.expiresAt) {
        await this.delete(id);
        continue;
      }
      yield [id, session];
    }
  }

  async size(): Promise<number> {
    let count = 0;
    for await (const [_id] of this.entries()) {
      count++;
    }
    return count;
  }

  async close(): Promise<void> {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
    }
    await this.flush();
  }
}

// ===== Redis Store =====
class RedisSessionStore extends EventEmitter {
  private config: SessionStoreConfig;
  private redis: any = null;
  private connected = false;
  private keyPrefix: string;

  constructor(config: SessionStoreConfig) {
    super();
    this.config = config;
    this.keyPrefix = config.redis?.keyPrefix || 'nexus:sessions:';
  }

  async connect(): Promise<void> {
    try {
      const redis = require('ioredis');
      const redisConfig = {
        host: this.config.redis?.host || 'localhost',
        port: this.config.redis?.port || 6379,
        password: this.config.redis?.password,
        db: this.config.redis?.db || 0,
        retryStrategy: (times: number) => {
          if (times > 3) return null; // Stop retrying
          return Math.min(times * 100, 3000);
        },
        maxRetriesPerRequest: 3,
      };

      this.redis = new redis(redisConfig);

      this.redis.on('error', (err: Error) => {
        console.error('[RedisSessionStore] Error:', err.message);
        this.connected = false;
        this.emit('error', err);
      });

      this.redis.on('connect', () => {
        this.connected = true;
        this.emit('connect');
      });

      // Test connection
      await this.redis.ping();
      console.log('[RedisSessionStore] Connected to Redis');
    } catch (e: any) {
      console.warn('[RedisSessionStore] Failed to connect to Redis:', e.message);
      throw e;
    }
  }

  private getKey(id: string): string {
    return `${this.keyPrefix}${id}`;
  }

  async get(id: string): Promise<SessionData | null> {
    if (!this.redis || !this.connected) {
      throw new Error('Redis not connected');
    }

    const data = await this.redis.get(this.getKey(id));
    if (!data) return null;

    const session: SessionData = JSON.parse(data);

    if (session.expiresAt && Date.now() > session.expiresAt) {
      await this.delete(id);
      return null;
    }

    return session;
  }

  async set(id: string, data: Record<string, any>, ttl?: number): Promise<void> {
    if (!this.redis || !this.connected) {
      throw new Error('Redis not connected');
    }

    const now = Date.now();
    const session: SessionData = {
      id,
      data,
      createdAt: (await this.get(id))?.createdAt || now,
      updatedAt: now,
      expiresAt: ttl ? now + ttl * 1000 : undefined,
    };

    if (!session.expiresAt && this.config.ttl) {
      session.expiresAt = now + this.config.ttl * 1000;
    }

    const ttlSeconds = session.expiresAt
      ? Math.ceil((session.expiresAt - now) / 1000)
      : this.config.ttl;

    await this.redis.set(
      this.getKey(id),
      JSON.stringify(session),
      'EX',
      ttlSeconds || 86400
    );

    this.emit('set', session);
  }

  async delete(id: string): Promise<boolean> {
    if (!this.redis || !this.connected) {
      throw new Error('Redis not connected');
    }

    const result = await this.redis.del(this.getKey(id));
    if (result > 0) {
      this.emit('delete', id);
    }
    return result > 0;
  }

  async clear(): Promise<void> {
    if (!this.redis || !this.connected) {
      throw new Error('Redis not connected');
    }

    const keys = await this.redis.keys(`${this.keyPrefix}*`);
    if (keys.length > 0) {
      await this.redis.del(...keys);
    }
    this.emit('clear');
  }

  async *entries(): AsyncGenerator<[string, SessionData]> {
    if (!this.redis || !this.connected) {
      throw new Error('Redis not connected');
    }

    const keys = await this.redis.keys(`${this.keyPrefix}*`);
    for (const key of keys) {
      const data = await this.redis.get(key);
      if (!data) continue;

      const session: SessionData = JSON.parse(data);

      if (session.expiresAt && Date.now() > session.expiresAt) {
        await this.delete(session.id);
        continue;
      }

      yield [session.id, session];
    }
  }

  async size(): Promise<number> {
    if (!this.redis || !this.connected) {
      return 0;
    }

    const keys = await this.redis.keys(`${this.keyPrefix}*`);
    return keys.length;
  }

  async close(): Promise<void> {
    if (this.redis) {
      await this.redis.quit();
      this.redis = null;
      this.connected = false;
    }
  }
}

// ===== Unified Session Store =====
export class SessionStore extends EventEmitter {
  private store: MemorySessionStore | FileSessionStore | RedisSessionStore;
  private config: SessionStoreConfig;

  constructor(config: Partial<SessionStoreConfig> = {}) {
    super();
    this.config = { ...DEFAULT_CONFIG, ...config };

    switch (this.config.type) {
      case 'redis':
        this.store = new RedisSessionStore(this.config);
        break;
      case 'file':
        this.store = new FileSessionStore(this.config);
        break;
      default:
        this.store = new MemorySessionStore(this.config);
    }

    // Forward events
    this.store.on('set', (session: SessionData) => this.emit('set', session));
    this.store.on('delete', (id: string) => this.emit('delete', id));
    this.store.on('clear', () => this.emit('clear'));
    this.store.on('error', (err: Error) => this.emit('error', err));
  }

  async initialize(): Promise<void> {
    if (this.store instanceof RedisSessionStore) {
      await (this.store as RedisSessionStore).connect();
    }
  }

  async get(id: string): Promise<SessionData | null> {
    return this.store.get(id);
  }

  async set(id: string, data: Record<string, any>, ttl?: number): Promise<void> {
    return this.store.set(id, data, ttl);
  }

  async delete(id: string): Promise<boolean> {
    return this.store.delete(id);
  }

  async clear(): Promise<void> {
    return this.store.clear();
  }

  async *entries(): AsyncGenerator<[string, SessionData]> {
    yield* this.store.entries();
  }

  async size(): Promise<number> {
    return this.store.size();
  }

  async close(): Promise<void> {
    if (this.store instanceof FileSessionStore) {
      await (this.store as FileSessionStore).close();
    } else if (this.store instanceof RedisSessionStore) {
      await (this.store as RedisSessionStore).close();
    }
  }

  getConfig(): SessionStoreConfig {
    return this.config;
  }
}

// ===== Session Manager =====
export class SessionManager extends EventEmitter {
  private store: SessionStore;
  private defaultTTL: number;

  constructor(store: SessionStore, defaultTTL: number = 3600) {
    super();
    this.store = store;
    this.defaultTTL = defaultTTL;
  }

  async createSession(data: Record<string, any> = {}, ttl?: number): Promise<string> {
    const id = crypto.randomUUID();
    await this.store.set(id, data, ttl || this.defaultTTL);
    return id;
  }

  async getSession(id: string): Promise<Record<string, any> | null> {
    const session = await this.store.get(id);
    return session?.data || null;
  }

  async updateSession(id: string, data: Record<string, any>, ttl?: number): Promise<boolean> {
    const existing = await this.store.get(id);
    if (!existing) return false;

    await this.store.set(id, { ...existing.data, ...data }, ttl);
    return true;
  }

  async deleteSession(id: string): Promise<boolean> {
    return this.store.delete(id);
  }

  async clearAllSessions(): Promise<void> {
    await this.store.clear();
  }

  async getSessionCount(): Promise<number> {
    return this.store.size();
  }

  async touchSession(id: string, ttl?: number): Promise<boolean> {
    const session = await this.store.get(id);
    if (!session) return false;

    await this.store.set(id, session.data, ttl);
    return true;
  }
}

// ===== Default Instances =====
let defaultStore: SessionStore | null = null;
let defaultManager: SessionManager | null = null;

export function createSessionStore(config: Partial<SessionStoreConfig>): SessionStore {
  return new SessionStore(config);
}

export function getDefaultSessionStore(): SessionStore {
  if (!defaultStore) {
    defaultStore = new SessionStore({
      type: process.env.SESSION_STORE_TYPE as any || 'memory',
      redis: {
        host: process.env.REDIS_HOST,
        port: parseInt(process.env.REDIS_PORT || '6379'),
        password: process.env.REDIS_PASSWORD,
        db: parseInt(process.env.REDIS_DB || '0'),
        keyPrefix: 'nexus:sessions:',
      },
      file: {
        directory: process.env.SESSION_DIR || './sessions',
      },
      ttl: 86400,
    });
  }
  return defaultStore;
}

export function getDefaultSessionManager(): SessionManager {
  if (!defaultManager) {
    defaultManager = new SessionManager(getDefaultSessionStore());
  }
  return defaultManager;
}
