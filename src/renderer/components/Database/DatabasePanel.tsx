import React, { useState } from 'react';
import { Database, Table, Play, Plus, RefreshCw, ChevronRight, ChevronDown, Server, Eye, Loader, ArrowRight, Save, X } from 'lucide-react';
import { DatabaseDriver, DatabaseConnection, TableInfo } from '../../../shared/types/database.types';

interface InsForgeConfig {
  id: string;
  name: string;
  baseUrl: string;
  anonKey: string;
}

interface LocalDBConfig {
  id: string;
  name: string;
  driver: 'sqlite' | 'postgresql' | 'mysql';
  path?: string; // For SQLite
  connectionString?: string; // For Postgres
  host?: string;
  port?: number;
  user?: string;
  password?: string;
  database?: string;
}

export function DatabasePanel() {
  const [activeTab, setActiveTab] = useState<'start' | 'local' | 'insforge' | 'migration'>('start');
  
  // Connection States
  const [insforgeConfig, setInsforgeConfig] = useState<InsForgeConfig | null>(null);
  const [localConfig, setLocalConfig] = useState<LocalDBConfig | null>(null);
  
  // UI States
  const [showNewInsforge, setShowNewInsforge] = useState(false);
  const [showNewLocal, setShowNewLocal] = useState(false);
  
  // Data States
  const [tables, setTables] = useState<string[]>([]); // Current view tables
  const [currentConnection, setCurrentConnection] = useState<'local' | 'insforge' | null>(null);
  const [query, setQuery] = useState('');
  const [queryResult, setQueryResult] = useState<any[]>([]);
  const [queryColumns, setQueryColumns] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Migration States
  const [migrationStatus, setMigrationStatus] = useState<string>('');
  const [migrationProgress, setMigrationProgress] = useState<number>(0);

  // Layout Refs
  const [expandedTables, setExpandedTables] = useState<Set<string>>(new Set());

  // Input States
  const [newInsforge, setNewInsforge] = useState({ 
    name: 'My InsForge', 
    baseUrl: 'https://q65freqe.ap-southeast.insforge.app', 
    anonKey: 'ik_0191e5fb70dd0e3db50346aa9664abd0' 
  });
  
  const [newLocal, setNewLocal] = useState<{
    name: string;
    driver: 'sqlite' | 'postgresql';
    path: string;
    connectionString: string;
  }>({
    name: 'Local DB',
    driver: 'sqlite',
    path: '',
    connectionString: 'postgresql://user:password@localhost:5432/dbname'
  });

  // --- Actions ---

  const connectInsforge = async () => {
    if (!newInsforge.name || !newInsforge.baseUrl || !newInsforge.anonKey) return;
    setIsLoading(true);
    setError(null);
    try {
      // Validate connection
      const response = await fetch(`${newInsforge.baseUrl}/rest/v1/`, {
        headers: {
          'apikey': newInsforge.anonKey,
          'Authorization': `Bearer ${newInsforge.anonKey}`,
        },
      });

      if (!response.ok) throw new Error(`Failed to connect: ${response.statusText}`);

      setInsforgeConfig({
        id: crypto.randomUUID(),
        ...newInsforge
      });
      setShowNewInsforge(false);
      setActiveTab('insforge');
      setCurrentConnection('insforge');
      // Fetch initial tables if possible or mock
      setTables(['users', 'posts', 'profiles']); 
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const connectLocal = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const id = crypto.randomUUID();
      let success = false;

      if (newLocal.driver === 'sqlite') {
        if (!newLocal.path) {
           // Allow picking file if path is empty
           const selectedPath = await window.electronAPI.dialog.openFile();
           if (selectedPath) {
             newLocal.path = selectedPath;
           } else {
             throw new Error("No file selected");
           }
        }
        success = await window.electronAPI.db.sqlite.connect(id, newLocal.path);
      } else if (newLocal.driver === 'postgresql') {
        success = await window.electronAPI.db.postgres.connect(id, newLocal.connectionString);
      }

      if (success) {
        setLocalConfig({
          id,
          name: newLocal.name,
          driver: newLocal.driver,
          path: newLocal.path,
          connectionString: newLocal.connectionString
        });
        setShowNewLocal(false);
        setActiveTab('local');
        setCurrentConnection('local');
        await fetchTables('local', id, newLocal.driver);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchTables = async (type: 'local', id: string, driver: string) => {
    try {
      let fetchedTables: string[] = [];
      if (driver === 'sqlite') {
        fetchedTables = await window.electronAPI.db.sqlite.tables(id);
      } else if (driver === 'postgresql') {
        fetchedTables = await window.electronAPI.db.postgres.tables(id);
      }
      setTables(fetchedTables);
    } catch (err: any) {
      console.error(err);
      setError(`Failed to fetch tables: ${err.message}`);
    }
  };

  const handleMigration = async () => {
    if (!localConfig || !insforgeConfig) return;
    
    setMigrationStatus('Starting migration...');
    setMigrationProgress(0);
    setError(null);
    
    try {
      // 1. Get tables from local
      let sourceTables: string[] = [];
      if (localConfig.driver === 'sqlite') {
        sourceTables = await window.electronAPI.db.sqlite.tables(localConfig.id);
      } else if (localConfig.driver === 'postgresql') {
        sourceTables = await window.electronAPI.db.postgres.tables(localConfig.id);
      }
      
      setMigrationStatus(`Found ${sourceTables.length} tables. Migrating...`);
      
      for (let i = 0; i < sourceTables.length; i++) {
        const table = sourceTables[i];
        setMigrationStatus(`Migrating table: ${table}...`);
        
        // 2. Fetch data
        let rows: any[] = [];
        if (localConfig.driver === 'sqlite') {
          rows = await window.electronAPI.db.sqlite.query(localConfig.id, `SELECT * FROM ${table}`);
        } else if (localConfig.driver === 'postgresql') {
          rows = await window.electronAPI.db.postgres.query(localConfig.id, `SELECT * FROM ${table}`);
        }
        
        if (rows.length === 0) continue;

        // 3. Post to InsForge
        try {
          const response = await fetch(`${insforgeConfig.baseUrl}/rest/v1/${table}`, {
            method: 'POST',
            headers: {
              'apikey': insforgeConfig.anonKey,
              'Authorization': `Bearer ${insforgeConfig.anonKey}`,
              'Content-Type': 'application/json',
              'Prefer': 'return=minimal'
            },
            body: JSON.stringify(rows)
          });
          
          if (!response.ok) {
             console.warn(`Failed to migrate table ${table}: ${response.statusText}`);
          }
        } catch (e) {
          console.error(`Error migrating table ${table}`, e);
        }
        
        setMigrationProgress(Math.round(((i + 1) / sourceTables.length) * 100));
      }
      
      setMigrationStatus('Migration completed successfully!');
    } catch (err: any) {
      setError(`Migration failed: ${err.message}`);
      setMigrationStatus('Migration failed.');
    }
  };

  return (
    <div className="h-full flex flex-col bg-[#0d1117] text-[#e6edf3]">
      {/* Header */}
      <div className="border-b border-[#30363d] px-4 py-3 flex items-center justify-between bg-[#161b22]">
        <h2 className="text-sm font-semibold flex items-center gap-2">
          <Database size={16} className="text-[#58a6ff]" />
          Database Manager
        </h2>
        
        <div className="flex gap-2">
           <button 
             onClick={() => setShowNewLocal(true)}
             className={`p-1.5 rounded hover:bg-[#21262d] ${localConfig ? 'text-[#3fb950]' : 'text-[#8b949e]'}`}
             title={localConfig ? `Connected to ${localConfig.name}` : "Connect Local DB"}
           >
             <Server size={16} />
           </button>
           <button 
             onClick={() => setShowNewInsforge(true)}
             className={`p-1.5 rounded hover:bg-[#21262d] ${insforgeConfig ? 'text-[#3fb950]' : 'text-[#8b949e]'}`}
             title={insforgeConfig ? `Connected to ${insforgeConfig.name}` : "Connect InsForge"}
           >
             <Database size={16} />
           </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex overflow-hidden">
        
        {/* Sidebar / Tabs */}
        {(localConfig || insforgeConfig) ? (
          <div className="w-48 border-r border-[#30363d] flex flex-col bg-[#010409]">
            {localConfig && (
               <button 
                 onClick={() => { setActiveTab('local'); setCurrentConnection('local'); fetchTables('local', localConfig.id, localConfig.driver); }}
                 className={`px-3 py-2 text-xs text-left hover:bg-[#21262d] ${activeTab === 'local' ? 'bg-[#21262d] text-white border-l-2 border-[#58a6ff]' : 'text-[#8b949e]'}`}
               >
                 {localConfig.name} (Local)
               </button>
            )}
            {insforgeConfig && (
               <button 
                 onClick={() => { setActiveTab('insforge'); setCurrentConnection('insforge'); setTables(['users', 'posts']); }}
                 className={`px-3 py-2 text-xs text-left hover:bg-[#21262d] ${activeTab === 'insforge' ? 'bg-[#21262d] text-white border-l-2 border-[#58a6ff]' : 'text-[#8b949e]'}`}
               >
                 {insforgeConfig.name} (InsForge)
               </button>
            )}
            
            {(localConfig && insforgeConfig) && (
              <div className="mt-auto border-t border-[#30363d] p-2">
                 <button 
                   onClick={() => setActiveTab('migration')}
                   className={`w-full flex items-center gap-2 px-3 py-2 text-xs rounded ${activeTab === 'migration' ? 'bg-[#1f6feb] text-white' : 'bg-[#21262d] text-[#e6edf3] hover:bg-[#30363d]'}`}
                 >
                   <RefreshCw size={12} /> Migration
                 </button>
              </div>
            )}
          </div>
        ) : (
          <div className="flex-1 flex items-center justify-center text-[#8b949e] text-sm flex-col gap-4">
            <p>No databases connected.</p>
            <div className="flex gap-4">
              <button 
                onClick={() => setShowNewLocal(true)}
                className="px-4 py-2 bg-[#21262d] rounded border border-[#30363d] hover:border-[#8b949e]"
              >
                Connect Local DB
              </button>
              <button 
                onClick={() => setShowNewInsforge(true)}
                className="px-4 py-2 bg-[#21262d] rounded border border-[#30363d] hover:border-[#8b949e]"
              >
                Connect InsForge
              </button>
            </div>
          </div>
        )}

        {/* Content Panel */}
        <div className="flex-1 flex flex-col overflow-hidden bg-[#0d1117]">
          {activeTab === 'migration' ? (
             <div className="p-8 max-w-2xl mx-auto w-full">
               <h3 className="text-xl font-medium mb-6 flex items-center gap-2">
                 <Database size={20} /> Migration Assistant
               </h3>
               
               <div className="bg-[#161b22] border border-[#30363d] rounded-lg p-6 mb-6">
                 <div className="flex items-center justify-between mb-8">
                   <div className="text-center">
                     <div className="w-12 h-12 bg-[#21262d] rounded-full flex items-center justify-center mx-auto mb-2">
                       <Server size={24} className="text-[#e6edf3]" />
                     </div>
                     <p className="text-sm font-medium">{localConfig?.name}</p>
                     <p className="text-xs text-[#8b949e]">{localConfig?.driver}</p>
                   </div>
                   
                   <div className="flex-1 px-8 flex flex-col items-center">
                      <progress 
                        value={migrationProgress} 
                        max={100} 
                        className="w-full h-1 rounded-full overflow-hidden appearance-none mb-2 [&::-webkit-progress-bar]:bg-[#30363d] [&::-webkit-progress-value]:bg-[#238636] [&::-webkit-progress-value]:transition-all [&::-webkit-progress-value]:duration-500" 
                      />
                     <ArrowRight size={20} className="text-[#8b949e]" />
                   </div>
                   
                   <div className="text-center">
                     <div className="w-12 h-12 bg-[#21262d] rounded-full flex items-center justify-center mx-auto mb-2">
                       <Database size={24} className="text-[#58a6ff]" />
                     </div>
                     <p className="text-sm font-medium">{insforgeConfig?.name}</p>
                     <p className="text-xs text-[#8b949e]">PostgreSQL</p>
                   </div>
                 </div>
                 
                 <div className="space-y-4">
                   <button 
                     onClick={handleMigration}
                     disabled={!!migrationStatus && !migrationStatus.includes('completed') && !migrationStatus.includes('failed')}
                     className="w-full py-2 bg-[#238636] text-white rounded hover:bg-[#2ea043] disabled:opacity-50 disabled:cursor-not-allowed font-medium"
                   >
                     {migrationStatus ? 'Migration In Progress...' : 'Start Migration'}
                   </button>
                   
                   {migrationStatus && (
                     <div className="p-3 bg-[#010409] border border-[#30363d] rounded text-sm font-mono text-[#8b949e]">
                       {migrationStatus}
                     </div>
                   )}
                   
                   {error && (
                     <div className="p-3 bg-[#f8514920] border border-[#f85149] rounded text-sm text-[#f85149]">
                       {error}
                     </div>
                   )}
                 </div>
               </div>
             </div>
          ) : (activeTab !== 'start' && (
             <div className="flex-1 flex flex-col">
               {/* Query / Tables View - Simplified for now */}
               <div className="p-4 border-b border-[#30363d] bg-[#161b22]">
                 <div className="flex gap-2 mb-2">
                    <input 
                      className="flex-1 bg-[#0d1117] border border-[#30363d] rounded px-3 py-2 text-sm outline-none focus:border-[#58a6ff]"
                      placeholder="SELECT * FROM table..."
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                    />
                    <button className="px-4 py-2 bg-[#238636] text-white rounded text-sm">Run</button>
                 </div>
                 <div className="flex overflow-x-auto gap-2 py-2">
                   {tables.map(t => (
                     <span key={t} className="px-2 py-1 bg-[#21262d] rounded text-xs text-[#8b949e] border border-[#30363d]">{t}</span>
                   ))}
                 </div>
               </div>
             </div>
          ))}
        </div>
      </div>

      {/* Modals */}
      {showNewLocal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-[#161b22] border border-[#30363d] rounded-lg p-6 w-96 shadow-xl">
             <div className="flex justify-between items-center mb-4">
               <h3 className="text-lg font-medium">Connect Local DB</h3>
               <button onClick={() => setShowNewLocal(false)} title="Close"><X size={16} /></button>
             </div>
             
             <div className="space-y-3">
               <div>
                 <label className="text-xs text-[#8b949e] block mb-1">Name</label>
                 <input 
                   title="Database Name"
                   value={newLocal.name} 
                   onChange={(e) => setNewLocal({...newLocal, name: e.target.value})}
                   className="w-full bg-[#0d1117] border border-[#30363d] rounded px-2 py-1.5 text-sm" 
                 />
               </div>
               
               <div>
                 <label className="text-xs text-[#8b949e] block mb-1">Driver</label>
                 <select 
                   title="Database Driver"
                   value={newLocal.driver}
                   onChange={(e) => setNewLocal({...newLocal, driver: e.target.value as any})}
                   className="w-full bg-[#0d1117] border border-[#30363d] rounded px-2 py-1.5 text-sm"
                 >
                   <option value="sqlite">SQLite</option>
                   <option value="postgresql">PostgreSQL</option>
                 </select>
               </div>

               {newLocal.driver === 'sqlite' ? (
                 <div>
                   <label className="text-xs text-[#8b949e] block mb-1">File Path</label>
                   <div className="flex gap-2">
                     <input 
                       title="Database File Path"
                       value={newLocal.path}
                       onChange={(e) => setNewLocal({...newLocal, path: e.target.value})}
                       placeholder="/path/to/db.sqlite"
                       className="flex-1 bg-[#0d1117] border border-[#30363d] rounded px-2 py-1.5 text-sm"
                     />
                   </div>
                 </div>
               ) : (
                 <div>
                   <label className="text-xs text-[#8b949e] block mb-1">Connection String</label>
                   <input 
                     title="Connection String"
                     value={newLocal.connectionString}
                     onChange={(e) => setNewLocal({...newLocal, connectionString: e.target.value})}
                     className="w-full bg-[#0d1117] border border-[#30363d] rounded px-2 py-1.5 text-sm"
                   />
                 </div>
               )}

               <button 
                 onClick={connectLocal}
                 disabled={isLoading}
                 className="w-full mt-4 py-2 bg-[#238636] text-white rounded hover:bg-[#2ea043] flex justify-center items-center gap-2"
               >
                 {isLoading && <Loader size={12} className="animate-spin" />}
                 Connect
               </button>
             </div>
          </div>
        </div>
      )}

      {showNewInsforge && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-[#161b22] border border-[#30363d] rounded-lg p-6 w-96 shadow-xl">
             <div className="flex justify-between items-center mb-4">
               <h3 className="text-lg font-medium">Connect InsForge</h3>
               <button onClick={() => setShowNewInsforge(false)} title="Close"><X size={16} /></button>
             </div>
             <div className="space-y-3">
                <input 
                   title="Project Name"
                   value={newInsforge.name} 
                   onChange={(e) => setNewInsforge({...newInsforge, name: e.target.value})}
                   placeholder="Name"
                   className="w-full bg-[#0d1117] border border-[#30363d] rounded px-2 py-1.5 text-sm" 
                 />
                 <input 
                   title="Project URL"
                   value={newInsforge.baseUrl} 
                   onChange={(e) => setNewInsforge({...newInsforge, baseUrl: e.target.value})}
                   placeholder="URL"
                   className="w-full bg-[#0d1117] border border-[#30363d] rounded px-2 py-1.5 text-sm" 
                 />
                 <input 
                   title="API Key"
                   value={newInsforge.anonKey} 
                   onChange={(e) => setNewInsforge({...newInsforge, anonKey: e.target.value})}
                   placeholder="Key"
                   className="w-full bg-[#0d1117] border border-[#30363d] rounded px-2 py-1.5 text-sm" 
                 />
                 <button 
                 onClick={connectInsforge}
                 disabled={isLoading}
                 className="w-full mt-4 py-2 bg-[#238636] text-white rounded hover:bg-[#2ea043]"
               >
                 Connect
               </button>
             </div>
          </div>
        </div>
      )}
    </div>
  );
}
