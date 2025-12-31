
import { GameConfigDetail, GameNode, TaskGroup, TaskStatus, NodeStatusState, GameAccount } from './types';

const DEFAULT_CONFIG_DETAILS = {
  isCardHanging: true,
  fbCheckPrice: false,
  autoLogout: true,
  searchType: 'player' as const,
  useLibrary: false,
  fbPlatform: 'PS',
  fbUrl: '',
  maxSearchPrice: 0,
  deviationLevel: 2,
  minSearchPriceRange: [150, 1050] as [number, number],
  sellLevel: 1,
  profitRequirement: 100,
  totalSearchCount: 1000,
  buyCount: -1,
  delayStart: 600,
  smartSearch: 1,
  searchCeilingPrice: 5000000,
  sleepTimeRange: [6, 11] as [number, number],
  longSleepInterval: 700,
  shortSleepInterval: 110,
};

export const CONFIGS: GameConfigDetail[] = [
  { id: 101, name: '低风险收益策略 v2.1', version: '2.1', ...DEFAULT_CONFIG_DETAILS },
  { id: 102, name: '高回报激进模式', version: '1.4b', ...DEFAULT_CONFIG_DETAILS, searchType: 'chemistry', chemistryStyle: 'Hunter 猎人' },
  { id: 103, name: '2024 活动专用脚本', version: '3.0', ...DEFAULT_CONFIG_DETAILS, buyCount: 50 },
  { id: 104, name: '安全维护模式', version: '1.0', ...DEFAULT_CONFIG_DETAILS, sleepTimeRange: [15, 30] },
];

export const NODES: GameNode[] = [
  { id: 1, name: '华东-电信-01', status: NodeStatusState.ACTIVE, latency: 45, load: 78, memory: 64 },
  { id: 2, name: '华北-联通-04', status: NodeStatusState.ACTIVE, latency: 120, load: 45, memory: 32 },
  { id: 3, name: '亚太-新加坡-02', status: NodeStatusState.BUSY, latency: 210, load: 92, memory: 88 },
  { id: 4, name: '北美-中心-09', status: NodeStatusState.OFFLINE, latency: 0, load: 0, memory: 0 },
  { id: 5, name: '华南-移动-02', status: NodeStatusState.ONLINE, latency: 65, load: 12, memory: 24 },
];

export const INITIAL_GROUPS: TaskGroup[] = Array.from({ length: 1250 }).map((_, i) => ({
  id: 1000 + i,
  name: `账号分组_${(i + 1).toString().padStart(4, '0')}`,
  status: i < 150 ? TaskStatus.RUNNING : i < 200 ? TaskStatus.PENDING : TaskStatus.STOPPED,
  progress: i < 150 ? Math.floor(Math.random() * 80) + 10 : 0,
  configId: 101,
  nodeId: (i % 4) + 1,
  user: '管理员',
  message: i < 150 ? '正在处理批次...' : '空闲中',
}));

export const MOCK_ACCOUNTS: GameAccount[] = Array.from({ length: 15 }).map((_, i) => {
  const statusPool = ['active', 'active', 'active', 'verify', 'expired', 'banned', 'risk'];
  const status = statusPool[i % statusPool.length] as GameAccount['status'];
  
  return {
    id: 2000 + i,
    email: `user.test.${i + 1}@gmail.com`,
    status: status,
    coins: Math.floor(Math.random() * 5000000),
    transferProfit: Math.floor(Math.random() * 200000),
    platform: i % 3 === 0 ? 'PC' : 'PS',
    proxy: `192.168.1.${100 + i}:8080`,
    expireDate: '2024-12-31',
    lastLogin: new Date(Date.now() - Math.random() * 86400000 * 3).toISOString()
  };
});