import { useState, useCallback } from 'react';

const MAX_HISTORY = 30;

/**
 * Manages an undo/redo stack of project edit snapshots keyed by project ID.
 * Each entry stores { label, before, after, applyType, stage? } so undo/redo
 * can restore exact state via the backend API.
 */
export function useProjectHistory() {
  const [stacks, setStacks] = useState({});

  const getStack = useCallback(
    (projectId) => stacks[projectId] || { past: [], future: [] },
    [stacks]
  );

  const pushEntry = useCallback((projectId, entry) => {
    if (!projectId) return;
    setStacks((prev) => {
      const current = prev[projectId] || { past: [], future: [] };
      const nextPast = [...current.past, entry].slice(-MAX_HISTORY);
      return {
        ...prev,
        [projectId]: { past: nextPast, future: [] },
      };
    });
  }, []);

  const popUndo = useCallback((projectId) => {
    let target = null;
    setStacks((prev) => {
      const current = prev[projectId];
      if (!current || current.past.length === 0) return prev;
      target = current.past[current.past.length - 1];
      return {
        ...prev,
        [projectId]: {
          past: current.past.slice(0, -1),
          future: [target, ...current.future].slice(0, MAX_HISTORY),
        },
      };
    });
    return target;
  }, []);

  const popRedo = useCallback((projectId) => {
    let target = null;
    setStacks((prev) => {
      const current = prev[projectId];
      if (!current || current.future.length === 0) return prev;
      target = current.future[0];
      return {
        ...prev,
        [projectId]: {
          past: [...current.past, target].slice(-MAX_HISTORY),
          future: current.future.slice(1),
        },
      };
    });
    return target;
  }, []);

  const clearProjectHistory = useCallback((projectId) => {
    if (!projectId) return;
    setStacks((prev) => {
      if (!prev[projectId]) return prev;
      const next = { ...prev };
      delete next[projectId];
      return next;
    });
  }, []);

  return {
    getStack,
    pushEntry,
    popUndo,
    popRedo,
    clearProjectHistory,
  };
}
