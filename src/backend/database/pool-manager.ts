// ===== Database Connection Pool Manager =====
// Provides connection pooling, health checks, and auto-reconnection

import { EventEmitter } from 'events';

interface PoolConfig {
  minConnections: number;
  maxConnections: number;
  idleTimeout: number;     // ms before closing idle connection
  connectionTimeout: number; // ms before connection attempt times out
  healthCheckInterval: number; // ms between health checks
  maxRetries: number;
  retryDelay: number;
}

const DEFAULT_CONFIG: PoolConfig = {
  minConnections: 2,
  maxConnections: 10,
  idleTimeout: 30000,
  connectionTimeout: 10000,
  healthCheckInterval: 30000,
  maxRetries: 3,
  retryDelay: 1000,
};

interface PooledConnection<T> {
  id: string;
  connection: T;
  inUse: boolean;
  lastUsed: number;
  createdAt: number;
  healthy: boolean;
}

// ===== SQLite Pool =====
export class SQLitePool extends EventEmitter {
  private dbPath: string;
  private config: PoolConfig;
  private connections: PooledConnection<any>[] = [];
  private waitingQueue: Array<{
    resolve: (conn: any) => void;
    reject: (err: Error) => void;
    timeout: NodeJS.Timeout;
  }> = [];
  private healthCheckTimer?: NodeJS.Timeout;
  private isInitialized = false;

  constructor(dbPath: string, config: Partial<PoolConfig> = {}) {
    super();
    this.dbPath = dbPath;
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  async initialize(): Promise<void> {
    if (this.isInitialized) return;

    const Database = require('better-sqlite3');

    // Create initial connections
    for (let i = 0; i < this.config.minConnections; i++) {
      const db = new Database(this.dbPath, {
        verbose: this.config.connectionTimeout > 10000 ? console.log : undefined
      });

      // Enable WAL mode for better concurrency
      db.pragma('journal_mode = WAL');
      db.pragma('synchronous = NORMAL');
      db.pragma('cache_size = -64000'); // 64MB cache
      db.pragma('temp_store = MEMORY');

      this.connections.push({
        id: `sqlite-${i}`,
        connection: db,
        inUse: false,
        lastUsed: Date.now(),
        createdAt: Date.now(),
        healthy: true,
      });
    }

    this.startHealthCheck();
    this.isInitialized = true;
    console.log(`[SQLitePool] Initialized with ${this.connections.length} connections`);
  }

  async acquire(): Promise<any> {
    // Find available connection
    const available = this.connections.find(c => !c.inUse && c.healthy);

    if (available) {
      available.inUse = true;
      available.lastUsed = Date.now();
      return available.connection;
    }

    // Create new connection if under max
    if (this.connections.length < this.config.maxConnections) {
      const Database = require('better-sqlite3');
      const db = new Database(this.dbPath);
      db.pragma('journal_mode = WAL');
      db.pragma('synchronous = NORMAL');

      const conn: PooledConnection<any> = {
        id: `sqlite-${this.connections.length}`,
        connection: db,
        inUse: true,
        lastUsed: Date.now(),
        createdAt: Date.now(),
        healthy: true,
      };
      this.connections.push(conn);
      return db;
    }

    // Wait for available connection
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        const idx = this.waitingQueue.findIndex(w => w.resolve === resolve);
        if (idx !== -1) {
          this.waitingQueue.splice(idx, 1);
          reject(new Error('Connection acquisition timeout'));
        }
      }, this.config.connectionTimeout);

      this.waitingQueue.push({ resolve, reject, timeout });
    });
  }

  release(connection: any): void {
    const conn = this.connections.find(c => c.connection === connection);
    if (conn) {
      conn.inUse = false;
      conn.lastUsed = Date.now();

      // Process waiting queue
      if (this.waitingQueue.length > 0) {
        const waiting = this.waitingQueue.shift();
        if (waiting) {
          clearTimeout(waiting.timeout);
          conn.inUse = true;
          conn.lastUsed = Date.now();
          waiting.resolve(conn.connection);
        }
      }
    }
  }

  private startHealthCheck(): void {
    this.healthCheckTimer = setInterval(() => {
      this.healthCheck();
    }, this.config.healthCheckInterval);
  }

  private async healthCheck(): Promise<void> {
    for (const conn of this.connections) {
      if (!conn.inUse) {
        try {
          // Quick health check query
          conn.connection.prepare('SELECT 1').get();
          conn.healthy = true;
        } catch (error) {
          conn.healthy = false;
          console.warn(`[SQLitePool] Connection ${conn.id} unhealthy, recreating...`);
          try {
            conn.connection.close();
          } catch (e) { /* ignore */ }

          // Recreate connection
          const Database = require('better-sqlite3');
          conn.connection = new Database(this.dbPath);
          conn.connection.pragma('journal_mode = WAL');
          conn.healthy = true;
        }
      }
    }
  }

  async close(): Promise<void> {
    if (this.healthCheckTimer) {
      clearInterval(this.healthCheckTimer);
    }

    for (const conn of this.connections) {
      try {
        conn.connection.close();
      } catch (e) { /* ignore */ }
    }
    this.connections = [];
    this.isInitialized = false;
  }

  getStats() {
    return {
      total: this.connections.length,
      inUse: this.connections.filter(c => c.inUse).length,
      available: this.connections.filter(c => !c.inUse).length,
      healthy: this.connections.filter(c => c.healthy).length,
      waiting: this.waitingQueue.length,
    };
  }
}

