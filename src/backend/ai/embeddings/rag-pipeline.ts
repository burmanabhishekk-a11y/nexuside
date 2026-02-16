// ===== RAG Pipeline =====
// Retrieval-Augmented Generation for code context

import { codeIndexer, codeIndexer as indexer } from './code-indexer';
import { semanticSearch, SemanticSearchOptions } from './semantic-search';
import { embeddingEngine } from './embedding-engine';

export interface RAGContext {
  relevantCode: string;
  sources: Array<{
    filePath: string;
    startLine: number;
    endLine: number;
    score: number;
  }>;
}

export interface RAGPromptOptions {
  maxContextLength?: number;
  includeSources?: boolean;
  language?: string;
}

export interface RAGResult {
  context: RAGContext;
  prompt: string;
  tokenEstimate: number;
}

class RAGPipeline {
  private defaultMaxLength = 8000;

  // Build context from query
  async buildContext(
    query: string,
    workspacePath: string,
    options?: RAGPromptOptions
  ): Promise<RAGResult> {
    const maxLength = options?.maxContextLength || this.defaultMaxLength;
    
    // Search for relevant code
    const searchOptions: SemanticSearchOptions = {
      topK: 10,
      minScore: 0.3,
    };

    if (options?.language) {
      searchOptions.language = options.language;
    }

    const searchResults = await semanticSearch.search(query, searchOptions);

    // Build context from results
    let contextText = '';
    const sources: RAGContext['sources'] = [];

    for (const result of searchResults.results) {
      const meta = result.metadata as any;
      const codeBlock = `// ${meta?.filePath}:${meta?.startLine}-${meta?.endLine}\n${result.text}`;
      
      // Check if adding this would exceed max length
      if (contextText.length + codeBlock.length > maxLength) {
        break;
      }

      contextText += codeBlock + '\n\n';
      sources.push({
        filePath: meta?.filePath,
        startLine: meta?.startLine,
        endLine: meta?.endLine,
        score: result.score,
      });
    }

    const context: RAGContext = {
      relevantCode: contextText.trim(),
      sources,
    };

    // Estimate tokens (rough estimate: 1 token ≈ 4 characters)
    const tokenEstimate = Math.ceil(contextText.length / 4);

    return {
      context,
      prompt: '',
      tokenEstimate,
    };
  }

  // Build prompt with context
  buildPromptWithContext(
    query: string,
    context: RAGContext,
    systemPrompt?: string
  ): string {
    const defaultSystemPrompt = `You are an expert software developer. Use the provided code context to answer the user's question. If the context doesn't contain relevant information, say so clearly.`;

    let prompt = systemPrompt || defaultSystemPrompt;
    prompt += '\n\n';

    if (context.relevantCode) {
      prompt += '## Relevant Code Context\n\n';
      prompt += '```\n';
      prompt += context.relevantCode;
      prompt += '\n```\n\n';
    }

    prompt += '## Question\n\n';
    prompt += query + '\n';

    if (context.sources.length > 0) {
      prompt += '\n## Sources\n\n';
      for (const source of context.sources) {
        prompt += `- ${source.filePath}:${source.startLine}-${source.endLine} (relevance: ${(source.score * 100).toFixed(0)}%)\n`;
      }
    }

    return prompt;
  }

  // Full RAG query
  async query(
    query: string,
    workspacePath: string,
    systemPrompt?: string,
    options?: RAGPromptOptions
  ): Promise<RAGResult> {
    // First, ensure workspace is indexed
    const stats = indexer.getStats();
    
    if (stats.totalFiles === 0) {
      // Index the workspace
      await indexer.indexDirectory(workspacePath);
    }

    // Build context
    const result = await this.buildContext(query, workspacePath, options);

    // Build prompt
    result.prompt = this.buildPromptWithContext(
      query,
      result.context,
      systemPrompt
    );

    return result;
  }

  // Index workspace for RAG
  async indexWorkspace(workspacePath: string): Promise<any> {
    return indexer.indexDirectory(workspacePath);
  }

  // Get index stats
  getIndexStats() {
    return indexer.getStats();
  }

  // Clear index
  clearIndex() {
    indexer.clear();
  }

  // Update index for specific file
  async updateFile(filePath: string): Promise<void> {
    indexer.removeFile(filePath);
    await indexer.indexFile(filePath);
  }
}

// Export singleton
export const ragPipeline = new RAGPipeline();
export { ragPipeline as RAGPipeline };
export default ragPipeline;
