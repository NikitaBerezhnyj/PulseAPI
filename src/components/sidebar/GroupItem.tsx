import React, { useCallback, useEffect, useRef, useState } from "react";
import { IHttpGroup } from "../../types/groups";
import RequestItem, { type MoveTarget } from "./RequestItem";
import DropZone from "./DropZone";
import { ChevronDown, ChevronRight, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import styles from "../../styles/components/sidebar/GroupItem.module.css";
import { IHttpRequest } from "../../types/http";
import { useHotKey } from "../../hooks/useHotKey";
import { ContextMenu, type MenuPoint } from "./ContextMenu";

interface GroupItemProps {
  group: IHttpGroup;
  onGroupRename?: (group: IHttpGroup, newName: string) => void;
  onGroupDelete?: (group: IHttpGroup) => void;
  newlyCreatedGroupId: string | null;
  onGroupEditComplete: () => void;
  onRequestClick?: (request: IHttpRequest) => void;
  onCreateRequest?: (group: IHttpGroup) => void;
  onRequestRename?: (request: IHttpRequest, newName: string) => void;
  onRequestDelete?: (request: IHttpRequest) => void;
  moveTargets: MoveTarget[];
  onMoveRequest?: (requestId: string, fromGroupId: string | null, toGroupId: string | null) => void;
  newlyCreatedRequestId: string | null;
  onRequestEditComplete: () => void;
  activeRequestId: string | null;
  draggedRequestId: string | null;
  onRequestDragStart: (requestId: string, fromGroupId: string | null, x: number, y: number) => void;
  onRequestDragEnd: () => void;
  onDrop: (toGroupId: string | null) => void;
}

const GroupItem: React.FC<GroupItemProps> = ({
  group,
  onCreateRequest,
  onGroupRename,
  onGroupDelete,
  newlyCreatedGroupId,
  onGroupEditComplete,
  onRequestClick,
  onRequestRename,
  onRequestDelete,
  moveTargets,
  onMoveRequest,
  newlyCreatedRequestId,
  onRequestEditComplete,
  activeRequestId,
  draggedRequestId,
  onRequestDragStart,
  onRequestDragEnd,
  onDrop
}) => {
  const [expanded, setExpanded] = useState(true);
  const [contextMenu, setContextMenu] = useState<MenuPoint | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState(group.name ?? "");
  const inputRef = useRef<HTMLInputElement>(null);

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

  const toggleExpanded = () => setExpanded(prev => !prev);

  useEffect(() => {
    if (newlyCreatedGroupId === group.id) {
      setIsEditing(true);
      setEditName(group.name ?? "");
    }
  }, [newlyCreatedGroupId, group.id, group.name]);

  const closeMenu = useCallback(() => setContextMenu(null), []);

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setContextMenu({ x: e.clientX, y: e.clientY });
  };

  const handleRenameClick = () => {
    setIsEditing(true);
    setEditName(group.name ?? "");
  };

  const confirmRename = () => {
    const trimmedName = editName.trim();
    if (trimmedName && trimmedName !== group.name) {
      onGroupRename?.(group, trimmedName);
    }
    setIsEditing(false);
    if (newlyCreatedGroupId === group.id) {
      onGroupEditComplete?.();
    }
  };

  const cancelRename = () => {
    setIsEditing(false);
    setEditName(group.name ?? "");
    if (newlyCreatedGroupId === group.id) {
      onGroupEditComplete?.();
    }
  };

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  const dropZone = (
    <DropZone
      targetGroupId={group.id}
      isDragging={draggedRequestId !== null}
      onDrop={onDrop}
      label={`Move to ${group.name ?? "group"}`}
    />
  );
  const Chevron = expanded ? ChevronDown : ChevronRight;

  return (
    <div className={styles.group}>
      <div className={styles.header} onContextMenu={handleContextMenu}>
        {isEditing ? (
          <input
            ref={inputRef}
            aria-label="Group name"
            className={styles.titleInput}
            value={editName}
            onChange={e => setEditName(e.target.value)}
            onBlur={confirmRename}
          />
        ) : (
          <>
            <button
              type="button"
              className={styles.toggle}
              aria-expanded={expanded}
              onClick={toggleExpanded}
            >
              <Chevron size={14} className={styles.icon} />
              <span className={styles.title} title={group.name ?? ""}>
                {group.name}
              </span>
            </button>
            <button
              type="button"
              data-variant="icon"
              className={styles.actions}
              title="Group actions"
              aria-label={`Actions for ${group.name ?? "group"}`}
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

      {expanded && (
        <div>
          {group.requests.map((req, idx) => (
            <RequestItem
              key={idx}
              request={req}
              groupId={group.id}
              onClick={onRequestClick}
              onRename={onRequestRename}
              onDelete={onRequestDelete}
              moveTargets={moveTargets}
              onMove={onMoveRequest}
              onDragStart={onRequestDragStart}
              onDragEnd={onRequestDragEnd}
              isActive={req.id === activeRequestId}
              isDragged={req.id === draggedRequestId}
              isGrouped={true}
              autoEdit={newlyCreatedRequestId === req.id}
              onEditComplete={onRequestEditComplete}
            />
          ))}
          {group.requests.length === 0 && draggedRequestId === null && (
            <p className={styles.empty}>Empty group. Drag a request here.</p>
          )}
        </div>
      )}
      {dropZone}

      {contextMenu && (
        <ContextMenu
          at={contextMenu}
          onClose={closeMenu}
          items={[
            {
              label: "New request",
              icon: <Plus size={14} />,
              onSelect: () => onCreateRequest?.(group)
            },
            { label: "Rename group", icon: <Pencil size={14} />, onSelect: handleRenameClick },
            {
              label: "Delete group",
              icon: <Trash2 size={14} />,
              danger: true,
              onSelect: () => onGroupDelete?.(group)
            }
          ]}
        />
      )}
    </div>
  );
};

export default GroupItem;
