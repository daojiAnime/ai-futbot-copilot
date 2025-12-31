import React, { useState, useMemo } from 'react';
import { 
  User, Shield, DollarSign, LogIn, ExternalLink, RefreshCw, MoreHorizontal,
  Trash2, Check
} from 'lucide-react';
import { GameAccount, AccountStatus } from '../types';
import { Badge } from './Common';
import { TableCheckbox, useSelection, useDragSelection } from './TableCommon';
import { useAICopilot } from '../lib/ai-copilot';
import { Type } from "@google/genai";

interface AccountManagerProps {
  accounts: GameAccount[];
  // Support both direct value and functional update pattern
  onUpdate: React.Dispatch<React.SetStateAction<GameAccount[]>>;
}

const AccountManager: React.FC<AccountManagerProps> = ({ accounts, onUpdate }) => {
  const [filterStatus, setFilterStatus] = useState<AccountStatus | 'all'>('all');
  
  // IMPORTANT: Memoize filtered array to maintain stable reference across renders
  const filteredAccounts = useMemo(() => {
    return filterStatus === 'all' 
      ? accounts 
      : accounts.filter(acc => acc.status === filterStatus);
  }, [accounts, filterStatus]);
    
  // Use Unified Selection Hooks
  const { 
    selectedIds, 
    setSelectedIds, 
    handleSelect, 
    handleSelectAll, 
    clearSelection,
    isAllSelected 
  } = useSelection(filteredAccounts);

  const { handlePointerDown } = useDragSelection(
    filteredAccounts, 
    selectedIds, 
    setSelectedIds,
    (id) => handleSelect(id, 'toggle')
  );

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-US').format(val);
  };

  const getStatusBadge = (status: AccountStatus) => {
    switch (status) {
      case 'active': return <Badge color="green">正常活跃</Badge>;
      case 'banned': return <Badge color="red">已封禁</Badge>;
      case 'verify': return <Badge color="yellow" pulse>需验证</Badge>;
      case 'expired': return <Badge color="gray">Session过期</Badge>;
      case 'risk': return <Badge color="red" pulse>风控中</Badge>;
      default: return <Badge>未知</Badge>;
    }
  };

  const handleRefreshAccount = (id: number) => {
    onUpdate(prev => prev.map(acc => 
      acc.id === id ? { ...acc, status: 'active' as AccountStatus, lastLogin: new Date().toISOString() } : acc
    ));
    console.log(`已更新账号 #${id} 的状态与Cookies`);
  };

  const handleDelete = (id: number) => {
    onUpdate(prev => prev.filter(a => a.id !== id));
    setSelectedIds(prev => prev.filter(sid => sid !== id));
  };
  
  const handleBatchDelete = () => {
    onUpdate(prev => prev.filter(a => !selectedIds.includes(a.id)));
    clearSelection();
  };

  // --- AI Copilot Registration ---
  useAICopilot(useMemo(() => ({
    name: "AccountManager",
    description: "Manage game accounts. View coins, profits, status, and delete accounts.",
    getSnapshot: () => ({
        totalAccounts: accounts.length,
        activeAccounts: accounts.filter(a => a.status === 'active').length,
        totalCoins: accounts.reduce((sum, a) => sum + a.coins, 0),
        filterStatus
    }),
    actions: {
        filterAccounts: {
            handler: ({ status }) => {
                setFilterStatus(status);
                return `Filtered accounts by status: ${status}`;
            },
            schema: {
                description: "Filter displayed accounts by status.",
                parameters: {
                    type: Type.OBJECT,
                    properties: {
                        status: { type: Type.STRING, enum: ['all', 'active', 'banned', 'verify', 'expired', 'risk'] }
                    },
                    required: ["status"]
                }
            }
        },
        deleteAccounts: {
            handler: ({ ids }) => {
                const targets = ids || selectedIds;
                if (targets.length === 0) return "No accounts selected.";
                onUpdate(prev => prev.filter(a => !targets.includes(a.id)));
                setSelectedIds(prev => prev.filter(id => !targets.includes(id)));
                return `Deleted ${targets.length} accounts.`;
            },
            schema: {
                description: "Delete accounts.",
                parameters: {
                    type: Type.OBJECT,
                    properties: { ids: { type: Type.ARRAY, items: { type: Type.INTEGER } } }
                }
            }
        }
    }
  }), [accounts, filterStatus, selectedIds]));

  return (
    <div className="h-full flex flex-col bg-gray-50 p-4 md:p-6 overflow-hidden">
      <div className="mb-4 flex flex-col md:flex-row justify-between items-start md:items-center gap-3 md:gap-0 min-h-[40px]">
        <div className="flex items-center gap-3 w-full md:w-auto">
            <h2 className="text-lg font-semibold text-gray-800 flex items-center gap-2 shrink-0">
              <User size={20} className="text-primary" />
              账号资产管理
            </h2>
            
            {selectedIds.length > 0 && (
                <div className="flex items-center gap-2 animate-in fade-in slide-in-from-left-2 duration-200 ml-2">
                    <div className="bg-primary/10 text-primary px-2 py-1 rounded text-xs font-medium flex items-center gap-1">
                        <Check size={12} />
                        已选 {selectedIds.length}
                    </div>
                    <button 
                        onClick={handleBatchDelete}
                        className="flex items-center gap-1 bg-red-50 text-red-600 border border-red-100 px-2 py-1 rounded text-xs font-medium hover:bg-red-100 transition-colors"
                    >
                        <Trash2 size={12} />
                        删除
                    </button>
                </div>
            )}
        </div>

        <div className="flex flex-wrap gap-2 w-full md:w-auto">
            <div className="bg-white border border-gray-200 rounded-md flex overflow-hidden shadow-sm">
                <button 
                  onClick={() => setFilterStatus('all')}
                  className={`px-3 py-1.5 text-xs font-medium transition-colors ${filterStatus === 'all' ? 'bg-primary text-white' : 'text-gray-600 hover:bg-gray-50'}`}
                >
                    全部
                </button>
                <div className="w-px bg-gray-200"></div>
                <button 
                  onClick={() => setFilterStatus('active')}
                  className={`px-3 py-1.5 text-xs font-medium transition-colors ${filterStatus === 'active' ? 'bg-primary text-white' : 'text-gray-600 hover:bg-gray-50'}`}
                >
                    活跃
                </button>
                <div className="w-px bg-gray-200"></div>
                <button 
                  onClick={() => setFilterStatus('verify')}
                  className={`px-3 py-1.5 text-xs font-medium transition-colors ${filterStatus === 'verify' ? 'bg-primary text-white' : 'text-gray-600 hover:bg-gray-50'}`}
                >
                    异常
                </button>
            </div>
            <button className="flex items-center gap-2 bg-primary text-white px-3 py-1.5 rounded text-sm font-medium hover:bg-primary-hover transition-colors shadow-sm ml-auto md:ml-0">
            <ExternalLink size={16} />
            导入账号
            </button>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-gray-200 flex-1 overflow-hidden flex flex-col">
        {/* Reverted to remove pb-20 */}
        <div className="overflow-auto flex-1 touch-pan-y">
          <table className="w-full text-left text-sm whitespace-nowrap border-collapse min-w-[800px]">
            <thead className="bg-gray-50 text-gray-500 sticky top-0 z-10 border-b border-gray-200">
              <tr>
                <th className="px-4 py-3 w-10">
                   <TableCheckbox 
                      checked={isAllSelected}
                      indeterminate={selectedIds.length > 0 && !isAllSelected}
                      onChange={(e) => handleSelectAll(e.target.checked)}
                   />
                </th>
                <th className="px-6 py-3 font-medium w-16">ID</th>
                <th className="px-6 py-3 font-medium">账号邮箱 / 平台</th>
                <th className="px-6 py-3 font-medium">当前状态</th>
                <th className="px-6 py-3 font-medium">账户金币</th>
                <th className="px-6 py-3 font-medium">转账利润</th>
                <th className="px-6 py-3 font-medium">代理 IP</th>
                <th className="px-6 py-3 font-medium">最后活跃</th>
                <th className="px-6 py-3 font-medium text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredAccounts.map((acc, index) => {
                const isSelected = selectedIds.includes(acc.id);
                return (
                  <tr 
                    key={acc.id} 
                    data-index={index}
                    className={`
                        transition-colors group cursor-pointer
                        ${isSelected ? 'bg-blue-50/60' : 'hover:bg-gray-50'}
                    `}
                    onClick={(e) => {
                        // Standard row selection
                        if (e.shiftKey) handleSelect(acc.id, 'range');
                        else if (e.ctrlKey || e.metaKey) handleSelect(acc.id, 'toggle');
                        else handleSelect(acc.id, 'single');
                    }}
                  >
                    <td 
                        className="px-4 py-3 select-none"
                        onPointerDown={(e) => handlePointerDown(e, index)}
                        style={{ touchAction: 'none' }}
                    >
                       <TableCheckbox 
                          checked={isSelected}
                          readOnly
                          className="pointer-events-none"
                       />
                    </td>
                    <td className="px-6 py-3 text-gray-400 font-mono">#{acc.id}</td>
                    <td className="px-6 py-3">
                      <div className="flex flex-col">
                          <span className="font-medium text-gray-800">{acc.email}</span>
                          <div className="flex items-center gap-1 text-xs text-gray-500">
                             <span className="bg-gray-100 px-1 rounded">{acc.platform}</span>
                             <span>到期: {acc.expireDate}</span>
                          </div>
                      </div>
                    </td>
                    <td className="px-6 py-3">
                      {getStatusBadge(acc.status)}
                    </td>
                    <td className="px-6 py-3">
                       <div className="flex items-center gap-1 font-mono text-gray-700">
                          <DollarSign size={12} className="text-yellow-500" />
                          {formatCurrency(acc.coins)}
                       </div>
                    </td>
                    <td className="px-6 py-3">
                       <div className="flex items-center gap-1 font-mono text-status-success">
                          <span>+{formatCurrency(acc.transferProfit)}</span>
                       </div>
                    </td>
                    <td className="px-6 py-3 text-gray-500 font-mono text-xs">
                       <div className="flex items-center gap-1">
                          <Shield size={12} />
                          {acc.proxy}
                       </div>
                    </td>
                    <td className="px-6 py-3 text-gray-500 text-xs">
                      {new Date(acc.lastLogin).toLocaleString('zh-CN', { hour12: false, month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td 
                      className="px-6 py-3 text-right"
                    >
                      <div className="flex items-center justify-end gap-2 opacity-100 md:opacity-60 md:group-hover:opacity-100 transition-opacity">
                        <button 
                          type="button"
                          onClick={(e) => { e.stopPropagation(); handleRefreshAccount(acc.id); }}
                          className="p-1.5 text-gray-500 hover:bg-gray-100 hover:text-primary rounded transition-colors"
                          title="刷新状态"
                        >
                          <RefreshCw size={14} className="pointer-events-none" />
                        </button>
                        <button 
                           type="button"
                           onClick={(e) => e.stopPropagation()}
                           className="p-1.5 text-gray-500 hover:bg-gray-100 hover:text-primary rounded transition-colors"
                           title="登录 WebApp"
                        >
                          <LogIn size={14} className="pointer-events-none" />
                        </button>
                        <button 
                          type="button"
                          onClick={(e) => { 
                            e.stopPropagation(); 
                            handleDelete(acc.id); 
                          }}
                          className="p-1.5 text-gray-500 hover:bg-red-50 hover:text-red-600 rounded transition-colors"
                          title="删除账号"
                        >
                          <Trash2 size={14} className="pointer-events-none" />
                        </button>
                        <button 
                            type="button"
                            onClick={(e) => e.stopPropagation()}
                            className="p-1.5 text-gray-500 hover:bg-gray-100 hover:text-primary rounded transition-colors"
                        >
                          <MoreHorizontal size={14} className="pointer-events-none" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredAccounts.length === 0 && (
                 <tr>
                    <td colSpan={9} className="text-center py-12 text-gray-400">
                        没有找到符合条件的账号
                    </td>
                 </tr>
              )}
            </tbody>
          </table>
        </div>
        
        {/* Footer Summary */}
        <div className="bg-gray-50 border-t border-gray-200 p-3 text-xs text-gray-500 flex flex-col md:flex-row justify-between items-start md:items-center px-6 gap-2 md:gap-0">
            <div className="flex gap-4">
                <span>总账号: {accounts.length}</span>
                <span className="text-status-success">活跃: {accounts.filter(a => a.status === 'active').length}</span>
                <span className="text-status-error">封禁: {accounts.filter(a => a.status === 'banned').length}</span>
            </div>
            <div className="flex gap-2">
                <span>总金币估值: <span className="font-mono font-medium text-gray-700">{formatCurrency(accounts.reduce((sum, a) => sum + a.coins, 0))}</span></span>
            </div>
        </div>
      </div>
    </div>
  );
};

export default AccountManager;