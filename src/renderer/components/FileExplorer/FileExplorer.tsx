import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  ChevronRight, ChevronDown, File, Folder, FolderOpen,
  RefreshCw, FolderPlus, FilePlus, Trash2, Edit3, Copy, Clipboard
} from 'lucide-react';
import { useEditorStore } from '../../store/editorStore';

interface FileNode {
  name: string;
  path: string;
  type: 'file' | 'directory';
  extension?: string;
  children?: FileNode[];
}

interface ContextMenuState {
  visible: boolean;
  x: number;
  y: number;
  targetPath: string;
  targetType: 'file' | 'directory';
}

export function FileExplorer() {
  const { workspacePath, setWorkspacePath, openFile } = useEditorStore();
  const [tree, setTree] = useState<FileNode[]>([]);
  const [expandedDirs, setExpandedDirs] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [contextMenu, setContextMenu] = useState<ContextMenuState>({
    visible: false, x: 0, y: 0, targetPath: '', targetType: 'file'
  });
  const [renaming, setRenaming] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [newItemDialog, setNewItemDialog] = useState<{ visible: boolean; type: 'file' | 'directory'; parentPath: string }>({
    visible: false, type: 'file', parentPath: ''
  });
  const [newItemName, setNewItemName] = useState('');
  const renameInputRef = useRef<HTMLInputElement>(null);

  const loadDirectory = useCallback(async (dirPath: string) => {
    if (!window.electronAPI?.fs) return [];
    try {
      const entries = await window.electronAPI.fs.readDir(dirPath);
      return entries.map((entry: any) => ({
        name: entry.name,
        path: entry.path,
        type: entry.type,
        extension: entry.extension,
      }));
    } catch {
      return [];
    }
  }, []);

  const loadWorkspace = useCallback(async () => {
    if (!workspacePath) return;
    setLoading(true);
    const entries = await loadDirectory(workspacePath);
    setTree(entries);
    setLoading(false);
  }, [workspacePath, loadDirectory]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  // Close context menu on click outside
  useEffect(() => {
    const handleClick = () => setContextMenu((prev) => ({ ...prev, visible: false }));
    if (contextMenu.visible) {
      document.addEventListener('click', handleClick);
      return () => document.removeEventListener('click', handleClick);
    }
  }, [contextMenu.visible]);

  const handleOpenFolder = async () => {
    const path = await window.electronAPI?.dialog?.openFolder();
    if (path) setWorkspacePath(path);
  };

  const toggleDir = async (dirPath: string) => {
    const newExpanded = new Set(expandedDirs);
    if (newExpanded.has(dirPath)) {
      newExpanded.delete(dirPath);
      setExpandedDirs(newExpanded);
    } else {
      newExpanded.add(dirPath);
      setExpandedDirs(newExpanded);
      const children = await loadDirectory(dirPath);
      setTree((prevTree) => updateNodeChildren(prevTree, dirPath, children));
    }
  };

  const handleFileClick = async (filePath: string) => {
    try {
      const content = await window.electronAPI?.fs?.readFile(filePath);
      if (content !== undefined) openFile(filePath, content);
    } catch (err) {
      console.error('Failed to open file:', err);
    }
  };

  const handleContextMenu = (e: React.MouseEvent, node: FileNode) => {
    e.preventDefault();
    setContextMenu({
      visible: true,
      x: e.clientX,
      y: e.clientY,
      targetPath: node.path,
      targetType: node.type,
    });
  };

  const handleNewFile = () => {
    setNewItemDialog({ visible: true, type: 'file', parentPath: workspacePath || '' });
    setNewItemName('');
  };

  const handleNewFolder = () => {
    setNewItemDialog({ visible: true, type: 'directory', parentPath: workspacePath || '' });
    setNewItemName('');
  };

  const handleCreateNewItem = async () => {
    if (!newItemName.trim()) return;
    const parentPath = newItemDialog.parentPath;
    const separator = parentPath.includes('\\') ? '\\' : '/';
    const newPath = `${parentPath}${separator}${newItemName}`;

    try {
      if (newItemDialog.type === 'file') {
        await window.electronAPI?.fs?.createFile(newPath);
      } else {
        await window.electronAPI?.fs?.createDir(newPath);
      }
      setNewItemDialog({ visible: false, type: 'file', parentPath: '' });
      loadWorkspace();
    } catch (err) {
      console.error('Failed to create:', err);
    }
  };

  const handleRename = () => {
    const separator = contextMenu.targetPath.includes('\\') ? '\\' : '/';
    const parentPath = contextMenu.targetPath.substring(0, contextMenu.targetPath.lastIndexOf(separator));
    const currentName = contextMenu.targetPath.split(separator).pop() || '';
    setRenaming(contextMenu.targetPath);
    setRenameValue(currentName);
    setContextMenu((prev) => ({ ...prev, visible: false }));
  };

  const handleRenameSubmit = async () => {
    if (!renaming || !renameValue.trim()) {
      setRenaming(null);
      return;
    }
    const separator = renaming.includes('\\') ? '\\' : '/';
    const parentPath = renaming.substring(0, renaming.lastIndexOf(separator));
    const newPath = `${parentPath}${separator}${renameValue}`;

    try {
      await window.electronAPI?.fs?.rename(renaming, newPath);
      setRenaming(null);
      loadWorkspace();
    } catch (err) {
      console.error('Failed to rename:', err);
      setRenaming(null);
    }
  };

  const handleDelete = async () => {
    try {
      await window.electronAPI?.fs?.delete(contextMenu.targetPath);
      setContextMenu((prev) => ({ ...prev, visible: false }));
      loadWorkspace();
    } catch (err) {
      console.error('Failed to delete:', err);
    }
  };

  if (!workspacePath) {
    return (
      <div className="h-full flex flex-col items-center justify-center px-4 text-center">
        <Folder size={32} className="text-[#484f58] mb-3" />
        <p className="text-sm text-[#8b949e] mb-3">No folder opened</p>
        <button
          onClick={handleOpenFolder}
          className="px-4 py-2 text-xs rounded-md bg-[#238636] text-white
                     hover:bg-[#2ea043] transition-colors font-medium"
        >
          Open Folder
        </button>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col overflow-hidden relative">
      {/* Toolbar */}
      <div className="flex items-center justify-between px-3 py-1 min-h-[28px]">
        <span className="text-[11px] text-[#e6edf3] font-medium truncate">
          {workspacePath.split(/[/\\]/).pop()}
        </span>
        <div className="flex items-center gap-0.5">
          <button onClick={loadWorkspace} title="Refresh" className="p-1 text-[#6e7681] hover:text-[#e6edf3] transition-colors rounded">
            <RefreshCw size={13} />
          </button>
          <button onClick={handleNewFile} title="New File" className="p-1 text-[#6e7681] hover:text-[#e6edf3] transition-colors rounded">
            <FilePlus size={13} />
          </button>
          <button onClick={handleNewFolder} title="New Folder" className="p-1 text-[#6e7681] hover:text-[#e6edf3] transition-colors rounded">
            <FolderPlus size={13} />
          </button>
        </div>
      </div>

      {/* Tree */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden px-1 py-0.5">
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <div className="w-4 h-4 border-2 border-[#58a6ff] border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          tree.map((node) => (
            <TreeNode
              key={node.path}
              node={node}
              depth={0}
              expandedDirs={expandedDirs}
              onToggleDir={toggleDir}
              onFileClick={handleFileClick}
              onContextMenu={handleContextMenu}
              renaming={renaming}
              renameValue={renameValue}
              setRenameValue={setRenameValue}
              onRenameSubmit={handleRenameSubmit}
            />
          ))
        )}
      </div>

      {/* Context Menu */}
      {contextMenu.visible && (
        <div
          className="fixed bg-[#161b22] border border-[#30363d] rounded-md shadow-xl py-1 z-50 min-w-[160px]"
          style={{ left: contextMenu.x, top: contextMenu.y }}
        >
          <button
            onClick={handleRename}
            className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-[#e6edf3] hover:bg-[#21262d]"
          >
            <Edit3 size={12} /> Rename
          </button>
          <button
            onClick={handleDelete}
            className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-[#f85149] hover:bg-[#21262d]"
          >
            <Trash2 size={12} /> Delete
          </button>
        </div>
      )}

      {/* New Item Dialog */}
      {newItemDialog.visible && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-[#161b22] border border-[#30363d] rounded-lg p-4 w-80">
            <h3 className="text-sm font-medium text-[#e6edf3] mb-3">
              New {newItemDialog.type === 'file' ? 'File' : 'Folder'}
            </h3>
            <input
              type="text"
              value={newItemName}
              onChange={(e) => setNewItemName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleCreateNewItem()}
              placeholder={newItemDialog.type === 'file' ? 'filename.ext' : 'folder name'}
              className="w-full bg-[#0d1117] border border-[#30363d] rounded px-3 py-2 text-sm text-[#e6edf3] outline-none focus:border-[#58a6ff]"
              autoFocus
            />
            <div className="flex justify-end gap-2 mt-3">
              <button
                onClick={() => setNewItemDialog({ visible: false, type: 'file', parentPath: '' })}
                className="px-3 py-1.5 text-xs text-[#8b949e] hover:text-[#e6edf3]"
              >
                Cancel
              </button>
              <button
                onClick={handleCreateNewItem}
                className="px-3 py-1.5 text-xs bg-[#238636] text-white rounded hover:bg-[#2ea043]"
              >
                Create
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function TreeNode({
  node, depth, expandedDirs, onToggleDir, onFileClick, onContextMenu,
  renaming, renameValue, setRenameValue, onRenameSubmit,
}: {
  node: FileNode; depth: number; expandedDirs: Set<string>;
  onToggleDir: (path: string) => void; onFileClick: (path: string) => void;
  onContextMenu: (e: React.MouseEvent, node: FileNode) => void;
  renaming: string | null; renameValue: string; setRenameValue: (v: string) => void;
  onRenameSubmit: () => void;
}) {
  const isExpanded = expandedDirs.has(node.path);
  const isDir = node.type === 'directory';
  const { activeTabId, tabs } = useEditorStore();
  const isActive = tabs.find((t) => t.id === activeTabId)?.filePath === node.path;
  const isRenaming = renaming === node.path;

  return (
    <>
      <div
        onClick={() => isDir ? onToggleDir(node.path) : onFileClick(node.path)}
        onContextMenu={(e) => onContextMenu(e, node)}
        className={`nx-tree-node
          flex items-center gap-1 py-[3px] px-1 cursor-pointer rounded text-[13px] select-none
          transition-colors duration-75
          ${isActive
            ? 'bg-[#1c2128] text-[#e6edf3]'
            : 'text-[#8b949e] hover:bg-[#161b22] hover:text-[#e6edf3]'
          }
        `}
        {...{ style: { '--depth': depth } as React.CSSProperties }}
      >
        {/* Chevron / spacer */}
        {isDir ? (
          isExpanded ? <ChevronDown size={14} className="text-[#6e7681] flex-shrink-0" /> : <ChevronRight size={14} className="text-[#6e7681] flex-shrink-0" />
        ) : (
          <span className="w-[14px] flex-shrink-0" />
        )}

        {/* Icon */}
        {isDir ? (
          isExpanded ? <FolderOpen size={15} className="text-[#58a6ff] flex-shrink-0" /> : <Folder size={15} className="text-[#58a6ff] flex-shrink-0" />
        ) : (
          <FileIcon extension={node.extension || ''} />
        )}

        {/* Name */}
        {isRenaming ? (
          <input
            type="text"
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            onBlur={onRenameSubmit}
            onKeyDown={(e) => e.key === 'Enter' && onRenameSubmit()}
            className="bg-[#0d1117] border border-[#58a6ff] rounded px-1 text-[#e6edf3] text-xs outline-none"
            autoFocus
            onClick={(e) => e.stopPropagation()}
          />
        ) : (
          <span className="truncate">{node.name}</span>
        )}
      </div>

      {/* Children */}
      {isDir && isExpanded && node.children && (
        <div className="animate-fade-in">
          {node.children.map((child) => (
            <TreeNode
              key={child.path}
              node={child}
              depth={depth + 1}
              expandedDirs={expandedDirs}
              onToggleDir={onToggleDir}
              onFileClick={onFileClick}
              onContextMenu={onContextMenu}
              renaming={renaming}
              renameValue={renameValue}
              setRenameValue={setRenameValue}
              onRenameSubmit={onRenameSubmit}
            />
          ))}
        </div>
      )}
    </>
  );
}

function FileIcon({ extension }: { extension: string }) {
  const ext = extension.replace('.', '').toLowerCase();
  const colorMap: Record<string, string> = {
    ts: 'text-[#3178c6]', tsx: 'text-[#61dafb]',
    js: 'text-[#f7df1e]', jsx: 'text-[#61dafb]',
    py: 'text-[#3572A5]', rs: 'text-[#dea584]',
    go: 'text-[#00ADD8]', java: 'text-[#b07219]',
    html: 'text-[#e34c26]', css: 'text-[#563d7c]',
    json: 'text-[#d29922]', md: 'text-[#083fa1]',
    yaml: 'text-[#cb171e]', yml: 'text-[#cb171e]',
    sql: 'text-[#e38c00]', sh: 'text-[#89e051]',
  };
  return <File size={15} className={`flex-shrink-0 ${colorMap[ext] || 'text-[#6e7681]'}`} />;
}

function findNode(nodes: FileNode[], path: string): FileNode | null {
  for (const node of nodes) {
    if (node.path === path) return node;
    if (node.children) {
      const found = findNode(node.children, path);
      if (found) return found;
    }
  }
  return null;
}

function updateNodeChildren(nodes: FileNode[], targetPath: string, children: FileNode[]): FileNode[] {
  return nodes.map((node) => {
    if (node.path === targetPath) {
      return { ...node, children };
    }
    if (node.children) {
      return { ...node, children: updateNodeChildren(node.children, targetPath, children) };
    }
    return node;
  });
}
