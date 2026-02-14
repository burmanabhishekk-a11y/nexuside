import React, { useState, useEffect, useCallback } from 'react';
import { GitBranch, Check, Plus, Minus, RefreshCw, Upload, Download, GitCommit, GitPullRequest, AlertCircle, FileDiff } from 'lucide-react';
import { useEditorStore } from '../../store/editorStore';

interface GitFile {
  path: string;
  status: 'modified' | 'added' | 'deleted' | 'untracked' | 'renamed';
  staged: boolean;
}

interface GitState {
  branch: string;
  files: GitFile[];
  isRepo: boolean;
  commits: Array<{ hash: string; message: string; date: Date }>;
  stagedCount: number;
  unstagedCount: number;
}

export function GitPanel() {
  const { workspacePath } = useEditorStore();
  const [gitState, setGitState] = useState<GitState>({
    branch: 'main',
    files: [],
    isRepo: false,
    commits: [],
    stagedCount: 0,
    unstagedCount: 0,
  });
  const [commitMessage, setCommitMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const checkGitStatus = useCallback(async () => {
    if (!workspacePath) return;

    setLoading(true);
    try {
      // Check if .git exists
      const gitExists = await window.electronAPI?.fs?.stat(`${workspacePath}/.git`);
      if (!gitExists) {
        setGitState(prev => ({ ...prev, isRepo: false, files: [] }));
        setLoading(false);
        return;
      }

      // Simulate git status (in production, use isomorphic-git)
      // For now, show the panel as active repo
      setGitState(prev => ({
        ...prev,
        isRepo: true,
        branch: 'main',
        files: [],
        stagedCount: 0,
        unstagedCount: 0,
      }));
    } catch {
      setGitState(prev => ({ ...prev, isRepo: false }));
    }
    setLoading(false);
  }, [workspacePath]);

  useEffect(() => {
    checkGitStatus();
  }, [checkGitStatus]);

  const handleStage = (filePath: string) => {
    setGitState(prev => ({
      ...prev,
      files: prev.files.map(f =>
        f.path === filePath ? { ...f, staged: true } : f
      ),
      stagedCount: prev.stagedCount + 1,
      unstagedCount: Math.max(0, prev.unstagedCount - 1),
    }));
  };

  const handleUnstage = (filePath: string) => {
    setGitState(prev => ({
      ...prev,
      files: prev.files.map(f =>
        f.path === filePath ? { ...f, staged: false } : f
      ),
      stagedCount: Math.max(0, prev.stagedCount - 1),
      unstagedCount: prev.unstagedCount + 1,
    }));
  };

  const handleCommit = () => {
    if (!commitMessage.trim()) return;
    // In production, this would use isomorphic-git to commit
    setGitState(prev => ({
      ...prev,
      files: [],
      stagedCount: 0,
      unstagedCount: 0,
      commits: [
        { hash: Math.random().toString(36).substring(7), message: commitMessage, date: new Date() },
        ...prev.commits,
      ],
    }));
    setCommitMessage('');
  };

  if (!workspacePath) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-[#6e7681] px-4">
        <GitBranch size={32} className="mb-2 text-[#484f58]" />
        <p className="text-sm">Open a folder to use Git</p>
      </div>
    );
  }

  if (!gitState.isRepo) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-[#6e7681] px-4">
        <GitBranch size={32} className="mb-2 text-[#484f58]" />
        <p className="text-sm">Initialize a Git repository</p>
        <p className="text-xs mt-1 text-[#484f58]">to start tracking changes</p>
        <button
          onClick={checkGitStatus}
          className="mt-4 px-3 py-1.5 text-xs bg-[#238636] text-white rounded hover:bg-[#2ea043]"
        >
          Initialize Repository
        </button>
      </div>
    );
  }

  const stagedFiles = gitState.files.filter(f => f.staged);
  const unstagedFiles = gitState.files.filter(f => !f.staged);

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Commit input */}
      <div className="px-3 py-2 border-b border-[#21262d]">
        <div className="flex items-center gap-2 mb-2">
          <GitBranch size={14} className="text-[#58a6ff]" />
          <span className="text-xs text-[#e6edf3]">{gitState.branch}</span>
          <button
            onClick={checkGitStatus}
            title="Refresh"
            className="ml-auto p-1 text-[#6e7681] hover:text-[#e6edf3] transition-colors"
          >
            <RefreshCw size={12} />
          </button>
        </div>
        <textarea
          value={commitMessage}
          onChange={(e) => setCommitMessage(e.target.value)}
          placeholder="Commit message"
          rows={2}
          className="w-full bg-[#0d1117] border border-[#30363d] rounded-md px-3 py-2 text-xs
                     text-[#e6edf3] outline-none placeholder:text-[#484f58]
                     focus:border-[#58a6ff] transition-colors resize-none"
        />
        <div className="flex items-center gap-1 mt-2">
          <button
            onClick={handleCommit}
            disabled={!commitMessage.trim() || gitState.stagedCount === 0}
            className="flex-1 py-1.5 text-xs rounded-md bg-[#238636] text-white
                      hover:bg-[#2ea043] transition-colors font-medium flex items-center justify-center gap-1
                      disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Check size={13} />
            Commit
          </button>
          <button className="p-1.5 rounded-md bg-[#161b22] border border-[#30363d]
                            text-[#8b949e] hover:text-[#e6edf3] transition-colors" title="Push">
            <Upload size={13} />
          </button>
          <button className="p-1.5 rounded-md bg-[#161b22] border border-[#30363d]
                            text-[#8b949e] hover:text-[#e6edf3] transition-colors" title="Pull">
            <Download size={13} />
          </button>
        </div>
      </div>

      {/* Changes */}
      <div className="flex-1 overflow-y-auto">
        {/* Staged changes */}
        {stagedFiles.length > 0 && (
          <div className="border-b border-[#21262d]">
            <div className="px-3 py-1.5 text-[10px] text-[#8b949e] uppercase tracking-wide bg-[#161b22]">
              Staged Changes ({stagedFiles.length})
            </div>
            {stagedFiles.map((file) => (
              <div
                key={file.path}
                className="flex items-center justify-between px-3 py-1 text-xs hover:bg-[#161b22]"
              >
                <div className="flex items-center gap-2 text-[#e6edf3]">
                  <Minus size={12} className="text-[#3fb950]" />
                  <span className="truncate">{file.path}</span>
                </div>
                <button
                  onClick={() => handleUnstage(file.path)}
                  className="text-[#6e7681] hover:text-[#e6edf3]"
                >
                  <Minus size={12} />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Unstaged changes */}
        {unstagedFiles.length > 0 && (
          <div className="border-b border-[#21262d]">
            <div className="px-3 py-1.5 text-[10px] text-[#8b949e] uppercase tracking-wide bg-[#161b22]">
              Changes ({unstagedFiles.length})
            </div>
            {unstagedFiles.map((file) => (
              <div
                key={file.path}
                className="flex items-center justify-between px-3 py-1 text-xs hover:bg-[#161b22]"
              >
                <div className="flex items-center gap-2 text-[#e6edf3]">
                  <Plus size={12} className="text-[#d29922]" />
                  <span className="truncate">{file.path}</span>
                </div>
                <button
                  onClick={() => handleStage(file.path)}
                  className="text-[#6e7681] hover:text-[#e6edf3]"
                >
                  <Plus size={12} />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* No changes */}
        {gitState.files.length === 0 && !loading && (
          <div className="flex flex-col items-center justify-center h-full text-[#6e7681] py-8">
            <GitCommit size={32} className="mb-2 text-[#3fb950]" />
            <p className="text-sm">No changes</p>
            <p className="text-xs mt-1 text-[#484f58]">Your working tree is clean</p>
          </div>
        )}

        {/* Loading */}
        {loading && (
          <div className="flex items-center justify-center py-8">
            <div className="w-4 h-4 border-2 border-[#58a6ff] border-t-transparent rounded-full animate-spin" />
          </div>
        )}
      </div>

      {/* Recent commits */}
      {gitState.commits.length > 0 && (
        <div className="border-t border-[#21262d]">
          <div className="px-3 py-1.5 text-[10px] text-[#8b949e] uppercase tracking-wide bg-[#161b22]">
            Recent Commits
          </div>
          {gitState.commits.slice(0, 5).map((commit) => (
            <div key={commit.hash} className="px-3 py-2 text-xs hover:bg-[#161b22]">
              <div className="text-[#e6edf3] truncate">{commit.message}</div>
              <div className="text-[#6e7681] mt-0.5">
                <span className="font-mono">{commit.hash}</span>
                <span className="ml-2">{commit.date.toLocaleDateString()}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
