// Live door health + "did the door actually open?" tracking.
// Uses the door_status Postgres function over REST (no Edge Function quota).
import { useCallback, useEffect, useRef, useState } from 'react';
import * as Haptics from 'expo-haptics';

import { supabase } from './supabase';

export type DoorHealth = {
  online: boolean | null; // null = not known yet
  lastSeenSeconds: number | null;
  remoteEnabled: boolean | null;
};

export type UnlockPhase =
  | 'idle'
  | 'sent' // command created, door hasn't picked it up yet
  | 'received' // door claimed the command
  | 'unlocked' // door confirmed the relay fired
  | 'failed' // door reported a failure
  | 'noresponse'; // command expired or no confirmation in time

const IDLE_POLL_MS = 5000;
const TRACK_POLL_MS = 800;
const TRACK_TIMEOUT_MS = 20000;
const RESULT_HOLD_MS = 4000;

export function useDoorStatus(getToken: () => Promise<string | null>, doorId: string) {
  const [health, setHealth] = useState<DoorHealth>({
    online: null,
    lastSeenSeconds: null,
    remoteEnabled: null,
  });
  const [phase, setPhase] = useState<UnlockPhase>('idle');
  const [commandId, setCommandId] = useState<string | null>(null);

  const tokenRef = useRef(getToken);
  tokenRef.current = getToken;
  const startedAt = useRef(0);
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const finish = useCallback((final: UnlockPhase) => {
    setPhase(final);
    setCommandId(null);
    if (final === 'unlocked') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
    }
    if (resetTimer.current) clearTimeout(resetTimer.current);
    resetTimer.current = setTimeout(() => setPhase('idle'), RESULT_HOLD_MS);
  }, []);

  useEffect(() => {
    let alive = true;

    async function tick() {
      const token = await tokenRef.current();
      if (!alive || !token) return;

      const { data, error } = await supabase.rpc('door_status', {
        p_session_token: token,
        p_door_id: doorId,
        p_command_id: commandId,
      });
      if (!alive) return;

      if (!error && data?.success) {
        setHealth({
          online: !!data.door?.online,
          lastSeenSeconds: data.door?.last_seen_seconds ?? null,
          remoteEnabled: data.door?.remote_access_enabled ?? null,
        });

        if (commandId) {
          const status: string | undefined = data.command?.status;
          if (status === 'EXECUTED') return finish('unlocked');
          if (status === 'FAILED') return finish('failed');
          if (status === 'EXPIRED') return finish('noresponse');
          if (status === 'CLAIMED') setPhase('received');
        }
      }

      if (commandId && Date.now() - startedAt.current > TRACK_TIMEOUT_MS) {
        finish('noresponse');
      }
    }

    tick();
    const timer = setInterval(tick, commandId ? TRACK_POLL_MS : IDLE_POLL_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [commandId, doorId, finish]);

  useEffect(
    () => () => {
      if (resetTimer.current) clearTimeout(resetTimer.current);
    },
    [],
  );

  /** Call with the command_id returned by request-door-open. */
  const trackCommand = useCallback((id: string | undefined | null) => {
    if (resetTimer.current) clearTimeout(resetTimer.current);
    if (!id) {
      setPhase('idle');
      return;
    }
    startedAt.current = Date.now();
    setPhase('sent');
    setCommandId(id ?? null);
  }, []);

  return { health, phase, trackCommand };
}

export function lastSeenText(h: DoorHealth): string {
  if (h.online === null) return 'checking…';
  if (h.lastSeenSeconds === null) return 'never seen';
  const s = h.lastSeenSeconds;
  if (s < 60) return `seen ${s}s ago`;
  if (s < 3600) return `seen ${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `seen ${Math.floor(s / 3600)}h ago`;
  return `seen ${Math.floor(s / 86400)}d ago`;
}
