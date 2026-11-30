/**
 * The account's focus sessions, as Today and Focus both read them.
 *
 * Local history first, so the screen paints at once, then the server's list
 * merged in. Focus used to count today's sessions in its own device counters,
 * which never saw sessions logged on another phone, or before a reinstall, so a
 * well-used account could read "0s · 0 sessions". One loader for both screens
 * keeps their totals the same.
 *
 * Reloads whenever the screen comes into view and whenever a session finishes
 * or reaches the server.
 */
import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { api } from '../services/api';
import { getQueuedSessionIds } from '../services/sessionOutbox';
import { getSessionHistory, mergeWithServerSessions, type SessionRecord } from '../store/sync';
import { useAuthStore } from '../stores/authStore';
import { syncQueuedSessions, useTimerStore } from '../stores/timerStore';

interface ServerSession {
  id: string;
  completedAt: string;
  durationSeconds: number;
  taskId: string | null;
  taskLabel: string | null;
  clientSessionId: string | null;
}

export function useSessionHistory(): SessionRecord[] {
  const [history, setHistory] = useState<SessionRecord[]>([]);

  const loadLocal = useCallback(async () => {
    setHistory(await getSessionHistory());
  }, []);

  const loadAll = useCallback(async () => {
    try {
      await loadLocal();
      // Deliver anything queued first, so the server list below already has it.
      await syncQueuedSessions();
      const userId = useAuthStore.getState().user?.id;
      const res = await api.get<{ sessions: ServerSession[] }>('/timer/sessions');
      if (res.success && res.data?.sessions) {
        const queued = userId ? await getQueuedSessionIds(userId) : new Set<string>();
        await mergeWithServerSessions(res.data.sessions, queued);
        await loadLocal();
      }
    } catch (err) {
      // The local list is already showing; the server copy can wait.
      console.warn('[sessionHistory] load failed:', err);
    }
  }, [loadLocal]);

  useFocusEffect(useCallback(() => { loadAll(); }, [loadAll]));

  const lastCompletedSessionId = useTimerStore((s) => s.lastCompletedSessionId);
  const sessionsDelivered = useTimerStore((s) => s.sessionsDelivered);
  useEffect(() => {
    if (lastCompletedSessionId) loadLocal().catch(() => {});
  }, [lastCompletedSessionId, sessionsDelivered, loadLocal]);

  return history;
}
