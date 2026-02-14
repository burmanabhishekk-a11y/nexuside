import React, { useState } from 'react';
import { Settings, Palette, Keyboard, Bell, Code, Database, Terminal, Search, Globe, Moon, Sun, Monitor, Save, RefreshCw } from 'lucide-react';

interface SettingsSection {
  id: string;
  name: string;
  icon: React.ReactNode;
}

const SETTINGS_SECTIONS: SettingsSection[] = [
  { id: 'appearance', name: 'Appearance', icon: <Palette size={16} /> },
  { id: 'editor', name: 'Editor', icon: <Code size={16} /> },
  { id: 'terminal', name: 'Terminal', icon: <Terminal size={16} /> },
  { id: 'search', name: 'Search', icon: <Search size={16} /> },
  { id: 'language', name: 'Language', icon: <Globe size={16} /> },
  { id: 'notifications', name: 'Notifications', icon: <Bell size={16} /> },
  { id: 'keybindings', name: 'Keybindings', icon: <Keyboard size={16} /> },
  { id: 'advanced', name: 'Advanced', icon: <Settings size={16} /> },
];

export function SettingsPanel() {
  const [activeSection, setActiveSection] = useState('appearance');
  const [settings, setSettings] = useState({
    theme: 'dark',
    fontSize: 14,
    fontFamily: 'JetBrains Mono, Consolas, monospace',
    tabSize: 2,
    wordWrap: 'on',
    minimap: true,
    lineNumbers: 'on',
    cursorBlinking: 'smooth',
    cursorStyle: 'line',
    autoSave: 'afterDelay',
    formatOnSave: true,
    bracketPairColorization: true,
    terminalShell: 'powershell',
    terminalFontSize: 13,
    searchWholeWords: false,
    searchCaseSensitive: false,
    language: 'en',
    notificationsEnabled: true,
    soundEnabled: false,
  });

  const updateSetting = (key: string, value: any) => {
    setSettings({ ...settings, [key]: value });
  };

  const handleSave = () => {
    // Save settings to storage
    console.log('Settings saved:', settings);
  };

  return (
    <div className="h-full flex overflow-hidden">
      {/* Sidebar */}
      <div className="w-48 border-r border-[#21262d] bg-[#010409] overflow-y-auto">
        {SETTINGS_SECTIONS.map((section) => (
          <button
            key={section.id}
            onClick={() => setActiveSection(section.id)}
            className={`
              w-full flex items-center gap-2 px-3 py-2 text-xs transition-colors
              ${activeSection === section.id
                ? 'bg-[#161b22] text-[#e6edf3] border-l-2 border-[#58a6ff]'
                : 'text-[#8b949e] hover:bg-[#0d1117] hover:text-[#e6edf3]'
              }
            `}
          >
            {section.icon}
            {section.name}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        <div className="p-4">
          <h2 className="text-sm font-medium text-[#e6edf3] mb-4">
            {SETTINGS_SECTIONS.find(s => s.id === activeSection)?.name} Settings
          </h2>

          {activeSection === 'appearance' && (
            <div className="space-y-4">
              <div className="setting-item">
                <label className="text-xs text-[#8b949e]">Theme</label>
                <div className="flex gap-2 mt-1">
                  {['dark', 'light', 'system'].map((theme) => (
                    <button
                      key={theme}
                      onClick={() => updateSetting('theme', theme)}
                      className={`
                        flex items-center gap-2 px-3 py-2 rounded-md text-xs border transition-colors
                        ${settings.theme === theme
                          ? 'bg-[#1c2128] border-[#58a6ff] text-[#e6edf3]'
                          : 'border-[#30363d] text-[#8b949e] hover:border-[#6e7681]'
                        }
                      `}
                    >
                      {theme === 'dark' && <Moon size={14} />}
                      {theme === 'light' && <Sun size={14} />}
                      {theme === 'system' && <Monitor size={14} />}
                      {theme.charAt(0).toUpperCase() + theme.slice(1)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="setting-item">
                <label className="text-xs text-[#8b949e]">Font Size</label>
                <input
                  type="number"
                  value={settings.fontSize}
                  onChange={(e) => updateSetting('fontSize', parseInt(e.target.value))}
                  min={10}
                  max={24}
                  className="mt-1 w-24 bg-[#0d1117] border border-[#30363d] rounded px-3 py-1.5 text-xs text-[#e6edf3] outline-none focus:border-[#58a6ff]"
                />
              </div>

              <div className="setting-item">
                <label className="text-xs text-[#8b949e]">Font Family</label>
                <input
                  type="text"
                  value={settings.fontFamily}
                  onChange={(e) => updateSetting('fontFamily', e.target.value)}
                  className="mt-1 w-full bg-[#0d1117] border border-[#30363d] rounded px-3 py-1.5 text-xs text-[#e6edf3] outline-none focus:border-[#58a6ff]"
                />
              </div>
            </div>
          )}

          {activeSection === 'editor' && (
            <div className="space-y-4">
              <div className="setting-item">
                <label className="text-xs text-[#8b949e]">Tab Size</label>
                <select
                  value={settings.tabSize}
                  onChange={(e) => updateSetting('tabSize', parseInt(e.target.value))}
                  className="mt-1 w-24 bg-[#0d1117] border border-[#30363d] rounded px-3 py-1.5 text-xs text-[#e6edf3] outline-none focus:border-[#58a6ff]"
                >
                  <option value={2}>2 spaces</option>
                  <option value={4}>4 spaces</option>
                </select>
              </div>

              <div className="setting-item">
                <label className="text-xs text-[#8b949e]">Word Wrap</label>
                <select
                  value={settings.wordWrap}
                  onChange={(e) => updateSetting('wordWrap', e.target.value)}
                  className="mt-1 w-24 bg-[#0d1117] border border-[#30363d] rounded px-3 py-1.5 text-xs text-[#e6edf3] outline-none focus:border-[#58a6ff]"
                >
                  <option value="on">On</option>
                  <option value="off">Off</option>
                </select>
              </div>

              <ToggleSetting
                label="Minimap"
                description="Show minimap preview"
                checked={settings.minimap}
                onChange={(v) => updateSetting('minimap', v)}
              />

              <ToggleSetting
                label="Format on Save"
                description="Automatically format code on save"
                checked={settings.formatOnSave}
                onChange={(v) => updateSetting('formatOnSave', v)}
              />

              <ToggleSetting
                label="Bracket Pair Colorization"
                description="Colorize matching brackets"
                checked={settings.bracketPairColorization}
                onChange={(v) => updateSetting('bracketPairColorization', v)}
              />
            </div>
          )}

          {activeSection === 'terminal' && (
            <div className="space-y-4">
              <div className="setting-item">
                <label className="text-xs text-[#8b949e]">Shell</label>
                <select
                  value={settings.terminalShell}
                  onChange={(e) => updateSetting('terminalShell', e.target.value)}
                  className="mt-1 w-40 bg-[#0d1117] border border-[#30363d] rounded px-3 py-1.5 text-xs text-[#e6edf3] outline-none focus:border-[#58a6ff]"
                >
                  <option value="powershell">PowerShell</option>
                  <option value="cmd">Command Prompt</option>
                  <option value="bash">Git Bash</option>
                  <option value="wsl">WSL</option>
                </select>
              </div>

              <div className="setting-item">
                <label className="text-xs text-[#8b949e]">Font Size</label>
                <input
                  type="number"
                  value={settings.terminalFontSize}
                  onChange={(e) => updateSetting('terminalFontSize', parseInt(e.target.value))}
                  min={10}
                  max={24}
                  className="mt-1 w-24 bg-[#0d1117] border border-[#30363d] rounded px-3 py-1.5 text-xs text-[#e6edf3] outline-none focus:border-[#58a6ff]"
                />
              </div>
            </div>
          )}

          {activeSection === 'search' && (
            <div className="space-y-4">
              <ToggleSetting
                label="Case Sensitive"
                description="Search is case sensitive"
                checked={settings.searchCaseSensitive}
                onChange={(v) => updateSetting('searchCaseSensitive', v)}
              />

              <ToggleSetting
                label="Whole Word"
                description="Match whole words only"
                checked={settings.searchWholeWords}
                onChange={(v) => updateSetting('searchWholeWords', v)}
              />
            </div>
          )}

          {activeSection === 'language' && (
            <div className="space-y-4">
              <div className="setting-item">
                <label className="text-xs text-[#8b949e]">Display Language</label>
                <select
                  value={settings.language}
                  onChange={(e) => updateSetting('language', e.target.value)}
                  className="mt-1 w-40 bg-[#0d1117] border border-[#30363d] rounded px-3 py-1.5 text-xs text-[#e6edf3] outline-none focus:border-[#58a6ff]"
                >
                  <option value="en">English</option>
                  <option value="es">Spanish</option>
                  <option value="fr">French</option>
                  <option value="de">German</option>
                  <option value="zh">Chinese</option>
                  <option value="ja">Japanese</option>
                </select>
              </div>
            </div>
          )}

          {activeSection === 'notifications' && (
            <div className="space-y-4">
              <ToggleSetting
                label="Enable Notifications"
                description="Show desktop notifications"
                checked={settings.notificationsEnabled}
                onChange={(v) => updateSetting('notificationsEnabled', v)}
              />

              <ToggleSetting
                label="Sound"
                description="Play sound for notifications"
                checked={settings.soundEnabled}
                onChange={(v) => updateSetting('soundEnabled', v)}
              />
            </div>
          )}

          {activeSection === 'keybindings' && (
            <div className="space-y-2">
              <p className="text-xs text-[#8b949e]">Keyboard shortcuts can be customized in keybindings.json</p>
              <button className="flex items-center gap-2 px-3 py-2 text-xs bg-[#0d1117] border border-[#30363d] rounded hover:border-[#6e7681] text-[#e6edf3]">
                <Keyboard size={14} /> Open Keyboard Shortcuts
              </button>
            </div>
          )}

          {activeSection === 'advanced' && (
            <div className="space-y-4">
              <div className="p-3 bg-[#161b22] rounded-md">
                <p className="text-xs text-[#8b949e]">Version: 1.0.0</p>
                <p className="text-xs text-[#6e7681] mt-1">Electron: 31.x</p>
                <p className="text-xs text-[#6e7681]">Chrome: 126.x</p>
              </div>

              <button className="flex items-center gap-2 px-3 py-2 text-xs bg-[#0d1117] border border-[#30363d] rounded hover:border-[#6e7681] text-[#e6edf3]">
                <RefreshCw size={14} /> Check for Updates
              </button>
            </div>
          )}

          {/* Save button */}
          <div className="mt-6 pt-4 border-t border-[#21262d]">
            <button
              onClick={handleSave}
              className="flex items-center gap-2 px-4 py-2 text-xs bg-[#238636] text-white rounded hover:bg-[#2ea043]"
            >
              <Save size={14} /> Save Settings
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ToggleSetting({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between py-2">
      <div>
        <div className="text-xs text-[#e6edf3]">{label}</div>
        <div className="text-[10px] text-[#6e7681]">{description}</div>
      </div>
      <button
        onClick={() => onChange(!checked)}
        className={`
          w-10 h-5 rounded-full transition-colors relative
          ${checked ? 'bg-[#238636]' : 'bg-[#30363d]'}
        `}
      >
        <span
          className={`
            absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform
            ${checked ? 'left-4.5' : 'left-0.5'}
          `}
        />
      </button>
    </div>
  );
}
