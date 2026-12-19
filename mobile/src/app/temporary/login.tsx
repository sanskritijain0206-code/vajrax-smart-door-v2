import { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
} from 'react-native';
import { router } from 'expo-router';
import {
  BackLink,
  C,
  F,
  HudButton,
  HudField,
  HudPanel,
  LairRoot,
  LairTitle,
} from '../../theme/lair';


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
    <LairRoot>
      <KeyboardAvoidingView
        style={styles.keyboardContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
        >
          <BackLink label="Back" onPress={() => router.replace('/')} />

          <LairTitle
            emblem={64}
            kicker="CLEARANCE LEVEL · GUEST"
            title="TEMPORARY ACCESS"
            subtitle="Enter the Access ID and passcode provided by your administrator."
          />

          <HudPanel title="GUEST CREDENTIALS" accent={C.amber}>
            <HudField
              label="Access ID"
              placeholder="E.G. TEMP1024"
              value={accessId}
              onChangeText={setAccessId}
              autoCapitalize="characters"
              autoCorrect={false}
              editable={!loading}
            />

            <HudField
              label="Passcode"
              placeholder="••••••"
              value={passcode}
              onChangeText={setPasscode}
              secureTextEntry
              autoCapitalize="none"
              editable={!loading}
            />

            <HudButton
              label="REQUEST ENTRY"
              onPress={handleLogin}
              disabled={loading}
              loading={loading}
              style={styles.submit}
            />
          </HudPanel>

          <Text style={styles.footerNote}>
            ACCESS IS VALID ONLY WITHIN YOUR AUTHORIZATION WINDOW
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </LairRoot>
  );
}

const styles = StyleSheet.create({
  keyboardContainer: {
    flex: 1,
  },
  container: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 60,
    paddingBottom: 36,
  },
  submit: {
    marginTop: 24,
  },
  footerNote: {
    fontFamily: F.displaySemi,
    fontSize: 9,
    letterSpacing: 1.8,
    color: C.dim,
    textAlign: 'center',
    marginTop: 8,
  },
});
