/**
 * @file ai-copilot.tsx
 * @description Core AI Agent Architecture (Headless Copilot).
 * 
 * !!! STRICT UPDATE POLICY !!!
 * 1. DO NOT remove the `useRef` Proxy pattern in `useAICopilot`. 
 *    This is critical to prevent infinite re-registration loops caused by React dependency updates.
 * 2. DO NOT remove the Context Registry mechanism.
 * 3. All new UI components requiring AI control MUST register via `useAICopilot`.
 * 4. Ensure the `AICopilotWidget` always has access to the latest state snapshots via the proxy.
 * 5. When opening the Copilot, it MUST display available capabilities (Contexts & Actions) to the user.
 */

import React, { createContext, useContext, useState, useCallback, useEffect, useRef, useMemo } from 'react';
import { GoogleGenAI, Content, Part } from "@google/genai";
import { Sparkles, Send, Loader2, Bot, X, ChevronDown, ChevronRight, Command, BrainCircuit, CheckCircle2, Terminal } from 'lucide-react';
import markdownit from 'markdown-it';

const md = markdownit({ html: true, breaks: true });

// --- Types ---

export interface ActionSchema {
  description: string;
  parameters: any; // JSON Schema for parameters
}

export interface CopilotAction {
  handler: (args: any) => Promise<string | void> | string | void;
  schema: ActionSchema;
}

export interface CopilotContextSpec {
  name: string; // Component/Page Name (e.g., "TaskDashboard")
  description: string; // What this context is about
  getSnapshot: () => any; // Function to get current state for AI context
  actions: Record<string, CopilotAction>; // Available tools
}

interface CopilotStore {
  contexts: Record<string, CopilotContextSpec>;
  register: (id: string, spec: CopilotContextSpec) => void;
  unregister: (id: string) => void;
  
  // Global Control
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  
  // Method to trigger AI query from anywhere
  triggerQuery: (query: string) => void;
  _pendingQuery: string | null;
  _clearPendingQuery: () => void;
}

// UI Types
interface ProcessStep {
  id: string;
  type: 'thinking' | 'tool_call' | 'tool_result';
  label: string;
  detail?: string;
  status: 'pending' | 'running' | 'done' | 'error';
}

interface MessageItem {
  role: 'user' | 'model';
  text?: string;
  steps?: ProcessStep[]; // Visualization of the agent's thought process
  isThinking?: boolean;
}

// --- Context ---

const CopilotContext = createContext<CopilotStore | null>(null);

export const CopilotProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [contexts, setContexts] = useState<Record<string, CopilotContextSpec>>({});
  const [isOpen, setIsOpen] = useState(false);
  const [pendingQuery, setPendingQuery] = useState<string | null>(null);

  const register = useCallback((id: string, spec: CopilotContextSpec) => {
    setContexts(prev => {
        if (prev[id] === spec) return prev;
        return { ...prev, [id]: spec };
    });
    console.log(`[Copilot] Registered context: ${id}`);
  }, []);

  const unregister = useCallback((id: string) => {
    setContexts(prev => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    console.log(`[Copilot] Unregistered context: ${id}`);
  }, []);
  
  const triggerQuery = useCallback((query: string) => {
    setIsOpen(true);
    setPendingQuery(query);
  }, []);

  const _clearPendingQuery = useCallback(() => {
    setPendingQuery(null);
  }, []);

  const value = useMemo(() => ({ 
    contexts, 
    register, 
    unregister,
    isOpen,
    setIsOpen,
    triggerQuery,
    _pendingQuery: pendingQuery,
    _clearPendingQuery
  }), [contexts, register, unregister, isOpen, pendingQuery, triggerQuery, _clearPendingQuery]);

  return (
    <CopilotContext.Provider value={value}>
      {children}
    </CopilotContext.Provider>
  );
};

// --- Hook ---

