import React, { useRef, useCallback, useEffect } from 'react';
import Editor, { OnMount, OnChange } from '@monaco-editor/react';
import { useEditorStore } from '../../store/editorStore';
import { useLayoutStore } from '../../store/layoutStore';

interface MonacoEditorProps {
  filePath: string;
  language: string;
  value: string;
  onChange: (value: string | undefined) => void;
}

export function MonacoEditor({ filePath, language, value, onChange }: MonacoEditorProps) {
  const editorRef = useRef<any>(null);
  const monacoRef = useRef<any>(null);
  const { activeTabId, updateCursorPosition } = useEditorStore();
  const { editorTheme } = useLayoutStore();

  // Update theme when it changes
  useEffect(() => {
    if (monacoRef.current) {
      monacoRef.current.editor.setTheme(editorTheme || 'nexus-dark');
    }
  }, [editorTheme]);

  const handleMount: OnMount = useCallback((editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;

    // Define Nexus Dark theme
    monaco.editor.defineTheme('nexus-dark', {
      base: 'vs-dark',
      inherit: true,
      rules: [
        { token: 'comment', foreground: '6e7681', fontStyle: 'italic' },
        { token: 'keyword', foreground: 'ff7b72' },
        { token: 'string', foreground: 'a5d6ff' },
        { token: 'number', foreground: '79c0ff' },
        { token: 'type', foreground: 'ffa657' },
        { token: 'function', foreground: 'd2a8ff' },
        { token: 'variable', foreground: 'ffa657' },
        { token: 'constant', foreground: '79c0ff' },
        { token: 'operator', foreground: 'ff7b72' },
        { token: 'delimiter', foreground: 'e6edf3' },
        { token: 'tag', foreground: '7ee787' },
        { token: 'attribute.name', foreground: '79c0ff' },
        { token: 'attribute.value', foreground: 'a5d6ff' },
      ],
      colors: {
        'editor.background': '#0d1117',
        'editor.foreground': '#e6edf3',
        'editor.lineHighlightBackground': '#161b2233',
        'editor.selectionBackground': '#264f7844',
        'editor.inactiveSelectionBackground': '#264f7822',
        'editorLineNumber.foreground': '#484f58',
        'editorLineNumber.activeForeground': '#e6edf3',
        'editorIndentGuide.background': '#21262d',
        'editorIndentGuide.activeBackground': '#30363d',
        'editorCursor.foreground': '#58a6ff',
        'editor.findMatchBackground': '#9e6a03aa',
        'editor.findMatchHighlightBackground': '#f2cc6044',
        'editorBracketMatch.background': '#58a6ff22',
        'editorBracketMatch.border': '#58a6ff55',
        'editorOverviewRuler.border': '#0000',
        'scrollbar.shadow': '#0000',
        'editorGutter.background': '#0d1117',
        'editorWidget.background': '#161b22',
        'editorWidget.border': '#30363d',
        'editorSuggestWidget.background': '#161b22',
        'editorSuggestWidget.border': '#30363d',
        'editorSuggestWidget.selectedBackground': '#1c2128',
        'input.background': '#0d1117',
        'input.border': '#30363d',
      },
    });

    // Define Nexus Light theme
    monaco.editor.defineTheme('nexus-light', {
      base: 'vs',
      inherit: true,
      rules: [
        { token: 'comment', foreground: '6a737d', fontStyle: 'italic' },
        { token: 'keyword', foreground: 'd73a49' },
        { token: 'string', foreground: '032f62' },
        { token: 'number', foreground: '005cc5' },
        { token: 'type', foreground: 'e36209' },
        { token: 'function', foreground: '6f42c1' },
        { token: 'variable', foreground: 'e36209' },
        { token: 'constant', foreground: '005cc5' },
        { token: 'operator', foreground: 'd73a49' },
        { token: 'delimiter', foreground: '24292e' },
        { token: 'tag', foreground: '22863a' },
        { token: 'attribute.name', foreground: '005cc5' },
        { token: 'attribute.value', foreground: '032f62' },
      ],
      colors: {
        'editor.background': '#ffffff',
        'editor.foreground': '#24292e',
        'editor.lineHighlightBackground': '#f6f8fa',
        'editor.selectionBackground': '#0366d625',
        'editor.inactiveSelectionBackground': '#0366d612',
        'editorLineNumber.foreground': '#959da5',
        'editorLineNumber.activeForeground': '#24292e',
        'editorIndentGuide.background': '#e1e4e8',
        'editorIndentGuide.activeBackground': '#959da5',
        'editorCursor.foreground': '#0366d6',
        'editor.findMatchBackground': '#fff5b1',
        'editor.findMatchHighlightBackground': '#fff5b155',
        'editorBracketMatch.background': '#0366d622',
        'editorBracketMatch.border': '#0366d655',
        'editorOverviewRuler.border': '#0000',
        'scrollbar.shadow': '#0000',
        'editorGutter.background': '#ffffff',
        'editorWidget.background': '#ffffff',
        'editorWidget.border': '#e1e4e8',
        'editorSuggestWidget.background': '#ffffff',
        'editorSuggestWidget.border': '#e1e4e8',
        'editorSuggestWidget.selectedBackground': '#f6f8fa',
        'input.background': '#ffffff',
        'input.border': '#e1e4e8',
      },
    });

      monaco.editor.setTheme(editorTheme);

    // Track cursor position
    editor.onDidChangeCursorPosition((e: any) => {
      if (activeTabId) {
        updateCursorPosition(activeTabId, e.position.lineNumber, e.position.column);
      }
    });

    // Editor settings
    editor.updateOptions({
      fontSize: 14,
      fontFamily: '"JetBrains Mono", "Fira Code", "Cascadia Code", Menlo, Monaco, monospace',
      fontLigatures: true,
      tabSize: 2,
      insertSpaces: true,
      wordWrap: 'on',
      minimap: { enabled: true, maxColumn: 80 },
      smoothScrolling: true,
      cursorBlinking: 'smooth',
      cursorSmoothCaretAnimation: 'on',
      renderWhitespace: 'boundary',
      bracketPairColorization: { enabled: true },
      guides: { bracketPairs: true, indentation: true },
      padding: { top: 8 },
      scrollbar: {
        verticalScrollbarSize: 8,
        horizontalScrollbarSize: 8,
        verticalSliderSize: 8,
      },
      overviewRulerLanes: 0,
      hideCursorInOverviewRuler: true,
      stickyScroll: { enabled: true },
    });

    // Set the theme from store
    monaco.editor.setTheme(editorTheme || 'nexus-dark');

    // Focus editor
    editor.focus();
  }, []);

  const handleChange: OnChange = useCallback((value) => {
    onChange(value);
  }, [onChange]);

  return (
    <Editor
      height="100%"
      language={language}
      value={value}
      onChange={handleChange}
      onMount={handleMount}
      theme={editorTheme || 'nexus-dark'}
      loading={
        <div className="h-full flex items-center justify-center bg-[#0d1117] text-[#6e7681]">
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 border-2 border-[#58a6ff] border-t-transparent rounded-full animate-spin" />
            <span className="text-sm">Loading editor...</span>
          </div>
        </div>
      }
      options={{
        readOnly: false,
        automaticLayout: true,
      }}
    />
  );
}
