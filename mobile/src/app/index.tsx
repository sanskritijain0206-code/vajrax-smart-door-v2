import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';

import { getAdminSession, getTemporarySession } from '../lib/session';

export default function IndexScreen() {
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    checkExistingSession();
  }, []);

  async function checkExistingSession() {
    console.log('APP START: checking saved sessions');

    try {
      // 1. Check for valid Admin session first
      const adminSession = await getAdminSession();
      if (adminSession) {
        console.log('APP START: saved admin session found for', adminSession.adminId);
        router.replace('/admin/dashboard');
        return;
      }

      // 2. Check for valid Temporary User session
      const tempSession = await getTemporarySession();
      if (tempSession) {
        console.log('APP START: saved temporary session found for', tempSession.accessId);
        router.replace('/temporary/dashboard');
        return;
      }

      console.log('APP START: no active session found, presenting login selection');
    } catch (error) {
      console.error('APP START: session check failed:', error);
    } finally {
      setChecking(false);
    }
  }

  if (checking) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.title}>VAJRAX SMART DOOR</Text>
        <ActivityIndicator size="large" color="#0284c7" style={styles.loader} />
        <Text style={styles.loadingSubtitle}>Checking secure session...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.brand}>VAJRAX</Text>
        <Text style={styles.title}>SMART DOOR</Text>
        <Text style={styles.subtitle}>
          Secure Laboratory Remote Access
        </Text>
      </View>

      <View style={styles.selectionCard}>
        <Text style={styles.sectionHeading}>SELECT ACCESS TYPE</Text>

        <Pressable
          style={({ pressed }) => [
            styles.optionButton,
            styles.adminOption,
            pressed && styles.buttonPressed,
          ]}
          onPress={() => router.push('/admin/login')}
        >
          <View style={styles.iconCircle}>
            <Text style={styles.iconText}>🛡️</Text>
          </View>
          <View style={styles.optionContent}>
            <Text style={styles.optionTitle}>Admin Login</Text>
            <Text style={styles.optionDesc}>
              Full administrative door control & credentials management
            </Text>
          </View>
        </Pressable>

        <Pressable
          style={({ pressed }) => [
            styles.optionButton,
            styles.tempOption,
            pressed && styles.buttonPressed,
          ]}
          onPress={() => router.push('/temporary/login')}
        >
          <View style={styles.iconCircle}>
            <Text style={styles.iconText}>⏱️</Text>
          </View>
          <View style={styles.optionContent}>
            <Text style={styles.optionTitle}>Temporary Access</Text>
            <Text style={styles.optionDesc}>
              Time-limited guest access with temporary ID and passcode
            </Text>
          </View>
        </Pressable>
      </View>

      <Text style={styles.footerText}>
        VAJRAX Smart Door v2 • Hardware Encrypted
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0f172a',
    padding: 24,
  },
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
    paddingHorizontal: 24,
    justifyContent: 'space-between',
    paddingTop: 80,
    paddingBottom: 40,
  },
  header: {
    alignItems: 'center',
  },
  brand: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 4,
    color: '#38bdf8',
    marginBottom: 4,
  },
  title: {
    fontSize: 32,
    fontWeight: '900',
    color: '#ffffff',
    textAlign: 'center',
    letterSpacing: 1,
  },
  subtitle: {
    marginTop: 10,
    fontSize: 15,
    color: '#94a3b8',
    textAlign: 'center',
  },
  loader: {
    marginTop: 24,
  },
  loadingSubtitle: {
    marginTop: 14,
    fontSize: 15,
    color: '#94a3b8',
  },
  selectionCard: {
    width: '100%',
    gap: 16,
  },
  sectionHeading: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748b',
    letterSpacing: 1.5,
    marginBottom: 4,
    textAlign: 'center',
  },
  optionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1e293b',
    padding: 20,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#334155',
  },
  adminOption: {
    borderColor: '#0284c7',
  },
  tempOption: {
    borderColor: '#475569',
  },
  buttonPressed: {
    opacity: 0.8,
    transform: [{ scale: 0.99 }],
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#0f172a',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  iconText: {
    fontSize: 22,
  },
  optionContent: {
    flex: 1,
  },
  optionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#ffffff',
  },
  optionDesc: {
    fontSize: 13,
    color: '#94a3b8',
    marginTop: 4,
    lineHeight: 18,
  },
  footerText: {
    textAlign: 'center',
    fontSize: 12,
    color: '#64748b',
  },
});
