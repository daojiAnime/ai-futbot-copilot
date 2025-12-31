import { LogEntry } from '../types';

export const generateLog = (groupId?: number): LogEntry => {
  const levels = ['INFO', 'INFO', 'INFO', 'SUCCESS', 'WARNING', 'ERROR'] as const;
  const actions = ['尝试登录', '检查背包库存', '完成日常任务', '接收数据包', 'Ping 检测', '发起交易请求', '同步账号数据', '检测到验证码'];
  const level = levels[Math.floor(Math.random() * levels.length)];
  
  return {
    id: Math.random().toString(36).substr(2, 9),
    timestamp: new Date().toISOString(),
    level,
    message: `${actions[Math.floor(Math.random() * actions.length)]} - 响应时间 ${Math.floor(Math.random() * 200)}ms`,
    groupId
  };
};

export const formatTime = (isoString: string) => {
  const date = new Date(isoString);
  return date.toLocaleTimeString('zh-CN', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
};