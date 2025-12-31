import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { 
  Play, Pause, X, LayoutDashboard, Settings as SettingsIcon, Users, Activity, Terminal, Trash2
} from 'lucide-react';
import { GoogleGenAI, Type } from "@google/genai";

import { CONFIGS, NODES, INITIAL_GROUPS, MOCK_ACCOUNTS } from './constants';
import { TaskGroup, TaskStatus, LogEntry, GameConfigDetail, GameAccount } from './types';
import { generateLog } from './services/mockService';
import TaskTable from './components/TaskTable';
import LogPanel from './components/LogPanel';
import NodePanel from './components/NodePanel';
import ConfigManager from './components/ConfigManager';
import AccountManager from './components/AccountManager';
import { useSelection } from './components/TableCommon';

// Import AI Copilot
import { CopilotProvider, useAICopilot, AICopilotWidget } from './lib/ai-copilot';

// --- Header Component ---
const Header = ({ 
  stats, 
  onStartAll, 
  onStopAll, 
  autoRefresh, 
  setAutoRefresh,
  currentView,
  onViewChange
}: any) => {
  return (
    <header className="h-14 md:h-12 bg-background border-b border-border flex items-center justify-between px-3 md:px-4 shrink-0 z-20 sticky top-0 overflow-hidden">
      <div className="flex items-center gap-3 md:gap-6 min-w-0 flex-1">
        <h1 className="text-sm font-semibold tracking-tight text-foreground/90 shrink-0 hidden md:block">任务指挥中心</h1>
        <div className="md:hidden shrink-0 font-bold text-primary">CMD</div>
        
        {/* Navigation Tabs */}
        <nav className="flex items-center gap-1 overflow-x-auto no-scrollbar mask-linear-fade flex-1">
          <button 
            onClick={() => onViewChange('dashboard')}
            className={`flex items-center gap-1.5 px-2 md:px-3 py-1.5 text-xs font-medium rounded-md transition-all whitespace-nowrap ${
              currentView === 'dashboard' 
                ? 'bg-muted text-foreground' 
                : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
            }`}
          >
            <LayoutDashboard size={14} />
            <span className="hidden sm:inline">监控大盘</span>
            <span className="sm:hidden">监控</span>
          </button>
          <button 
            onClick={() => onViewChange('configs')}
            className={`flex items-center gap-1.5 px-2 md:px-3 py-1.5 text-xs font-medium rounded-md transition-all whitespace-nowrap ${
              currentView === 'configs' 
                ? 'bg-muted text-foreground' 
                : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
            }`}
          >
            <SettingsIcon size={14} />
            <span className="hidden sm:inline">策略配置</span>
            <span className="sm:hidden">策略</span>
          </button>
          <button 
             onClick={() => onViewChange('accounts')}
             className={`flex items-center gap-1.5 px-2 md:px-3 py-1.5 text-xs font-medium rounded-md transition-all whitespace-nowrap ${
                currentView === 'accounts' 
                  ? 'bg-muted text-foreground' 
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
              }`}
          >
            <Users size={14} />
            <span className="hidden sm:inline">账号管理</span>
            <span className="sm:hidden">账号</span>
          </button>
        </nav>
      </div>

      {/* Global Actions */}
      {currentView === 'dashboard' && (
        <div className="flex items-center gap-2 md:gap-4 shrink-0 ml-2">
          <div className="hidden lg:flex items-center gap-6 text-xs">
             <div className="flex items-center gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-emerald-500"></div>
                <span className="text-muted-foreground">运行中:</span>
                <span className="font-medium text-foreground">{stats.running}</span>
             </div>
          </div>
          <div className="hidden md:block h-4 w-px bg-border"></div>
          <div className="flex items-center gap-2">
            <button 
              onClick={() => setAutoRefresh(!autoRefresh)}
              className={`w-7 h-4 rounded-full relative transition-colors duration-200 ${autoRefresh ? 'bg-primary' : 'bg-input'}`}
              title="自动刷新开关"
            >
              <div className={`absolute top-0.5 left-0.5 w-3 h-3 rounded-full bg-white shadow-sm transition-transform duration-200 ${autoRefresh ? 'translate-x-3' : 'translate-x-0'}`} />
            </button>
          </div>
          <div className="flex gap-1.5 md:gap-2">
              <button onClick={onStopAll} className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-xs font-medium border border-input bg-background hover:bg-accent hover:text-accent-foreground h-7 px-2 md:px-3 text-red-600 border-red-100 hover:bg-red-50">
                <Pause size={12} className="md:mr-1" fill="currentColor" />
                <span className="hidden md:inline">全部停止</span>
              </button>
              <button onClick={onStartAll} className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-xs font-medium bg-primary text-primary-foreground hover:bg-primary/90 h-7 px-2 md:px-3">
                <Play size={12} className="md:mr-1" fill="currentColor" />
                <span className="hidden md:inline">一键启动</span>
              </button>
          </div>
        </div>
      )}
    </header>
  );
};

