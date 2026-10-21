import { useRouter } from 'expo-router';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

export default function TemporaryDashboard() {
  const router = useRouter();

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Temporary Access</Text>
        <Text style={styles.subtitle}>Welcome, TEMP1024</Text>
      </View>

      <View style={styles.statusCard}>
        <View>
          <Text style={styles.statusLabel}>DOOR STATUS</Text>
          <Text style={styles.online}>ONLINE</Text>
        </View>

        <View>
          <Text style={styles.statusLabel}>REMOTE ACCESS</Text>
          <Text style={styles.enabled}>ENABLED</Text>
        </View>
      </View>

      <View style={styles.accessCard}>
        <Text style={styles.cardTitle}>Your Access</Text>

        <Text style={styles.label}>Temporary ID</Text>
        <Text style={styles.value}>TEMP1024</Text>

        <Text style={styles.label}>Access Status</Text>
        <Text style={styles.active}>ACTIVE</Text>

        <Text style={styles.label}>Access Expires</Text>
        <Text style={styles.value}>18 Oct 2026, 08:00 PM</Text>
      </View>

      <View style={styles.openCard}>
        <Text style={styles.cardTitle}>Door Control</Text>
        <Text style={styles.description}>
          Your temporary access allows you to remotely open the lab door.
        </Text>

        <Pressable
          style={({ pressed }) => [
            styles.openButton,
            pressed && styles.buttonPressed,
          ]}
          onPress={() => {
            // Remote door command will be connected to Supabase later.
          }}
        >
          <Text style={styles.openButtonText}>🔓 Open Door</Text>
        </Pressable>

        <Text style={styles.note}>
          Door opening will be recorded in the activity log.
        </Text>
      </View>

      <Pressable
        style={styles.logoutButton}
        onPress={() => router.replace('/')}
      >
        <Text style={styles.logoutText}>Logout</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    backgroundColor: '#f5f7fb',
    padding: 24,
    paddingTop: 60,
  },

  header: {
    marginBottom: 24,
  },

  title: {
    fontSize: 30,
    fontWeight: '800',
    color: '#111827',
  },

  subtitle: {
    marginTop: 8,
    fontSize: 16,
    color: '#6b7280',
  },

  statusCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },

  statusLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#6b7280',
    marginBottom: 6,
  },

  online: {
    fontSize: 18,
    fontWeight: '800',
    color: '#16a34a',
  },

  enabled: {
    fontSize: 18,
    fontWeight: '800',
    color: '#2563eb',
  },

  accessCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 20,
    marginBottom: 16,
  },

  cardTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#111827',
    marginBottom: 18,
  },

  label: {
    fontSize: 13,
    color: '#6b7280',
    marginTop: 12,
    marginBottom: 4,
  },

  value: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
  },

  active: {
    fontSize: 16,
    fontWeight: '800',
    color: '#16a34a',
  },

  openCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 20,
    marginBottom: 20,
  },

  description: {
    fontSize: 14,
    lineHeight: 21,
    color: '#6b7280',
    marginBottom: 20,
  },

  openButton: {
    backgroundColor: '#111827',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
  },

  buttonPressed: {
    opacity: 0.7,
  },

  openButtonText: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '800',
  },

  note: {
    marginTop: 14,
    textAlign: 'center',
    fontSize: 12,
    color: '#9ca3af',
  },

  logoutButton: {
    alignItems: 'center',
    paddingVertical: 14,
  },

  logoutText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#dc2626',
  },
});
