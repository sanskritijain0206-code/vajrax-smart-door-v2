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

import { supabase } from '../../lib/supabase';
import { saveAdminSession } from '../../lib/session';

export default function AdminLoginScreen() {
  const [adminId, setAdminId] = useState('');
  const [passcode, setPasscode] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!adminId.trim() || !passcode) {
      Alert.alert(
        'Missing information',
        'Please enter your Admin ID and passcode.',
      );
      return;
    }

    try {
      setLoading(true);

      console.log('LOGIN: calling admin-login');

      const { data, error } = await supabase.functions.invoke(
        'admin-login',
        {
          body: {
            admin_id: adminId.trim(),
            passcode,
          },
        },
      );

      console.log('LOGIN: function response received');
      console.log('LOGIN: success:', data?.success);
      console.log('LOGIN: admin:', data?.admin_id);
      console.log(
        'LOGIN: session token received:',
        !!data?.session_token,
      );
      console.log(
        'LOGIN: expiry received:',
        !!data?.expires_at,
      );

      if (error) {
        console.error('LOGIN: Edge Function error:', error);

        Alert.alert(
          'Login failed',
          'Unable to verify your login. Please try again.',
        );
        return;
      }

      if (
        !data?.success ||
        !data?.session_token ||
        !data?.expires_at ||
        !data?.admin_id
      ) {
        console.error(
          'LOGIN: incomplete login response',
          data,
        );

        Alert.alert(
          'Login failed',
          data?.error || 'Login session was not created.',
        );
        return;
      }

      console.log('LOGIN: saving session');

      await saveAdminSession(
        data.session_token,
        data.expires_at,
        data.admin_id,
      );

      console.log('LOGIN: session saved successfully');

      Alert.alert(
        'Login successful',
        `Welcome ${data.admin_id}`,
        [
          {
            text: 'Continue',
            onPress: () => {
              console.log(
                'LOGIN: navigating to dashboard',
              );

              router.replace('/admin/dashboard');
            },
          },
        ],
      );
    } catch (error) {
      console.error('LOGIN: unexpected error:', error);

      Alert.alert(
        'Connection error',
        'Unable to complete the login.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <LairRoot>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
        >
          <BackLink label="Back" onPress={() => router.replace('/')} />

          <LairTitle
            emblem={64}
            kicker="CLEARANCE LEVEL · ADMIN"
            title="ADMIN LOGIN"
            subtitle="Authenticate with your administrator credentials."
          />

          <HudPanel title="IDENTITY CHECK">
            <HudField
              label="Admin ID"
              placeholder="ENTER ADMIN ID"
              value={adminId}
              onChangeText={setAdminId}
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
              autoCorrect={false}
              editable={!loading}
            />

            <HudButton
              label="AUTHENTICATE"
              onPress={handleLogin}
              disabled={loading}
              loading={loading}
              style={styles.submit}
            />
          </HudPanel>

          <Text style={styles.note}>
            ALL ACCESS ATTEMPTS ARE LOGGED WITH SERVER TIMESTAMPS
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </LairRoot>
  );
}

const styles = StyleSheet.create({
  flex: {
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
  note: {
    fontFamily: F.displaySemi,
    fontSize: 9,
    letterSpacing: 1.8,
    color: C.dim,
    textAlign: 'center',
    marginTop: 8,
  },
});