export function useAICopilot(spec: CopilotContextSpec) {
  const store = useContext(CopilotContext);
  const specRef = useRef(spec);

  useEffect(() => {
    specRef.current = spec;
  });

  useEffect(() => {
    if (!store) return;

    const proxyActions: Record<string, CopilotAction> = {};
    
    Object.keys(spec.actions).forEach(key => {
        proxyActions[key] = {
            get schema() {
                return specRef.current.actions[key]?.schema || { description: 'Unknown', parameters: {} };
            },
            handler: (args: any) => {
                const fn = specRef.current.actions[key]?.handler;
                if (fn) return fn(args);
                throw new Error(`Action ${key} not found in current context state.`);
            }
        };
    });

    const proxySpec: CopilotContextSpec = {
        name: spec.name,
        description: spec.description,
        getSnapshot: () => specRef.current.getSnapshot(),
        actions: proxyActions
    };

    store.register(spec.name, proxySpec);
    return () => {
      store.unregister(spec.name);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spec.name, store?.register, store?.unregister]); 
}

// Hook for controlling Copilot from other components
export function useCopilotControl() {
    const store = useContext(CopilotContext);
    return {
        isOpen: store?.isOpen,
        open: () => store?.setIsOpen(true),
        close: () => store?.setIsOpen(false),
        ask: (query: string) => store?.triggerQuery(query)
    };
}

// --- Components: Markdown Renderer ---

const MarkdownRenderer: React.FC<{ content: string, className?: string }> = ({ content, className }) => {
    const html = useMemo(() => md.render(content), [content]);
    return (
        <div 
            className={`markdown-body ${className || ''}`} 
            dangerouslySetInnerHTML={{ __html: html }} 
        />
    );
};

// --- Components: Thinking Chain Visualization ---

const ProcessTimeline: React.FC<{ steps: ProcessStep[], finished: boolean }> = ({ steps, finished }) => {
  const [isExpanded, setIsExpanded] = useState(!finished);

  // Auto-collapse when finished after a delay, but allow user interaction
  useEffect(() => {
    if (finished) {
      const timer = setTimeout(() => setIsExpanded(false), 2000); // Keep open briefly to show completion
      return () => clearTimeout(timer);
    } else {
      setIsExpanded(true);
    }
  }, [finished]);

  if (!steps || steps.length === 0) return null;

  return (
    <div className="mb-3 rounded-md border border-border bg-muted/30 overflow-hidden text-xs">
      <button 
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full flex items-center justify-between px-3 py-2 bg-muted/50 hover:bg-muted transition-colors text-muted-foreground"
      >
        <div className="flex items-center gap-2">
           <BrainCircuit size={14} className={!finished ? "animate-pulse text-indigo-500" : ""} />
           <span className="font-medium">
             {finished ? `已完成 ${steps.length} 个操作` : "AI 思考与执行中..."}
           </span>
        </div>
        {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
      </button>
      
      {isExpanded && (
        <div className="p-3 space-y-3 bg-slate-50/50 dark:bg-slate-900/50">
          {steps.map((step) => (
            <div key={step.id} className="flex gap-3 relative">
              {/* Timeline Line */}
              <div className="absolute left-[7px] top-6 bottom-[-12px] w-px bg-border last:hidden"></div>
              
              {/* Icon */}
              <div className={`
                relative z-10 w-4 h-4 rounded-full flex items-center justify-center shrink-0 mt-0.5
                ${step.status === 'running' ? 'bg-indigo-100 text-indigo-600 ring-2 ring-indigo-50' : 
                  step.status === 'done' ? 'bg-emerald-100 text-emerald-600' : 
                  step.status === 'error' ? 'bg-red-100 text-red-600' : 'bg-gray-100 text-gray-400'}
              `}>
                {step.status === 'running' ? <Loader2 size={10} className="animate-spin" /> : 
                 step.status === 'done' ? <CheckCircle2 size={10} /> :
                 step.status === 'error' ? <X size={10} /> : <div className="w-1.5 h-1.5 rounded-full bg-current" />}
              </div>

              {/* Content */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <span className={`font-medium ${step.status === 'running' ? 'text-indigo-600' : 'text-foreground'}`}>
                    {step.label}
                  </span>
                  <span className="text-[10px] text-muted-foreground uppercase">{step.type.replace('_', ' ')}</span>
                </div>
                {step.detail && (
                  <div className="mt-1 font-mono text-[10px] text-muted-foreground bg-background border border-border rounded px-2 py-1 overflow-x-auto whitespace-pre-wrap">
                    {step.detail}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};


// --- UI Component: The AI Driver Widget ---

export const AICopilotWidget: React.FC = () => {
  const store = useContext(CopilotContext);
  // State controlled by Context now
  const isOpen = store?.isOpen || false;
  const setIsOpen = store?.setIsOpen || (() => {});
  
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Watch for external trigger
  useEffect(() => {
    if (store?._pendingQuery) {
        handleSend(store._pendingQuery);
        store._clearPendingQuery();
    }
  }, [store?._pendingQuery]);

  // Auto-scroll
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isOpen, isLoading]);

  // Helper to safely extract text from response candidates
  const getResponseText = (response: any) => {
    if (response.candidates && response.candidates.length > 0) {
        const parts = response.candidates[0].content?.parts || [];
        // Only join parts that actually have text
        return parts.filter((p: any) => p.text).map((p: any) => p.text).join('');
    }
    return "";
  };

  const handleSend = async (textOverride?: string) => {
    const userMsgText = textOverride || input;
    if (!userMsgText.trim() || !store) return;
    
    if (!textOverride) setInput('');
    setIsLoading(true);

    // 1. UI Setup: Add User Message & Placeholder Model Message
    const newMessages: MessageItem[] = [
      ...messages,
      { role: 'user', text: userMsgText }
    ];
    setMessages(newMessages);

    // Create a placeholder for Model Message (with thinking steps)
    let currentModelMsg: MessageItem = { 
      role: 'model', 
      text: '', 
      steps: [], 
      isThinking: true 
    };

    // Helper to update the current model message in UI
    const updateUI = (updater: (msg: MessageItem) => MessageItem) => {
        currentModelMsg = updater(currentModelMsg);
        setMessages([...newMessages, currentModelMsg]);
    };

    // Initialize UI with empty thinking
    setMessages([...newMessages, currentModelMsg]);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const model = ai.models;
      
      // 2. Gather Tools
      const tools: any[] = [];
      const functionMap: Record<string, (args: any) => any> = {};

      Object.values(store.contexts).forEach(ctx => {
        Object.entries(ctx.actions).forEach(([actionName, actionDef]) => {
          const uniqueName = `${ctx.name}_${actionName}`;
          functionMap[uniqueName] = actionDef.handler;
          tools.push({
            functionDeclarations: [{
                name: uniqueName,
                description: `${actionDef.schema.description} (Context: ${ctx.description})`,
                parameters: actionDef.schema.parameters
            }]
          });
        });
      });

      // 3. Gather Snapshot
      let systemContextStr = "Current App State:\n";
      Object.values(store.contexts).forEach(ctx => {
        try {
            const snap = ctx.getSnapshot();
            const snapStr = JSON.stringify(snap).slice(0, 3000); 
            systemContextStr += `- [${ctx.name}]: ${snapStr}\n`;
        } catch (e) {
            console.warn("Failed to get snapshot", e);
        }
      });

      // 4. Construct Chat History
      const recentHistory: Content[] = messages.slice(-6).map(m => ({
          role: m.role,
          parts: [{ text: m.text || (m.steps && m.steps.length > 0 ? "Processed tools." : "") }]
      }));

      const chatContents: Content[] = [
        ...recentHistory,
        { role: 'user', parts: [{ text: `System Context: ${systemContextStr}\n\nUser Instruction: ${userMsgText}` }] }
      ];

      // --- AGENTIC LOOP (ReAct Pattern) ---
      
      let turnCount = 0;
      const MAX_TURNS = 5; // Max rounds to prevent infinite loops
      let finalResponseText = "";

      while (turnCount < MAX_TURNS) {
        turnCount++;

        // Visual Indication of continued thinking
        if (turnCount > 1) {
             updateUI(msg => ({
                ...msg,
                steps: [...(msg.steps || []), { id: `think_${turnCount}`, type: 'thinking', label: `Thinking (Round ${turnCount})...`, status: 'running' }]
            }));
        }

        const result = await model.generateContent({
            model: 'gemini-3-flash-preview',
            contents: chatContents,
            config: {
                tools: tools,
                systemInstruction: `You are an AI SRE (Site Reliability Engineer) for a Game Command Center.
1. LANGUAGE: Detect the user's language (Chinese or English) and ALWAYS reply in the SAME language.
2. PROCESS:
   - Execute tools to gather data or perform actions.
   - You can chain multiple tool calls if necessary.
   - AFTER execution, you MUST provide a final natural language summary of what happened.
   - DO NOT STOP at the tool output. Interpret the result for the user.
   - Use Markdown for formatting (bold, lists, code blocks).
`
            }
        });

        const fc = result.functionCalls;
        const textPart = getResponseText(result);

        // If we have function calls, we MUST execute them and loop back
        if (fc && fc.length > 0) {
            
            // Mark previous thinking steps as done
            updateUI(msg => ({
                ...msg,
                steps: (msg.steps || []).map(s => s.status === 'running' ? { ...s, status: 'done' } : s)
            }));

            const functionResponses: Part[] = [];

            for (const call of fc) {
                const stepId = Math.random().toString(36);
                
                // Add "Calling" step
                updateUI(msg => ({
                    ...msg,
                    steps: [...(msg.steps || []), {
                        id: stepId,
                        type: 'tool_call',
                        label: `Calling: ${call.name}`,
                        detail: JSON.stringify(call.args),
                        status: 'running'
                    }]
                }));

                const fn = functionMap[call.name];
                let resultString = '';

                if (fn) {
                    try {
                        console.log(`[AI Driver] Executing ${call.name}`, call.args);
                        const output = await fn(call.args);
                        resultString = typeof output === 'string' ? output : JSON.stringify(output);
                        
                        // Mark step as Done
                        updateUI(msg => ({
                            ...msg,
                            steps: (msg.steps || []).map(s => s.id === stepId ? { ...s, status: 'done', label: `Executed ${call.name}` } : s)
                        }));
                    } catch (err: any) {
                        resultString = `Error: ${err.message}`;
                        // Mark step as Error
                        updateUI(msg => ({
                            ...msg,
                            steps: (msg.steps || []).map(s => s.id === stepId ? { ...s, status: 'error', detail: err.message } : s)
                        }));
                    }
                } else {
                    resultString = 'Function not found';
                    updateUI(msg => ({
                        ...msg,
                        steps: (msg.steps || []).map(s => s.id === stepId ? { ...s, status: 'error', detail: 'Function not found' } : s)
                    }));
                }

                functionResponses.push({
                    functionResponse: {
                        name: call.name,
                        response: { result: resultString }
                    }
                });
            }

            // Append interactions to history for the next loop
            chatContents.push({ role: 'model', parts: result.candidates![0].content.parts });
            chatContents.push({ role: 'user', parts: functionResponses });
            
            // CONTINUE LOOP -> Let the model see the results and decide next step (or final answer)
            continue; 
        }

        // If NO function calls, this is the final answer (or just text thought)
        finalResponseText = textPart;
        
        // If we got text, we are likely done.
        break;
      }

      // --- Final UI Update ---
      
      // Fallback if model returns completely empty response after tools
      if (!finalResponseText.trim()) {
          finalResponseText = "已根据指令完成操作 (Model returned no summary).";
      }

      updateUI(msg => ({
        ...msg,
        text: finalResponseText,
        isThinking: false,
        steps: (msg.steps || []).map(s => s.status === 'running' ? { ...s, status: 'done' } : s)
      }));

    } catch (e: any) {
      console.error(e);
      updateUI(msg => ({ ...msg, text: `System Error: ${e.message}`, isThinking: false }));
    } finally {
      setIsLoading(false);
    }
  };

  const activeContexts = store ? Object.values(store.contexts) : [];

  return (
    <div className={`fixed z-[100] transition-all duration-300 ${isOpen ? 'bottom-4 right-4 w-96' : 'bottom-6 right-6 w-auto'}`}>
      
      {!isOpen && (
        <button 
          onClick={() => setIsOpen(true)}
          className="h-14 w-14 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white shadow-xl flex items-center justify-center transition-transform hover:scale-110 active:scale-95 group"
        >
          <Bot size={28} className="group-hover:animate-pulse" />
          <div className="absolute -top-2 -right-2 w-4 h-4 bg-red-500 rounded-full animate-ping" />
          <div className="absolute -top-2 -right-2 w-4 h-4 bg-red-500 rounded-full border-2 border-white" />
        </button>
      )}

      {isOpen && (
        <div className="bg-background border border-border rounded-xl shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-bottom-10 fade-in duration-200 h-[650px] max-h-[85vh]">
          
          <div className="bg-indigo-600 p-3 flex items-center justify-between shrink-0">
             <div className="flex items-center gap-2 text-white font-medium">
                <Sparkles size={16} />
                <span>AI 驾驶员 (SRE)</span>
                {store && <span className="text-[10px] bg-indigo-500 px-1.5 py-0.5 rounded text-indigo-100">{activeContexts.length} 模块</span>}
             </div>
             <div className="flex items-center gap-1">
                <button onClick={() => setIsOpen(false)} className="text-indigo-200 hover:text-white p-1 rounded hover:bg-indigo-500/50">
                    <ChevronDown size={18} />
                </button>
             </div>
          </div>

          <div ref={scrollRef} className="flex-1 overflow-y-auto bg-slate-50 dark:bg-slate-900/50">
             {messages.length === 0 ? (
                // --- Empty State: Capabilities List ---
                <div className="flex flex-col h-full p-4">
                    <div className="flex flex-col items-center justify-center py-6 text-muted-foreground opacity-80 shrink-0">
                        <div className="w-12 h-12 bg-indigo-100 rounded-full flex items-center justify-center mb-3">
                           <Bot size={24} className="text-indigo-600" />
                        </div>
                        <h3 className="font-semibold text-base text-foreground mb-1">系统就绪</h3>
                        <p className="text-xs text-center max-w-[200px]">
                            已挂载 {activeContexts.length} 个上下文。请下达指令。
                        </p>
                    </div>

                    <div className="space-y-3 pb-4">
                        <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider pl-1">
                            <Command size={12} />
                            <span>可用能力</span>
                        </div>
                        
                        {activeContexts.map(ctx => (
                            <div key={ctx.name} className="bg-background border border-border rounded-lg p-3 shadow-sm hover:shadow-md transition-shadow">
                                <div className="flex items-center justify-between mb-1.5">
                                    <span className="font-medium text-sm text-indigo-700 dark:text-indigo-400">{ctx.name}</span>
                                    <span className="text-[10px] bg-indigo-50 text-indigo-600 px-1.5 py-0.5 rounded border border-indigo-100 font-mono">
                                        {Object.keys(ctx.actions).length} Actions
                                    </span>
                                </div>
                                <p className="text-xs text-muted-foreground mb-3 leading-relaxed border-b border-dashed border-gray-100 pb-2">
                                    {ctx.description}
                                </p>
                                <div className="flex flex-wrap gap-1.5">
                                    {Object.keys(ctx.actions).map(action => (
                                        <button 
                                            key={action} 
                                            onClick={() => setInput(`Run ${action} on ${ctx.name}`)}
                                            className="inline-flex items-center px-2 py-1 rounded text-[10px] bg-slate-100 border border-slate-200 text-slate-600 hover:bg-indigo-50 hover:text-indigo-600 hover:border-indigo-200 transition-colors font-mono cursor-pointer"
                                            title={ctx.actions[action].schema?.description}
                                        >
                                            {action}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
             ) : (
                // --- Chat History ---
                <div className="p-4 space-y-4 min-h-full">
                    {messages.map((msg, i) => (
                    <div key={i} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                        
                        {/* 1. Process Timeline (Only for Model) */}
                        {msg.role === 'model' && msg.steps && msg.steps.length > 0 && (
                            <div className="w-[85%] mb-2">
                                <ProcessTimeline steps={msg.steps} finished={!msg.isThinking} />
                            </div>
                        )}

                        {/* 2. Message Bubble (with Markdown support) */}
                        {(msg.text || (msg.isThinking && msg.role === 'model' && (!msg.steps || msg.steps.length === 0))) && (
                            <div className={`max-w-[85%] rounded-lg px-3 py-2 text-sm shadow-sm leading-relaxed overflow-hidden ${
                                msg.role === 'user' 
                                ? 'bg-indigo-600 text-white rounded-br-none' 
                                : 'bg-white border border-border text-foreground rounded-bl-none'
                            }`}>
                                {msg.text ? <MarkdownRenderer content={msg.text} /> : <Loader2 size={16} className="animate-spin text-indigo-500" />}
                            </div>
                        )}
                    </div>
                    ))}
                </div>
             )}
          </div>

          <div className="p-3 bg-background border-t border-border shrink-0">
             <div className="relative">
                <input 
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && handleSend()}
                  placeholder="Ask agent (e.g. 'Why did task 1001 fail?')"
                  className="w-full bg-muted/50 border border-input rounded-md pl-3 pr-10 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500 transition-all"
                  autoFocus
                  disabled={isLoading}
                />
                <button 
                   onClick={() => handleSend()}
                   disabled={isLoading || !input.trim()}
                   className="absolute right-1.5 top-1.5 p-1.5 bg-indigo-600 text-white rounded hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                   <Send size={14} />
                </button>
             </div>
             <div className="text-[10px] text-muted-foreground mt-1.5 flex justify-between px-1">
                <span>Agentic RAG Active</span>
                <span>Gemini 1.5 Flash</span>
             </div>
          </div>
        </div>
      )}
    </div>
  );
};