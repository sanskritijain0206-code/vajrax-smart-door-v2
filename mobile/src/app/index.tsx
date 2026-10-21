import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';

import { getAdminSession } from '../lib/session';

export default function IndexScreen() {
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    checkExistingSession();
  }, []);

  async function checkExistingSession() {
    console.log('APP START: checking saved admin session');

    try {
      const session = await getAdminSession();

      if (session) {
        console.log(
          'APP START: saved admin session found',
        );

        console.log(
          'APP START: admin:',
          session.adminId,
        );

        router.replace('/admin/dashboard');

        return;
      }

      console.log(
        'APP START: no valid admin session found',
      );

      router.replace('/admin/login');

    } catch (error) {
      console.error(
        'APP START: session check failed:',
        error,
      );

      router.replace('/admin/login');

    } finally {
      setChecking(false);
    }
  }

  if (checking) {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>
          VAJRAX SMART DOOR
        </Text>

        <ActivityIndicator
          size="large"
          style={styles.loader}
        />

        <Text style={styles.subtitle}>
          Checking secure session...
        </Text>
      </View>
    );
  }

  return null;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },

  title: {
    fontSize: 28,
    fontWeight: '800',
    textAlign: 'center',
  },

  loader: {
    marginTop: 24,
  },

  subtitle: {
    marginTop: 14,
    fontSize: 15,
  },
});
