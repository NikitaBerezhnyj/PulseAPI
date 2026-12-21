import React, { useState, useRef, useEffect, useCallback } from "react";
import { IHttpRequest } from "../../types/http";
import { FolderInput, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import styles from "../../styles/components/sidebar/RequestItem.module.css";
import { useHotKey } from "../../hooks/useHotKey";
import MethodTag from "../common/MethodTag";
import { ContextMenu, type MenuPoint } from "./ContextMenu";

export interface MoveTarget {
  id: string | null;
  name: string | null;
}

interface RequestItemProps {
  request: IHttpRequest;
  groupId: string | null;
  onClick?: (request: IHttpRequest) => void;
  onRename?: (request: IHttpRequest, newName: string) => void;
  onDelete?: (request: IHttpRequest) => void;
  moveTargets: MoveTarget[];
  onMove?: (requestId: string, fromGroupId: string | null, toGroupId: string | null) => void;
  onDragStart?: (requestId: string, fromGroupId: string | null, x: number, y: number) => void;
  onDragEnd?: () => void;
  isActive: boolean;
  isDragged: boolean;
  isGrouped?: boolean;
  autoEdit?: boolean;
  onEditComplete?: () => void;
}

const DRAG_THRESHOLD = 5;

const RequestItem: React.FC<RequestItemProps> = ({
  request,
  groupId,
  onClick,
  onRename,
  onDelete,
  moveTargets,
  onMove,
  onDragStart,
  onDragEnd,
  isActive,
  isDragged,
  isGrouped = false,
  autoEdit,
  onEditComplete
}) => {
  const method = request.request.method.toUpperCase();
  const [contextMenu, setContextMenu] = useState<MenuPoint | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState(request.name);
  const inputRef = useRef<HTMLInputElement>(null);
  const mouseDownRef = useRef<{ x: number; y: number } | null>(null);
  const draggingStartedRef = useRef(false);

  useHotKey(
    {
      Enter: e => {
        e.preventDefault();
        confirmRename();
      },
      Escape: e => {
        e.preventDefault();
        cancelRename();
      }
    },
    inputRef,
    isEditing
  );

  useEffect(() => {
    if (autoEdit) {
      setIsEditing(true);
      setEditName(request.name);
    }
  }, [autoEdit, request.name]);

  const handleClick = () => {
    if (!isEditing && !draggingStartedRef.current && onClick) {
      onClick(request);
    }
  };

  const closeMenu = useCallback(() => setContextMenu(null), []);

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setContextMenu({ x: e.clientX, y: e.clientY });
  };

  const startRename = () => {
    setIsEditing(true);
    setEditName(request.name);
  };

  const confirmRename = () => {
    const trimmedName = editName.trim();
    if (trimmedName && trimmedName !== request.name && onRename) {
      onRename(request, trimmedName);
    }
    setIsEditing(false);
    setEditName(request.name);
    if (autoEdit && onEditComplete) onEditComplete();
  };

  const cancelRename = () => {
    setIsEditing(false);
    setEditName(request.name);
    if (autoEdit && onEditComplete) onEditComplete();
  };

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (inputRef.current && !inputRef.current.contains(event.target as Node)) {
        confirmRename();
      }
    };
    if (isEditing) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
    }
  }, [isEditing, editName]);

  const handleMouseDown = (e: React.MouseEvent) => {
    if (isEditing) return;
    if (e.button !== 0) return;
    mouseDownRef.current = { x: e.clientX, y: e.clientY };
    draggingStartedRef.current = false;

    const handleMouseMove = (moveEvent: MouseEvent) => {
      if (!mouseDownRef.current) return;
      const dx = moveEvent.clientX - mouseDownRef.current.x;
      const dy = moveEvent.clientY - mouseDownRef.current.y;
      if (!draggingStartedRef.current && Math.sqrt(dx * dx + dy * dy) > DRAG_THRESHOLD) {
        draggingStartedRef.current = true;
        onDragStart?.(request.id, groupId, moveEvent.clientX, moveEvent.clientY);
      }
    };

    const handleMouseUp = () => {
      mouseDownRef.current = null;
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
      if (draggingStartedRef.current) {
        onDragEnd?.();
      }
      setTimeout(() => {
        draggingStartedRef.current = false;
      }, 0);
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
  };

  const methodLabel = <MethodTag method={method} />;

  return (
    <>
      <div
        className={`${styles.item} ${isGrouped ? styles.grouped : ""} ${
          isActive ? styles.active : ""
        } ${isDragged ? styles.dragged : ""}`}
        onContextMenu={handleContextMenu}
      >
        {isEditing ? (
          <div className={styles.main}>
            {methodLabel}
            <input
              ref={inputRef}
              type="text"
              aria-label="Request name"
              className={styles.nameInput}
              value={editName}
              onChange={e => setEditName(e.target.value)}
            />
          </div>
        ) : (
          <>
            <button
              type="button"
              className={styles.main}
              aria-current={isActive || undefined}
              onMouseDown={handleMouseDown}
              onClick={handleClick}
            >
              {methodLabel}
              <span className={styles.name} title={request.name}>
                {request.name}
              </span>
            </button>
            <button
              type="button"
              data-variant="icon"
              className={styles.actions}
              title="Request actions"
              aria-label={`Actions for ${request.name}`}
              onClick={e => {
                const rect = e.currentTarget.getBoundingClientRect();
                setContextMenu({ x: rect.left, y: rect.bottom });
              }}
            >
              <MoreHorizontal size={14} />
            </button>
          </>
        )}
      </div>
      {contextMenu && (
        <ContextMenu
          at={contextMenu}
          onClose={closeMenu}
          items={[
            { label: "Rename", icon: <Pencil size={14} />, onSelect: startRename },
            ...moveTargets
              .filter(target => target.id !== groupId)
              .map(target => ({
                label: `Move to ${target.name ?? "ungrouped"}`,
                icon: <FolderInput size={14} />,
                onSelect: () => onMove?.(request.id, groupId, target.id)
              })),
            {
              label: "Delete",
              icon: <Trash2 size={14} />,
              danger: true,
              onSelect: () => onDelete?.(request)
            }
          ]}
        />
      )}
    </>
  );
};

export default RequestItem;
