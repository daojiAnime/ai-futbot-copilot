import React, { useState, useEffect, useCallback } from 'react';
import { Minus } from 'lucide-react';

// --- Components ---

interface TableCheckboxProps extends React.InputHTMLAttributes<HTMLInputElement> {
  indeterminate?: boolean;
}

export const TableCheckbox: React.FC<TableCheckboxProps> = ({ indeterminate, className = "", ...props }) => {
  const ref = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (ref.current) {
      ref.current.indeterminate = !!indeterminate;
    }
  }, [indeterminate]);

  return (
    <div className="relative flex items-center justify-center w-4 h-4">
      <input
        type="checkbox"
        ref={ref}
        className={`peer appearance-none w-4 h-4 border border-input rounded-[3px] bg-background checked:bg-primary checked:border-primary focus:ring-1 focus:ring-ring transition-all cursor-pointer ${className}`}
        {...props}
      />
      {/* Checkmark Icon */}
      <svg
        className="absolute w-3 h-3 text-primary-foreground pointer-events-none opacity-0 peer-checked:opacity-100 transition-opacity"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <polyline points="20 6 9 17 4 12" />
      </svg>
      {/* Indeterminate Icon */}
      {indeterminate && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none text-primary-foreground">
           <Minus size={12} strokeWidth={4} />
        </div>
      )}
    </div>
  );
};

// --- Hooks ---

export function useSelection<T extends { id: number }>(items: T[], initialSelected: number[] = []) {
  const [selectedIds, setSelectedIds] = useState<number[]>(initialSelected);
  const [lastSelectedId, setLastSelectedId] = useState<number | null>(null);

  const clearSelection = useCallback(() => {
    setSelectedIds([]);
    setLastSelectedId(null);
  }, []);

  const handleSelectAll = useCallback((shouldSelect: boolean) => {
    if (shouldSelect) {
      setSelectedIds(items.map(i => i.id));
    } else {
      setSelectedIds([]);
    }
  }, [items]);

  const handleSelect = useCallback((id: number, method: 'toggle' | 'single' | 'range') => {
    if (method === 'single') {
      setSelectedIds([id]);
      setLastSelectedId(id);
    } 
    else if (method === 'toggle') {
      setSelectedIds(prev => {
        const exists = prev.includes(id);
        if (exists) {
          return prev.filter(i => i !== id);
        } else {
          setLastSelectedId(id);
          return [...prev, id];
        }
      });
    } 
    else if (method === 'range') {
      setSelectedIds(prev => {
        if (prev.length === 0 || lastSelectedId === null) {
          setLastSelectedId(id);
          return [id];
        }

        const currentIndex = items.findIndex(item => item.id === id);
        const anchorIndex = items.findIndex(item => item.id === lastSelectedId);

        if (currentIndex === -1 || anchorIndex === -1) {
             setLastSelectedId(id);
             return [id];
        }

        const start = Math.min(currentIndex, anchorIndex);
        const end = Math.max(currentIndex, anchorIndex);
        
        const rangeIds = items.slice(start, end + 1).map(item => item.id);
        
        return Array.from(new Set([...prev, ...rangeIds]));
      });
    }
  }, [items, lastSelectedId]);

  // REMOVED: The useEffect for "Ghost Selection" cleanup was causing race conditions.
  // We now manually clean up selectedIds in the delete handlers of parent components.

  return {
    selectedIds,
    setSelectedIds,
    handleSelect,
    handleSelectAll,
    clearSelection,
    isAllSelected: items.length > 0 && selectedIds.length === items.length
  };
}

export function useDragSelection<T extends { id: number }>(
  items: T[], 
  selectedIds: number[], 
  setSelectedIds: React.Dispatch<React.SetStateAction<number[]>>,
  onToggle?: (id: number) => void
) {
  const [dragState, setDragState] = useState<{ 
    active: boolean; 
    start: number; 
    initialSelection: number[];
    hasMoved: boolean;
  }>({ 
    active: false, 
    start: -1, 
    initialSelection: [],
    hasMoved: false
  });

  const handlePointerDown = (e: React.PointerEvent, index: number) => {
    if (!e.isPrimary) return;
    
    // CRITICAL: Prevent native drag behavior (ghost images) and text selection.
    // Also prevents the 'click' event from firing, which is why we emulate click in pointerUp.
    e.preventDefault(); 
    
    setDragState({
      active: true,
      start: index,
      initialSelection: [...selectedIds],
      hasMoved: false
    });
  };

  useEffect(() => {
    const handlePointerUp = () => {
      if (dragState.active) {
        // EMULATE CLICK: If we didn't drag/move, treat it as a click toggle.
        if (!dragState.hasMoved && onToggle && items[dragState.start]) {
           onToggle(items[dragState.start].id);
        }
        setDragState(prev => ({ ...prev, active: false }));
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (!dragState.active) return;

      const element = document.elementFromPoint(e.clientX, e.clientY);
      const row = element?.closest('tr[data-index]');
      
      if (row) {
        const currentIndex = parseInt(row.getAttribute('data-index') || '-1');
        if (currentIndex !== -1) {
          // If we are over a different row than start, mark as moved
          if (currentIndex !== dragState.start) {
              setDragState(prev => ({ ...prev, hasMoved: true }));
          }

          const start = Math.min(dragState.start, currentIndex);
          const end = Math.max(dragState.start, currentIndex);
          
          const rangeIds = items.slice(start, end + 1).map(item => item.id);
          const newSelection = Array.from(new Set([...dragState.initialSelection, ...rangeIds]));
          
          setSelectedIds(newSelection);
        }
      }
    };

    if (dragState.active) {
      window.addEventListener('pointerup', handlePointerUp);
      window.addEventListener('pointercancel', handlePointerUp);
      window.addEventListener('pointermove', handlePointerMove);
    }

    return () => {
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
      window.removeEventListener('pointermove', handlePointerMove);
    };
  }, [dragState, items, setSelectedIds, onToggle]);

  return {
    handlePointerDown
  };
}