// ===== PostgreSQL Pool =====
export class PostgresPool extends EventEmitter {
  private connectionString: string;
  private config: PoolConfig;
  private pool: any = null;
  private isInitialized = false;

  constructor(connectionString: string, config: Partial<PoolConfig> = {}) {
    super();
    this.connectionString = connectionString;
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  async initialize(): Promise<void> {
    if (this.isInitialized) return;

    const { Pool } = require('pg');

    this.pool = new Pool({
      connectionString: this.connectionString,
      min: this.config.minConnections,
      max: this.config.maxConnections,
      idleTimeoutMillis: this.config.idleTimeout,
      connectionTimeoutMillis: this.config.connectionTimeout,
    });

    // Test connection
    const client = await this.pool.connect();
    client.release();

    this.isInitialized = true;
    console.log(`[PostgresPool] Initialized`);
  }

  async acquire(): Promise<any> {
    if (!this.pool) {
      throw new Error('Pool not initialized');
    }
    return await this.pool.connect();
  }

  async query(text: string, params?: any[]): Promise<any[]> {
    if (!this.pool) {
      throw new Error('Pool not initialized');
    }

    let retries = 0;
    while (retries < this.config.maxRetries) {
      try {
        const result = await this.pool.query(text, params);
        return result.rows;
      } catch (error: any) {
        retries++;
        if (retries >= this.config.maxRetries) {
          throw error;
        }
        console.warn(`[PostgresPool] Query failed, retry ${retries}/${this.config.maxRetries}: ${error.message}`);
        await new Promise(r => setTimeout(r, this.config.retryDelay * retries));
      }
    }
    return [];
  }

  async healthCheck(): Promise<boolean> {
    if (!this.pool) return false;
    try {
      await this.pool.query('SELECT 1');
      return true;
    } catch {
      return false;
    }
  }

  async close(): Promise<void> {
    if (this.pool) {
      await this.pool.end();
      this.pool = null;
    }
    this.isInitialized = false;
  }

  getStats() {
    if (!this.pool) return { total: 0, idle: 0, waiting: 0 };
    return {
      total: this.pool.totalCount,
      idle: this.pool.idleCount,
      waiting: this.pool.waitingCount,
    };
  }
}

// ===== MySQL Pool =====
export class MySQLPool extends EventEmitter {
  private config: {
    host: string;
    port: number;
    user: string;
    password: string;
    database: string;
  };
  private poolConfig: PoolConfig;
  private pool: any = null;
  private isInitialized = false;

  constructor(config: any, poolConfig: Partial<PoolConfig> = {}) {
    super();
    this.config = config;
    this.poolConfig = { ...DEFAULT_CONFIG, ...poolConfig };
  }

  async initialize(): Promise<void> {
    if (this.isInitialized) return;

    const mysql = require('mysql2/promise');

    this.pool = mysql.createPool({
      host: this.config.host,
      port: this.config.port,
      user: this.config.user,
      password: this.config.password,
      database: this.config.database,
      waitForConnections: true,
      connectionLimit: this.poolConfig.maxConnections,
      idleTimeout: this.poolConfig.idleTimeout,
      queueLimit: 0,
    });

    // Test connection
    const conn = await this.pool.getConnection();
    conn.release();

    this.isInitialized = true;
    console.log(`[MySQLPool] Initialized`);
  }

