import React, { useEffect, useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { GameConfigDetail } from '../types';
import { Info, X, ChevronDown, Check, Minus, Plus, Sparkles, Loader2, ShieldAlert } from 'lucide-react';
import { GoogleGenAI } from "@google/genai";

interface ConfigEditorModalProps {
  open: boolean;
  initialValues?: GameConfigDetail;
  onCancel: () => void;
  onSave: (values: GameConfigDetail) => void;
}

// --- UI Components mimicking shadcn/ui ---

const Label: React.FC<{ children: React.ReactNode; className?: string; required?: boolean }> = ({ children, className, required }) => (
  <label className={`text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 flex items-center gap-1 ${className || ''}`}>
    {children}
    {required && <span className="text-destructive">*</span>}
  </label>
);

const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={`flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 ${className || ''}`}
        ref={ref}
        {...props}
      />
    )
  }
)
Input.displayName = "Input"

// Improved NumberInput with local state for better typing UX
const NumberInput: React.FC<{
  value?: number;
  onChange: (value: number) => void;
  step?: number;
  min?: number;
  max?: number;
  prefix?: React.ReactNode;
  suffix?: React.ReactNode;
  className?: string;
  placeholder?: string;
  disabled?: boolean;
}> = ({ value, onChange, step = 1, min, max, prefix, suffix, className, placeholder, disabled }) => {
  
  const [localValue, setLocalValue] = useState(value?.toString() || '');

  useEffect(() => {
    setLocalValue(value?.toString() || '');
  }, [value]);

  const commitValue = (valStr: string) => {
    if (valStr === '' || valStr === '-') {
       setLocalValue(value?.toString() || '');
       return;
    }
    let num = parseFloat(valStr);
    if (isNaN(num)) {
       setLocalValue(value?.toString() || '');
       return;
    }
    
    // Clamp
    if (min !== undefined && num < min) num = min;
    if (max !== undefined && num > max) num = max;
    
    // Round to 2 decimals to avoid float precision issues
    num = Math.round(num * 100) / 100;

    onChange(num);
    setLocalValue(num.toString());
  };

  const handleBlur = () => {
    commitValue(localValue);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.currentTarget.blur();
    }
  };

  const increment = () => {
    if (disabled) return;
    const current = parseFloat(localValue) || 0;
    commitValue((current + step).toString());
  };

  const decrement = () => {
    if (disabled) return;
    const current = parseFloat(localValue) || 0;
    commitValue((current - step).toString());
  };

  return (
    <div className={`flex h-9 w-full rounded-md border border-input bg-transparent shadow-sm ring-offset-background focus-within:ring-1 focus-within:ring-ring overflow-hidden ${disabled ? 'opacity-50 cursor-not-allowed' : ''} ${className || ''}`}>
      <button
        type="button"
        className="flex h-full w-9 shrink-0 items-center justify-center border-r border-input bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground disabled:cursor-not-allowed transition-colors focus:outline-none"
        onClick={decrement}
        disabled={disabled || (min !== undefined && (parseFloat(localValue) || 0) <= min)}
        tabIndex={-1}
      >
        <Minus size={12} />
      </button>
      
      <div className="relative flex-1 h-full min-w-0 bg-background">
        {prefix && (
          <div className="absolute left-2.5 top-0 bottom-0 flex items-center pointer-events-none text-muted-foreground select-none text-xs">
            {prefix}
          </div>
        )}
        <input
          type="number"
          className="flex h-full w-full bg-transparent px-3 py-1 text-center text-sm placeholder:text-muted-foreground focus:outline-none disabled:cursor-not-allowed [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
          style={{ 
             paddingLeft: prefix ? '2rem' : undefined, 
             paddingRight: suffix ? '3rem' : undefined 
          }}
          value={localValue}
          onChange={(e) => setLocalValue(e.target.value)}
          onBlur={handleBlur}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          disabled={disabled}
        />
        {suffix && (
          <div className="absolute right-3 top-0 bottom-0 flex items-center pointer-events-none text-muted-foreground text-xs select-none">
            {suffix}
          </div>
        )}
      </div>

      <button
        type="button"
        className="flex h-full w-9 shrink-0 items-center justify-center border-l border-input bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground disabled:cursor-not-allowed transition-colors focus:outline-none"
        onClick={increment}
        disabled={disabled || (max !== undefined && (parseFloat(localValue) || 0) >= max)}
        tabIndex={-1}
      >
        <Plus size={12} />
      </button>
    </div>
  );
};

