// ===== Embeddings Index =====
// Exports all embedding-related modules

export { embeddingEngine, EmbeddingEngine } from './embedding-engine';
export { vectorStore, VectorStore } from './vector-store';
export { codeIndexer, CodeIndexer } from './code-indexer';
export { semanticSearch, SemanticSearch } from './semantic-search';
export { ragPipeline, RAGPipeline } from './rag-pipeline';

export type { 
  EmbeddingOptions, 
  EmbeddingResult, 
  SearchResult 
} from './embedding-engine';

export type { 
  CodeChunk, 
  IndexedFile, 
  IndexStats 
} from './code-indexer';

export type { 
  SemanticSearchOptions, 
  SemanticSearchResponse 
} from './semantic-search';

export type { 
  RAGContext, 
  RAGPromptOptions, 
  RAGResult 
} from './rag-pipeline';
