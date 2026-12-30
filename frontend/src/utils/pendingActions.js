import { useCallback, useRef, useState } from "react";

/**
 * Pure immutable Set and synchronous lock helpers for concurrent per-record mutations.
 * Never mutates React state Sets directly; always produces new Set instances.
 */

export function makePendingKey(action, recordId) {
  return `${action}:${String(recordId)}`;
}

export function addPendingKey(prevSet, key) {
  const next = new Set(prevSet);
  next.add(key);
  return next;
}

export function removePendingKey(prevSet, key) {
  if (!prevSet.has(key)) return prevSet;
  const next = new Set(prevSet);
  next.delete(key);
  return next;
}

export function hasRecordAction(pendingSet, action, recordId) {
  if (recordId === undefined || recordId === null || recordId === "") {
    return false;
  }
  return pendingSet.has(makePendingKey(action, recordId));
}

export function hasAnyRecordAction(pendingSet, actions, recordId) {
  if (recordId === undefined || recordId === null || recordId === "") {
    return false;
  }
  return actions.some((action) => pendingSet.has(makePendingKey(action, recordId)));
}

/**
 * Synchronously checks conflicts on lockSet and acquires `makePendingKey(action, recordId)`.
 * Returns the acquired key if successful, or null if blocked by a duplicate or conflicting action.
 */
export function tryAcquireRecordLock(
  lockSet,
  action,
  recordId,
  conflictActions = [action]
) {
  if (recordId === undefined || recordId === null || recordId === "") {
    return null;
  }

  const actionsToCheck = conflictActions.includes(action)
    ? conflictActions
    : [action, ...conflictActions];

  if (hasAnyRecordAction(lockSet, actionsToCheck, recordId)) {
    return null;
  }

  const key = makePendingKey(action, recordId);
  lockSet.add(key);
  return key;
}

export function releaseRecordLock(lockSet, key) {
  if (!key) return false;
  return lockSet.delete(key);
}

/**
 * Hook pairing synchronous useRef lock acquisition with immutable React Set state.
 * Conflicting same-record mutations are blocked before any async request starts;
 * unrelated records stay independently actionable and locks always release in finally.
 */
export function usePendingRecordLocks() {
  const lockSetRef = useRef(new Set());
  const [pendingKeys, setPendingKeys] = useState(() => new Set());

  const runWithLock = useCallback(
    async (action, recordId, conflictActions, taskFn) => {
      const key = tryAcquireRecordLock(
        lockSetRef.current,
        action,
        recordId,
        conflictActions
      );
      if (!key) {
        return { executed: false, skipped: true };
      }

      setPendingKeys((prev) => addPendingKey(prev, key));
      try {
        const value = await taskFn();
        return { executed: true, value };
      } finally {
        releaseRecordLock(lockSetRef.current, key);
        setPendingKeys((prev) => removePendingKey(prev, key));
      }
    },
    []
  );

  const isPending = useCallback(
    (action, recordId) => hasRecordAction(pendingKeys, action, recordId),
    [pendingKeys]
  );

  const isRecordBusy = useCallback(
    (recordId, actions) => hasAnyRecordAction(pendingKeys, actions, recordId),
    [pendingKeys]
  );

  return {
    pendingKeys,
    runWithLock,
    isPending,
    isRecordBusy,
  };
}
