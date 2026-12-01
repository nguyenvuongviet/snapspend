"use client";

import { Trash2 } from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
  type TouchEvent,
} from "react";

interface SwipeableLogItemProps {
  isOpen: boolean;
  onOpen: () => void;
  onClose: () => void;
  onTap: () => void;
  onDelete: () => void;
  containerClassName?: string;
  children: ReactNode;
}

const ACTION_WIDTH = 84;
const OPEN_THRESHOLD = 45;

export function SwipeableLogItem({
  isOpen,
  onOpen,
  onClose,
  onTap,
  onDelete,
  containerClassName = "rounded-2xl",
  children,
}: SwipeableLogItemProps) {
  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const baseOffsetRef = useRef(0);
  const directionRef = useRef<"none" | "horizontal" | "vertical">("none");
  const didSwipeRef = useRef(false);
  const mouseDownRef = useRef(false);

  const [dragOffset, setDragOffset] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [renderActionLayer, setRenderActionLayer] = useState(isOpen);

  const translateX =
    dragOffset !== null ? dragOffset : isOpen ? -ACTION_WIDTH : 0;
  const progress = Math.min(
    1,
    Math.max(0, Math.abs(translateX) / ACTION_WIDTH),
  );

  useEffect(() => {
    if (isOpen || translateX < -2) {
      setRenderActionLayer(true);
    }
  }, [isOpen, translateX]);

  function beginGesture(clientX: number, clientY: number) {
    startXRef.current = clientX;
    startYRef.current = clientY;
    baseOffsetRef.current = isOpen ? -ACTION_WIDTH : 0;
    directionRef.current = "none";
    didSwipeRef.current = false;
  }

  function updateGesture(clientX: number, clientY: number) {
    const dx = clientX - startXRef.current;
    const dy = clientY - startYRef.current;

    if (directionRef.current === "none") {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      if (Math.abs(dx) > Math.abs(dy)) {
        if (!isOpen && dx > 0) {
          directionRef.current = "vertical";
          return;
        }
        directionRef.current = "horizontal";
        didSwipeRef.current = true;
        setIsDragging(true);
        setRenderActionLayer(true);
      } else {
        directionRef.current = "vertical";
        return;
      }
    }

    if (directionRef.current === "horizontal") {
      const next = Math.max(
        -ACTION_WIDTH,
        Math.min(0, baseOffsetRef.current + dx),
      );
      setDragOffset(next);
    }
  }

  function endGesture() {
    if (directionRef.current === "horizontal" && dragOffset !== null) {
      if (baseOffsetRef.current === 0) {
        if (dragOffset <= -OPEN_THRESHOLD) {
          onOpen();
        } else {
          onClose();
        }
      } else {
        if (dragOffset > -ACTION_WIDTH + 20) {
          onClose();
        } else {
          onOpen();
        }
      }
    }

    directionRef.current = "none";
    mouseDownRef.current = false;
    setIsDragging(false);
    setDragOffset(null);
  }

  function handleTouchStart(e: TouchEvent<HTMLDivElement>) {
    const touch = e.touches[0];
    if (!touch) return;
    beginGesture(touch.clientX, touch.clientY);
  }

  function handleTouchMove(e: TouchEvent<HTMLDivElement>) {
    const touch = e.touches[0];
    if (!touch) return;
    updateGesture(touch.clientX, touch.clientY);
  }

  function handleMouseDown(e: MouseEvent<HTMLDivElement>) {
    if (e.button !== 0) return;
    mouseDownRef.current = true;
    beginGesture(e.clientX, e.clientY);
  }

  function handleMouseMove(e: MouseEvent<HTMLDivElement>) {
    if (!mouseDownRef.current) return;
    updateGesture(e.clientX, e.clientY);
  }

  function handleMouseUp() {
    if (!mouseDownRef.current) return;
    endGesture();
  }

  function handleCardClick() {
    if (didSwipeRef.current) {
      didSwipeRef.current = false;
      return;
    }
    if (isOpen) {
      onClose();
      return;
    }
    onTap();
  }

  return (
    <div className={`relative overflow-hidden ${containerClassName}`}>
      {/* Standalone Rounded-2xl Delete Pill (8px gap from card edge, hidden at 0px) */}
      {renderActionLayer && (
        <div
          className="absolute inset-y-0 right-0 flex w-21 pl-2 py-0.5 items-center justify-end"
          aria-hidden={!isOpen}
        >
          <button
            type="button"
            tabIndex={isOpen ? 0 : -1}
            onClick={(e) => {
              e.stopPropagation();
              onClose();
              onDelete();
            }}
            style={{
              opacity: progress,
              transform: `scale(${(0.75 + 0.25 * progress).toFixed(3)})`,
            }}
            className={`w-full h-full rounded-2xl bg-rose-600 hover:bg-rose-700 text-white flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold cursor-pointer ${
              isDragging
                ? ""
                : "transition-[opacity,transform] duration-200 ease-out"
            }`}
          >
            <Trash2 className="w-4 h-4" />
            <span>Xóa</span>
          </button>
        </div>
      )}

      {/* Sliding Foreground Card */}
      <div
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={endGesture}
        onTouchCancel={endGesture}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onClick={handleCardClick}
        onTransitionEnd={() => {
          if (!isOpen && !isDragging && dragOffset === null) {
            setRenderActionLayer(false);
          }
        }}
        style={{ transform: `translateX(${translateX}px)` }}
        className={`relative z-10 touch-pan-y select-none ${
          isDragging ? "" : "transition-transform duration-200 ease-out"
        }`}
      >
        {children}
      </div>
    </div>
  );
}
