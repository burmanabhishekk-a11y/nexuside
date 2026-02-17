// ===== Code Indexer =====
// Indexes code files for semantic search

import fs from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { embeddingEngine } from './embedding-engine';

export interface CodeChunk {
  id: string;
  filePath: string;
  content: string;
  startLine: number;
  endLine: number;
  language: string;
  chunkType: 'function' | 'class' | 'module' | 'import' | 'comment' | 'general';
  symbol?: string;
  embedding?: number[];
}

export interface IndexedFile {
  filePath: string;
  language: string;
  lastModified: Date;
  chunks: CodeChunk[];
}

export interface IndexStats {
  totalFiles: number;
  totalChunks: number;
  lastIndexed: Date;
  languages: Record<string, number>;
}

import { vectorStore, VectorStore } from './vector-store';

class CodeIndexer {
  private index: Map<string, IndexedFile> = new Map();
  private chunks: Map<string, CodeChunk> = new Map();
  private vectorStore: VectorStore | null = null;

  setVectorStore(store: VectorStore) {
    this.vectorStore = store;
  }

  // Supported languages and their file extensions
  private languageMap: Record<string, string> = {
    '.ts': 'typescript',
    '.tsx': 'typescript',
    '.js': 'javascript',
    '.jsx': 'javascript',
    '.py': 'python',
    '.java': 'java',
    '.cpp': 'cpp',
    '.c': 'c',
    '.cs': 'csharp',
    '.go': 'go',
    '.rs': 'rust',
    '.rb': 'ruby',
    '.php': 'php',
    '.swift': 'swift',
    '.kt': 'kotlin',
    '.scala': 'scala',
    '.vue': 'vue',
    '.svelte': 'svelte',
    '.html': 'html',
    '.css': 'css',
    '.scss': 'scss',
    '.json': 'json',
    '.yaml': 'yaml',
    '.yml': 'yaml',
    '.md': 'markdown',
    '.sql': 'sql',
    '.sh': 'bash',
    '.bash': 'bash',
    '.zsh': 'zsh',
    '.ps1': 'powershell',
    '.dockerfile': 'dockerfile',
  };

  // Patterns for code structure detection (reserved for future use)
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  private _patterns = {
    // TypeScript/JavaScript
    function: /(?:function\s+|(\w+)\s*=\s*(?:async\s+)?(?:\([^)]*\)|[^=])\s*=>|(\w+)\s*\([^)]*\)\s*(?::\s*[^=]+)?\s*\{)/g,
    class: /(?:class\s+(\w+)(?:\s+extends\s+\w+)?(?:\s+implements\s+\w+(?:\s*,\s*\w+)*)?\s*\{)/g,
    import: /(?:import\s+(?:(?:\{[^}]*\}|\*\s+as\s+\w+|\w+)\s+from\s+)?['"]([^'"]+)['"])/g,
    
