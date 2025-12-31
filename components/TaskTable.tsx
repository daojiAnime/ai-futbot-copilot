import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { 
  Play, Pause, Settings, ChevronDown, 
  Check, Filter, Search, ArrowUpDown, ArrowUp, ArrowDown,
  Trash2, X
} from 'lucide-react';
import { TaskGroup, TaskStatus, GameConfig, GameNode } from '../types';
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "./ui/pagination";
import { TableCheckbox, useDragSelection } from './TableCommon';

// --- Types & Interfaces ---
interface TaskTableProps {
  groups: TaskGroup[];
  configs: GameConfig[];
  nodes: GameNode[];
  selectedIds: number[];
  onSelect: (id: number, method: 'toggle' | 'single' | 'range') => void;
  onSelectAll: (selected: boolean) => void;
  setSelectedIds: React.Dispatch<React.SetStateAction<number[]>>;
  onConfigChange: (groupId: number, configId: number) => void;
  onNodeChange: (groupId: number, nodeId: number) => void;
  onBatchConfigChange?: (configId: number) => void;
  onBatchNodeChange?: (nodeId: number) => void;
  onBatchSelect?: (ids: number[]) => void;
  onAction: (groupId: number, action: 'start' | 'stop') => void;
  onDelete: (groupId: number) => void;
  onSort?: (field: string, direction: 'asc' | 'desc') => void;
  // Enhanced Batch Actions for AI
  onBatchStart?: (ids: number[]) => void;
  onBatchStop?: (ids: number[]) => void;
  onBatchDelete?: (ids: number[]) => void;
}

// --- Helper Components ---

const MinimalStatus: React.FC<{ status: TaskStatus }> = ({ status }) => {
  const styles = {
    [TaskStatus.RUNNING]: { color: 'bg-emerald-500', label: '运行中' },
    [TaskStatus.PENDING]: { color: 'bg-amber-400', label: '等待中' },
    [TaskStatus.STOPPED]: { color: 'bg-zinc-300', label: '已停止' },
  };
  const current = styles[status];

  return (
    <div className="flex items-center gap-2">
      <span className={`h-2 w-2 rounded-full ${current.color} ring-1 ring-white dark:ring-zinc-950`} />
      <span className="text-sm text-foreground/80">{current.label}</span>
    </div>
  );
};

