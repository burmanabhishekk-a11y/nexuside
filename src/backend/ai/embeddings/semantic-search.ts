// ===== Semantic Search =====
// Semantic search over indexed code

import { embeddingEngine, SearchResult, EmbeddingResult } from './embedding-engine';
import { codeIndexer, CodeChunk } from './code-indexer';

export interface SemanticSearchOptions {
  topK?: number;
  minScore?: number;
  filePath?: string;
  language?: string;
  chunkType?: string;
}

export interface SemanticSearchResponse {
  query: string;
  results: SearchResult[];
  totalResults: number;
  searchTime: number;
}

class SemanticSearch {
  // Search indexed code
  async search(query: string, options?: SemanticSearchOptions): Promise<SemanticSearchResponse> {
    const startTime = Date.now();
    const topK = options?.topK || 10;
    const minScore = options?.minScore || 0.1;

    // Get all chunks
    let chunks = codeIndexer.getAllChunks();

    // Filter by file path if specified
    if (options?.filePath) {
      chunks = chunks.filter(c => c.filePath.includes(options.filePath!));
    }

    // Filter by language if specified
    if (options?.language) {
      chunks = chunks.filter(c => c.language === options.language);
    }

    // Filter by chunk type if specified
    if (options?.chunkType) {
      chunks = chunks.filter(c => c.chunkType === options.chunkType);
    }

    // Convert chunks to embedding results
    const candidates: EmbeddingResult[] = chunks.map(chunk => ({
      id: chunk.id,
      embedding: chunk.embedding || [],
      text: chunk.content,
      metadata: {
        filePath: chunk.filePath,
        language: chunk.language,
        startLine: chunk.startLine,
        endLine: chunk.endLine,
        chunkType: chunk.chunkType,
        symbol: chunk.symbol,
      },
    }));

    // Find similar chunks
    const results = await embeddingEngine.findSimilar(query, candidates, topK);

    // Filter by minimum score
    const filteredResults = results.filter(r => r.score >= minScore);

    return {
      query,
      results: filteredResults,
      totalResults: filteredResults.length,
      searchTime: Date.now() - startTime,
    };
  }

  // Search by symbol/function name
  async searchSymbol(symbol: string, options?: SemanticSearchOptions): Promise<SemanticSearchResponse> {
    return this.search(`function or method ${symbol}`, {
      ...options,
      chunkType: 'function',
    });
  }

  // Search in a specific file
  async searchInFile(query: string, filePath: string, options?: SemanticSearchOptions): Promise<SemanticSearchResponse> {
    return this.search(query, {
      ...options,
      filePath,
    });
  }

  // Search by language
  async searchByLanguage(query: string, language: string, options?: SemanticSearchOptions): Promise<SemanticSearchResponse> {
    return this.search(query, {
      ...options,
      language,
    });
  }

  // Get related code (find code similar to given snippet)
  async findRelated(code: string, options?: SemanticSearchOptions): Promise<SemanticSearchResponse> {
    return this.search(code, options);
  }

  // Search and format results for display
  async searchFormatted(query: string, options?: SemanticSearchOptions): Promise<string> {
    const results = await this.search(query, options);
    
    if (results.results.length === 0) {
      return `No results found for: "${query}"`;
    }

    let output = `Found ${results.totalResults} results for "${query}" (${results.searchTime}ms)\n`;
    output += '─'.repeat(60) + '\n\n';

    for (const result of results.results) {
      const meta = result.metadata as any;
      output += `📄 ${meta?.filePath}:${meta?.startLine}\n`;
      output += `   Score: ${(result.score * 100).toFixed(1)}% | ${meta?.chunkType}${meta?.symbol ? ` • ${meta.symbol}` : ''}\n`;
      
      // Show first few lines of content
      const lines = result.text.split('\n').slice(0, 3);
      output += '   ```\n';
      for (const line of lines) {
        output += `   ${line}\n`;
      }
      output += '   ```\n\n';
    }

    return output;
  }
}

// Export singleton
export const semanticSearch = new SemanticSearch();
export { semanticSearch as SemanticSearch };
export default semanticSearch;
