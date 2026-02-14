import React, { useState, useEffect, useCallback } from 'react';
import { Search as SearchIcon, FileText, X, ChevronRight, Regex } from 'lucide-react';
import { useEditorStore } from '../../store/editorStore';

interface SearchResult {
  file: string;
  line: number;
  content: string;
  matchStart: number;
  matchEnd: number;
}

export function SearchPanel() {
  const { workspacePath } = useEditorStore();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchOptions, setSearchOptions] = useState({
    caseSensitive: false,
    wholeWord: false,
    regex: false,
  });

  const searchInFiles = useCallback(async () => {
    if (!query.trim() || !workspacePath) return;

    setIsSearching(true);
    const searchResults: SearchResult[] = [];

    try {
      // Get all files recursively
      const searchDir = async (dirPath: string) => {
        const entries = await window.electronAPI?.fs?.readDir(dirPath);
        if (!entries) return;

        for (const entry of entries) {
          // Skip node_modules, .git, etc.
          if (entry.name === 'node_modules' || entry.name === '.git' || entry.name.startsWith('.')) {
            continue;
          }

          if (entry.type === 'directory') {
            await searchDir(entry.path);
          } else if (entry.type === 'file') {
            // Skip binary files and large files
            const ext = entry.extension?.toLowerCase();
            if (['.exe', '.dll', '.so', '.bin', '.png', '.jpg', '.gif', '.ico', '.pdf'].includes(ext)) {
              continue;
            }

            try {
              const content = await window.electronAPI?.fs?.readFile(entry.path);
              if (content) {
                const lines = content.split('\n');
                const regexPattern = searchOptions.regex
                  ? query
                  : query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

                const flags = searchOptions.caseSensitive ? 'g' : 'gi';
                const pattern = new RegExp(regexPattern, flags);

                lines.forEach((line, index) => {
                  const match = pattern.exec(line);
                  if (match) {
                    searchResults.push({
                      file: entry.path,
                      line: index + 1,
                      content: line.trim(),
                      matchStart: match.index,
                      matchEnd: match.index + match[0].length,
                    });
                  }
                });
              }
            } catch {
              // Skip files that can't be read
            }
          }
        }
      };

      await searchDir(workspacePath);
      setResults(searchResults.slice(0, 100)); // Limit results
    } catch (err) {
      console.error('Search error:', err);
    }

    setIsSearching(false);
  }, [query, workspacePath, searchOptions.caseSensitive, searchOptions.regex]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (query.trim()) {
        searchInFiles();
      } else {
        setResults([]);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [query, searchInFiles]);

  const handleFileClick = async (result: SearchResult) => {
    try {
      const content = await window.electronAPI?.fs?.readFile(result.file);
      if (content !== undefined) {
        // Use editorStore to open file
        const { openFile } = useEditorStore.getState();
        openFile(result.file, content);
      }
    } catch (err) {
      console.error('Failed to open file:', err);
    }
  };

  const toggleOption = (option: keyof typeof searchOptions) => {
    setSearchOptions(prev => ({ ...prev, [option]: !prev[option] }));
  };

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Search input */}
      <div className="px-3 py-2 border-b border-[#21262d]">
        <div className="flex items-center gap-2 bg-[#0d1117] border border-[#30363d] rounded-md px-2 py-1.5
                       focus-within:border-[#58a6ff] transition-colors">
          <SearchIcon size={14} className="text-[#6e7681] flex-shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search in files..."
            className="w-full bg-transparent text-sm text-[#e6edf3] outline-none placeholder:text-[#484f58]"
          />
          {query && (
            <button onClick={() => setQuery('')} title="Clear search" className="text-[#6e7681] hover:text-[#e6edf3]">
              <X size={14} />
            </button>
          )}
        </div>

        {/* Search options */}
        <div className="flex items-center gap-2 mt-2">
          <button
            onClick={() => toggleOption('caseSensitive')}
            className={`px-2 py-0.5 text-[10px] rounded border transition-colors ${
              searchOptions.caseSensitive
                ? 'bg-[#58a6ff] text-white border-[#58a6ff]'
                : 'text-[#8b949e] border-[#30363d] hover:border-[#6e7681]'
            }`}
          >
            Aa
          </button>
          <button
            onClick={() => toggleOption('wholeWord')}
            className={`px-2 py-0.5 text-[10px] rounded border transition-colors ${
              searchOptions.wholeWord
                ? 'bg-[#58a6ff] text-white border-[#58a6ff]'
                : 'text-[#8b949e] border-[#30363d] hover:border-[#6e7681]'
            }`}
          >
            Ab
          </button>
          <button
            onClick={() => toggleOption('regex')}
            className={`px-2 py-0.5 text-[10px] rounded border transition-colors ${
              searchOptions.regex
                ? 'bg-[#58a6ff] text-white border-[#58a6ff]'
                : 'text-[#8b949e] border-[#30363d] hover:border-[#6e7681]'
            }`}
          >
            .*
          </button>
        </div>
      </div>

      {/* Results */}
      <div className="flex-1 overflow-y-auto">
        {isSearching && (
          <div className="flex items-center justify-center py-8">
            <div className="w-4 h-4 border-2 border-[#58a6ff] border-t-transparent rounded-full animate-spin" />
            <span className="ml-2 text-xs text-[#8b949e]">Searching...</span>
          </div>
        )}

        {results.length === 0 && query !== '' && !isSearching && (
          <div className="text-center py-8 text-[#6e7681] text-sm">
            No results found for "{query}"
          </div>
        )}

        {results.length === 0 && query === '' && (
          <div className="flex flex-col items-center justify-center h-full text-[#6e7681] text-sm px-4">
            <SearchIcon size={32} className="mb-2 text-[#484f58]" />
            <p>Search across files</p>
            <p className="text-xs mt-1">Use Ctrl+Shift+F for global search</p>
          </div>
        )}

        {results.length > 0 && (
          <div className="py-1">
            <div className="px-3 py-1 text-[10px] text-[#8b949e] uppercase">
              {results.length} results
            </div>
            {results.map((result, index) => (
              <div
                key={`${result.file}-${result.line}-${index}`}
                onClick={() => handleFileClick(result)}
                className="px-3 py-1.5 hover:bg-[#161b22] cursor-pointer"
              >
                <div className="flex items-center gap-2 text-xs text-[#58a6ff] truncate">
                  <ChevronRight size={12} className="flex-shrink-0" />
                  <span className="truncate">{result.file.split(/[/\\]/).pop()}</span>
                  <span className="text-[#6e7681] flex-shrink-0">:{result.line}</span>
                </div>
                <div className="text-xs text-[#8b949e] mt-0.5 ml-4 truncate font-mono">
                  {result.content}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