const MinimalProgressBar: React.FC<{ percent: number; status: TaskStatus }> = ({ percent, status }) => {
  const isRunning = status === TaskStatus.RUNNING;
  
  return (
    <div className="w-full h-1 bg-muted rounded-full overflow-hidden">
      <div 
        className={`h-full rounded-full transition-all duration-500 ease-out ${
          isRunning ? 'bg-primary' : 'bg-muted-foreground/30'
        }`}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
};

interface DropdownOption {
  value: number;
  label: string;
  subLabel?: string;
}

const ShadcnSelect: React.FC<{
  value: number;
  options: DropdownOption[];
  onChange: (val: number) => void;
  width?: string;
  placeholder?: string;
  minWidth?: number;
}> = ({ value, options, onChange, width = "w-32", placeholder, minWidth }) => {
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [position, setPosition] = useState<{ top?: number; bottom?: number; left: number; width: number }>({ left: 0, width: 0 });
  
  const selectedOption = options.find(o => o.value === value);

  useEffect(() => {
    const handleScroll = () => { if (isOpen) setIsOpen(false); };
    window.addEventListener('scroll', handleScroll, true);
    window.addEventListener('resize', handleScroll);
    return () => {
      window.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('resize', handleScroll);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleClick = () => setIsOpen(false);
    const timer = setTimeout(() => window.addEventListener('click', handleClick), 0);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('click', handleClick);
    };
  }, [isOpen]);

  const toggleOpen = (e: React.MouseEvent) => {
    e.stopPropagation();
    
    if (isOpen) {
      setIsOpen(false);
      return;
    }
    
    if (triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      const viewportHeight = window.innerHeight;
      const spaceBelow = viewportHeight - rect.bottom;
      const estimatedHeight = Math.min(options.length * 36 + 10, 300);
      const showAbove = spaceBelow < estimatedHeight + 10 && rect.top > estimatedHeight;

      setPosition({
        top: showAbove ? undefined : rect.bottom + 4,
        bottom: showAbove ? viewportHeight - rect.top + 4 : undefined,
        left: rect.left,
        width: rect.width
      });
      setIsOpen(true);
    }
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={toggleOpen}
        onPointerDown={(e) => e.stopPropagation()} 
        className={`flex items-center justify-between gap-2 px-3 py-1.5 h-8 text-xs font-medium text-foreground bg-transparent hover:bg-muted rounded-md transition-colors text-left group focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring ${width}`}
      >
        <span className="truncate flex-1">
             {selectedOption ? selectedOption.label : <span className="text-muted-foreground">{placeholder}</span>}
        </span>
        <ChevronDown size={14} className={`text-muted-foreground/50 transition-transform duration-200 group-hover:text-muted-foreground ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && createPortal(
        <div 
          className="fixed z-[9999] bg-popover text-popover-foreground rounded-md border border-border shadow-md animate-scale-in flex flex-col p-1 overflow-y-auto"
          style={{ 
            top: position.top, 
            bottom: position.bottom,
            left: position.left, 
            minWidth: Math.max(position.width, minWidth || 120),
            maxHeight: '300px'
          }}
          onClick={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
        >
          {options.map((option) => (
            <div
              key={option.value}
              onClick={() => {
                onChange(option.value);
                setIsOpen(false);
              }}
              className={`
                relative flex items-center justify-between w-full cursor-default select-none rounded-sm py-1.5 pl-2 pr-8 text-xs outline-none transition-colors data-[disabled]:pointer-events-none data-[disabled]:opacity-50
                ${option.value === value ? 'bg-accent text-accent-foreground' : 'hover:bg-accent hover:text-accent-foreground'}
              `}
            >
              <div className="flex flex-col gap-0.5">
                <span className="font-medium">{option.label}</span>
                {option.subLabel && <span className="text-[10px] text-muted-foreground">{option.subLabel}</span>}
              </div>
              {option.value === value && (
                <span className="absolute right-2 flex h-3.5 w-3.5 items-center justify-center">
                  <Check size={14} className="text-primary" />
                </span>
              )}
            </div>
          ))}
        </div>,
        document.body
      )}
    </>
  );
};

interface ColumnDef {
  key: string;
  label: string;
  width: number;
  minWidth: number;
  align?: 'left' | 'center' | 'right';
  sortable?: boolean;
}

const INITIAL_COLUMNS: ColumnDef[] = [
  { key: 'select', label: '', width: 48, minWidth: 48, sortable: false },
  { key: 'status', label: '状态', width: 120, minWidth: 100, sortable: true },
  { key: 'name', label: '任务组', width: 200, minWidth: 150, sortable: true },
  { key: 'progress', label: '进度', width: 180, minWidth: 120, sortable: true },
  { key: 'config', label: '策略', width: 180, minWidth: 140, sortable: false },
  { key: 'node', label: '节点', width: 140, minWidth: 100, sortable: false },
  { key: 'action', label: '操作', width: 140, minWidth: 140, align: 'right', sortable: false },
];

const TaskTable: React.FC<TaskTableProps> = ({
  groups, configs, nodes, selectedIds, onSelect, onSelectAll, setSelectedIds,
  onConfigChange, onNodeChange, onBatchConfigChange, onBatchNodeChange,
  onAction, onDelete, onSort,
  onBatchStart, onBatchStop, onBatchDelete
}) => {
  const allSelected = groups.length > 0 && selectedIds.length === groups.length;
  
  const [columns, setColumns] = useState(INITIAL_COLUMNS);
  const [sortState, setSortState] = useState<{ key: string; direction: 'asc' | 'desc' } | null>(null);
  
  const resizingRef = useRef<{ index: number; startX: number; startWidth: number } | null>(null);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(30);
  
  const totalItems = groups.length;
  const totalPages = Math.ceil(totalItems / pageSize);

  const startOffset = (page - 1) * pageSize;
  const endOffset = startOffset + pageSize;
  const visibleGroups = groups.slice(startOffset, endOffset);

  const { handlePointerDown } = useDragSelection(
    visibleGroups, 
    selectedIds, 
    setSelectedIds,
    (id) => onSelect(id, 'toggle')
  );

  useEffect(() => {
     if (page > totalPages && totalPages > 0) setPage(totalPages);
  }, [totalPages, page]);

  const getPageNumbers = () => {
    const pages = [];
    if (totalPages <= 7) {
        for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
        if (page <= 4) {
            pages.push(1, 2, 3, 4, 5, '...', totalPages);
        } else if (page >= totalPages - 3) {
            pages.push(1, '...', totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages);
        } else {
            pages.push(1, '...', page - 1, page, page + 1, '...', totalPages);
        }
    }
    return pages;
  };

  const startResize = (e: React.MouseEvent, index: number) => {
    e.preventDefault();
    e.stopPropagation();
    resizingRef.current = {
      index,
      startX: e.clientX,
      startWidth: columns[index].width
    };
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    document.addEventListener('mousemove', handleResizeMove);
    document.addEventListener('mouseup', handleResizeUp);
  };

  const handleResizeMove = useCallback((e: MouseEvent) => {
    if (!resizingRef.current) return;
    const { index, startX, startWidth } = resizingRef.current;
    const diff = e.clientX - startX;
    
    setColumns(prev => {
      const newCols = [...prev];
      const newWidth = Math.max(newCols[index].minWidth, startWidth + diff);
      newCols[index] = { ...newCols[index], width: newWidth };
      return newCols;
    });
  }, []);

  const handleResizeUp = useCallback(() => {
    resizingRef.current = null;
    document.body.style.cursor = '';
    document.body.style.userSelect = '';
    document.removeEventListener('mousemove', handleResizeMove);
    document.removeEventListener('mouseup', handleResizeUp);
  }, [handleResizeMove]);

  const handleHeaderClick = (col: ColumnDef) => {
    if (!col.sortable || !onSort) return;
    
    let newDirection: 'asc' | 'desc' = 'asc';
    if (sortState && sortState.key === col.key) {
      newDirection = sortState.direction === 'asc' ? 'desc' : 'asc';
    }
    
    setSortState({ key: col.key, direction: newDirection });
    onSort(col.key, newDirection);
  };

  return (
    <div className="flex flex-col h-full bg-background relative">
      <div className="px-3 md:px-4 py-2 border-b border-border flex flex-wrap items-center justify-between bg-background shrink-0 gap-2 md:h-12 min-h-[48px]">
        {selectedIds.length > 0 ? (
          <div className="flex items-center gap-3 md:gap-4 flex-1 animate-in fade-in duration-200 overflow-x-auto no-scrollbar">
             <div className="flex items-center gap-2 shrink-0">
                <div className="bg-primary/10 text-primary p-1 rounded">
                   <Check size={14} />
                </div>
                <span className="text-sm font-medium text-foreground whitespace-nowrap">
                  已选 {selectedIds.length} 项
                </span>
             </div>
             <div className="h-4 w-px bg-border mx-1 md:mx-2 shrink-0"></div>
             <div className="flex items-center gap-2">
               <span className="text-xs text-muted-foreground whitespace-nowrap hidden sm:inline">批量设置:</span>
               <div className="w-32 md:w-40">
                  <ShadcnSelect 
                    value={-1} 
                    options={configs.map(c => ({ value: c.id, label: c.name }))}
                    onChange={(val) => onBatchConfigChange && onBatchConfigChange(val)}
                    placeholder="选择策略..."
                    width="w-full"
                    minWidth={160}
                  />
               </div>
               <div className="w-24 md:w-32">
                  <ShadcnSelect 
                    value={-1} 
                    options={nodes.map(n => ({ value: n.id, label: n.name }))}
                    onChange={(val) => onBatchNodeChange && onBatchNodeChange(val)}
                    placeholder="选择节点..."
                    width="w-full"
                  />
               </div>
             </div>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-2 text-xs text-muted-foreground shrink-0 flex-1">
              <Filter size={14} />
              <span className="hidden xs:inline">{totalItems} 任务</span>
            </div>
            
            <div className="relative w-32 md:w-48">
              <Search size={14} className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input 
                  type="text" 
                  placeholder="筛选..." 
                  className="flex h-8 w-full rounded-md border border-input bg-background px-3 py-1 text-xs shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring pl-8" 
                />
            </div>
          </>
        )}
      </div>

      <style>{`
        .hover-scrollbar::-webkit-scrollbar-thumb {
          background-color: transparent;
        }
        .hover-scrollbar:hover::-webkit-scrollbar-thumb {
          background-color: hsl(var(--border));
        }
        .hover-scrollbar:hover::-webkit-scrollbar-thumb:hover {
          background-color: hsl(var(--muted-foreground) / 0.5);
        }
      `}</style>

      <div className="overflow-auto flex-1 hover-scrollbar touch-pan-y">
        <table className="w-full text-left caption-bottom text-sm table-fixed" style={{ minWidth: columns.reduce((acc, col) => acc + col.width, 0) }}>
          <thead className="[&_tr]:border-b bg-muted/40 sticky top-0 z-20 backdrop-blur-sm">
            <tr className="border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted">
              {columns.map((col, index) => (
                <th 
                  key={col.key}
                  className={`
                    h-9 px-4 align-middle font-medium text-muted-foreground text-xs relative group select-none
                    ${col.sortable ? 'cursor-pointer hover:text-foreground hover:bg-muted/60' : ''}
                    ${col.align === 'right' ? 'text-right' : 'text-left'}
                  `}
                  style={{ width: col.width }}
                  onClick={() => handleHeaderClick(col)}
                >
                  <div className={`flex items-center gap-1 ${col.align === 'right' ? 'justify-end' : 'justify-start'}`}>
                    {col.key === 'select' ? (
                       <TableCheckbox 
                        checked={allSelected}
                        indeterminate={selectedIds.length > 0 && selectedIds.length < groups.length}
                        onChange={(e) => onSelectAll(e.target.checked)}
                        onClick={(e) => e.stopPropagation()}
                      />
                    ) : (
                      <>
                        {col.label}
                        {col.sortable && (
                          <span className="flex flex-col ml-1 text-muted-foreground/50">
                             {sortState?.key === col.key ? (
                               sortState.direction === 'asc' ? <ArrowUp size={12} className="text-primary" /> : <ArrowDown size={12} className="text-primary" />
                             ) : (
                               <ArrowUpDown size={12} className="opacity-0 group-hover:opacity-50" />
                             )}
                          </span>
                        )}
                      </>
                    )}
                  </div>
                  {index < columns.length - 1 && (
                    <div 
                      className="absolute right-0 top-0 bottom-0 w-1 cursor-col-resize hover:bg-primary/50 z-30"
                      onMouseDown={(e) => startResize(e, index)}
                      onClick={(e) => e.stopPropagation()}
                    />
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="[&_tr:last-child]:border-0">
            {visibleGroups.map((group, index) => {
              const isSelected = selectedIds.includes(group.id);
              const isRunning = group.status === TaskStatus.RUNNING;
              const configOptions = configs.map(c => ({ value: c.id, label: c.name }));
              const nodeOptions = nodes.map(n => ({ value: n.id, label: n.name }));

              return (
                <tr 
                  key={group.id} 
                  data-index={index}
                  className={`
                    border-b transition-colors hover:bg-muted/40 data-[state=selected]:bg-muted
                    ${isSelected ? 'bg-muted/60' : ''}
                  `}
                  onClick={(e) => {
                    // Row selection logic
                    if (e.shiftKey) onSelect(group.id, 'range');
                    else if (e.ctrlKey || e.metaKey) onSelect(group.id, 'toggle');
                    else onSelect(group.id, 'single');
                  }} 
                >
                  {columns.map((col) => {
                     if (col.key === 'select') {
                       return (
                         <td 
                            key="select" 
                            className="px-4 py-2 align-middle overflow-hidden cursor-pointer select-none" 
                            onPointerDown={(e) => handlePointerDown(e, index)}
                            style={{ touchAction: 'none' }}
                         >
                            <TableCheckbox 
                              checked={isSelected}
                              readOnly
                              className="pointer-events-none"
                            />
                         </td>
                       );
                     }
                     if (col.key === 'status') {
                       return <td key="status" className="px-4 py-2 align-middle overflow-hidden"><MinimalStatus status={group.status} /></td>;
                     }
                     if (col.key === 'name') {
                       return <td key="name" className="px-4 py-2 align-middle overflow-hidden"><span className="font-medium text-sm text-foreground truncate block">{group.name}</span></td>;
                     }
                     if (col.key === 'progress') {
                       return (
                         <td key="progress" className="px-4 py-2 align-middle overflow-hidden">
                            <div className="flex flex-col gap-1.5 w-full">
                              <div className="flex justify-between items-center text-[10px] text-muted-foreground leading-none">
                                <span className="truncate pr-2">{group.message}</span>
                                <span className="font-mono">{group.progress}%</span>
                              </div>
                              <MinimalProgressBar percent={group.progress} status={group.status} />
                            </div>
                         </td>
                       );
                     }
                     if (col.key === 'config') {
                       return (
                         <td key="config" className="px-4 py-2 align-middle relative z-10 overflow-hidden">
                           <ShadcnSelect 
                              value={group.configId}
                              options={configOptions}
                              onChange={(val) => onConfigChange(group.id, val)}
                              width="w-full"
                              minWidth={160}
                           />
                         </td>
                       );
                     }
                     if (col.key === 'node') {
                        return (
                          <td key="node" className="px-4 py-2 align-middle relative z-10 overflow-hidden">
                            <ShadcnSelect 
                                value={group.nodeId}
                                options={nodeOptions}
                                onChange={(val) => onNodeChange(group.id, val)}
                                width="w-28"
                            />
                          </td>
                        );
                     }
                     if (col.key === 'action') {
                       return (
                         <td 
                           key="action" 
                           className="px-4 py-2 align-middle text-right whitespace-nowrap overflow-hidden"
                         >
                            <div className="flex items-center justify-end gap-1">
                              {isRunning ? (
                                <button 
                                  type="button"
                                  onClick={(e) => { e.stopPropagation(); onAction(group.id, 'stop'); }}
                                  className="h-8 w-8 inline-flex items-center justify-center rounded-md text-foreground hover:bg-accent hover:text-accent-foreground transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                                  title="停止"
                                >
                                  <Pause size={16} fill="currentColor" className="pointer-events-none" />
                                </button>
                              ) : (
                                <button 
                                  type="button"
                                  onClick={(e) => { e.stopPropagation(); onAction(group.id, 'start'); }}
                                  className="h-8 w-8 inline-flex items-center justify-center rounded-md text-foreground hover:bg-accent hover:text-accent-foreground transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                                  title="启动"
                                >
                                  <Play size={16} fill="currentColor" className="pointer-events-none" />
                                </button>
                              )}
                              
                              <button 
                                type="button"
                                onClick={(e) => { 
                                  e.stopPropagation(); 
                                  onDelete(group.id); 
                                }}
                                className="h-8 w-8 inline-flex items-center justify-center rounded-md text-muted-foreground hover:bg-red-50 hover:text-red-600 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                                title="删除任务"
                              >
                                <Trash2 size={16} className="pointer-events-none" />
                              </button>

                              <button 
                                type="button" 
                                onClick={(e) => e.stopPropagation()}
                                className="h-8 w-8 inline-flex items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                              >
                                <Settings size={16} className="pointer-events-none" />
                              </button>
                            </div>
                         </td>
                       );
                     }
                     return <td key={col.key}></td>;
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex flex-col-reverse sm:flex-row items-center justify-between p-3 border-t border-border bg-background shrink-0 gap-3 z-10 relative">
          <div className="flex w-full sm:w-auto items-center justify-between sm:justify-start gap-4">
             <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground whitespace-nowrap">行/页</span>
                <ShadcnSelect
                    value={pageSize}
                    options={[
                        { value: 10, label: '10' },
                        { value: 20, label: '20' },
                        { value: 30, label: '30' },
                        { value: 50, label: '50' },
                        { value: 100, label: '100' },
                    ]}
                    onChange={(val) => {
                        setPageSize(val);
                        setPage(1);
                    }}
                    width="w-[60px]"
                    minWidth={60}
                />
             </div>
             <div className="text-xs text-muted-foreground whitespace-nowrap">
                {selectedIds.length > 0 ? `已选 ${selectedIds.length} 行` : <span className="hidden xs:inline">共 {totalItems} 条</span>}
             </div>
          </div>

          <div className="w-full sm:w-auto flex justify-center sm:justify-end">
            <Pagination className="w-auto mx-0">
                <PaginationContent>
                    <PaginationItem>
                        <PaginationPrevious 
                            href="#" 
                            onClick={(e) => { e.preventDefault(); setPage(p => Math.max(1, p - 1)); }} 
                            disabled={page === 1}
                            size="icon"
                            className="sm:w-auto sm:px-4 sm:py-2"
                        />
                    </PaginationItem>
                    <div className="hidden sm:flex items-center gap-1">
                        {getPageNumbers().map((p, i) => (
                            <PaginationItem key={i}>
                                {p === '...' ? (
                                    <PaginationEllipsis />
                                ) : (
                                    <PaginationLink 
                                        href="#" 
                                        isActive={page === p}
                                        onClick={(e) => { e.preventDefault(); setPage(p as number); }}
                                    >
                                        {p}
                                    </PaginationLink>
                                )}
                            </PaginationItem>
                        ))}
                    </div>
                    <div className="sm:hidden flex items-center px-4 text-sm font-medium tabular-nums min-w-[60px] justify-center">
                        {page} / {totalPages}
                    </div>
                    <PaginationItem>
                        <PaginationNext 
                            href="#" 
                            onClick={(e) => { e.preventDefault(); setPage(p => Math.min(totalPages, p + 1)); }}
                            disabled={page === totalPages}
                            size="icon"
                            className="sm:w-auto sm:px-4 sm:py-2" 
                        />
                    </PaginationItem>
                </PaginationContent>
            </Pagination>
          </div>
      </div>
    </div>
  );
};

export default TaskTable;