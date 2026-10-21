import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';

import {
  clearTemporarySession,
  getTemporarySession,
  TemporarySession,
} from '../../lib/session';
import { supabase } from '../../lib/supabase';

const DOOR_ID = '2ee86422-92d3-4354-82a5-183c0551d68b';

export default function TemporaryDashboard() {
  const [session, setSession] = useState<TemporarySession | null>(null);
  const [opening, setOpening] = useState(false);
  const [loading, setLoading] = useState(true);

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

      Alert.alert(
        'Door Command Sent 🔓',
        'The door open command has been created. The door will unlock shortly.',
      );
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
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#0284c7" />
        <Text style={styles.loadingText}>Checking access permissions...</Text>
      </View>
    );
  }

  const formattedExpiry = new Date(session.expiresAt).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.header}>
        <Text style={styles.brand}>VAJRAX SMART DOOR</Text>
        <Text style={styles.title}>Temporary Access</Text>
        <Text style={styles.userGreeting}>
          Logged in as:{' '}
          <Text style={styles.boldWhite}>{session.name || session.accessId}</Text>
        </Text>
      </View>

      <View style={styles.statusRow}>
        <View style={styles.statusBox}>
          <Text style={styles.statusBoxLabel}>ACCESS STATUS</Text>
          <Text style={styles.activeText}>ACTIVE</Text>
        </View>

        <View style={styles.statusBox}>
          <Text style={styles.statusBoxLabel}>DOOR ACCESS</Text>
          <Text style={styles.authorizedText}>ENABLED</Text>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardHeader}>ACCESS DETAILS</Text>

        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Access ID</Text>
          <Text style={styles.infoValue}>{session.accessId}</Text>
        </View>

        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Valid Until</Text>
          <Text style={styles.infoValueHighlight}>{formattedExpiry}</Text>
        </View>
      </View>

      <View style={styles.doorCard}>
        <Text style={styles.cardHeader}>DOOR CONTROL</Text>
        <Text style={styles.cardDesc}>
          Tap to trigger the electronic relay and unlock the door.
        </Text>

        <Pressable
          style={[styles.openButton, opening && styles.buttonDisabled]}
          onPress={handleOpenDoor}
          disabled={opening}
        >
          {opening ? (
            <ActivityIndicator color="#ffffff" />
          ) : (
            <Text style={styles.openButtonText}>🔓  OPEN DOOR</Text>
          )}
        </Pressable>

        <Text style={styles.doorNote}>
          Every unlock request is authenticated by Supabase and logged with server timestamps.
        </Text>
      </View>

      <Pressable style={styles.logoutButton} onPress={handleLogout}>
        <Text style={styles.logoutButtonText}>LOGOUT</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0f172a',
  },
  loadingText: {
    marginTop: 14,
    color: '#94a3b8',
    fontSize: 14,
  },
  container: {
    flexGrow: 1,
    backgroundColor: '#0f172a',
    padding: 24,
    paddingTop: 65,
    paddingBottom: 40,
  },
  header: {
    marginBottom: 20,
  },
  brand: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 3,
    color: '#38bdf8',
  },
  title: {
    fontSize: 28,
    fontWeight: '900',
    color: '#ffffff',
    marginTop: 4,
  },
  userGreeting: {
    fontSize: 15,
    color: '#94a3b8',
    marginTop: 8,
  },
  boldWhite: {
    color: '#ffffff',
    fontWeight: '700',
  },
  statusRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  statusBox: {
    flex: 1,
    backgroundColor: '#1e293b',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#334155',
  },
  statusBoxLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
    letterSpacing: 1,
    marginBottom: 6,
  },
  activeText: {
    fontSize: 17,
    fontWeight: '800',
    color: '#10b981',
  },
  authorizedText: {
    fontSize: 17,
    fontWeight: '800',
    color: '#38bdf8',
  },
  card: {
    backgroundColor: '#1e293b',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#334155',
    marginBottom: 16,
  },
  doorCard: {
    backgroundColor: '#1e293b',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#334155',
    marginBottom: 24,
  },
  cardHeader: {
    fontSize: 12,
    fontWeight: '800',
    color: '#64748b',
    letterSpacing: 1.5,
    marginBottom: 14,
  },
  cardDesc: {
    fontSize: 14,
    color: '#94a3b8',
    lineHeight: 20,
    marginBottom: 20,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  infoLabel: {
    fontSize: 14,
    color: '#94a3b8',
  },
  infoValue: {
    fontSize: 15,
    fontWeight: '700',
    color: '#ffffff',
  },
  infoValueHighlight: {
    fontSize: 14,
    fontWeight: '700',
    color: '#f59e0b',
  },
  openButton: {
    backgroundColor: '#0284c7',
    borderRadius: 14,
    paddingVertical: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  openButtonText: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: 1,
  },
  doorNote: {
    marginTop: 12,
    textAlign: 'center',
    fontSize: 12,
    color: '#64748b',
    lineHeight: 18,
  },
  logoutButton: {
    alignItems: 'center',
    paddingVertical: 14,
    backgroundColor: '#1e293b',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#dc2626',
  },
  logoutButtonText: {
    color: '#ef4444',
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 1,
  },
});
