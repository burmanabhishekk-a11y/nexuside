import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import { CodeChunk } from './code-indexer';

export interface VectorSearchResult {
  chunkId: string;
  score: number;
  metadata: any;
}

export class VectorStore {
  private db: Database.Database;

  constructor(dbPath: string) {
    // Ensure directory exists
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    this.db = new Database(dbPath);
    this.initialize();
  }

  private initialize() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS embeddings (
        id TEXT PRIMARY KEY,
        file_path TEXT,
        content TEXT,
        start_line INTEGER,
        end_line INTEGER,
        language TEXT,
        chunk_type TEXT,
        symbol TEXT,
        embedding BLOB,
        last_modified DATETIME,
        workspace_path TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_file_path ON embeddings(file_path);
      CREATE INDEX IF NOT EXISTS idx_workspace_path ON embeddings(workspace_path);
    `);
  }

  async saveChunks(chunks: CodeChunk[], workspacePath: string) {
    const insert = this.db.prepare(`
      INSERT OR REPLACE INTO embeddings (
        id, file_path, content, start_line, end_line, language, 
        chunk_type, symbol, embedding, last_modified, workspace_path
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const transaction = this.db.transaction((dataList) => {
      for (const data of dataList) {
        insert.run(
          data.id,
          data.filePath,
          data.content,
          data.startLine,
          data.endLine,
          data.language,
          data.chunkType,
          data.symbol || null,
          Buffer.from(new Float32Array(data.embedding || []).buffer),
          new Date().toISOString(),
          workspacePath
        );
      }
    });

    transaction(chunks);
  }

  async getChunksByFile(filePath: string): Promise<CodeChunk[]> {
    const rows = this.db.prepare('SELECT * FROM embeddings WHERE file_path = ?').all(filePath);
    return rows.map(this.rowToChunk);
  }

  async deleteFile(filePath: string) {
    this.db.prepare('DELETE FROM embeddings WHERE file_path = ?').run(filePath);
  }

  async search(embedding: number[], workspacePath: string, limit: number = 10): Promise<VectorSearchResult[]> {
    const rows = this.db.prepare('SELECT * FROM embeddings WHERE workspace_path = ?').all(workspacePath);
    
    // Manual cosine similarity for now as SQLite doesn't have native vector support
    // In a fully production app, we would use a vector extension or a dedicated DB
    const results = rows.map(row => {
      const rowEmbedding = Array.from(new Float32Array((row.embedding as Buffer).buffer));
      const score = this.cosineSimilarity(embedding, rowEmbedding);
      return {
        chunkId: row.id,
        score,
        metadata: {
          filePath: row.file_path,
          content: row.content,
          startLine: row.start_line,
          endLine: row.end_line,
          language: row.language,
          chunkType: row.chunk_type,
          symbol: row.symbol
        }
      };
    });

    return results
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);
  }

  private rowToChunk(row: any): CodeChunk {
    return {
      id: row.id,
      filePath: row.file_path,
      content: row.content,
      startLine: row.start_line,
      endLine: row.end_line,
      language: row.language,
      chunkType: row.chunk_type as any,
      symbol: row.symbol,
      embedding: Array.from(new Float32Array((row.embedding as Buffer).buffer))
    };
  }

  private cosineSimilarity(a: number[], b: number[]): number {
    let dotProduct = 0;
    let normA = 0;
    let normB = 0;
    for (let i = 0; i < a.length; i++) {
      dotProduct += a[i] * b[i];
      normA += a[i] * a[i];
      normB += b[i] * b[i];
    }
    return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
  }

  close() {
    this.db.close();
  }
}

// Export a placeholder that can be initialized later
export let vectorStore: VectorStore;

export function initializeVectorStore(dbPath: string) {
  vectorStore = new VectorStore(dbPath);
  return vectorStore;
}
