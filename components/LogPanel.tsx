import React, { useEffect, useRef, useState, useMemo } from 'react';
import { Terminal, Search, Pause, Play, Filter, X, ShieldCheck, Sparkles } from 'lucide-react';
import { LogEntry } from '../types';
import { formatTime } from '../services/mockService';
import { useAICopilot, useCopilotControl } from '../lib/ai-copilot';
import { Type } from "@google/genai";

interface LogPanelProps {
  logs: LogEntry[];
  selectedGroupId: number | null;
}

const LogPanel: React.FC<LogPanelProps> = ({ logs, selectedGroupId }) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [filter, setFilter] = useState('');
  const [activeLevels, setActiveLevels] = useState<string[]>(['INFO', 'SUCCESS', 'WARNING', 'ERROR']);
  const [autoScroll, setAutoScroll] = useState(true);
  
  // Ref to track if the scroll is initiated by the code (auto-scroll)
  const isProgrammaticScroll = useRef(false);

  // Access Copilot Controls
  const copilot = useCopilotControl();

  // --- AI Copilot Registration (Agentic RAG) ---
  useAICopilot(useMemo(() => ({
    name: 'LogSystem',
    description: 'System Log Viewer & Analyzer. Provides real-time access to application logs. Use this to diagnose errors, check task status history, or analyze performance.',
    getSnapshot: () => ({
        totalLogs: logs.length,
        errorCount: logs.filter(l => l.level === 'ERROR').length,
        warningCount: logs.filter(l => l.level === 'WARNING').length,
        lastLog: logs[logs.length - 1] ? `[${logs[logs.length - 1].level}] ${logs[logs.length - 1].message}` : "No logs",
        isAutoScroll: autoScroll
    }),
    actions: {
        read_logs: {
            handler: ({ limit = 20, level, keyword, groupId }) => {
                let result = [...logs];
                
                // Filter by Level
                if (level && level !== 'ALL') {
                    result = result.filter(l => l.level === level);
                }
                
                // Filter by Keyword
                if (keyword) {
                    const lowerKw = keyword.toLowerCase();
                    result = result.filter(l => l.message.toLowerCase().includes(lowerKw));
                }

                // Filter by Group ID
                if (groupId) {
                    result = result.filter(l => l.groupId === groupId);
                }

                // Slice specifically from the END to get recent context
                const sliced = result.slice(-limit);
                
                if (sliced.length === 0) return "No logs found matching criteria.";
                
                return JSON.stringify(sliced.map(l => ({
                    time: formatTime(l.timestamp),
                    level: l.level,
                    msg: l.message,
                    gid: l.groupId
                })));
            },
            schema: {
                description: "Retrieve/Search logs (RAG). Use this to find specific errors or events. Returns the most recent matches.",
                parameters: {
                    type: Type.OBJECT,
                    properties: {
                        limit: { type: Type.INTEGER, description: "Max number of logs to return (default 20)" },
                        level: { type: Type.STRING, enum: ['INFO', 'SUCCESS', 'WARNING', 'ERROR', 'ALL'], description: "Filter by log severity" },
                        keyword: { type: Type.STRING, description: "Search keyword in log message" },
                        groupId: { type: Type.INTEGER, description: "Filter by specific Task Group ID" }
                    }
                }
            }
        },
        get_log_stats: {
            handler: () => {
                const levels = logs.reduce((acc, log) => {
                    acc[log.level] = (acc[log.level] || 0) + 1;
                    return acc;
                }, {} as Record<string, number>);
                return JSON.stringify(levels);
            },
            schema: {
                description: "Get statistical summary of logs (counts by level).",
                parameters: { type: Type.OBJECT, properties: {} }
            }
        }
    }
  }), [logs, autoScroll]));

  // Filter logs based on search text, selected levels, and selected context
  const filteredLogs = useMemo(() => {
    return logs.filter(log => {
      // 1. Level Filter
      if (!activeLevels.includes(log.level)) return false;

      // 2. Text Filter
      if (filter) {
        const lowerFilter = filter.toLowerCase();
        const matchesText = log.message.toLowerCase().includes(lowerFilter) || 
                            log.level.toLowerCase().includes(lowerFilter);
        if (!matchesText) return false;
      }

      // 3. Group Context Filter
      if (selectedGroupId && log.groupId !== selectedGroupId) return false;

      return true;
    });
  }, [logs, filter, activeLevels, selectedGroupId]);

  // Debounced Auto-scroll Effect
  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout>;

    if (autoScroll && scrollRef.current) {
      timeoutId = setTimeout(() => {
        if (scrollRef.current) {
          isProgrammaticScroll.current = true;
          scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
          setTimeout(() => { isProgrammaticScroll.current = false; }, 100);
        }
      }, 50);
    }
    
    return () => {
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [filteredLogs, autoScroll]); 

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    if (isProgrammaticScroll.current) return;
    const target = e.target as HTMLDivElement;
    const isBottom = Math.abs(target.scrollHeight - target.scrollTop - target.clientHeight) < 50;
    if (isBottom !== autoScroll) {
      setAutoScroll(isBottom);
    }
  };

  const getLevelColor = (level: string) => {
    switch(level) {
      case 'SUCCESS': return 'text-emerald-600 dark:text-emerald-400';
      case 'WARNING': return 'text-amber-600 dark:text-amber-400';
      case 'ERROR': return 'text-red-600 dark:text-red-400';
      case 'INFO': return 'text-blue-600 dark:text-blue-400';
      default: return 'text-foreground';
    }
  };

  const getLevelBadgeColor = (level: string) => {
    switch(level) {
      case 'SUCCESS': return 'bg-emerald-500';
      case 'WARNING': return 'bg-amber-500';
      case 'ERROR': return 'bg-red-500';
      case 'INFO': return 'bg-blue-500';
      default: return 'bg-gray-500';
    }
  };

  const toggleLevel = (level: string) => {
    setActiveLevels(prev => 
      prev.includes(level) 
        ? prev.filter(l => l !== level)
        : [...prev, level]
    );
  };

  const handleSmartAnalysis = () => {
    const prompt = selectedGroupId 
        ? `分析任务组 #${selectedGroupId} 的最近日志，查找异常或错误模式，并给出排查建议。`
        : `请分析当前的系统日志，查找潜在的错误或异常模式，并给出排查建议。关注 ERROR 和 WARNING 级别的日志。`;
    copilot.ask(prompt);
  };

  return (
    <div className="flex flex-col h-full bg-background border-l border-border font-mono relative">
      {/* Header Toolbar */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-border bg-muted/20 shrink-0 h-10 overflow-hidden">
         <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground font-sans min-w-0 flex-1">
            <Terminal size={12} className="shrink-0" />
            <span className="truncate">{selectedGroupId ? `日志 #${selectedGroupId}` : "全局实时日志"}</span>
         </div>
         
         <div className="flex items-center gap-2 ml-2 shrink-0">
            {/* AI Analysis Button */}
            <button 
                onClick={handleSmartAnalysis}
                className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-[10px] text-indigo-700 hover:bg-indigo-100 hover:border-indigo-300 transition-colors shadow-sm group"
                title="AI 智能分析日志"
            >
               <Sparkles size={10} className="group-hover:text-indigo-600" />
               <span className="hidden sm:inline">智能分析</span>
            </button>

            <div className="h-3 w-px bg-border mx-1" />

            {/* Level Filters */}
            <div className="flex items-center bg-background rounded border border-input p-0.5 h-6 shrink-0">
               {['INFO', 'SUCCESS', 'WARNING', 'ERROR'].map(level => {
                 const isActive = activeLevels.includes(level);
                 return (
                   <button
                     key={level}
                     onClick={() => toggleLevel(level)}
                     className={`
                       w-5 h-full rounded-[2px] flex items-center justify-center transition-all mx-0.5
                       ${isActive ? 'bg-muted/50' : 'opacity-40 hover:opacity-70'}
                     `}
                     title={`Filter ${level}`}
                   >
                     <div className={`w-2 h-2 rounded-full ${getLevelBadgeColor(level)} ${!isActive ? 'saturate-0' : ''}`} />
                   </button>
                 );
               })}
            </div>

            {/* Search Input */}
            <div className="relative group shrink-0">
              <input 
                type="text" 
                placeholder="筛选日志..." 
                className="bg-background border border-input text-[10px] rounded-sm pl-6 pr-6 py-0.5 w-20 focus:w-32 transition-all h-6 focus:border-primary focus:ring-0 focus:outline-none text-foreground placeholder:text-muted-foreground font-sans"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              />
              <Search size={10} className="absolute left-1.5 top-1.5 text-muted-foreground group-focus-within:text-foreground transition-colors" />
              {filter && (
                <button 
                  onClick={() => setFilter('')}
                  className="absolute right-1 top-1 text-muted-foreground hover:text-foreground p-0.5"
                >
                  <X size={10} />
                </button>
              )}
            </div>

            {/* Auto Scroll Toggle */}
            <button 
              onClick={() => setAutoScroll(!autoScroll)}
              className={`p-1 rounded-sm border transition-all h-6 w-6 flex items-center justify-center shrink-0 ${autoScroll ? 'bg-primary/10 text-primary border-primary/20' : 'bg-transparent text-muted-foreground border-border hover:bg-muted'}`}
              title={autoScroll ? "暂停滚动" : "恢复滚动"}
            >
              {autoScroll ? <Pause size={10} /> : <Play size={10} />}
            </button>
         </div>
      </div>
      
      {/* Logs Container */}
      <div 
        ref={scrollRef}
        className="flex-1 overflow-y-auto p-2 text-[11px] leading-5 space-y-0.5 bg-background scroll-smooth"
        onScroll={handleScroll}
      >
        {filteredLogs.map((log) => (
          <div key={log.id} className="flex hover:bg-muted/50 rounded-sm px-1.5 -mx-1.5 transition-colors group">
            <span className="text-muted-foreground/50 mr-2 shrink-0 select-none w-[70px] text-right whitespace-nowrap">[{formatTime(log.timestamp)}]</span>
            <span className={`font-bold mr-2 shrink-0 w-14 ${getLevelColor(log.level)}`}>{log.level}</span>
            {log.groupId && <span className="text-muted-foreground/60 mr-2 shrink-0 select-none w-10">#{log.groupId}</span>}
            <span className="text-foreground/90 break-all flex-1">{log.message}</span>
          </div>
        ))}
        {filteredLogs.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-muted-foreground/30 space-y-2 font-sans">
            <Filter size={24} />
            <span className="text-xs">无匹配日志</span>
            {activeLevels.length === 0 && <span className="text-[10px] text-red-400">请选择至少一个日志级别</span>}
          </div>
        )}
      </div>
    </div>
  );
};

export default LogPanel;