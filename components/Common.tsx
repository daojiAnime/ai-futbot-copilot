import React from 'react';

// Ant Design Tag Style (Light Mode)
export const Badge: React.FC<{ children: React.ReactNode; color?: 'green' | 'red' | 'yellow' | 'blue' | 'gray'; pulse?: boolean }> = ({ 
  children, 
  color = 'gray', 
  pulse = false 
}) => {
  const colors = {
    green: 'bg-status-successBg text-status-success border-status-successBorder',
    red: 'bg-status-errorBg text-status-error border-status-errorBorder',
    yellow: 'bg-status-warningBg text-status-warning border-status-warningBorder',
    blue: 'bg-primary-bg text-primary border-blue-200',
    gray: 'bg-gray-100 text-gray-500 border-gray-200',
  };

  return (
    <span className={`inline-flex items-center px-2 py-[2px] rounded text-xs border ${colors[color]} leading-none whitespace-nowrap`}>
      {pulse && <span className="w-1.5 h-1.5 rounded-full bg-current mr-1.5 animate-pulse" />}
      {children}
    </span>
  );
};

// Ant Design Progress Style (Light Mode)
export const ProgressBar: React.FC<{ percent: number; active?: boolean }> = ({ percent, active }) => {
  return (
    <div className="w-full h-[6px] bg-gray-200 rounded-full overflow-hidden">
      <div 
        className={`h-full rounded-full transition-all duration-500 ease-out ${active ? 'bg-primary' : 'bg-gray-400'}`}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
};

interface PanelHeaderProps {
  title: string;
  icon?: React.ReactNode;
  actions?: React.ReactNode;
}

export const PanelHeader: React.FC<PanelHeaderProps> = ({ title, icon, actions }) => (
  <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 bg-white sticky top-0 z-10 shrink-0 h-12">
    <div className="flex items-center gap-2 text-sm font-medium text-gray-800">
      {icon && <span className="text-gray-400">{icon}</span>}
      {title}
    </div>
    <div className="flex items-center gap-2">
      {actions}
    </div>
  </div>
);