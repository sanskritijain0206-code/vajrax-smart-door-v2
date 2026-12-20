import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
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


import { clearAdminSession, getAdminSession } from '../../lib/session';
import { supabase } from '../../lib/supabase';
import { lastSeenText, useDoorStatus } from '../../lib/useDoorStatus';

const DOOR_ID = '2ee86422-92d3-4354-82a5-183c0551d68b';

export default function AdminDashboard() {
  const [adminId, setAdminId] = useState('');
  const [opening, setOpening] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);

  // Live door health + unlock confirmation (read-only door_status RPC)
  const getToken = useCallback(
    async () => (await getAdminSession())?.sessionToken ?? null,
    [],
  );
  const { health, phase, trackCommand } = useDoorStatus(getToken, DOOR_ID);

  useEffect(() => {
    checkSession();
  }, []);

  async function checkSession() {
    console.log('DASHBOARD: checking session');

    const session = await getAdminSession();

    console.log(
      'DASHBOARD: session result:',
      session ? 'FOUND' : 'NOT FOUND',
    );

    if (!session) {
      router.replace('/admin/login');
      return;
    }

    console.log(
      'DASHBOARD: authenticated as',
      session.adminId,
    );

    setAdminId(session.adminId);
    setCheckingSession(false);
  }

  async function openDoor() {
    if (opening) {
      return;
    }

    setOpening(true);

    try {
      console.log('OPEN DOOR: reading session');

      const session = await getAdminSession();

      if (!session) {
        Alert.alert(
          'Session expired',
          'Please log in again.',
        );

        router.replace('/admin/login');
        return;
      }

      console.log(
        'OPEN DOOR: calling request-door-open',
      );

      const { data, error } =
        await supabase.functions.invoke(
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

      console.log(
        'OPEN DOOR: function response received',
      );

      if (error) {
        console.error(
          'OPEN DOOR: function error:',
          error,
        );

        Alert.alert(
          'Door Open Failed',
          error.message ||
            'Unable to contact the door service.',
        );

        return;
      }

      console.log(
        'OPEN DOOR: response:',
        JSON.stringify(data),
      );

      if (!data?.success) {
        Alert.alert(
          'Door Open Failed',
          data?.error ||
            'The door command was rejected.',
        );

        return;
      }

      // Command accepted: the unlock button now follows it until the door confirms.
      trackCommand(data.command_id);
    } catch (error) {
      console.error(
        'OPEN DOOR: unexpected error:',
        error,
      );

      Alert.alert(
        'Door Open Failed',
        'An unexpected error occurred.',
      );
    } finally {
      setOpening(false);
    }
  }

  async function logout() {
    console.log('LOGOUT: clearing admin session');

    await clearAdminSession();

    console.log('LOGOUT: navigating to login');

    router.replace('/admin/login');
  }

  if (checkingSession) {
    return <LairLoader text="Checking session…" />;
  }

  return (
    <LairRoot>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.topBar}>
          <Emblem size={44} />
          <View style={styles.topBarText}>
            <Text style={styles.topBrand}>VAJRAX</Text>
            <Text style={styles.topUser}>
              OPERATOR · <Text style={styles.topUserId}>{adminId}</Text>
            </Text>
          </View>
          <Badge text="ADMIN" tone="cyan" />
        </View>

        <LairTitle kicker="CONTROL DECK" title="MAIN DOOR" />

        <View style={styles.statusRow}>
          <StatusLight
            label="Door link"
            value={health.online === null ? 'CHECKING' : health.online ? 'ONLINE' : 'OFFLINE'}
            tone={health.online === null ? 'dim' : health.online ? 'green' : 'red'}
            detail={lastSeenText(health)}
          />
          <StatusLight
            label="Remote access"
            value={health.remoteEnabled === false ? 'DISABLED' : 'ENABLED'}
            tone={health.remoteEnabled === false ? 'amber' : 'cyan'}
          />
        </View>

        <HudPanel title="LOCK CONTROL" style={styles.corePanel}>
          <UnlockCore
            onPress={openDoor}
            disabled={opening}
            loading={opening}
            phase={phase}
            offline={health.online === false}
          />
        </HudPanel>

        <HudPanel title="SYSTEMS">
          <HudButton
            label="TEMPORARY ACCESS"
            icon="◷"
            variant="ghost"
            onPress={() =>
              router.push('/admin/temporary-access')
            }
          />
          <HudButton
            label="ACTIVITY LOG"
            icon="≡"
            variant="ghost"
            style={styles.gap}
            onPress={() =>
              router.push('/admin/activity')
            }
          />
        </HudPanel>

        <HudButton
          label="LOGOUT"
          variant="danger"
          compact
          onPress={logout}
          style={styles.logout}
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
  topUserId: {
    color: C.cyan,
  },
  statusRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
    marginTop: -8,
  },
  corePanel: {
    paddingVertical: 22,
  },
  gap: {
    marginTop: 10,
  },
  logout: {
    marginTop: 4,
  },
});