    // Python
    pythonFunction: /(?:def\s+(\w+)\s*\([^)]*\)(?:\s*->\s*[^:]+)?\s*:)/g,
    pythonClass: /(?:class\s+(\w+)(?:\s*\([^)]*\))?\s*:)/g,
    
    // Comments
    comment: /\/\/([^\n]*)|\/\*([\s\S]*?)\*\/|#([^\n]*)/g,
  };

  // Index a file
  async indexFile(filePath: string): Promise<IndexedFile> {
    // Check if file exists
    if (!fs.existsSync(filePath)) {
      throw new Error(`File not found: ${filePath}`);
    }

    const ext = path.extname(filePath).toLowerCase();
    const language = this.languageMap[ext] || 'unknown';

    // Read file content
    const content = fs.readFileSync(filePath, 'utf-8');
    const stats = fs.statSync(filePath);

    // Chunk the code
    const chunks = this.chunkCode(content, filePath, language);

    // Generate embeddings for each chunk
    for (const chunk of chunks) {
      const embedding = await embeddingEngine.embed(chunk.content);
      chunk.embedding = embedding.embedding;
    }

    const indexedFile: IndexedFile = {
      filePath,
      language,
      lastModified: stats.mtime,
      chunks,
    };

    // Store in persistence if available
    if (this.vectorStore) {
      const workspacePath = path.dirname(filePath); // Fallback if workspace not set
      await this.vectorStore.saveChunks(chunks, workspacePath);
    }

    // Store in index
    this.index.set(filePath, indexedFile);
    
    // Store chunks
    for (const chunk of chunks) {
      this.chunks.set(chunk.id, chunk);
    }

    return indexedFile;
  }

  // Index a directory recursively
  async indexDirectory(dirPath: string, options?: {
    extensions?: string[];
    exclude?: string[];
  }): Promise<IndexStats> {
    const files = this.walkDirectory(dirPath, options);
    
    const languages: Record<string, number> = {};
    let totalChunks = 0;

    for (const file of files) {
      try {
        // Incremental indexing: Check if file already indexed and not modified
        if (this.vectorStore) {
          const stats = fs.statSync(file);
          const existingChunks = await this.vectorStore.getChunksByFile(file);
          
          if (existingChunks.length > 0) {
            // Check if we should re-index (simplified: always skip if exists for now, 
            // but in real app check modification time)
            totalChunks += existingChunks.length;
            continue;
          }
        }

        const indexed = await this.indexFile(file);
        languages[indexed.language] = (languages[indexed.language] || 0) + 1;
        totalChunks += indexed.chunks.length;
      } catch (error) {
        console.warn(`Failed to index ${file}:`, error);
      }
    }

    return {
      totalFiles: this.index.size,
      totalChunks,
      lastIndexed: new Date(),
      languages,
    };
  }

  // Chunk code into smaller pieces
  private chunkCode(content: string, filePath: string, language: string): CodeChunk[] {
    const lines = content.split('\n');
    const chunks: CodeChunk[] = [];
    
    // Simple chunking by functions/classes
    const functions = this.extractFunctions(content, language);
    
    for (const func of functions) {
      const chunk: CodeChunk = {
        id: uuidv4(),
        filePath,
        content: func.content,
        startLine: func.startLine,
        endLine: func.endLine,
        language,
        chunkType: func.type,
        symbol: func.name,
      };
      chunks.push(chunk);
    }

    // If no functions found, chunk by size
    if (chunks.length === 0) {
      const chunkSize = 100; // lines
      for (let i = 0; i < lines.length; i += chunkSize) {
        const chunkContent = lines.slice(i, i + chunkSize).join('\n');
        const chunk: CodeChunk = {
          id: uuidv4(),
          filePath,
          content: chunkContent,
          startLine: i + 1,
          endLine: Math.min(i + chunkSize, lines.length),
          language,
          chunkType: 'general',
        };
        chunks.push(chunk);
      }
    }

    return chunks;
  }

  // Extract functions and classes from code
  private extractFunctions(content: string, _language: string): Array<{
    name: string;
    content: string;
    startLine: number;
    endLine: number;
    type: 'function' | 'class' | 'module' | 'import';
  }> {
    const results: Array<{
      name: string;
      content: string;
      startLine: number;
      endLine: number;
      type: 'function' | 'class' | 'module' | 'import';
    }> = [];

    const lines = content.split('\n');
    
    // Simple extraction based on indentation
    // In production, use proper AST parsing
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      
      // Detect function/method
      const funcMatch = line.match(/(?:function|def|fn|func)\s+(\w+)/);
      if (funcMatch) {
        // Find the end of this function
        let endLine = i;
        let braceCount = 0;
        let foundOpen = false;
        
        for (let j = i; j < lines.length && j < i + 200; j++) {
          if (lines[j].includes('{') || lines[j].includes(':')) foundOpen = true;
          if (foundOpen) {
            braceCount += (lines[j].match(/\{/g) || []).length;
            braceCount -= (lines[j].match(/\}/g) || []).length;
            
            if (braceCount === 0 && lines[j].trim().endsWith('}') || lines[j].trim().endsWith(':')) {
              endLine = j;
              break;
            }
          }
        }
        
        results.push({
          name: funcMatch[1],
          content: lines.slice(i, endLine + 1).join('\n'),
          startLine: i + 1,
          endLine: endLine + 1,
          type: 'function',
        });
      }
      
      // Detect class
      const classMatch = line.match(/(?:class|struct|interface)\s+(\w+)/);
      if (classMatch) {
        let endLine = i;
        
        for (let j = i; j < lines.length && j < i + 500; j++) {
          if (lines[j].includes('{')) {
            let braceCount = 0;
            for (let k = j; k < lines.length; k++) {
              braceCount += (lines[k].match(/\{/g) || []).length;
              braceCount -= (lines[k].match(/\}/g) || []).length;
              if (braceCount === 0) {
                endLine = k;
                break;
              }
            }
            break;
          }
        }
        
        results.push({
          name: classMatch[1],
          content: lines.slice(i, endLine + 1).join('\n'),
          startLine: i + 1,
          endLine: endLine + 1,
          type: 'class',
        });
      }
    }

    return results;
  }

  // Walk directory and get files
  private walkDirectory(dirPath: string, options?: {
    extensions?: string[];
    exclude?: string[];
  }): string[] {
    const files: string[] = [];
    const exclude = options?.exclude || ['node_modules', '.git', 'dist', 'build', '.next', '__pycache__'];
    const extensions = options?.extensions || Object.keys(this.languageMap);

    const walk = (dir: string) => {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      
      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        
        if (entry.isDirectory()) {
          if (!exclude.includes(entry.name) && !entry.name.startsWith('.')) {
            walk(fullPath);
          }
        } else if (entry.isFile()) {
          const ext = path.extname(entry.name).toLowerCase();
          if (extensions.includes(ext)) {
            files.push(fullPath);
          }
        }
      }
    };

    walk(dirPath);
    return files;
  }

  // Get all chunks
  getAllChunks(): CodeChunk[] {
    return Array.from(this.chunks.values());
  }

  // Get chunk by ID
  getChunk(id: string): CodeChunk | undefined {
    return this.chunks.get(id);
  }

  // Get indexed files
  getIndexedFiles(): IndexedFile[] {
    return Array.from(this.index.values());
  }

  // Get index stats
  getStats(): IndexStats {
    const languages: Record<string, number> = {};
    let totalChunks = 0;

    for (const file of this.index.values()) {
      languages[file.language] = (languages[file.language] || 0) + 1;
      totalChunks += file.chunks.length;
    }

    return {
      totalFiles: this.index.size,
      totalChunks: this.chunks.size,
      lastIndexed: new Date(),
      languages,
    };
  }

  // Remove file from index
  removeFile(filePath: string): boolean {
    const file = this.index.get(filePath);
    if (!file) return false;

    // Remove all chunks for this file
    for (const chunk of file.chunks) {
      this.chunks.delete(chunk.id);
    }

    this.index.delete(filePath);
    return true;
  }

  // Clear entire index
  clear(): void {
    this.index.clear();
    this.chunks.clear();
  }
}

// Export singleton
export const codeIndexer = new CodeIndexer();
export { codeIndexer as CodeIndexer };
export default codeIndexer;