// Batch Action Bar
const BatchActionBar = ({ count, onStart, onStop, onDelete, onClear }: any) => {
  if (count === 0) return null;
  return (
    <div className="absolute bottom-6 left-1/2 transform -translate-x-1/2 bg-popover/95 backdrop-blur supports-[backdrop-filter]:bg-popover/80 text-popover-foreground px-3 py-2 md:px-4 md:py-2.5 rounded-full shadow-2xl border border-border/50 flex items-center gap-3 md:gap-6 z-40 animate-in slide-in-from-bottom-4 duration-300 min-w-[260px] md:min-w-[320px]">
      <div className="flex items-center gap-2 md:gap-3 pr-3 md:pr-5 border-r border-border/60 shrink-0">
        <div className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground shadow-sm">{count}</div>
        <span className="text-xs md:text-sm font-medium">已选</span>
      </div>
      <div className="flex items-center justify-center gap-1 md:gap-2 flex-1">
        <button onClick={() => onStart()} className="inline-flex items-center justify-center gap-1.5 rounded-full px-2 md:px-3 py-1.5 text-xs font-medium transition-colors hover:bg-emerald-50 text-emerald-600 hover:text-emerald-700"><Play fill="currentColor" size={12} /><span>启动</span></button>
        <button onClick={() => onStop()} className="inline-flex items-center justify-center gap-1.5 rounded-full px-2 md:px-3 py-1.5 text-xs font-medium transition-colors hover:bg-red-50 text-red-600 hover:text-red-700"><Pause fill="currentColor" size={12} /><span>停止</span></button>
        <button onClick={() => onDelete()} className="inline-flex items-center justify-center gap-1.5 rounded-full px-2 md:px-3 py-1.5 text-xs font-medium transition-colors hover:bg-zinc-100 text-zinc-600 hover:text-zinc-900"><Trash2 size={12} /><span>删除</span></button>
      </div>
      <button onClick={onClear} className="ml-1 rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground transition-all"><X size={16} /></button>
    </div>
  );
};

