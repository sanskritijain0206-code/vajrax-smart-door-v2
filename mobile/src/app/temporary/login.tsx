import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';

export default function TemporaryLoginScreen() {
  const router = useRouter();

  return (
    <View style={styles.container}>
      <Text style={styles.logo}>VAJRAX</Text>

      <Text style={styles.title}>Temporary Access</Text>

      <Text style={styles.subtitle}>
        Use the ID and passcode provided by an administrator
      </Text>

      <View style={styles.form}>
        <Text style={styles.label}>Temporary ID</Text>

        <TextInput
          style={styles.input}
          placeholder="Enter temporary ID"
          autoCapitalize="none"
        />

        <Text style={styles.label}>Passcode</Text>

        <TextInput
          style={styles.input}
          placeholder="Enter passcode"
          secureTextEntry
        />

        <TouchableOpacity
          style={styles.button}
          onPress={() => router.push('/temporary/dashboard')}
        >
          <Text style={styles.buttonText}>Login</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.footer}>
        Access is valid only during the authorized period
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f7fa',
    paddingHorizontal: 28,
    paddingTop: 100,
  },

  logo: {
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: 4,
    color: '#111827',
  },

  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#111827',
    marginTop: 30,
  },

  subtitle: {
    fontSize: 15,
    color: '#6b7280',
    marginTop: 8,
    lineHeight: 22,
  },

  form: {
    marginTop: 45,
  },

  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
    marginTop: 18,
  },

  input: {
    height: 52,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 12,
    paddingHorizontal: 16,
    fontSize: 16,
  },

  button: {
    height: 54,
    backgroundColor: '#111827',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 30,
  },

  buttonText: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '700',
  },

  footer: {
    position: 'absolute',
    bottom: 40,
    alignSelf: 'center',
    color: '#9ca3af',
    fontSize: 12,
    textAlign: 'center',
  },
});