  async query(sql: string, params?: any[]): Promise<any[]> {
    if (!this.pool) {
      throw new Error('Pool not initialized');
    }

    let retries = 0;
    while (retries < this.poolConfig.maxRetries) {
      try {
        const [rows] = await this.pool.execute(sql, params);
        return rows;
      } catch (error: any) {
        retries++;
        if (retries >= this.poolConfig.maxRetries) {
          throw error;
        }
        console.warn(`[MySQLPool] Query failed, retry ${retries}/${this.poolConfig.maxRetries}: ${error.message}`);
        await new Promise(r => setTimeout(r, this.poolConfig.retryDelay * retries));
      }
    }
    return [];
  }

  async healthCheck(): Promise<boolean> {
    if (!this.pool) return false;
    try {
      const conn = await this.pool.getConnection();
      conn.release();
      return true;
    } catch {
      return false;
    }
  }

  async close(): Promise<void> {
    if (this.pool) {
      await this.pool.end();
      this.pool = null;
    }
    this.isInitialized = false;
  }

  getStats() {
    return {
      total: this.pool?._allConnections?.length || 0,
      idle: this.pool?._freeConnections?.length || 0,
      waiting: this.pool?._connectionQueue?.length || 0,
    };
  }
}

// ===== Database Pool Manager =====
class DatabasePoolManager {
  private sqlitePools: Map<string, SQLitePool> = new Map();
  private postgresPools: Map<string, PostgresPool> = new Map();
  private mysqlPools: Map<string, MySQLPool> = new Map();

  // SQLite
  async getSQLitePool(id: string, dbPath: string): Promise<SQLitePool> {
    let pool = this.sqlitePools.get(id);
    if (!pool) {
      pool = new SQLitePool(dbPath);
      await pool.initialize();
      this.sqlitePools.set(id, pool);
    }
    return pool;
  }

  async querySQLite(id: string, sql: string): Promise<any[]> {
    const pool = this.sqlitePools.get(id);
    if (!pool) throw new Error(`SQLite pool ${id} not found`);

    const conn = await pool.acquire();
    try {
      const stmt = conn.prepare(sql);
      return stmt.all();
    } finally {
      pool.release(conn);
    }
  }

  async closeSQLitePool(id: string): Promise<void> {
    const pool = this.sqlitePools.get(id);
    if (pool) {
      await pool.close();
      this.sqlitePools.delete(id);
    }
  }

  // PostgreSQL
  async getPostgresPool(id: string, connectionString: string): Promise<PostgresPool> {
    let pool = this.postgresPools.get(id);
    if (!pool) {
      pool = new PostgresPool(connectionString);
      await pool.initialize();
      this.postgresPools.set(id, pool);
    }
    return pool;
  }

  async queryPostgres(id: string, sql: string): Promise<any[]> {
    const pool = this.postgresPools.get(id);
    if (!pool) throw new Error(`Postgres pool ${id} not found`);
    return pool.query(sql);
  }

  async closePostgresPool(id: string): Promise<void> {
    const pool = this.postgresPools.get(id);
    if (pool) {
      await pool.close();
      this.postgresPools.delete(id);
    }
  }

  // MySQL
  async getMySQLPool(id: string, config: any): Promise<MySQLPool> {
    let pool = this.mysqlPools.get(id);
    if (!pool) {
      pool = new MySQLPool(config);
      await pool.initialize();
      this.mysqlPools.set(id, pool);
    }
    return pool;
  }

  async queryMySQL(id: string, sql: string): Promise<any[]> {
    const pool = this.mysqlPools.get(id);
    if (!pool) throw new Error(`MySQL pool ${id} not found`);
    return pool.query(sql);
  }

  async closeMySQLPool(id: string): Promise<void> {
    const pool = this.mysqlPools.get(id);
    if (pool) {
      await pool.close();
      this.mysqlPools.delete(id);
    }
  }

  // Stats
  getAllStats() {
    return {
      sqlite: Object.fromEntries(
        Array.from(this.sqlitePools.entries()).map(([id, pool]) => [id, pool.getStats()])
      ),
      postgres: Object.fromEntries(
        Array.from(this.postgresPools.entries()).map(([id, pool]) => [id, pool.getStats()])
      ),
      mysql: Object.fromEntries(
        Array.from(this.mysqlPools.entries()).map(([id, pool]) => [id, pool.getStats()])
      ),
    };
  }

  // Close all
  async closeAll(): Promise<void> {
    await Promise.all([
      ...Array.from(this.sqlitePools.values()).map(p => p.close()),
      ...Array.from(this.postgresPools.values()).map(p => p.close()),
      ...Array.from(this.mysqlPools.values()).map(p => p.close()),
    ]);
  }
}

export const dbPoolManager = new DatabasePoolManager();
export default dbPoolManager;
