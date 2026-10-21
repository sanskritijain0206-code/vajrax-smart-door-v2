import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';

import { clearAdminSession, getAdminSession } from '../../lib/session';
import { supabase } from '../../lib/supabase';

const DOOR_ID = '2ee86422-92d3-4354-82a5-183c0551d68b';

export default function AdminDashboard() {
  const [adminId, setAdminId] = useState('');
  const [opening, setOpening] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);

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

      Alert.alert(
        'Door Command Sent',
        'The door open command has been created successfully.',
      );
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
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" />
        <Text style={styles.loadingText}>
          Checking session...
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>
        VAJRAX SMART DOOR
      </Text>

      <Text style={styles.subtitle}>
        Admin Dashboard
      </Text>

      <Text style={styles.adminText}>
        Logged in as: {adminId}
      </Text>

      <View style={styles.statusCard}>
        <Text style={styles.cardTitle}>
          Door Status
        </Text>

        <Text style={styles.statusOnline}>
          ONLINE
        </Text>
      </View>

      <View style={styles.statusCard}>
        <Text style={styles.cardTitle}>
          Remote Access
        </Text>

        <Text style={styles.statusEnabled}>
          ENABLED
        </Text>
      </View>

      <Pressable
        style={[
          styles.openButton,
          opening && styles.openButtonDisabled,
        ]}
        onPress={openDoor}
        disabled={opening}
      >
        {opening ? (
          <ActivityIndicator color="#ffffff" />
        ) : (
          <Text style={styles.openButtonText}>
            OPEN DOOR
          </Text>
        )}
      </Pressable>

      <Pressable
        style={styles.secondaryButton}
        onPress={() =>
          router.push('/admin/temporary-access')
        }
      >
        <Text style={styles.secondaryButtonText}>
          TEMPORARY ACCESS
        </Text>
      </Pressable>

      <Pressable
        style={styles.secondaryButton}
        onPress={() =>
          router.push('/admin/activity')
        }
      >
        <Text style={styles.secondaryButtonText}>
          ACTIVITY
        </Text>
      </Pressable>

      <Pressable
        style={styles.logoutButton}
        onPress={logout}
      >
        <Text style={styles.logoutButtonText}>
          LOGOUT
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 24,
    justifyContent: 'center',
  },

  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  loadingText: {
    marginTop: 12,
    fontSize: 16,
  },

  title: {
    fontSize: 28,
    fontWeight: '800',
    textAlign: 'center',
  },

  subtitle: {
    marginTop: 8,
    fontSize: 18,
    textAlign: 'center',
  },

  adminText: {
    marginTop: 12,
    textAlign: 'center',
    fontSize: 14,
  },

  statusCard: {
    marginTop: 18,
    padding: 18,
    borderWidth: 1,
    borderRadius: 12,
  },

  cardTitle: {
    fontSize: 16,
    fontWeight: '600',
  },

  statusOnline: {
    marginTop: 6,
    fontSize: 18,
    fontWeight: '800',
  },

  statusEnabled: {
    marginTop: 6,
    fontSize: 18,
    fontWeight: '800',
  },

  openButton: {
    marginTop: 24,
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    backgroundColor: '#111111',
  },

  openButtonDisabled: {
    opacity: 0.6,
  },

  openButtonText: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '800',
  },

  secondaryButton: {
    marginTop: 12,
    paddingVertical: 14,
    borderWidth: 1,
    borderRadius: 12,
    alignItems: 'center',
  },

  secondaryButtonText: {
    fontSize: 15,
    fontWeight: '700',
  },

  logoutButton: {
    marginTop: 20,
    paddingVertical: 12,
    alignItems: 'center',
  },

  logoutButtonText: {
    fontSize: 15,
    fontWeight: '700',
  },
});
