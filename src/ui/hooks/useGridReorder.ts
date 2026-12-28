import {
  useCallback,
  useId,
  useRef,
  useState,
  type DragEvent,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';

export function reorderIds(
  ids: readonly string[],
  draggedId: string,
  targetId: string,
): readonly string[] {
  if (draggedId === targetId) {
    return ids;
  }
  const fromIndex = ids.indexOf(draggedId);
  const toIndex = ids.indexOf(targetId);
  if (fromIndex === -1 || toIndex === -1) {
    return ids;
  }
  const next = [...ids];
  const [moved] = next.splice(fromIndex, 1);
  if (moved === undefined) {
    return ids;
  }
  next.splice(toIndex, 0, moved);
  return next;
}

export function moveIdByDelta(
  ids: readonly string[],
  id: string,
  delta: -1 | 1,
): readonly string[] {
  const fromIndex = ids.indexOf(id);
  if (fromIndex === -1) {
    return ids;
  }
  const toIndex = fromIndex + delta;
  if (toIndex < 0 || toIndex >= ids.length) {
    return ids;
  }
  const targetId = ids[toIndex];
  if (targetId === undefined) {
    return ids;
  }
  return reorderIds(ids, id, targetId);
}

export function moveIdToEdge(
  ids: readonly string[],
  id: string,
  edge: 'start' | 'end',
): readonly string[] {
  const targetId = edge === 'start' ? ids[0] : ids[ids.length - 1];
  if (targetId === undefined || targetId === id) {
    return ids;
  }
  return reorderIds(ids, id, targetId);
}

export interface UseGridReorderOptions {
  readonly ids: readonly string[];
  readonly onReorder: (orderedIds: readonly string[]) => void;
  readonly disabled?: boolean;
}

export interface ReorderItemOptions {
  readonly disabled?: boolean;
}

export interface ReorderItemProps {
  readonly draggable: boolean;
  readonly 'data-reorder-id': string;
  readonly 'data-reorder-group': string;
  readonly 'data-dragging': 'true' | 'false';
  readonly 'data-drop-target': 'true' | 'false';
  readonly onDragStart: (event: DragEvent<HTMLElement>) => void;
  readonly onDragOver: (event: DragEvent<HTMLElement>) => void;
  readonly onDragLeave: (event: DragEvent<HTMLElement>) => void;
  readonly onDrop: (event: DragEvent<HTMLElement>) => void;
  readonly onDragEnd: () => void;
}

export interface ReorderHandleProps {
  readonly 'aria-label': string;
  readonly title: string;
  readonly 'data-dragging': 'true' | 'false';
  readonly disabled: boolean;
  readonly onPointerDown: (event: PointerEvent<HTMLButtonElement>) => void;
  readonly onPointerMove: (event: PointerEvent<HTMLButtonElement>) => void;
  readonly onPointerUp: (event: PointerEvent<HTMLButtonElement>) => void;
  readonly onPointerCancel: (event: PointerEvent<HTMLButtonElement>) => void;
  readonly onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void;
}

export interface ReorderHandleLabels {
  readonly ariaLabel?: string;
  readonly title?: string;
}

export interface UseGridReorderResult {
  readonly draggingId: string | null;
  readonly overId: string | null;
  readonly canReorder: boolean;
  readonly getItemProps: (
    id: string,
    options?: ReorderItemOptions,
  ) => ReorderItemProps;
  readonly getHandleProps: (
    id: string,
    itemLabel: string,
    labels?: ReorderHandleLabels,
  ) => ReorderHandleProps;
  readonly moveItem: (id: string, delta: -1 | 1) => void;
}

function isEditableEventTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    target.closest('input, textarea, select, [contenteditable="true"]') !== null
  );
}

function findReorderTargetAtPoint(
  clientX: number,
  clientY: number,
  groupId: string,
): string | null {
  if (typeof document === 'undefined') {
    return null;
  }
  const hit = document.elementFromPoint(clientX, clientY);
  if (!(hit instanceof Element)) {
    return null;
  }
  const container = hit.closest('[data-reorder-id][data-reorder-group]');
  if (!(container instanceof HTMLElement)) {
    return null;
  }
  if (container.dataset['reorderGroup'] !== groupId) {
    return null;
  }
  return container.dataset['reorderId'] ?? null;
}

