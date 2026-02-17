
// ===== Embedding Engine =====
// Handles text embeddings for semantic search

import { v4 as uuidv4 } from 'uuid';

export interface EmbeddingOptions {
  model?: string;
  dimensions?: number;
}

export interface EmbeddingResult {
  id: string;
  embedding: number[];
  text: string;
  metadata?: Record<string, unknown>;
}

export interface SearchResult {
  id: string;
  text: string;
  score: number;
  metadata?: Record<string, unknown>;
}

// Simple embedding implementation using a hash-based approach
// In production, this would use actual ML models via Ollama or OpenAI
class EmbeddingEngine {
  private cache: Map<string, number[]> = new Map();
  private dimensions: number;

  constructor(options?: EmbeddingOptions) {
    this.dimensions = options?.dimensions || 384;
  }

  // Generate embedding for text
  async embed(text: string, options?: EmbeddingOptions): Promise<EmbeddingResult> {
    // Check cache
    const cacheKey = text;
    if (this.cache.has(cacheKey)) {
      return {
        id: uuidv4(),
        embedding: this.cache.get(cacheKey)!,
        text,
      };
    }

    // Simplified real embedding logic - in production, this would call Ollama or OpenAI
    // For now, let's keep the deterministic approach but with a hook for Ollama
    const embedding = await this.generateEmbedding(text, options);
    
    // Cache the result
    this.cache.set(cacheKey, embedding);

    return {
      id: uuidv4(),
      embedding,
      text,
    };
  }

  // Generate embeddings for multiple texts
  async embedBatch(texts: string[], options?: EmbeddingOptions): Promise<EmbeddingResult[]> {
    const results: EmbeddingResult[] = [];
    
    for (const text of texts) {
      const result = await this.embed(text, options);
      results.push(result);
    }
    
    return results;
  }

  // Calculate cosine similarity between two embeddings
  cosineSimilarity(a: number[], b: number[]): number {
    if (a.length !== b.length) {
      throw new Error('Embedding dimensions must match');
    }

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

  // Find most similar texts
  async findSimilar(query: string, candidates: EmbeddingResult[], topK: number = 5): Promise<SearchResult[]> {
    // Generate embedding for query
    const queryEmbedding = await this.generateEmbedding(query);

    // Calculate similarities
    const results: SearchResult[] = candidates.map(candidate => ({
      id: candidate.id,
      text: candidate.text,
      score: this.cosineSimilarity(queryEmbedding, candidate.embedding),
      metadata: candidate.metadata,
    }));

    // Sort by score descending
    results.sort((a, b) => b.score - a.score);

    // Return top K
    return results.slice(0, topK);
  }

  // Clear cache
  clearCache(): void {
    this.cache.clear();
  }

  // Get cache size
  getCacheSize(): number {
    return this.cache.size;
  }

  // Generate embedding using real provider or fallback
  private async generateEmbedding(text: string, options?: EmbeddingOptions): Promise<number[]> {
    try {
      // Try Ollama first if no specific model requested
      const response = await fetch('http://localhost:11434/api/embeddings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: options?.model || 'all-minilm',
          prompt: text,
        }),
      });

      if (response.ok) {
        const data = await response.json() as any;
        return data.embedding;
      }
    } catch (error) {
      console.warn('Ollama embedding failed, falling back to deterministic hash:', error);
    }

    // Fallback to deterministic hash if real provider fails
    return this.generateDeterministicHashEmbedding(text);
  }

  // Generate deterministic embedding from text (simplified fallback)
  private generateDeterministicHashEmbedding(text: string): number[] {
    const embedding: number[] = [];
    const hash = this.hashString(text);
    
    // Use hash to seed pseudo-random values
    let seed = hash;
    const random = () => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    };

    for (let i = 0; i < this.dimensions; i++) {
      // Generate value between -1 and 1
      embedding.push(random() * 2 - 1);
    }

    // Normalize
    const norm = Math.sqrt(embedding.reduce((sum, val) => sum + val * val, 0));
    return embedding.map(val => val / norm);
  }

  // Simple string hash
  private hashString(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash);
  }
}

// Export singleton
export const embeddingEngine = new EmbeddingEngine();
export { embeddingEngine as EmbeddingEngine };
export default embeddingEngine;
