import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';

import { saveTemporarySession } from '../../lib/session';
import { supabase } from '../../lib/supabase';

export default function TemporaryLoginScreen() {
  const [accessId, setAccessId] = useState('');
  const [passcode, setPasscode] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleLogin() {
    if (!accessId.trim() || !passcode) {
      Alert.alert(
        'Missing Information',
        'Please enter your Access ID and passcode.',
      );
      return;
    }

    try {
      setLoading(true);
      console.log('TEMP_LOGIN: calling temporary-login for', accessId.trim());

      const { data, error } = await supabase.functions.invoke(
        'temporary-login',
        {
          body: {
            access_id: accessId.trim(),
            passcode,
          },
        },
      );

      console.log('TEMP_LOGIN: response received', data, error);

      if (error) {
        console.error('TEMP_LOGIN: edge function error:', error);
        Alert.alert(
          'Login Failed',
          error.message || 'Unable to verify credentials. Please try again.',
        );
        return;
      }

      if (!data?.success || !data?.session_token) {
        Alert.alert(
          'Login Failed',
          data?.error || 'Invalid Access ID or passcode',
        );
        return;
      }

      // Save temporary session securely (isolated from Admin session)
      await saveTemporarySession(
        data.session_token,
        data.expires_at,
        data.access_id,
        data.name || data.access_id,
      );

      console.log('TEMP_LOGIN: session saved, navigating to temporary dashboard');
      router.replace('/temporary/dashboard');
    } catch (err: any) {
      console.error('TEMP_LOGIN: unexpected error:', err);
      Alert.alert(
        'Login Error',
        'An unexpected error occurred while connecting to the access service.',
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.keyboardContainer}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.container}>
        <Pressable style={styles.backButton} onPress={() => router.replace('/')}>
          <Text style={styles.backButtonText}>← Back</Text>
        </Pressable>

        <View style={styles.header}>
          <Text style={styles.brand}>VAJRAX</Text>
          <Text style={styles.title}>SMART DOOR</Text>
          <Text style={styles.subtitle}>Temporary Access Login</Text>
          <Text style={styles.instruction}>
            Enter the Access ID and passcode provided by your administrator.
          </Text>
        </View>

        <View style={styles.form}>
          <Text style={styles.label}>Access ID</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. TEMP1024"
            placeholderTextColor="#64748b"
            value={accessId}
            onChangeText={setAccessId}
            autoCapitalize="characters"
            autoCorrect={false}
            editable={!loading}
          />

          <Text style={styles.label}>Passcode</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter passcode"
            placeholderTextColor="#64748b"
            value={passcode}
            onChangeText={setPasscode}
            secureTextEntry
            autoCapitalize="none"
            editable={!loading}
          />

          <Pressable
            style={[styles.loginButton, loading && styles.buttonDisabled]}
            onPress={handleLogin}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <Text style={styles.loginButtonText}>LOGIN</Text>
            )}
          </Pressable>
        </View>

        <Text style={styles.footerNote}>
          Access is valid strictly within the designated authorization window.
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  keyboardContainer: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  container: {
    flexGrow: 1,
    backgroundColor: '#0f172a',
    paddingHorizontal: 24,
    paddingTop: 60,
    paddingBottom: 40,
    justifyContent: 'space-between',
  },
  backButton: {
    alignSelf: 'flex-start',
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: '#1e293b',
    borderRadius: 8,
    marginBottom: 20,
  },
  backButtonText: {
    color: '#94a3b8',
    fontSize: 14,
    fontWeight: '600',
  },
  header: {
    marginTop: 10,
  },
  brand: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 3,
    color: '#38bdf8',
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: '#ffffff',
    marginTop: 4,
  },
  subtitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#f8fafc',
    marginTop: 12,
  },
  instruction: {
    fontSize: 14,
    color: '#94a3b8',
    marginTop: 8,
    lineHeight: 20,
  },
  form: {
    marginTop: 32,
    marginBottom: 20,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: '#cbd5e1',
    marginBottom: 8,
    marginTop: 16,
    letterSpacing: 0.5,
  },
  input: {
    height: 52,
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 12,
    paddingHorizontal: 16,
    fontSize: 16,
    color: '#ffffff',
  },
  loginButton: {
    height: 54,
    backgroundColor: '#0284c7',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 32,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  loginButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 1,
  },
  footerNote: {
    textAlign: 'center',
    color: '#64748b',
    fontSize: 12,
    lineHeight: 18,
  },
});
