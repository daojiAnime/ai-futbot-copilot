
export enum TaskStatus {
  STOPPED = 0,
  RUNNING = 1,
  PENDING = 2,
}

export enum NodeStatusState {
  OFFLINE = 0,
  ONLINE = 1,
  BUSY = 2,
  ACTIVE = 3,
}

export interface TaskGroup {
  id: number;
  name: string;
  status: TaskStatus;
  progress: number;
  configId: number;
  nodeId: number;
  user?: string;
  message?: string;
}

export interface GameConfig {
  id: number;
  name: string;
  version: string;
}

export interface GameConfigDetail extends GameConfig {
  // Basic
  isCardHanging: boolean;
  fbCheckPrice: boolean;
  autoLogout: boolean;
  // Search
  searchType: 'player' | 'chemistry';
  useLibrary: boolean;
  chemistryStyle?: string; // e.g., 'Hunter'
  fbPlatform: string;
  fbUrl: string;
  cardCondition?: string;
  maxSearchPrice: number;
  deviationLevel: number;
  minSearchPriceRange: [number, number];
  sellLevel: number;
  profitRequirement: number;
  // Run
  totalSearchCount: number;
  buyCount: number; // -1 for infinite
  delayStart: number;
  smartSearch: number;
  searchCeilingPrice: number;
  sleepTimeRange: [number, number];
  longSleepInterval: number;
  shortSleepInterval: number;
}

export interface GameNode {
  id: number;
  name: string;
  status: NodeStatusState;
  latency: number;
  load: number;
  memory: number;
}

export interface LogEntry {
  id: string;
  timestamp: string;
  level: 'INFO' | 'SUCCESS' | 'WARNING' | 'ERROR';
  message: string;
  groupId?: number;
}

export interface PackResult {
  id: string;
  itemName: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  timestamp: string;
  value: number;
}

export type AccountStatus = 'active' | 'banned' | 'verify' | 'expired' | 'risk';

export interface GameAccount {
  id: number;
  email: string;
  status: AccountStatus;
  coins: number;
  transferProfit: number;
  platform: 'PC' | 'PS' | 'XBOX';
  proxy: string;
  expireDate: string;
  lastLogin: string;
}