// Main Content Inner Component to use Hook
const DashboardContent: React.FC = () => {
  // State
  const [currentView, setCurrentView] = useState<'dashboard' | 'configs' | 'accounts'>('dashboard');
  const [groups, setGroups] = useState<TaskGroup[]>(INITIAL_GROUPS);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [nodes, setNodes] = useState(NODES);
  const [configs, setConfigs] = useState<GameConfigDetail[]>(CONFIGS);
  const [accounts, setAccounts] = useState<GameAccount[]>(MOCK_ACCOUNTS);

  const { selectedIds, setSelectedIds, handleSelect, clearSelection } = useSelection(groups);

  // --- AI Copilot Registration ---
  // This registers the state and actions of the "Dashboard" so the AI can control it.
  useAICopilot(useMemo(() => ({
    name: 'TaskDashboard',
    description: 'The main dashboard for managing game bot tasks. Can list, start, stop, delete, and filter tasks.',
    getSnapshot: () => ({
        activeTaskCount: groups.filter(g => g.status === TaskStatus.RUNNING).length,
        totalTasks: groups.length,
        nodesStatus: nodes.map(n => ({ id: n.id, name: n.name, status: n.status })),
        selectedTaskIds: selectedIds,
        currentView: currentView
    }),
    actions: {
        switchView: {
            handler: ({ view }) => {
                if (['dashboard', 'configs', 'accounts'].includes(view)) {
                    setCurrentView(view);
                    return `Switched view to ${view}`;
                }
                return `Invalid view: ${view}`;
            },
            schema: {
                description: "Switch the main view of the application.",
                parameters: {
                    type: Type.OBJECT,
                    properties: {
                        view: { type: Type.STRING, enum: ['dashboard', 'configs', 'accounts'] }
                    },
                    required: ['view']
                }
            }
        },
        filterAndSelectTasks: {
            handler: ({ status, minProgress, nodeId, nameKeyword }) => {
                const matched = groups.filter(g => {
                    let match = true;
                    if (status !== undefined && status !== null && g.status !== status) match = false;
                    if (minProgress !== undefined && g.progress < minProgress) match = false;
                    if (nodeId !== undefined && g.nodeId !== nodeId) match = false;
                    if (nameKeyword && !g.name.includes(nameKeyword)) match = false;
                    return match;
                });
                const ids = matched.map(g => g.id);
                setSelectedIds(ids);
                return `Selected ${ids.length} tasks matching criteria.`;
            },
            schema: {
                description: "Select tasks based on filters. Status: 0=Stopped, 1=Running, 2=Pending.",
                parameters: {
                    type: Type.OBJECT,
                    properties: {
                        status: { type: Type.INTEGER, description: "0=Stopped, 1=Running, 2=Pending" },
                        minProgress: { type: Type.INTEGER },
                        nodeId: { type: Type.INTEGER },
                        nameKeyword: { type: Type.STRING }
                    }
                }
            }
        },
        startTasks: {
            handler: ({ ids }) => {
                const targets = ids && ids.length > 0 ? ids : selectedIds;
                if (targets.length === 0) return "No tasks selected to start.";
                setGroups(prev => prev.map(g => targets.includes(g.id) ? { ...g, status: TaskStatus.RUNNING } : g));
                return `Started ${targets.length} tasks.`;
            },
            schema: {
                description: "Start tasks. If ids provided, starts specific tasks, otherwise starts currently selected.",
                parameters: {
                    type: Type.OBJECT,
                    properties: {
                        ids: { type: Type.ARRAY, items: { type: Type.INTEGER }, description: "Optional list of Task IDs" }
                    }
                }
            }
        },
        stopTasks: {
            handler: ({ ids }) => {
                const targets = ids && ids.length > 0 ? ids : selectedIds;
                if (targets.length === 0) return "No tasks selected to stop.";
                setGroups(prev => prev.map(g => targets.includes(g.id) ? { ...g, status: TaskStatus.STOPPED } : g));
                return `Stopped ${targets.length} tasks.`;
            },
            schema: {
                description: "Stop tasks. If ids provided, stops specific tasks, otherwise stops currently selected.",
                parameters: {
                    type: Type.OBJECT,
                    properties: {
                        ids: { type: Type.ARRAY, items: { type: Type.INTEGER } }
                    }
                }
            }
        },
        deleteTasks: {
            handler: ({ ids }) => {
                 const targets = ids && ids.length > 0 ? ids : selectedIds;
                 if (targets.length === 0) return "No tasks selected to delete.";
                 setGroups(prev => prev.filter(g => !targets.includes(g.id)));
                 setSelectedIds(prev => prev.filter(id => !targets.includes(id)));
                 return `Deleted ${targets.length} tasks.`;
            },
            schema: {
                 description: "Delete tasks permanently.",
                 parameters: {
                    type: Type.OBJECT,
                    properties: { ids: { type: Type.ARRAY, items: { type: Type.INTEGER } } }
                 }
            }
        }
    }
  }), [groups, selectedIds, currentView, nodes])); // Dependencies for snapshot and action closures

  // ... (Rest of component logic remains mostly same, just updating props passing)
  // Mobile & Layout State
  const [isMobile, setIsMobile] = useState(false);
  const [mobileTab, setMobileTab] = useState<'tasks' | 'nodes' | 'logs'>('tasks');
  const [sidebarWidth, setSidebarWidth] = useState(320);
  const [nodePanelHeight, setNodePanelHeight] = useState(280);
  const isResizing = useRef(false);
  const isVerticalResizing = useRef(false);

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Handlers (Wrapped for UI)
  const handleSelectAll = (selected: boolean) => setSelectedIds(selected ? groups.map(g => g.id) : []);
  const handleTaskAction = (groupId: number, action: 'start' | 'stop') => {
    setGroups(prev => prev.map(g => g.id !== groupId ? g : { ...g, status: action === 'start' ? TaskStatus.RUNNING : TaskStatus.STOPPED, message: action === 'start' ? '正在初始化...' : '已停止' }));
    setLogs(prev => [...prev, { id: Math.random().toString(), timestamp: new Date().toISOString(), level: 'INFO', message: `任务 #${groupId} ${action === 'start' ? '已启动' : '已停止'}`, groupId }]);
  };
  const handleDeleteTask = (id: number) => {
    setGroups(prev => prev.filter(g => g.id !== id));
    setSelectedIds(prev => prev.filter(sid => sid !== id));
  };
  const handleBatchStart = (ids?: number[]) => {
    const targets = ids || selectedIds;
    if (targets.length === 0) return;
    setGroups(prev => prev.map(g => targets.includes(g.id) ? { ...g, status: TaskStatus.RUNNING, message: '批量启动中...' } : g));
    if(!ids) clearSelection();
  };
  const handleBatchStop = (ids?: number[]) => {
    const targets = ids || selectedIds;
    if (targets.length === 0) return;
    setGroups(prev => prev.map(g => targets.includes(g.id) ? { ...g, status: TaskStatus.STOPPED, message: '批量停止' } : g));
    if(!ids) clearSelection();
  };
  const handleBatchDeleteTasks = (ids?: number[]) => {
    const targets = ids || selectedIds;
    if (targets.length === 0) return;
    setGroups(prev => prev.filter(g => !targets.includes(g.id)));
    if (!ids) clearSelection(); else setSelectedIds(prev => prev.filter(id => !targets.includes(id)));
  };
  const handleSort = (field: string, direction: 'asc' | 'desc') => {
    setGroups(prev => [...prev].sort((a, b) => {
      // @ts-ignore
      if (a[field] < b[field]) return direction === 'asc' ? -1 : 1;
      // @ts-ignore
      if (a[field] > b[field]) return direction === 'asc' ? 1 : -1;
      return 0;
    }));
  };

  // Simulation Effects
  const groupsRef = useRef(groups);
  useEffect(() => { groupsRef.current = groups; }, [groups]);
  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => {
      setGroups(prev => prev.map(g => {
        if (g.status !== TaskStatus.RUNNING) return g;
        const change = Math.random() > 0.7 ? 1 : 0;
        const newProgress = Math.min(100, g.progress + change);
        return { ...g, progress: newProgress, status: newProgress === 100 ? TaskStatus.STOPPED : TaskStatus.RUNNING, message: newProgress === 100 ? '任务完成' : '搜索市场中...' };
      }));
      // Logs simulation
      if (Math.random() > 0.6) {
        const running = groupsRef.current.filter(g => g.status === TaskStatus.RUNNING);
        if (running.length > 0) setLogs(prev => [...prev.slice(-199), generateLog(running[Math.floor(Math.random() * running.length)].id)]);
      }
      // Node simulation
      if (Math.random() > 0.9) {
        setNodes(prev => prev.map(n => ({ ...n, load: Math.max(0, Math.min(100, n.load + Math.floor(Math.random() * 10) - 5)), memory: Math.max(0, Math.min(100, n.memory + Math.floor(Math.random() * 10) - 5)) })));
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [autoRefresh]);

  // Layout Resizing Handlers
  const startResizing = useCallback((e: React.MouseEvent) => {
    isResizing.current = true;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    const startX = e.clientX; const startW = sidebarWidth;
    const onMove = (me: MouseEvent) => { if (isResizing.current) setSidebarWidth(Math.max(160, Math.min(800, startW + (startX - me.clientX)))); };
    const onUp = () => { isResizing.current = false; document.body.style.cursor = ''; document.body.style.userSelect = ''; document.removeEventListener('mousemove', onMove); document.removeEventListener('mouseup', onUp); };
    document.addEventListener('mousemove', onMove); document.addEventListener('mouseup', onUp);
  }, [sidebarWidth]);

  const startVerticalResize = useCallback((e: React.MouseEvent) => {
    isVerticalResizing.current = true;
    document.body.style.cursor = 'row-resize';
    document.body.style.userSelect = 'none';
    const startY = e.clientY; const startH = nodePanelHeight;
    const onMove = (me: MouseEvent) => { if (isVerticalResizing.current) setNodePanelHeight(Math.max(150, Math.min(window.innerHeight - 200, startH + (me.clientY - startY)))); };
    const onUp = () => { isVerticalResizing.current = false; document.body.style.cursor = ''; document.body.style.userSelect = ''; document.removeEventListener('mousemove', onMove); document.removeEventListener('mouseup', onUp); };
    document.addEventListener('mousemove', onMove); document.addEventListener('mouseup', onUp);
  }, [nodePanelHeight]);

  const activeCount = groups.filter(g => g.status === TaskStatus.RUNNING).length;

  return (
    <div className="flex flex-col supports-[height:100dvh]:h-[100dvh] h-screen bg-background text-foreground overflow-hidden">
        <Header 
            stats={{ running: activeCount }}
            onStartAll={() => setGroups(prev => prev.map(g => ({ ...g, status: TaskStatus.RUNNING })))}
            onStopAll={() => setGroups(prev => prev.map(g => ({ ...g, status: TaskStatus.STOPPED })))}
            autoRefresh={autoRefresh} setAutoRefresh={setAutoRefresh}
            currentView={currentView} onViewChange={setCurrentView}
        />
        
        <main className="flex-1 overflow-hidden relative flex flex-col md:flex-row">
            {currentView === 'dashboard' && (
                <>
                    <div className="md:hidden grid grid-cols-3 border-b border-border bg-background shrink-0">
                      <button className={`py-2.5 text-xs font-medium flex items-center justify-center gap-2 ${mobileTab === 'tasks' ? 'text-primary border-b-2 border-primary bg-primary/5' : 'text-muted-foreground'}`} onClick={() => setMobileTab('tasks')}><Activity size={14} />任务列表</button>
                      <button className={`py-2.5 text-xs font-medium flex items-center justify-center gap-2 ${mobileTab === 'nodes' ? 'text-primary border-b-2 border-primary bg-primary/5' : 'text-muted-foreground'}`} onClick={() => setMobileTab('nodes')}><Activity size={14} />节点监控</button>
                      <button className={`py-2.5 text-xs font-medium flex items-center justify-center gap-2 ${mobileTab === 'logs' ? 'text-primary border-b-2 border-primary bg-primary/5' : 'text-muted-foreground'}`} onClick={() => setMobileTab('logs')}><Terminal size={14} />实时日志</button>
                    </div>

                    <div className={`flex-1 flex flex-col min-w-0 h-full ${isMobile && mobileTab !== 'tasks' ? 'hidden' : 'flex'}`}>
                         <TaskTable 
                            groups={groups} configs={configs} nodes={nodes}
                            selectedIds={selectedIds} setSelectedIds={setSelectedIds}
                            onSelect={handleSelect} onSelectAll={handleSelectAll}
                            onConfigChange={(gid, cid) => setGroups(prev => prev.map(g => g.id === gid ? { ...g, configId: cid } : g))}
                            onNodeChange={(gid, nid) => setGroups(prev => prev.map(g => g.id === gid ? { ...g, nodeId: nid } : g))}
                            onBatchConfigChange={(cid) => setGroups(prev => prev.map(g => selectedIds.includes(g.id) ? { ...g, configId: cid } : g))}
                            onBatchNodeChange={(nid) => setGroups(prev => prev.map(g => selectedIds.includes(g.id) ? { ...g, nodeId: nid } : g))}
                            onAction={handleTaskAction} onDelete={handleDeleteTask} onSort={handleSort}
                            onBatchStart={handleBatchStart} onBatchStop={handleBatchStop} onBatchDelete={handleBatchDeleteTasks}
                         />
                    </div>
                    
                    <div className="hidden md:flex w-1 cursor-col-resize hover:bg-primary/50 transition-colors bg-border z-10 items-center justify-center group" onMouseDown={startResizing}><div className="h-8 w-1 bg-muted-foreground/20 rounded-full group-hover:bg-primary/80" /></div>

                    <div className={`flex-col bg-background border-l border-border shrink-0 ${!isMobile ? 'flex' : (mobileTab === 'nodes' || mobileTab === 'logs' ? 'flex w-full flex-1 overflow-hidden' : 'hidden')}`} style={!isMobile ? { width: sidebarWidth } : {}}>
                        <div className={`overflow-hidden ${!isMobile ? 'flex-shrink-0' : 'flex-1 min-h-0'} ${isMobile && mobileTab !== 'nodes' ? 'hidden' : 'flex flex-col'}`} style={!isMobile ? { height: nodePanelHeight } : {}}>
                            <div className="w-full h-full"><NodePanel nodes={nodes} onPing={(id) => alert(`Pinging Node ${id}...`)} compact={!isMobile && sidebarWidth < 260} /></div>
                        </div>
                        {!isMobile && (<div className="h-1 cursor-row-resize hover:bg-primary/50 transition-colors bg-border z-10 flex items-center justify-center group shrink-0" onMouseDown={startVerticalResize}><div className="w-8 h-1 bg-muted-foreground/20 rounded-full group-hover:bg-primary/80" /></div>)}
                        <div className={`min-h-0 border-t border-border md:border-t-0 ${!isMobile ? 'flex-1' : 'flex-1 min-h-0'} ${isMobile && mobileTab !== 'logs' ? 'hidden' : 'flex'}`}>
                             <div className="w-full h-full"><LogPanel logs={logs} selectedGroupId={selectedIds.length === 1 ? selectedIds[0] : null} /></div>
                        </div>
                    </div>
                    
                    <BatchActionBar count={selectedIds.length} onStart={() => handleBatchStart()} onStop={() => handleBatchStop()} onDelete={() => handleBatchDeleteTasks()} onClear={clearSelection} />
                </>
            )}

            {currentView === 'configs' && <div className="w-full h-full"><ConfigManager configs={configs} onUpdate={setConfigs} /></div>}
            {currentView === 'accounts' && <div className="w-full h-full"><AccountManager accounts={accounts} onUpdate={setAccounts} /></div>}
        </main>
    </div>
  );
};

// Top-level Provider wrapper
const App: React.FC = () => {
    return (
        <CopilotProvider>
            <DashboardContent />
            {/* The global AI driver interface */}
            <AICopilotWidget />
        </CopilotProvider>
    )
}

export default App;