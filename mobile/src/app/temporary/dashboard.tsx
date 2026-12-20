import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import {
  Badge,
  C,
  Emblem,
  F,
  HudButton,
  HudPanel,
  LairLoader,
  LairRoot,
  LairTitle,
  StatusLight,
  UnlockCore,
} from '../../theme/lair';


import {
  clearTemporarySession,
  getTemporarySession,
  TemporarySession,
} from '../../lib/session';
import { supabase } from '../../lib/supabase';
import { lastSeenText, useDoorStatus } from '../../lib/useDoorStatus';

const DOOR_ID = '2ee86422-92d3-4354-82a5-183c0551d68b';

export default function TemporaryDashboard() {
  const [session, setSession] = useState<TemporarySession | null>(null);
  const [opening, setOpening] = useState(false);
  const [loading, setLoading] = useState(true);

  // Live door health + unlock confirmation (read-only door_status RPC)
  const getToken = useCallback(
    async () => (await getTemporarySession())?.sessionToken ?? null,
    [],
  );
  const { health, phase, trackCommand } = useDoorStatus(getToken, DOOR_ID);

  // UI: live countdown to access expiry, with automatic logout at zero.
  const [now, setNow] = useState(Date.now());
  const expiredHandled = useRef(false);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!session || expiredHandled.current) return;
    if (new Date(session.expiresAt).getTime() - now > 0) return;
    expiredHandled.current = true;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    clearTemporarySession().finally(() => {
      Alert.alert('Access Ended', 'Your temporary access window has ended.');
      router.replace('/');
    });
  }, [now, session]);

  useEffect(() => {
    loadSession();
  }, []);

  async function loadSession() {
    console.log('TEMP_DASHBOARD: checking session');
    const saved = await getTemporarySession();

    if (!saved) {
      console.log('TEMP_DASHBOARD: no valid session found');
      router.replace('/temporary/login');
      return;
    }

    setSession(saved);
    setLoading(false);
  }

  async function handleOpenDoor() {
    if (opening || !session) return;

    setOpening(true);

    try {
      console.log('TEMP_OPEN_DOOR: calling request-door-open');

      const { data, error } = await supabase.functions.invoke(
        'request-door-open',
        {
          body: {
            door_id: DOOR_ID,
          },
          headers: {
            Authorization: `Bearer ${session.sessionToken}`,
          },
        },
      );

      console.log('TEMP_OPEN_DOOR: response', data, error);

      if (error) {
        console.error('TEMP_OPEN_DOOR: edge function error', error);
        Alert.alert(
          'Door Open Failed',
          error.message || 'Unable to contact door service.',
        );
        return;
      }

      if (!data?.success) {
        // If session was rejected or expired, clear temporary session
        if (
          data?.error?.includes('expired') ||
          data?.error?.includes('revoked') ||
          data?.error?.includes('session')
        ) {
          Alert.alert(
            'Access Expired or Revoked',
            data.error || 'Your access is no longer valid.',
            [
              {
                text: 'OK',
                onPress: async () => {
                  await clearTemporarySession();
                  router.replace('/');
                },
              },
            ],
          );
          return;
        }

        Alert.alert(
          'Door Open Failed',
          data?.error || 'The door command was rejected.',
        );
        return;
      }

      // Command accepted: the unlock button now follows it until the door confirms.
      trackCommand(data.command_id);
    } catch (err) {
      console.error('TEMP_OPEN_DOOR: unexpected error', err);
      Alert.alert('Error', 'An unexpected error occurred.');
    } finally {
      setOpening(false);
    }
  }

  async function handleLogout() {
    console.log('TEMP_DASHBOARD: logging out');
    await clearTemporarySession();
    router.replace('/');
  }

  if (loading || !session) {
    return <LairLoader text="Checking access permissions…" />;
  }

  const formattedExpiry = new Date(session.expiresAt).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const msLeft = Math.max(0, new Date(session.expiresAt).getTime() - now);
  const hLeft = Math.floor(msLeft / 3600000);
  const mLeft = Math.floor((msLeft % 3600000) / 60000);
  const sLeft = Math.floor((msLeft % 60000) / 1000);
  const two = (n: number) => String(n).padStart(2, '0');
  const countdownColor = msLeft < 5 * 60000 ? C.red : msLeft < 15 * 60000 ? C.amber : C.green;
  const countdownWords =
    hLeft > 0 ? `${hLeft}h ${mLeft}m` : mLeft > 0 ? `${mLeft}m ${sLeft}s` : `${sLeft}s`;

  return (
    <LairRoot>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.topBar}>
          <Emblem size={44} />
          <View style={styles.topBarText}>
            <Text style={styles.topBrand}>VAJRAX</Text>
            <Text style={styles.topUser}>
              GUEST · <Text style={styles.topUserName}>{session.name || session.accessId}</Text>
            </Text>
          </View>
          <Badge text="TEMPORARY" tone="amber" />
        </View>

        <LairTitle kicker="GUEST DECK" title="MAIN DOOR" />

        <View style={styles.statusRow}>
          <StatusLight label="Access status" value="ACTIVE" tone="green" />
          <StatusLight
            label="Door link"
            value={health.online === null ? 'CHECKING' : health.online ? 'ONLINE' : 'OFFLINE'}
            tone={health.online === null ? 'dim' : health.online ? 'green' : 'red'}
            detail={lastSeenText(health)}
          />
        </View>

        <HudPanel title="ACCESS WINDOW" accent={countdownColor}>
          <Text style={styles.countLabel}>ACCESS ENDS IN</Text>
          <Text style={[styles.countValue, { color: countdownColor }]}>
            {hLeft > 99 ? '99+' : two(hLeft)}:{two(mLeft)}:{two(sLeft)}
          </Text>
          <Text style={styles.countWords}>
            {countdownWords} left · you will be logged out automatically
          </Text>
        </HudPanel>

        <HudPanel title="LOCK CONTROL" style={styles.corePanel}>
          <UnlockCore
            onPress={handleOpenDoor}
            disabled={opening}
            loading={opening}
            phase={phase}
            offline={health.online === false}
          />
        </HudPanel>

        <HudPanel title="CLEARANCE DETAILS" accent={C.amber}>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>ACCESS ID</Text>
            <Text style={styles.infoValue}>{session.accessId}</Text>
          </View>

          <View style={[styles.infoRow, styles.infoRowLast]}>
            <Text style={styles.infoLabel}>VALID UNTIL</Text>
            <Text style={styles.infoValueHighlight}>{formattedExpiry}</Text>
          </View>
        </HudPanel>

        <Text style={styles.doorNote}>
          EVERY UNLOCK IS AUTHENTICATED AND LOGGED WITH SERVER TIMESTAMPS
        </Text>

        <HudButton
          label="LOGOUT"
          variant="danger"
          compact
          onPress={handleLogout}
        />
      </ScrollView>
    </LairRoot>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 58,
    paddingBottom: 36,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 26,
  },
  topBarText: {
    flex: 1,
    marginLeft: 12,
  },
  topBrand: {
    fontFamily: F.display,
    fontSize: 15,
    letterSpacing: 3,
    color: C.text,
  },
  topUser: {
    fontFamily: F.displaySemi,
    fontSize: 9,
    letterSpacing: 1.8,
    color: C.mute,
    marginTop: 3,
  },
  topUserName: {
    color: C.amber,
  },
  statusRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
    marginTop: -8,
  },
  countLabel: {
    fontFamily: F.displaySemi,
    fontSize: 10,
    letterSpacing: 2.5,
    color: C.mute,
  },
  countValue: {
    fontFamily: F.display,
    fontSize: 40,
    letterSpacing: 3,
    marginTop: 4,
  },
  countWords: {
    fontFamily: F.body,
    fontSize: 15,
    color: C.mute,
    marginTop: 2,
  },
  corePanel: {
    paddingVertical: 22,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: C.line,
  },
  infoRowLast: {
    borderBottomWidth: 0,
  },
  infoLabel: {
    fontFamily: F.displaySemi,
    fontSize: 10,
    letterSpacing: 2,
    color: C.mute,
  },
  infoValue: {
    fontFamily: F.mono,
    fontSize: 15,
    fontWeight: '700',
    color: C.text,
  },
  infoValueHighlight: {
    fontFamily: F.bodyBold,
    fontSize: 16,
    color: C.amber,
  },
  doorNote: {
    fontFamily: F.displaySemi,
    fontSize: 9,
    letterSpacing: 1.6,
    color: C.dim,
    textAlign: 'center',
    lineHeight: 15,
    marginBottom: 14,
    marginTop: -2,
  },
});
