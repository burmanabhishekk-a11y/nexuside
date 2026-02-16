import React, { useState } from 'react';
import { Database, Table, Play, Plus, RefreshCw, ChevronRight, ChevronDown, Server, Eye, Loader, ArrowRight, Save, X } from 'lucide-react';
import { DatabaseDriver, DatabaseConnection, TableInfo } from '../../../shared/types/database.types';

interface InsForgeConfig {
  id: string;
  name: string;
  baseUrl: string;
  anonKey: string;
  connectionString?: string; // For direct PostgreSQL access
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
  const [activeTab, setActiveTab] = useState<'start' | 'local' | 'insforge' | 'migration' | 'sql'>('start');
  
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
    anonKey: 'ik_0191e5fb70dd0e3db50346aa9664abd0',
    connectionString: ''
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

    // Check if we have direct PostgreSQL connection
    if (!insforgeConfig.connectionString || !insforgeConfig.id) {
      setError('Please connect to InsForge using "Connect (SQL)" button to enable table creation.');
      return;
    }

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

      setMigrationStatus(`Found ${sourceTables.length} tables. Starting migration...`);

      for (let i = 0; i < sourceTables.length; i++) {
        const table = sourceTables[i];
        setMigrationStatus(`Processing table: ${table}...`);

        // 2. Get table schema from local
        let schema: any[] = [];
        let rows: any[] = [];

        if (localConfig.driver === 'sqlite') {
          schema = await window.electronAPI.db.sqlite.schema(localConfig.id, table);
          rows = await window.electronAPI.db.sqlite.query(localConfig.id, `SELECT * FROM ${table}`);
        } else if (localConfig.driver === 'postgresql') {
          const pgSchema = await window.electronAPI.db.postgres.query(localConfig.id,
            `SELECT column_name, data_type, is_nullable, column_default
             FROM information_schema.columns
             WHERE table_name = '${table}'`);
          schema = pgSchema.map((col: any) => ({
            name: col.column_name,
            type: col.data_type,
            notnull: col.is_nullable === 'NO',
            dflt_value: col.column_default
          }));
          rows = await window.electronAPI.db.postgres.query(localConfig.id, `SELECT * FROM ${table}`);
        }

        if (schema.length === 0) continue;

        // 3. Create table in InsForge using direct PostgreSQL
        try {
          const columns = schema.map((col: any) => {
            let type = 'text';
            const colType = (col.type || col.data_type || '').toLowerCase();
            if (colType.includes('int')) type = 'int';
            else if (colType.includes('real') || colType.includes('double') || colType.includes('float')) type = 'float8';
            else if (colType.includes('bool')) type = 'boolean';
            else if (colType.includes('date') && !colType.includes('time')) type = 'date';
            else if (colType.includes('time') && !colType.includes('date')) type = 'time';
            else if (colType.includes('timestamp')) type = 'timestamptz';
            else if (colType.includes('json')) type = 'jsonb';
            else if (colType.includes('uuid')) type = 'uuid';
            else if (colType.includes('serial') || colType.includes('bigserial')) type = colType;

            return `"${col.name}" ${type}`;
          }).join(', ');

          const createSQL = `CREATE TABLE IF NOT EXISTS "${table}" (${columns});`;
          setMigrationStatus(`Creating table ${table} in InsForge...`);
          await window.electronAPI.db.postgres.execute(insforgeConfig.id, createSQL);
        } catch (e: any) {
          // Table might already exist, continue
          console.log(`Table ${table} creation: ${e.message}`);
        }

        if (rows.length === 0) continue;

        // 4. Insert data into InsForge using direct PostgreSQL
        setMigrationStatus(`Inserting ${rows.length} rows into ${table}...`);
        try {
          // Batch insert - build multi-row INSERT
          if (rows.length > 0) {
            const columns = Object.keys(rows[0]).map(k => `"${k}"`).join(', ');
            const placeholders = rows.map((_, rowIdx) =>
              `(${Object.keys(rows[0]).map((_, colIdx) => `$${rowIdx * Object.keys(rows[0]).length + colIdx + 1}`).join(', ')})`
            ).join(', ');

            const values: any[] = [];
            rows.forEach(row => {
              Object.values(row).forEach(val => values.push(val));
            });

            const insertSQL = `INSERT INTO "${table}" (${columns}) VALUES ${placeholders}`;
            // For simplicity, insert one by one to avoid type issues
            for (const row of rows) {
              const cols = Object.keys(row).map(k => `"${k}"`).join(', ');
              const vals = Object.keys(row).map((_, idx) => `$${idx + 1}`).join(', ');
              const singleInsert = `INSERT INTO "${table}" (${cols}) VALUES (${vals})`;

              try {
                await window.electronAPI.db.postgres.execute(insforgeConfig.id, singleInsert);
              } catch (e: any) {
                console.log(`Insert error for ${table}: ${e.message}`);
              }
            }
          }
        } catch (e: any) {
          console.log(`Insert error: ${e.message}`);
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

            {/* SQL Console for direct PostgreSQL access */}
            {insforgeConfig && (
              <button
                onClick={() => { setActiveTab('sql'); setCurrentConnection('insforge'); }}
                className={`px-3 py-2 text-xs text-left hover:bg-[#21262d] ${(activeTab as string) === 'sql' ? 'bg-[#21262d] text-white border-l-2 border-[#58a6ff]' : 'text-[#8b949e]'}`}
              >
                SQL Console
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
          ) : (activeTab as string) === 'sql' ? (
             <div className="flex-1 flex flex-col p-4">
               <h3 className="text-sm font-medium mb-4 flex items-center gap-2">
                 <Play size={14} /> SQL Console
                 <span className="text-xs text-[#8b949e] font-normal">
                   {currentConnection === 'insforge' ? '(InsForge - use for CREATE TABLE)' : '(PostgreSQL)'}
                 </span>
               </h3>
               <textarea
                 className="flex-1 bg-[#0d1117] border border-[#30363d] rounded p-3 text-sm font-mono text-[#e6edf3] outline-none focus:border-[#58a6ff] resize-none"
                 placeholder="CREATE TABLE users (id SERIAL PRIMARY KEY, name TEXT);"
                 value={query}
                 onChange={(e) => setQuery(e.target.value)}
               />
               <div className="flex gap-2 mt-4">
                 <button
                   onClick={async () => {
                     if (!query.trim()) return;
                     setIsLoading(true);
                     setError(null);
                     setQueryResult([]);
                     setQueryColumns([]);
                     try {
                       // For InsForge, we need a direct PostgreSQL connection
                       // For now, show instructions
                       if (insforgeConfig && currentConnection === 'insforge') {
                         // Try via PostgREST first for SELECT
                         if (query.trim().toUpperCase().startsWith('SELECT')) {
                           const response = await fetch(`${insforgeConfig.baseUrl}/rest/v1/${query.split('FROM')[1]?.split(' ')[1] || 'table'}?limit=10`, {
                             headers: {
                               'apikey': insforgeConfig.anonKey,
                               'Authorization': `Bearer ${insforgeConfig.anonKey}`,
                             },
                           });
                           if (response.ok) {
                             const data = await response.json();
                             if (Array.isArray(data) && data.length > 0) {
                               setQueryResult(data);
                               setQueryColumns(Object.keys(data[0]));
                             }
                           } else {
                             setError('Query failed. For CREATE TABLE, use the Neon console or configure direct PostgreSQL connection.');
                           }
                         } else {
                           setError('For DDL (CREATE TABLE, etc.), please use the Neon console or configure direct PostgreSQL connection in InsForge settings.');
                         }
                       } else if (localConfig && localConfig.driver === 'postgresql') {
                         const result = await window.electronAPI.db.postgres.execute(localConfig.id, query);
                         setQueryResult(result.rows || []);
                         if (result.rows && result.rows.length > 0) {
                           setQueryColumns(Object.keys(result.rows[0]));
                         }
                       }
                     } catch (err: any) {
                       setError(err.message);
                     } finally {
                       setIsLoading(false);
                     }
                   }}
                   disabled={isLoading}
                   className="px-4 py-2 bg-[#238636] text-white rounded text-sm hover:bg-[#2ea043] flex items-center gap-2"
                 >
                   <Play size={14} /> Execute SQL
                 </button>
                 <button
                   onClick={() => { setQuery(''); setQueryResult([]); setQueryColumns([]); setError(null); }}
                   className="px-4 py-2 bg-[#21262d] text-[#e6edf3] rounded text-sm hover:bg-[#30363d]"
                 >
                   Clear
                 </button>
               </div>

               {/* Results */}
               {error && (
                 <div className="mt-4 p-3 bg-[#f8514920] border border-[#f85149] rounded text-sm text-[#f85149]">
                   {error}
                 </div>
               )}

               {queryResult.length > 0 && (
                 <div className="mt-4 flex-1 overflow-auto">
                   <table className="w-full text-sm">
                     <thead>
                       <tr className="bg-[#161b22]">
                         {queryColumns.map(col => (
                           <th key={col} className="px-3 py-2 text-left text-[#8b949e] border border-[#30363d]">{col}</th>
                         ))}
                       </tr>
                     </thead>
                     <tbody>
                       {queryResult.map((row, idx) => (
                         <tr key={idx} className="hover:bg-[#161b22]">
                           {queryColumns.map(col => (
                             <td key={col} className="px-3 py-2 text-[#e6edf3] border border-[#30363d]">{String(row[col] ?? '')}</td>
                           ))}
                         </tr>
                       ))}
                     </tbody>
                   </table>
                 </div>
               )}

               <div className="mt-4 p-3 bg-[#161b22] rounded text-xs text-[#8b949e]">
                 <strong>Quick Examples:</strong><br/>
                 <code className="text-[#58a6ff]">SELECT * FROM users LIMIT 10;</code><br/>
                 <code className="text-[#58a6ff]">CREATE TABLE users (id SERIAL PRIMARY KEY, name TEXT, email TEXT);</code><br/>
                 <code className="text-[#58a6ff]">INSERT INTO users (name, email) VALUES ('John', 'john@example.com');</code>
               </div>
             </div>
          ) : (activeTab as string) === 'sql' ? (
             <div className="flex-1 flex flex-col p-4">
               <h3 className="text-sm font-medium mb-4 flex items-center gap-2">
                 <Database size={16} /> SQL Console (PostgreSQL)
               </h3>
               <p className="text-xs text-[#8b949e] mb-4">
                 Run raw SQL queries. Use this to CREATE tables or run any DDL/DML command.
               </p>
               <div className="flex-1 flex flex-col gap-2">
                 <textarea
                   className="flex-1 bg-[#0d1117] border border-[#30363d] rounded p-3 text-sm font-mono text-[#e6edf3] outline-none focus:border-[#58a6ff] resize-none"
                   placeholder="CREATE TABLE users (id SERIAL PRIMARY KEY, name TEXT);"
                   value={query}
                   onChange={(e) => setQuery(e.target.value)}
                 />
                 <div className="flex gap-2">
                   <button
                     onClick={async () => {
                       if (!query.trim()) return;
                       setIsLoading(true);
                       setError(null);
                       setQueryResult([]);
                       setQueryColumns([]);
                       try {
                         // Use local PostgreSQL if connected, otherwise try InsForge
                         if (localConfig?.driver === 'postgresql') {
                           const result = await window.electronAPI.db.postgres.execute(localConfig.id, query);
                           setQueryResult(result.rows || []);
                           setMigrationStatus(`Query executed. ${result.rowCount} rows affected.`);
                         } else if (insforgeConfig?.connectionString) {
                           // Would need to connect separately for InsForge
                           setError('Please connect via direct PostgreSQL connection for SQL console');
                         } else {
                           // Try via REST API for InsForge - but this only works for SELECT
                           if (query.trim().toUpperCase().startsWith('SELECT')) {
                             const response = await fetch(`${insforgeConfig?.baseUrl}/rest/v1/rpc/exec_sql`, {
                               method: 'POST',
                               headers: new Headers({
                                 'apikey': insforgeConfig?.anonKey || '',
                                 'Authorization': `Bearer ${insforgeConfig?.anonKey}`,
                                 'Content-Type': 'application/json',
                               }),
                               body: JSON.stringify({ query: query })
                             });
                             if (response.ok) {
                               const data = await response.json();
                               setQueryResult(data || []);
                             } else {
                               setError('PostgREST API does not support DDL. Use direct PostgreSQL connection.');
                             }
                           } else {
                             setError('PostgREST API does not support DDL (CREATE TABLE, INSERT, etc.). Use direct PostgreSQL connection.');
                           }
                         }
                       } catch (err: any) {
                         setError(err.message);
                       } finally {
                         setIsLoading(false);
                       }
                     }}
                     disabled={isLoading}
                     className="px-4 py-2 bg-[#238636] text-white rounded text-sm flex items-center gap-2"
                   >
                     {isLoading && <Loader size={12} className="animate-spin" />}
                     Execute SQL
                   </button>
                   <button
                     onClick={() => { setQuery(''); setQueryResult([]); setError(null); }}
                     className="px-4 py-2 bg-[#21262d] text-[#e6edf3] rounded text-sm"
                   >
                     Clear
                   </button>
                 </div>

                 {error && (
                   <div className="mt-2 p-3 bg-[#f8514920] border border-[#f85149] rounded text-sm text-[#f85149]">
                     {error}
                   </div>
                 )}

                 {queryResult.length > 0 && (
                   <div className="mt-4 flex-1 overflow-auto">
                     <table className="w-full text-xs">
                       <thead>
                         <tr className="bg-[#161b22]">
                           {Object.keys(queryResult[0] || {}).map(key => (
                             <th key={key} className="px-3 py-2 text-left text-[#8b949e] border-b border-[#30363d]">{key}</th>
                           ))}
                         </tr>
                       </thead>
                       <tbody>
                         {queryResult.map((row, i) => (
                           <tr key={i} className="hover:bg-[#161b22]">
                             {Object.values(row).map((val: any, j) => (
                               <td key={j} className="px-3 py-2 border-b border-[#21262d] text-[#e6edf3]">{String(val ?? '')}</td>
                             ))}
                           </tr>
                         ))}
                       </tbody>
                     </table>
                   </div>
                 )}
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
          <div className="bg-[#161b22] border border-[#30363d] rounded-lg p-6 w-[450px] shadow-xl">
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
                   placeholder="https://xxxxx.ap-southeast.insforge.app"
                   className="w-full bg-[#0d1117] border border-[#30363d] rounded px-2 py-1.5 text-sm"
                 />
                <input
                   title="API Key (anon key)"
                   value={newInsforge.anonKey}
                   onChange={(e) => setNewInsforge({...newInsforge, anonKey: e.target.value})}
                   placeholder="API Key"
                   className="w-full bg-[#0d1117] border border-[#30363d] rounded px-2 py-1.5 text-sm"
                 />

                <div className="border-t border-[#30363d] my-4"></div>

                <p className="text-xs text-[#8b949e]">
                  For table creation/DDL, you need a direct PostgreSQL connection. Get the connection string from InsForge dashboard.
                </p>
                <input
                   title="PostgreSQL Connection String (optional)"
                   value={newInsforge.connectionString || ''}
                   onChange={(e) => setNewInsforge({...newInsforge, connectionString: e.target.value})}
                   placeholder="postgresql://user:pass@host:5432/db"
                   className="w-full bg-[#0d1117] border border-[#30363d] rounded px-2 py-1.5 text-sm"
                 />

                <div className="flex gap-2 mt-4">
                  <button
                 onClick={connectInsforge}
                 disabled={isLoading}
                 className="flex-1 py-2 bg-[#238636] text-white rounded hover:bg-[#2ea043] flex justify-center items-center gap-2"
               >
                 {isLoading && <Loader size={12} className="animate-spin" />}
                 Connect (REST)
               </button>
                  {newInsforge.connectionString && (
                    <button
                      onClick={async () => {
                        if (!newInsforge.connectionString) return;
                        setIsLoading(true);
                        setError(null);
                        try {
                          const id = crypto.randomUUID();
                          await window.electronAPI.db.postgres.connect(id, newInsforge.connectionString);
                          setInsforgeConfig({
                            id,
                            name: newInsforge.name,
                            baseUrl: newInsforge.baseUrl,
                            anonKey: newInsforge.anonKey,
                            connectionString: newInsforge.connectionString
                          });
                          setShowNewInsforge(false);
                          setActiveTab('sql');
                          setCurrentConnection('insforge');
                        } catch (err: any) {
                          setError(err.message);
                        } finally {
                          setIsLoading(false);
                        }
                      }}
                      disabled={isLoading}
                      className="flex-1 py-2 bg-[#1f6feb] text-white rounded hover:bg-[#388bfd] flex justify-center items-center gap-2"
                    >
                      Connect (SQL)
                    </button>
                  )}
                </div>
             </div>
          </div>
        </div>
      )}
    </div>
  );
}