export function useGridReorder({
  ids,
  onReorder,
  disabled = false,
}: UseGridReorderOptions): UseGridReorderResult {
  const groupId = useId();
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);

  const draggingIdRef = useRef<string | null>(null);
  const overIdRef = useRef<string | null>(null);
  const activePointerIdRef = useRef<number | null>(null);

  const canReorder = !disabled && ids.length > 1;

  const clearDragState = useCallback((): void => {
    draggingIdRef.current = null;
    overIdRef.current = null;
    activePointerIdRef.current = null;
    setDraggingId(null);
    setOverId(null);
  }, []);

  const commitReorder = useCallback(
    (sourceId: string, targetId: string): void => {
      const next = reorderIds(ids, sourceId, targetId);
      if (next !== ids) {
        onReorder(next);
      }
    },
    [ids, onReorder],
  );

  const moveItem = useCallback(
    (id: string, delta: -1 | 1): void => {
      if (!canReorder) {
        return;
      }
      const next = moveIdByDelta(ids, id, delta);
      if (next !== ids) {
        onReorder(next);
      }
    },
    [canReorder, ids, onReorder],
  );

  const getItemProps = useCallback(
    (id: string, options?: ReorderItemOptions): ReorderItemProps => {
      const itemDraggable = canReorder && options?.disabled !== true;

      return {
        draggable: itemDraggable,
        'data-reorder-id': id,
        'data-reorder-group': groupId,
        'data-dragging': draggingId === id ? 'true' : 'false',
        'data-drop-target':
          draggingId !== null && draggingId !== id && overId === id
            ? 'true'
            : 'false',

        onDragStart(event: DragEvent<HTMLElement>): void {
          if (!itemDraggable || isEditableEventTarget(event.target)) {
            event.preventDefault();
            return;
          }
          draggingIdRef.current = id;
          overIdRef.current = null;
          setDraggingId(id);
          setOverId(null);
          event.dataTransfer.effectAllowed = 'move';
          event.dataTransfer.setData('text/plain', id);
        },

        onDragOver(event: DragEvent<HTMLElement>): void {
          const activeSource = draggingIdRef.current;
          if (!canReorder || activeSource === null || activeSource === id) {
            return;
          }
          event.preventDefault();
          event.dataTransfer.dropEffect = 'move';
          if (overIdRef.current !== id) {
            overIdRef.current = id;
            setOverId(id);
          }
        },

        onDragLeave(event: DragEvent<HTMLElement>): void {
          const related = event.relatedTarget;
          if (
            related instanceof Node &&
            event.currentTarget.contains(related)
          ) {
            return;
          }
          if (overIdRef.current === id) {
            overIdRef.current = null;
            setOverId(null);
          }
        },

        onDrop(event: DragEvent<HTMLElement>): void {
          event.preventDefault();
          const activeSource =
            draggingIdRef.current ?? event.dataTransfer.getData('text/plain');
          clearDragState();
          if (activeSource.length > 0 && activeSource !== id) {
            commitReorder(activeSource, id);
          }
        },

        onDragEnd(): void {
          clearDragState();
        },
      };
    },
    [canReorder, clearDragState, commitReorder, draggingId, groupId, overId],
  );

  const getHandleProps = useCallback(
    (
      id: string,
      itemLabel: string,
      labels?: ReorderHandleLabels,
    ): ReorderHandleProps => ({
      'aria-label':
        labels?.ariaLabel ?? `Reorder ${itemLabel}. Drag or use arrow keys.`,
      title: labels?.title ?? 'Drag or press arrow keys to reorder',
      'data-dragging': draggingId === id ? 'true' : 'false',
      disabled: !canReorder,

      onPointerDown(event: PointerEvent<HTMLButtonElement>): void {
        if (!canReorder) {
          return;
        }
        // On touch and stylus devices, drive grid reordering via pointer capture
        // while keeping native HTML5 DnD smooth on desktop mice.
        if (event.pointerType === 'mouse') {
          return;
        }
        event.preventDefault();
        activePointerIdRef.current = event.pointerId;
        draggingIdRef.current = id;
        overIdRef.current = null;
        setDraggingId(id);
        setOverId(null);
        if (typeof event.currentTarget.setPointerCapture === 'function') {
          event.currentTarget.setPointerCapture(event.pointerId);
        }
      },

      onPointerMove(event: PointerEvent<HTMLButtonElement>): void {
        if (
          activePointerIdRef.current !== event.pointerId ||
          draggingIdRef.current === null
        ) {
          return;
        }
        const hoveredId = findReorderTargetAtPoint(
          event.clientX,
          event.clientY,
          groupId,
        );
        const nextOver =
          hoveredId !== null && hoveredId !== draggingIdRef.current
            ? hoveredId
            : null;
        if (overIdRef.current !== nextOver) {
          overIdRef.current = nextOver;
          setOverId(nextOver);
        }
      },

      onPointerUp(event: PointerEvent<HTMLButtonElement>): void {
        if (activePointerIdRef.current !== event.pointerId) {
          return;
        }
        const sourceId = draggingIdRef.current;
        const targetId = overIdRef.current;
        if (
          typeof event.currentTarget.hasPointerCapture === 'function' &&
          event.currentTarget.hasPointerCapture(event.pointerId)
        ) {
          event.currentTarget.releasePointerCapture(event.pointerId);
        }
        clearDragState();
        if (sourceId !== null && targetId !== null && sourceId !== targetId) {
          commitReorder(sourceId, targetId);
        }
      },

      onPointerCancel(event: PointerEvent<HTMLButtonElement>): void {
        if (activePointerIdRef.current !== event.pointerId) {
          return;
        }
        clearDragState();
      },

      onKeyDown(event: KeyboardEvent<HTMLButtonElement>): void {
        if (!canReorder) {
          return;
        }
        switch (event.key) {
          case 'ArrowLeft':
          case 'ArrowUp': {
            event.preventDefault();
            moveItem(id, -1);
            break;
          }
          case 'ArrowRight':
          case 'ArrowDown': {
            event.preventDefault();
            moveItem(id, 1);
            break;
          }
          case 'Home': {
            event.preventDefault();
            const next = moveIdToEdge(ids, id, 'start');
            if (next !== ids) {
              onReorder(next);
            }
            break;
          }
          case 'End': {
            event.preventDefault();
            const next = moveIdToEdge(ids, id, 'end');
            if (next !== ids) {
              onReorder(next);
            }
            break;
          }
          case 'Escape': {
            if (draggingIdRef.current !== null) {
              event.preventDefault();
              clearDragState();
            }
            break;
          }
          default:
            break;
        }
      },
    }),
    [canReorder, clearDragState, commitReorder, draggingId, groupId, ids, moveItem, onReorder],
  );

  return {
    draggingId,
    overId,
    canReorder,
    getItemProps,
    getHandleProps,
    moveItem,
  };
}