interface SelectOption {
    value: string;
    label: string;
}

const CustomSelect: React.FC<{
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
}> = ({ value, options, onChange, placeholder = "请选择", className, disabled }) => {
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [coords, setCoords] = useState({ top: 0, left: 0, width: 0 });
  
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
    // Delay adding click listener to prevent immediate closing
    const timer = setTimeout(() => window.addEventListener('click', handleClick), 0);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('click', handleClick);
    };
  }, [isOpen]);

  const toggleOpen = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (disabled) return;
    if (isOpen) {
      setIsOpen(false);
      return;
    }
    
    if (triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      setCoords({
        top: rect.bottom + 4,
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
        disabled={disabled}
        className={`flex h-9 w-full items-center justify-between rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring disabled:cursor-not-allowed disabled:opacity-50 ${className || ''}`}
      >
        <span className={`truncate ${!selectedOption ? 'text-muted-foreground' : ''}`}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown size={14} className={`text-muted-foreground/50 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && createPortal(
        <div 
          className="fixed z-[9999] bg-popover text-popover-foreground rounded-md border border-border shadow-md animate-scale-in flex flex-col p-1 overflow-y-auto"
          style={{ 
            top: coords.top, 
            left: coords.left, 
            width: coords.width,
            maxHeight: '300px'
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {options.map((option) => (
            <div
              key={option.value}
              onClick={() => {
                onChange(option.value);
                setIsOpen(false);
              }}
              className={`
                relative flex cursor-default select-none items-center rounded-sm py-1.5 pl-2 pr-8 text-sm outline-none transition-colors data-[disabled]:pointer-events-none data-[disabled]:opacity-50
                ${option.value === value ? 'bg-accent text-accent-foreground' : 'hover:bg-accent hover:text-accent-foreground'}
              `}
            >
              <span className="font-medium truncate">{option.label}</span>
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

const Switch: React.FC<{ checked: boolean; onChange: (checked: boolean) => void; label?: string }> = ({ checked, onChange, label }) => (
  <div className="flex items-center justify-between rounded-lg border border-border p-3 shadow-sm bg-card transition-all hover:bg-accent/5">
    {label && <span className="text-sm font-medium text-foreground">{label}</span>}
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`
        peer inline-flex h-[20px] w-[36px] shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50
        ${checked ? 'bg-primary' : 'bg-input'}
      `}
    >
      <span
        className={`
          pointer-events-none block h-4 w-4 rounded-full bg-background shadow-lg ring-0 transition-transform 
          ${checked ? 'translate-x-4' : 'translate-x-0'}
        `}
      />
    </button>
  </div>
);

const SegmentedControl: React.FC<{ 
  options: { value: string; label: string }[]; 
  value: string; 
  onChange: (val: any) => void 
}> = ({ options, value, onChange }) => {
  return (
    <div className="inline-flex h-9 items-center justify-center rounded-md bg-muted p-1 text-muted-foreground w-full">
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          className={`
            inline-flex items-center justify-center whitespace-nowrap rounded-sm px-3 py-1 text-sm font-medium ring-offset-background transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 flex-1 h-full
            ${value === opt.value ? 'bg-background text-foreground shadow-sm' : 'hover:bg-background/50 hover:text-foreground'}
          `}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
};

const SectionHeader: React.FC<{ title: string }> = ({ title }) => (
  <div className="flex items-center gap-2 mb-4 mt-6 first:mt-2">
    <div className="h-4 w-1 bg-primary rounded-full" />
    <h4 className="font-semibold text-foreground tracking-tight text-sm">{title}</h4>
  </div>
);

const FormItem: React.FC<{ label: React.ReactNode; children: React.ReactNode; className?: string; description?: string; required?: boolean }> = ({ label, children, className = "", description, required }) => (
  <div className={`space-y-2 ${className}`}>
    <Label required={required}>{label}</Label>
    {children}
    {description && <p className="text-[0.8rem] text-muted-foreground">{description}</p>}
  </div>
);

// --- Main Modal ---

const ConfigEditorModal: React.FC<ConfigEditorModalProps> = ({ open, initialValues, onCancel, onSave }) => {
  const [formData, setFormData] = useState<Partial<GameConfigDetail>>({});
  const [aiPrompt, setAiPrompt] = useState('');
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [isAiAuditing, setIsAiAuditing] = useState(false);
  const [auditResult, setAuditResult] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      if (initialValues) {
        setFormData(JSON.parse(JSON.stringify(initialValues)));
      } else {
        setFormData({
          name: '',
          searchType: 'player',
          isCardHanging: true,
          fbCheckPrice: false,
          autoLogout: true,
          useLibrary: false,
          fbPlatform: 'PS',
          fbUrl: '',
          maxSearchPrice: 0,
          deviationLevel: 2,
          minSearchPriceRange: [150, 1050],
          sellLevel: 1,
          profitRequirement: 100,
          totalSearchCount: 1000,
          buyCount: -1,
          delayStart: 600,
          smartSearch: 1,
          searchCeilingPrice: 5000000,
          sleepTimeRange: [6, 11],
          longSleepInterval: 700,
          shortSleepInterval: 110,
        });
      }
      setAiPrompt('');
      setAuditResult(null);
    }
  }, [open, initialValues]);

  // Handle Escape key and body scroll lock
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCancel();
      }
    };

    if (open) {
      document.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    }

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [open, onCancel]);

  const handleAiGenerate = async () => {
    if (!aiPrompt.trim()) return;
    setIsAiLoading(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const model = ai.models;
      
      const schemaPrompt = `
        You are a configuration generator for a game trading bot. 
        Based on the user's description, generate a JSON object matching the 'GameConfigDetail' interface.
        
        The interface is:
        interface GameConfigDetail {
          name: string; // Give it a creative name based on the strategy
          isCardHanging: boolean;
          fbCheckPrice: boolean;
          autoLogout: boolean;
          searchType: 'player' | 'chemistry';
          useLibrary: boolean;
          chemistryStyle?: string; // e.g. 'Hunter', 'Shadow', 'Engine', 'Anchor'
          fbPlatform: string; // 'PS', 'PC', 'XBOX'
          fbUrl: string;
          maxSearchPrice: number;
          deviationLevel: number; // 0-10
          minSearchPriceRange: [number, number]; // e.g. [150, 1050]
          sellLevel: number;
          profitRequirement: number;
          totalSearchCount: number;
          buyCount: number; // -1 for infinite
          delayStart: number; // seconds
          smartSearch: number; // 0-10
          searchCeilingPrice: number;
          sleepTimeRange: [number, number]; // e.g. [5, 15]
          longSleepInterval: number;
          shortSleepInterval: number;
        }

        User Request: "${aiPrompt}"

        Return ONLY the JSON object. Do not include markdown formatting or explanations.
      `;

      const response = await model.generateContent({
        model: 'gemini-3-flash-preview',
        contents: schemaPrompt,
      });

      let jsonStr = response.text || '';
      // Clean up markdown code blocks if present
      jsonStr = jsonStr.replace(/```json/g, '').replace(/```/g, '').trim();
      
      const generatedConfig = JSON.parse(jsonStr);
      
      // Merge with existing defaults to ensure safety
      setFormData(prev => ({
        ...prev,
        ...generatedConfig,
        id: prev.id, // Keep original ID if editing
        version: prev.version // Keep original version
      }));
      
    } catch (e) {
      console.error("AI Generation failed:", e);
      alert("AI 生成配置失败，请重试。");
    } finally {
      setIsAiLoading(false);
    }
  };

  const handleAiAudit = async () => {
    setIsAiAuditing(true);
    setAuditResult(null);
    try {
        const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
        const model = ai.models;
        const configStr = JSON.stringify(formData, null, 2);

        const prompt = `
        You are an Anti-Ban Specialist and Risk Auditor for an automation bot.
        Analyze the following JSON configuration for potential risks of account banning or inefficiency.
        
        Configuration:
        ${configStr}

        Analysis Requirements:
        1. Check 'sleepTimeRange'. If too short (e.g., < 5s), it's high risk.
        2. Check 'totalSearchCount'. If too high (> 2000), it's risky.
        3. Check 'buyCount'. If -1 (infinite), warn about coin depletion or detection.
        4. Provide a "Risk Score" (1-10, 10 is safest).
        5. Provide a concise summary in Chinese (Simplified).

        Output Format (Markdown):
        **风险评分**: X/10
        **关键发现**:
        - Point 1
        - Point 2
        **优化建议**:
        - Suggestion 1
        `;

        const response = await model.generateContent({
            model: 'gemini-3-flash-preview',
            contents: prompt,
        });

        setAuditResult(response.text || "无法生成审计报告。");
    } catch (error) {
        console.error("AI Audit failed:", error);
        setAuditResult("AI 服务暂时不可用。");
    } finally {
        setIsAiAuditing(false);
    }
  };

  if (!open) return null;

  const handleChange = (key: keyof GameConfigDetail, value: any) => {
    setFormData(prev => ({ ...prev, [key]: value }));
  };

  const handleArrayChange = (key: keyof GameConfigDetail, index: number, value: any) => {
    setFormData(prev => {
      const arr = [...(prev[key] as any[])];
      arr[index] = Number(value);
      return { ...prev, [key]: arr };
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name) return;
    onSave(formData as GameConfigDetail);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center p-0 sm:p-4">
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-background/80 backdrop-blur-sm transition-all duration-100 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0"
        onClick={onCancel}
      />
      
      {/* Modal Container */}
      <div className="relative flex flex-col w-full max-w-3xl bg-background border-t sm:border border-border shadow-lg sm:rounded-lg h-[95vh] sm:h-auto sm:max-h-[85vh] transition-all duration-200 animate-in fade-in zoom-in-95 slide-in-from-bottom-10 sm:slide-in-from-bottom-0">
        
        {/* Header */}
        <div className="flex flex-col space-y-1.5 p-4 sm:p-6 border-b border-border shrink-0">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold leading-none tracking-tight">
              {initialValues ? '编辑配置' : '新建配置'}
            </h2>
            <button 
              onClick={onCancel}
              className="rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none data-[state=open]:bg-accent data-[state=open]:text-muted-foreground"
            >
              <X className="h-4 w-4" />
              <span className="sr-only">Close</span>
            </button>
          </div>
          <p className="text-sm text-muted-foreground">
            配置自动交易机器人的运行参数和搜索策略。
          </p>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto min-h-0 p-4 sm:p-6 space-y-6">
          
          {/* AI Assistant Section */}
          <div className="rounded-lg border border-indigo-100 bg-indigo-50/50 p-4 space-y-3">
             <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-indigo-700 font-medium text-sm">
                    <Sparkles size={16} />
                    <span>AI 智能配置助手</span>
                </div>
                {/* Audit Button */}
                <button
                    onClick={handleAiAudit}
                    disabled={isAiAuditing}
                    className="flex items-center gap-1.5 text-xs bg-white border border-indigo-200 text-indigo-700 px-2 py-1 rounded hover:bg-indigo-50 transition-colors disabled:opacity-50"
                >
                    {isAiAuditing ? <Loader2 size={12} className="animate-spin" /> : <ShieldAlert size={12} />}
                    风险评估
                </button>
             </div>

             {/* Audit Result Box */}
             {auditResult && (
                <div className="bg-white p-3 rounded border border-indigo-100 text-xs text-slate-700 leading-relaxed animate-in fade-in zoom-in-95">
                    <div className="flex justify-between items-start mb-1">
                        <span className="font-semibold text-indigo-800">评估报告:</span>
                        <button onClick={() => setAuditResult(null)} className="text-gray-400 hover:text-gray-600"><X size={12}/></button>
                    </div>
                    <div className="whitespace-pre-line">{auditResult}</div>
                </div>
             )}

             <div className="flex flex-col sm:flex-row gap-2">
                <input 
                  type="text" 
                  placeholder="例如：激进的低成本球员卡搜索策略，高利润要求" 
                  className="flex h-9 w-full rounded-md border border-indigo-200 bg-white px-3 py-1 text-sm shadow-sm transition-colors placeholder:text-indigo-300 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-indigo-400"
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleAiGenerate()}
                />
                <button 
                  onClick={handleAiGenerate}
                  disabled={isAiLoading || !aiPrompt.trim()}
                  className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-indigo-600 text-white hover:bg-indigo-700 h-9 px-4 shadow-sm w-full sm:w-auto"
                >
                  {isAiLoading ? <Loader2 size={16} className="animate-spin" /> : '生成'}
                </button>
             </div>
          </div>

          <div className="space-y-4">
            <FormItem label="配置名称" required>
              <Input 
                value={formData.name || ''} 
                onChange={e => handleChange('name', e.target.value)} 
                placeholder="例如：低风险收益策略 v2.1"
                className="font-medium"
              />
            </FormItem>
          </div>

          {/* Section 1: Basic */}
          <div className="space-y-4">
            <SectionHeader title="基础设置" />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Switch 
                label="是否挂卡" 
                checked={formData.isCardHanging || false} 
                onChange={v => handleChange('isCardHanging', v)} 
              />
              <Switch 
                label="FB查价" 
                checked={formData.fbCheckPrice || false} 
                onChange={v => handleChange('fbCheckPrice', v)} 
              />
              <Switch 
                label="主动注销" 
                checked={formData.autoLogout || false} 
                onChange={v => handleChange('autoLogout', v)} 
              />
            </div>
          </div>

          {/* Section 2: Search Conditions */}
          <div className="space-y-4">
            <SectionHeader title="搜索条件" />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              
              <FormItem label="搜索类型" className="col-span-1 md:col-span-2">
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                    <div className="w-full md:w-1/2">
                        <SegmentedControl 
                            options={[
                                { value: 'player', label: '球员卡' },
                                { value: 'chemistry', label: '化学卡' }
                            ]}
                            value={formData.searchType || 'player'}
                            onChange={v => handleChange('searchType', v)}
                        />
                    </div>
                    <div className="flex items-center gap-2 mt-1 sm:mt-0">
                        <input 
                            type="checkbox" 
                            id="useLibrary"
                            className="shadcn-checkbox w-4 h-4"
                            checked={formData.useLibrary || false}
                            onChange={e => handleChange('useLibrary', e.target.checked)}
                        />
                        <label htmlFor="useLibrary" className="text-sm font-medium leading-none cursor-pointer">使用卡库</label>
                    </div>
                </div>
              </FormItem>

              {formData.searchType === 'chemistry' && (
                <FormItem label="化学卡样式" className="col-span-1 md:col-span-2">
                  <CustomSelect 
                    value={formData.chemistryStyle || ''} 
                    onChange={v => handleChange('chemistryStyle', v)}
                    options={[
                      { value: 'Hunter', label: 'Hunter 猎人' },
                      { value: 'Shadow', label: 'Shadow 影子' },
                      { value: 'Engine', label: 'Engine 引擎' },
                      { value: 'Anchor', label: 'Anchor 锚' },
                    ]}
                  />
                </FormItem>
              )}

              <FormItem label="FB 平台 / URL">
                 <div className="flex gap-2">
                    <div className="w-24 shrink-0">
                      <CustomSelect 
                          value={formData.fbPlatform || 'PS'} 
                          onChange={v => handleChange('fbPlatform', v)}
                          options={[
                            { value: 'PS', label: 'PS' },
                            { value: 'PC', label: 'PC' },
                            { value: 'XBOX', label: 'XBOX' },
                          ]}
                      />
                    </div>
                    <Input 
                        value={formData.fbUrl || ''} 
                        onChange={e => handleChange('fbUrl', e.target.value)} 
                        placeholder="https://..."
                    />
                 </div>
              </FormItem>

              <FormItem label="最高搜索价">
                <NumberInput 
                  value={formData.maxSearchPrice} 
                  onChange={v => handleChange('maxSearchPrice', v)}
                  step={100}
                  min={0}
                  prefix="💰"
                />
              </FormItem>

              <FormItem label="价格偏差等级">
                <NumberInput 
                    value={formData.deviationLevel} 
                    onChange={v => handleChange('deviationLevel', v)} 
                    step={1}
                    min={0}
                    max={10}
                />
              </FormItem>

              <FormItem label="最小搜索价格区间" className="col-span-1 md:col-span-2">
                <div className="flex items-center gap-2">
                  <NumberInput 
                    value={formData.minSearchPriceRange?.[0]} 
                    onChange={v => handleArrayChange('minSearchPriceRange', 0, v)}
                    step={50}
                    min={0}
                    placeholder="Min"
                  />
                  <span className="text-muted-foreground">-</span>
                  <NumberInput 
                    value={formData.minSearchPriceRange?.[1]} 
                    onChange={v => handleArrayChange('minSearchPriceRange', 1, v)}
                    step={50}
                    min={0}
                    placeholder="Max"
                  />
                </div>
              </FormItem>
            </div>
          </div>

          {/* Section 3: Sell & Profit */}
          <div className="space-y-4">
            <SectionHeader title="出售规则" />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
               <FormItem label="出售等级">
                  <NumberInput 
                    value={formData.sellLevel} 
                    onChange={v => handleChange('sellLevel', v)}
                    step={1}
                    min={1}
                  />
               </FormItem>
               <FormItem label="最小利润要求">
                  <NumberInput 
                    value={formData.profitRequirement} 
                    onChange={v => handleChange('profitRequirement', v)}
                    step={50}
                    min={0}
                    prefix="+"
                    suffix="Coins"
                  />
               </FormItem>
            </div>
          </div>

          {/* Section 4: Run Parameters */}
          <div className="space-y-4">
             <SectionHeader title="运行参数" />
             <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormItem label="单轮搜索次数">
                    <NumberInput 
                        value={formData.totalSearchCount} 
                        onChange={v => handleChange('totalSearchCount', v)}
                        step={100}
                        min={0}
                    />
                </FormItem>
                <FormItem label="最大购买数量 (-1 无限)">
                    <NumberInput 
                        value={formData.buyCount} 
                        onChange={v => handleChange('buyCount', v)}
                        step={1}
                        min={-1}
                    />
                </FormItem>
                <FormItem label="启动延迟">
                    <NumberInput 
                        value={formData.delayStart} 
                        onChange={v => handleChange('delayStart', v)}
                        step={10}
                        min={0}
                        suffix="秒"
                    />
                </FormItem>
                <FormItem label="智能搜索系数">
                    <NumberInput 
                        value={formData.smartSearch} 
                        onChange={v => handleChange('smartSearch', v)}
                        step={1}
                        min={0}
                        max={10}
                    />
                </FormItem>
                <FormItem label="搜索价格上限" className="col-span-1 md:col-span-2">
                    <NumberInput 
                        value={formData.searchCeilingPrice} 
                        onChange={v => handleChange('searchCeilingPrice', v)}
                        step={1000}
                        min={0}
                        prefix="Max"
                    />
                </FormItem>
             </div>
          </div>

          {/* Section 5: Safety */}
          <div className="space-y-4">
             <SectionHeader title="安全防封" />
             <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormItem label="随机休眠区间" className="col-span-1 md:col-span-2">
                    <div className="flex items-center gap-2">
                        <NumberInput 
                            value={formData.sleepTimeRange?.[0]} 
                            onChange={v => handleArrayChange('sleepTimeRange', 0, v)}
                            step={1}
                            min={0}
                            suffix="秒"
                        />
                        <span className="text-muted-foreground">-</span>
                        <NumberInput 
                            value={formData.sleepTimeRange?.[1]} 
                            onChange={v => handleArrayChange('sleepTimeRange', 1, v)}
                            step={1}
                            min={0}
                            suffix="秒"
                        />
                    </div>
                </FormItem>
                <FormItem label="长休眠间隔 (次)">
                    <NumberInput 
                        value={formData.longSleepInterval} 
                        onChange={v => handleChange('longSleepInterval', v)}
                        step={50}
                        min={0}
                    />
                </FormItem>
                <FormItem label="短休眠间隔 (次)">
                    <NumberInput 
                        value={formData.shortSleepInterval} 
                        onChange={v => handleChange('shortSleepInterval', v)}
                        step={10}
                        min={0}
                    />
                </FormItem>
             </div>
          </div>

        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 p-4 sm:p-6 border-t border-border bg-muted/20 shrink-0 sm:rounded-b-lg">
          <button
            onClick={onCancel}
            className="inline-flex items-center justify-center rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 border border-input bg-background hover:bg-accent hover:text-accent-foreground h-9 px-4 py-2"
          >
            取消
          </button>
          <button
            onClick={handleSubmit}
            className="inline-flex items-center justify-center rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-9 px-4 py-2"
          >
            保存配置
          </button>
        </div>

      </div>
    </div>
  );
};

export default ConfigEditorModal;