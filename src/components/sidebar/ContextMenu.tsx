import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import styles from "../../styles/components/sidebar/ContextMenu.module.css";

export interface MenuPoint {
  x: number;
  y: number;
}

interface ContextMenuItem {
  label: string;
  icon: ReactNode;
  danger?: boolean;
  onSelect: () => void;
}

interface ContextMenuProps {
  at: MenuPoint;
  items: ContextMenuItem[];
  onClose: () => void;
}

export function ContextMenu({ at, items, onClose }: ContextMenuProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState(at);

  useLayoutEffect(() => {
    const menu = ref.current;
    if (!menu) return;
    setPosition({
      x: Math.min(at.x, window.innerWidth - menu.offsetWidth - 8),
      y: Math.min(at.y, window.innerHeight - menu.offsetHeight - 8)
    });
  }, [at]);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    ref.current?.querySelector("button")?.focus();
    return () => opener?.focus();
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) onClose();
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [onClose]);

  return (
    <div
      ref={ref}
      className={styles.menu}
      style={{ left: position.x, top: position.y }}
      onKeyDown={e => {
        if (e.key === "Escape") onClose();
      }}
    >
      {items.map(item => (
        <button
          key={item.label}
          type="button"
          className={`${styles.item} ${item.danger ? styles.danger : ""}`}
          onClick={() => {
            onClose();
            item.onSelect();
          }}
        >
          {item.icon}
          <span>{item.label}</span>
        </button>
      ))}
    </div>
  );
}
