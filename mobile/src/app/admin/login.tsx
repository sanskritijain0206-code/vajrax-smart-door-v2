import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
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
    <View style={styles.container}>
      <Pressable
        style={styles.backButton}
        onPress={() => router.replace('/')}
      >
        <Text style={styles.backButtonText}>← Back</Text>
      </Pressable>

      <Text style={styles.title}>Admin Login</Text>

      <Text style={styles.subtitle}>
        Sign in with your administrator credentials.
      </Text>

      <Text style={styles.label}>Admin ID</Text>

      <TextInput
        style={styles.input}
        placeholder="Enter Admin ID"
        value={adminId}
        onChangeText={setAdminId}
        autoCapitalize="characters"
        autoCorrect={false}
        editable={!loading}
      />

      <Text style={styles.label}>Passcode</Text>

      <TextInput
        style={styles.input}
        placeholder="Enter passcode"
        value={passcode}
        onChangeText={setPasscode}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        editable={!loading}
      />

      <Pressable
        style={[
          styles.button,
          loading && styles.buttonDisabled,
        ]}
        onPress={handleLogin}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color="#ffffff" />
        ) : (
          <Text style={styles.buttonText}>Login</Text>
        )}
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

  title: {
    fontSize: 30,
    fontWeight: '700',
  },

  subtitle: {
    marginTop: 10,
    marginBottom: 30,
    fontSize: 15,
    color: '#666',
  },

  label: {
    marginBottom: 8,
    fontSize: 15,
    fontWeight: '600',
  },

  input: {
    height: 52,
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 10,
    paddingHorizontal: 14,
    marginBottom: 18,
    fontSize: 16,
  },

  button: {
    height: 52,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#111',
    marginTop: 8,
  },

  buttonDisabled: {
    opacity: 0.6,
  },

  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  backButton: {
    alignSelf: 'flex-start',
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: '#f1f5f9',
    borderRadius: 8,
    marginBottom: 16,
  },
  backButtonText: {
    color: '#475569',
    fontSize: 14,
    fontWeight: '600',
  },
});
