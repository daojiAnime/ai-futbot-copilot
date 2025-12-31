import React from 'react';
import { Server, Activity, Signal, Cpu, Database } from 'lucide-react';
import { GameNode, NodeStatusState } from '../types';
import { PanelHeader, Badge } from './Common';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';

interface NodePanelProps {
  nodes: GameNode[];
  onPing: (id: number) => void;
  compact?: boolean;
}

const NodePanel: React.FC<NodePanelProps> = ({ nodes, onPing, compact = false }) => {
  const activeCount = nodes.filter(n => n.status === NodeStatusState.ACTIVE || n.status === NodeStatusState.BUSY).length;
  
  const statusData = [
    { name: '活跃', value: nodes.filter(n => n.status === NodeStatusState.ACTIVE).length, color: '#52c41a' },
    { name: '繁忙', value: nodes.filter(n => n.status === NodeStatusState.BUSY).length, color: '#faad14' },
    { name: '离线', value: nodes.filter(n => n.status === NodeStatusState.OFFLINE).length, color: '#ff4d4f' },
    { name: '在线', value: nodes.filter(n => n.status === NodeStatusState.ONLINE).length, color: '#1677ff' },
  ];

  return (
    <div className="h-full flex flex-col bg-white border-l border-gray-200">
      <PanelHeader 
        title={compact ? "监控" : "节点状态监控"} 
        icon={<Server size={14} />} 
        actions={<Badge color="blue">{activeCount} / {nodes.length}{!compact && " 在线"}</Badge>}
      />
      
      {/* 
        Key Fix: 
        Added 'flex-1 min-h-0' to ensure the container takes available space 
        and allows scrolling within the flex parent, especially on mobile.
      */}
      <div className="p-4 space-y-6 overflow-y-auto flex-1 min-h-0">
        {/* Visual Summary - Hide legend in compact mode to save space */}
        <div className={`w-full flex items-center justify-center bg-gray-50 border border-gray-200 rounded-lg p-2 ${compact ? 'h-24' : 'h-32'}`}>
           <ResponsiveContainer width="100%" height="100%">
             <PieChart>
               <Pie
                 data={statusData}
                 innerRadius={compact ? 20 : 28}
                 outerRadius={compact ? 32 : 42}
                 paddingAngle={4}
                 dataKey="value"
                 stroke="none"
               >
                 {statusData.map((entry, index) => (
                   <Cell key={`cell-${index}`} fill={entry.color} />
                 ))}
               </Pie>
               <Tooltip 
                  contentStyle={{ backgroundColor: '#ffffff', border: '1px solid #e5e7eb', borderRadius: '6px', fontSize: '12px', color: '#1f2937', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                  itemStyle={{ color: '#1f2937' }}
               />
             </PieChart>
           </ResponsiveContainer>
           {!compact && (
             <div className="text-xs text-gray-500 flex flex-col gap-1.5 ml-4 min-w-[80px]">
                {statusData.map(d => (
                  <div key={d.name} className="flex items-center gap-2">
                    <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: d.color }} />
                    <span>{d.name}: {d.value}</span>
                  </div>
                ))}
             </div>
           )}
        </div>

        {/* Node List */}
        <div className="space-y-3">
          {nodes.map(node => (
            <div key={node.id} className="bg-white border border-gray-200 rounded-lg p-3 hover:border-primary/50 transition-colors group shadow-sm hover:shadow-md">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2 overflow-hidden">
                  <div className={`w-2 h-2 rounded-full shrink-0 ${
                    node.status === NodeStatusState.ACTIVE ? 'bg-status-success animate-pulse' :
                    node.status === NodeStatusState.BUSY ? 'bg-status-warning' :
                    node.status === NodeStatusState.OFFLINE ? 'bg-status-error' : 'bg-primary'
                  }`} />
                  <span className="text-sm font-medium text-gray-800 truncate">{node.name}</span>
                </div>
                {!compact && (
                  <button 
                    onClick={() => onPing(node.id)}
                    className="opacity-0 group-hover:opacity-100 text-xs text-primary hover:text-primary-hover transition-all shrink-0 ml-2"
                  >
                    检测
                  </button>
                )}
              </div>
              
              <div className="flex flex-col gap-3 text-xs text-gray-500">
                {/* Latency Row */}
                <div className="flex items-center justify-between border-b border-gray-100 pb-2">
                   <span className="flex items-center gap-1" title="响应延迟">
                     <Signal size={12} /> 
                     {!compact && <span>响应延迟</span>}
                   </span>
                   <span className={`font-mono ${node.latency > 150 ? 'text-status-error' : node.latency > 80 ? 'text-status-warning' : 'text-status-success'}`}>
                     {node.latency} ms
                   </span>
                </div>

                {/* Grid for CPU/Mem */}
                <div className="grid grid-cols-2 gap-3">
                  {/* CPU */}
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between">
                       <span className="flex items-center gap-1" title="CPU 负载">
                         <Cpu size={12} /> 
                         {!compact && <span>CPU</span>}
                       </span>
                       <span className={node.load > 80 ? 'text-status-error' : 'text-gray-500'}>{node.load}%</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-1 overflow-hidden">
                      <div 
                        className={`h-full rounded-full ${node.load > 80 ? 'bg-status-error' : node.load > 50 ? 'bg-status-warning' : 'bg-primary'}`} 
                        style={{ width: `${node.load}%` }} 
                      />
                    </div>
                  </div>

                  {/* Memory */}
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between">
                       <span className="flex items-center gap-1" title="内存使用">
                         <Database size={12} /> 
                         {!compact && <span>内存</span>}
                       </span>
                       <span className={node.memory > 80 ? 'text-status-error' : 'text-gray-500'}>{node.memory}%</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-1 overflow-hidden">
                      <div 
                        className={`h-full rounded-full ${node.memory > 80 ? 'bg-status-error' : node.memory > 50 ? 'bg-status-warning' : 'bg-primary'}`} 
                        style={{ width: `${node.memory}%` }} 
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default NodePanel;