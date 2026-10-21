import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';

export default function TemporaryAccessScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.logo}>VAJRAX</Text>

      <Text style={styles.title}>Temporary Access</Text>

      <Text style={styles.subtitle}>
        Create time-limited access for a user
      </Text>

      <View style={styles.form}>
        <Text style={styles.label}>Temporary ID</Text>

        <TextInput
          style={styles.input}
          placeholder="Example: TEMP1024"
          autoCapitalize="characters"
        />

        <Text style={styles.label}>Passcode</Text>

        <TextInput
          style={styles.input}
          placeholder="Create passcode"
          secureTextEntry
        />

        <Text style={styles.label}>Access Starts</Text>

        <TextInput
          style={styles.input}
          placeholder="YYYY-MM-DD HH:MM"
        />

        <Text style={styles.label}>Access Expires</Text>

        <TextInput
          style={styles.input}
          placeholder="YYYY-MM-DD HH:MM"
        />

        <TouchableOpacity style={styles.button}>
          <Text style={styles.buttonText}>Create Temporary Access</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.note}>
        Access will automatically expire after the selected expiry time.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f7fa',
    paddingHorizontal: 24,
    paddingTop: 65,
  },

  logo: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: 3,
    color: '#111827',
  },

  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#111827',
    marginTop: 22,
  },

  subtitle: {
    fontSize: 15,
    color: '#6b7280',
    marginTop: 6,
  },

  form: {
    marginTop: 28,
  },

  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 7,
    marginTop: 14,
  },

  input: {
    height: 50,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 12,
    paddingHorizontal: 15,
    fontSize: 15,
  },

  button: {
    height: 54,
    backgroundColor: '#111827',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 25,
  },

  buttonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },

  note: {
    textAlign: 'center',
    color: '#6b7280',
    fontSize: 12,
    marginTop: 20,
    lineHeight: 18,
  },
});
