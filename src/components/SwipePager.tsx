import React, { useRef, useState } from 'react';

interface SwipePagerProps {
  activeIndex: number;
  onIndexChange: (index: number) => void;
  children: React.ReactNode[];
  disabled?: boolean;
}

export const SwipePager: React.FC<SwipePagerProps> = ({
  activeIndex,
  onIndexChange,
  children,
  disabled = false,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const startRef = useRef<{ x: number; y: number; time: number; locked: 'h' | 'v' | null } | null>(null);
  const [dragOffsetPx, setDragOffsetPx] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const count = children.length;

  const shouldIgnoreTarget = (target: EventTarget | null): boolean => {
    if (!(target instanceof HTMLElement)) return false;
    return Boolean(target.closest('input, textarea, select, [data-no-swipe="true"]'));
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (disabled || e.touches.length !== 1 || shouldIgnoreTarget(e.target)) return;
    startRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
      time: performance.now(),
      locked: null,
    };
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    const start = startRef.current;
    if (!start || e.touches.length !== 1) return;
    const dx = e.touches[0].clientX - start.x;
    const dy = e.touches[0].clientY - start.y;

    if (!start.locked) {
      if (Math.abs(dx) > 10 || Math.abs(dy) > 10) {
        start.locked = Math.abs(dx) > Math.abs(dy) * 1.25 ? 'h' : 'v';
        if (start.locked === 'h') setIsDragging(true);
      }
    }

    if (start.locked === 'h') {
      const atLeftEdge = activeIndex === 0 && dx > 0;
      const atRightEdge = activeIndex === count - 1 && dx < 0;
      setDragOffsetPx(atLeftEdge || atRightEdge ? dx * 0.28 : dx);
    }
  };

  const handleTouchEnd = () => {
    const start = startRef.current;
    startRef.current = null;
    if (!start || start.locked !== 'h') {
      setIsDragging(false);
      setDragOffsetPx(0);
      return;
    }

    const width = containerRef.current?.clientWidth || window.innerWidth || 360;
    const elapsed = Math.max(1, performance.now() - start.time);
    const velocity = Math.abs(dragOffsetPx) / elapsed;
    const threshold = Math.min(90, width * 0.2);

    if (dragOffsetPx < -threshold || (dragOffsetPx < -30 && velocity > 0.45)) {
      if (activeIndex < count - 1) onIndexChange(activeIndex + 1);
    } else if (dragOffsetPx > threshold || (dragOffsetPx > 30 && velocity > 0.45)) {
      if (activeIndex > 0) onIndexChange(activeIndex - 1);
    }

    setIsDragging(false);
    setDragOffsetPx(0);
  };

  return (
    <div
      ref={containerRef}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
      className="relative flex-1 overflow-hidden touch-pan-y"
    >
      <div
        className={`flex h-full w-full ${
          isDragging ? '' : 'transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]'
        }`}
        style={{
          transform: `translate3d(calc(${-activeIndex * 100}% + ${dragOffsetPx}px), 0, 0)`,
        }}
      >
        {children.map((child, idx) => (
          <div key={idx} className="h-full w-full shrink-0 overflow-y-auto overflow-x-hidden">
            {child}
          </div>
        ))}
      </div>
    </div>
  );
};
