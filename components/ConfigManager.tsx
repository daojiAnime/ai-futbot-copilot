import React, { useState, useMemo } from 'react';
import { Plus, Edit3, Trash2, Copy, Search, X, Check } from 'lucide-react';
import { GameConfigDetail } from '../types';
import ConfigEditorModal from './ConfigEditorModal';
import { Badge } from './Common';
import { TableCheckbox, useSelection, useDragSelection } from './TableCommon';
import { useAICopilot } from '../lib/ai-copilot';
import { Type } from "@google/genai";

interface ConfigManagerProps {
  configs: GameConfigDetail[];
  // Support both direct value and functional update pattern
  onUpdate: React.Dispatch<React.SetStateAction<GameConfigDetail[]>>;
}

const ConfigManager: React.FC<ConfigManagerProps> = ({ configs, onUpdate }) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingConfig, setEditingConfig] = useState<GameConfigDetail | undefined>(undefined);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Filtered configs based on search
  const filteredConfigs = useMemo(() => {
    if (!searchTerm) return configs;
    const lowerTerm = searchTerm.toLowerCase();
    return configs.filter(c => 
      c.name.toLowerCase().includes(lowerTerm) || 
      c.id.toString().includes(lowerTerm)
    );
  }, [configs, searchTerm]);
  
  // Use Unified Selection Hooks
  const { 
    selectedIds, 
    setSelectedIds, 
    handleSelect, 
    handleSelectAll, 
    clearSelection,
    isAllSelected 
  } = useSelection(filteredConfigs);

  const { handlePointerDown } = useDragSelection(
    filteredConfigs, 
    selectedIds, 
    setSelectedIds,
    (id) => handleSelect(id, 'toggle')
  );

  // Actions
  const handleEdit = (record: GameConfigDetail) => {
    setEditingConfig(record);
    setIsModalOpen(true);
  };

  const handleDuplicate = (record: GameConfigDetail) => {
    const newId = configs.length > 0 ? Math.max(...configs.map(c => c.id)) + 1 : 101;
    const newConfig = {
      ...record,
      id: newId,
      name: `${record.name} (副本)`,
      version: '1.0'
    };
    onUpdate(prev => [...prev, newConfig]);
  };

  const handleAdd = () => {
    setEditingConfig(undefined);
    setIsModalOpen(true);
  };

  const handleDelete = (id: number) => {
    onUpdate(prev => prev.filter(c => c.id !== id));
    setSelectedIds(prev => prev.filter(sid => sid !== id));
  };

  const handleBatchDelete = () => {
    onUpdate(prev => prev.filter(c => !selectedIds.includes(c.id)));
    clearSelection();
  };

  const handleSave = (values: GameConfigDetail) => {
    if (editingConfig) {
      // Update existing
      onUpdate(prev => prev.map(c => c.id === editingConfig.id ? { ...values, id: c.id } : c));
    } else {
      // Create new
      const newId = configs.length > 0 ? Math.max(...configs.map(c => c.id)) + 1 : 101;
      onUpdate(prev => [...prev, { ...values, id: newId, version: '1.0' }]);
    }
    setIsModalOpen(false);
  };

  // --- AI Copilot Registration ---
  useAICopilot(useMemo(() => ({
    name: "ConfigManager",
    description: "Manage game bot configurations/strategies. Create, edit, duplicate, and delete configs.",
    getSnapshot: () => ({
        totalConfigs: configs.length,
        configNames: configs.map(c => c.name),
        selectedConfigIds: selectedIds
    }),
    actions: {
        createNewConfig: {
            handler: () => {
                handleAdd();
                return "Opened new config modal.";
            },
            schema: {
                description: "Open the modal to create a new configuration.",
                parameters: { type: Type.OBJECT, properties: {} }
            }
        },
        deleteConfigs: {
            handler: ({ ids }) => {
                const targets = ids || selectedIds;
                if (targets.length === 0) return "No configs selected.";
                onUpdate(prev => prev.filter(c => !targets.includes(c.id)));
                setSelectedIds(prev => prev.filter(id => !targets.includes(id)));
                return `Deleted ${targets.length} configurations.`;
            },
            schema: {
                description: "Delete configurations.",
                parameters: {
                    type: Type.OBJECT,
                    properties: { ids: { type: Type.ARRAY, items: { type: Type.INTEGER } } }
                }
            }
        },
        searchConfigs: {
            handler: ({ term }) => {
                setSearchTerm(term);
                return `Filtered configs by term: ${term}`;
            },
            schema: {
                description: "Search/Filter configurations by name.",
                parameters: {
                    type: Type.OBJECT,
                    properties: { term: { type: Type.STRING } },
                    required: ["term"]
                }
            }
        }
    }
  }), [configs, selectedIds]));

  return (
    <div className="h-full flex flex-col bg-gray-50 p-4 md:p-6 overflow-hidden">
      {/* Header & Toolbar */}
      <div className="mb-4 space-y-4">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 md:gap-0 min-h-[40px]">
            <div className="flex items-center gap-3 w-full md:w-auto">
                <h2 className="text-lg font-semibold text-gray-800">策略配置管理</h2>
                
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
            
            <div className="flex items-center gap-2 w-full md:w-auto">
                 <div className="relative flex-1 max-w-sm">
                    <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <input 
                        type="text" 
                        placeholder="搜索配置..." 
                        className="flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 pl-9 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                    {searchTerm && (
                        <button onClick={() => setSearchTerm('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                            <X size={14} />
                        </button>
                    )}
                </div>
                 <button 
                    onClick={handleAdd}
                    className="flex items-center gap-2 bg-primary text-white px-3 py-1.5 rounded text-sm font-medium hover:bg-primary-hover transition-colors shadow-sm whitespace-nowrap"
                 >
                    <Plus size={16} />
                    新建
                 </button>
            </div>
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
                <th className="px-6 py-3 font-medium w-20">ID</th>
                <th className="px-6 py-3 font-medium">配置名称</th>
                <th className="px-6 py-3 font-medium w-24">版本</th>
                <th className="px-6 py-3 font-medium w-32">搜索类型</th>
                <th className="px-6 py-3 font-medium">运行参数</th>
                <th className="px-6 py-3 font-medium w-48 text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredConfigs.map((config, index) => {
                const isSelected = selectedIds.includes(config.id);
                return (
                  <tr 
                    key={config.id} 
                    data-index={index}
                    className={`
                        transition-colors group cursor-pointer
                        ${isSelected ? 'bg-blue-50/60' : 'hover:bg-gray-50'}
                    `}
                    onClick={(e) => {
                        // Standard row selection logic
                        if (e.shiftKey) handleSelect(config.id, 'range');
                        else if (e.ctrlKey || e.metaKey) handleSelect(config.id, 'toggle');
                        else handleSelect(config.id, 'single');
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
                  <td className="px-6 py-3 text-gray-400 font-mono">#{config.id}</td>
                  <td className="px-6 py-3 font-medium text-gray-800">
                    <div className="flex items-center gap-2">
                        {config.name}
                        {config.id === 101 && <Badge color="green">默认</Badge>}
                    </div>
                  </td>
                  <td className="px-6 py-3">
                    <Badge color="blue">{config.version}</Badge>
                  </td>
                  <td className="px-6 py-3">
                    {config.searchType === 'player' ? '球员卡' : '化学卡'}
                  </td>
                  <td className="px-6 py-3 text-gray-500 text-xs">
                    <div className="flex flex-col gap-1">
                      <span>搜索: {config.totalSearchCount}次</span>
                      <span>买卡: {config.buyCount === -1 ? '无限' : config.buyCount}次</span>
                    </div>
                  </td>
                  <td 
                    className="px-6 py-3 text-right"
                  >
                    <div className="flex items-center justify-end gap-2">
                      <button 
                        type="button"
                        onClick={(e) => { e.stopPropagation(); handleDuplicate(config); }}
                        className="p-1.5 text-gray-500 hover:bg-gray-100 hover:text-primary rounded transition-colors"
                        title="复制配置"
                      >
                        <Copy size={14} className="pointer-events-none" />
                      </button>
                      <button 
                        type="button"
                        onClick={(e) => { e.stopPropagation(); handleEdit(config); }}
                        className="flex items-center gap-1 text-primary hover:bg-primary-bg px-2 py-1 rounded transition-colors text-xs"
                      >
                        <Edit3 size={14} className="pointer-events-none" />
                        编辑
                      </button>
                      <button 
                        type="button"
                        onClick={(e) => { 
                          e.stopPropagation(); 
                          handleDelete(config.id); 
                        }}
                        className="flex items-center gap-1 text-red-600 hover:bg-red-50 border border-transparent hover:border-red-100 px-2 py-1 rounded transition-all text-xs"
                      >
                        <Trash2 size={14} className="pointer-events-none" />
                        删除
                      </button>
                    </div>
                  </td>
                </tr>
              );
             })}
              {filteredConfigs.length === 0 && (
                 <tr>
                    <td colSpan={7} className="text-center py-12 text-gray-400">
                       <div className="flex flex-col items-center gap-2">
                          <Search size={24} className="opacity-20" />
                          <span>未找到相关配置</span>
                       </div>
                    </td>
                 </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="p-3 border-t border-gray-200 bg-gray-50 text-xs text-muted-foreground flex justify-between items-center">
           <span>共 {filteredConfigs.length} 个配置</span>
           {selectedIds.length > 0 && <span>已选 {selectedIds.length} 项</span>}
        </div>
      </div>

      <ConfigEditorModal
        open={isModalOpen}
        initialValues={editingConfig}
        onCancel={() => setIsModalOpen(false)}
        onSave={handleSave}
      />
    </div>
  );
};

export default ConfigManager;