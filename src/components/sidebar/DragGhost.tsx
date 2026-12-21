import React from "react";
import { DragState } from "../../hooks/useDragAndDrop";
import { IHttpGroup } from "../../types/groups";
import styles from "../../styles/components/sidebar/DropGhost.module.css";

function DragGhost({ dragState, groups }: { dragState: DragState; groups: IHttpGroup[] }) {
  const [pos, setPos] = React.useState({ x: dragState.startX, y: dragState.startY });

  React.useEffect(() => {
    const move = (e: MouseEvent) => setPos({ x: e.clientX, y: e.clientY });
    window.addEventListener("mousemove", move);
    return () => window.removeEventListener("mousemove", move);
  }, []);

  const req = groups.flatMap(g => g.requests).find(r => r.id === dragState.requestId);

  if (!req) return null;

  return (
    <div
      className={styles.dragGhost}
      style={{
        left: pos.x + 12,
        top: pos.y - 10
      }}
    >
      <span className={`${styles.method} ${req.request.method === "DELETE" ? styles.delete : ""}`}>
        {req.request.method}
      </span>
      {req.name}
    </div>
  );
}

export default DragGhost;
