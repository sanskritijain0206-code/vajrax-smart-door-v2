import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';

import { getAdminSession } from '../../lib/session';
import { supabase } from '../../lib/supabase';

type TempUser = {
  id: string;
  name: string;
  access_id: string;
  status: 'PENDING' | 'ACTIVE' | 'EXPIRED' | 'REVOKED' | 'DISABLED';
  start_time: string;
  end_time: string;
  created_at: string;
};

type CreatedCredentials = {
  name: string;
  access_id: string;
  passcode: string;
  start_time: string;
  end_time: string;
};

export default function TemporaryAccessScreen() {
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [users, setUsers] = useState<TempUser[]>([]);

  // Form state
  const [name, setName] = useState('');
  const [accessId, setAccessId] = useState('');
  const [passcode, setPasscode] = useState('');
  const [startDate, setStartDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endDate, setEndDate] = useState('');
  const [endTime, setEndTime] = useState('');

  // Created credentials modal state
  const [createdModal, setCreatedModal] = useState<CreatedCredentials | null>(null);

  useEffect(() => {
    initScreen();
  }, []);

  async function initScreen() {
    const session = await getAdminSession();
    if (!session) {
      router.replace('/admin/login');
      return;
    }

    setAdminToken(session.sessionToken);

    // Set default start/end dates
    const now = new Date();
    const plusTwoHours = new Date(now.getTime() + 2 * 60 * 60 * 1000);

    setStartDate(formatDate(now));
    setStartTime(formatTime(now));
    setEndDate(formatDate(plusTwoHours));
    setEndTime(formatTime(plusTwoHours));

    await fetchUsers(session.sessionToken);
    setLoading(false);
  }

  function formatDate(d: Date): string {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  function formatTime(d: Date): string {
    const hours = String(d.getHours()).padStart(2, '0');
    const mins = String(d.getMinutes()).padStart(2, '0');
    return `${hours}:${mins}`;
  }

  function applyPresetHours(hours: number) {
    const now = new Date();
    const future = new Date(now.getTime() + hours * 60 * 60 * 1000);

    setStartDate(formatDate(now));
    setStartTime(formatTime(now));
    setEndDate(formatDate(future));
    setEndTime(formatTime(future));
  }

  async function fetchUsers(token: string) {
    try {
      const { data, error } = await supabase.functions.invoke(
        'temporary-access-manage',
        {
          body: { action: 'list' },
          headers: { Authorization: `Bearer ${token}` },
        },
      );

      if (error) {
        console.error('Fetch users error:', error);
        return;
      }

      if (data?.success && Array.isArray(data.users)) {
        setUsers(data.users);
      }
    } catch (e) {
      console.error('Failed to fetch temporary users:', e);
    }
  }

  async function handleCreate() {
    if (!name.trim()) {
      Alert.alert('Validation Error', 'Please enter a name or description for this access.');
      return;
    }

    if (!accessId.trim()) {
      Alert.alert('Validation Error', 'Please enter a unique Access ID.');
      return;
    }

    if (!passcode || passcode.length < 4) {
      Alert.alert('Validation Error', 'Passcode must be at least 4 characters long.');
      return;
    }

    const startIso = `${startDate.trim()}T${startTime.trim()}:00`;
    const endIso = `${endDate.trim()}T${endTime.trim()}:00`;

    const startTimestamp = new Date(startIso).getTime();
    const endTimestamp = new Date(endIso).getTime();

    if (isNaN(startTimestamp) || isNaN(endTimestamp)) {
      Alert.alert('Validation Error', 'Please enter valid dates (YYYY-MM-DD) and times (HH:MM).');
      return;
    }

    if (endTimestamp <= startTimestamp) {
      Alert.alert('Validation Error', 'Expiry time must be strictly after start time.');
      return;
    }

    if (endTimestamp <= Date.now()) {
      Alert.alert('Validation Error', 'The selected access window has already expired.');
      return;
    }

    setCreating(true);

    try {
      const { data, error } = await supabase.functions.invoke(
        'temporary-access-manage',
        {
          body: {
            action: 'create',
            name: name.trim(),
            access_id: accessId.trim(),
            passcode,
            start_time: new Date(startTimestamp).toISOString(),
            end_time: new Date(endTimestamp).toISOString(),
          },
          headers: { Authorization: `Bearer ${adminToken}` },
        },
      );

      if (error) {
        Alert.alert('Creation Failed', error.message || 'Unable to create access.');
        return;
      }

      if (!data?.success) {
        Alert.alert('Creation Failed', data?.error || 'Unable to create access.');
        return;
      }

      // Display newly created credentials
      setCreatedModal({
        name: name.trim(),
        access_id: accessId.trim(),
        passcode,
        start_time: new Date(startTimestamp).toLocaleString(),
        end_time: new Date(endTimestamp).toLocaleString(),
      });

      // Clear input fields
      setName('');
      setAccessId('');
      setPasscode('');

      // Refresh users list
      if (adminToken) {
        fetchUsers(adminToken);
      }
    } catch (e) {
      console.error('Create access unexpected error:', e);
      Alert.alert('Error', 'An unexpected error occurred while creating access.');
    } finally {
      setCreating(false);
    }
  }

  async function handleRevoke(userId: string, userAccessId: string) {
    Alert.alert(
      'Revoke Access',
      `Are you sure you want to permanently REVOKE access for ${userAccessId}? Active sessions will be terminated immediately.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Revoke',
          style: 'destructive',
          onPress: async () => {
            try {
              const { data, error } = await supabase.functions.invoke(
                'temporary-access-manage',
                {
                  body: { action: 'revoke', user_id: userId },
                  headers: { Authorization: `Bearer ${adminToken}` },
                },
              );

              if (error || !data?.success) {
                Alert.alert('Error', data?.error || 'Failed to revoke access.');
                return;
              }

              Alert.alert('Success', `Access for ${userAccessId} has been revoked.`);
              if (adminToken) fetchUsers(adminToken);
            } catch (err) {
              console.error('Revoke error:', err);
            }
          },
        },
      ],
    );
  }

  async function handleDisable(userId: string, userAccessId: string) {
    Alert.alert(
      'Disable Access',
      `Disable access for ${userAccessId}? The user will not be able to log in or open the door.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Disable',
          style: 'destructive',
          onPress: async () => {
            try {
              const { data, error } = await supabase.functions.invoke(
                'temporary-access-manage',
                {
                  body: { action: 'disable', user_id: userId },
                  headers: { Authorization: `Bearer ${adminToken}` },
                },
              );

              if (error || !data?.success) {
                Alert.alert('Error', data?.error || 'Failed to disable access.');
                return;
              }

              Alert.alert('Success', `Access for ${userAccessId} has been disabled.`);
              if (adminToken) fetchUsers(adminToken);
            } catch (err) {
              console.error('Disable error:', err);
            }
          },
        },
      ],
    );
  }

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#0284c7" />
        <Text style={styles.loadingText}>Loading temporary access manager...</Text>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Pressable
        style={styles.backButton}
        onPress={() => router.replace('/admin/dashboard')}
      >
        <Text style={styles.backButtonText}>← Dashboard</Text>
      </Pressable>

      <Text style={styles.brand}>VAJRAX</Text>
      <Text style={styles.title}>Temporary Access</Text>
      <Text style={styles.subtitle}>
        Issue and manage time-limited door access credentials
      </Text>

      {/* CREATE FORM */}
      <View style={styles.formCard}>
        <Text style={styles.cardHeading}>CREATE TEMPORARY ACCESS</Text>

        <Text style={styles.label}>Guest Name / Description</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. Dr. Ramanujan (Guest)"
          placeholderTextColor="#64748b"
          value={name}
          onChangeText={setName}
        />

        <Text style={styles.label}>Access ID (Unique)</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. TEMP1024"
          placeholderTextColor="#64748b"
          value={accessId}
          onChangeText={setAccessId}
          autoCapitalize="characters"
        />

        <Text style={styles.label}>Passcode</Text>
        <TextInput
          style={styles.input}
          placeholder="Enter passcode (min 4 chars)"
          placeholderTextColor="#64748b"
          value={passcode}
          onChangeText={setPasscode}
          secureTextEntry
        />

        {/* Quick Presets */}
        <Text style={styles.label}>Quick Duration Presets</Text>
        <View style={styles.presetRow}>
          <Pressable style={styles.presetBtn} onPress={() => applyPresetHours(1)}>
            <Text style={styles.presetText}>+1 Hour</Text>
          </Pressable>
          <Pressable style={styles.presetBtn} onPress={() => applyPresetHours(4)}>
            <Text style={styles.presetText}>+4 Hours</Text>
          </Pressable>
          <Pressable style={styles.presetBtn} onPress={() => applyPresetHours(24)}>
            <Text style={styles.presetText}>+24 Hours</Text>
          </Pressable>
          <Pressable style={styles.presetBtn} onPress={() => applyPresetHours(168)}>
            <Text style={styles.presetText}>+7 Days</Text>
          </Pressable>
        </View>

        <View style={styles.row}>
          <View style={styles.halfCol}>
            <Text style={styles.label}>Start Date</Text>
            <TextInput
              style={styles.input}
              placeholder="YYYY-MM-DD"
              placeholderTextColor="#64748b"
              value={startDate}
              onChangeText={setStartDate}
            />
          </View>
          <View style={styles.halfCol}>
            <Text style={styles.label}>Start Time</Text>
            <TextInput
              style={styles.input}
              placeholder="HH:MM"
              placeholderTextColor="#64748b"
              value={startTime}
              onChangeText={setStartTime}
            />
          </View>
        </View>

        <View style={styles.row}>
          <View style={styles.halfCol}>
            <Text style={styles.label}>Expiry Date</Text>
            <TextInput
              style={styles.input}
              placeholder="YYYY-MM-DD"
              placeholderTextColor="#64748b"
              value={endDate}
              onChangeText={setEndDate}
            />
          </View>
          <View style={styles.halfCol}>
            <Text style={styles.label}>Expiry Time</Text>
            <TextInput
              style={styles.input}
              placeholder="HH:MM"
              placeholderTextColor="#64748b"
              value={endTime}
              onChangeText={setEndTime}
            />
          </View>
        </View>

        <Pressable
          style={[styles.createButton, creating && styles.buttonDisabled]}
          onPress={handleCreate}
          disabled={creating}
        >
          {creating ? (
            <ActivityIndicator color="#ffffff" />
          ) : (
            <Text style={styles.createButtonText}>CREATE ACCESS</Text>
          )}
        </Pressable>
      </View>

      {/* EXISTING USERS LIST */}
      <View style={styles.listSection}>
        <Text style={styles.sectionHeading}>EXISTING TEMPORARY USERS</Text>

        {users.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>No temporary users created yet.</Text>
          </View>
        ) : (
          users.map((u) => {
            const startStr = new Date(u.start_time).toLocaleString(undefined, {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            });
            const endStr = new Date(u.end_time).toLocaleString(undefined, {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            });

            const isExpired = u.status === 'EXPIRED';
            const isRevoked = u.status === 'REVOKED';
            const isDisabled = u.status === 'DISABLED';
            const isActive = u.status === 'ACTIVE';

            return (
              <View style={styles.userCard} key={u.id}>
                <View style={styles.userCardHeader}>
                  <View>
                    <Text style={styles.userName}>{u.name || 'Unnamed Guest'}</Text>
                    <Text style={styles.userAccessId}>ID: {u.access_id}</Text>
                  </View>

                  <View
                    style={[
                      styles.statusBadge,
                      isActive && styles.badgeActive,
                      u.status === 'PENDING' && styles.badgePending,
                      isExpired && styles.badgeExpired,
                      (isRevoked || isDisabled) && styles.badgeRevoked,
                    ]}
                  >
                    <Text style={styles.statusBadgeText}>{u.status}</Text>
                  </View>
                </View>

                <View style={styles.userTimeInfo}>
                  <Text style={styles.userTimeText}>Start: {startStr}</Text>
                  <Text style={styles.userTimeText}>Expires: {endStr}</Text>
                </View>

                {!isRevoked && !isExpired && (
                  <View style={styles.actionRow}>
                    {!isDisabled && (
                      <Pressable
                        style={styles.disableBtn}
                        onPress={() => handleDisable(u.id, u.access_id)}
                      >
                        <Text style={styles.disableBtnText}>DISABLE</Text>
                      </Pressable>
                    )}
                    <Pressable
                      style={styles.revokeBtn}
                      onPress={() => handleRevoke(u.id, u.access_id)}
                    >
                      <Text style={styles.revokeBtnText}>REVOKE</Text>
                    </Pressable>
                  </View>
                )}
              </View>
            );
          })
        )}
      </View>

      {/* CREDENTIALS SUCCESS MODAL */}
      <Modal
        visible={!!createdModal}
        transparent
        animationType="fade"
        onRequestClose={() => setCreatedModal(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalSuccessIcon}>✅</Text>
            <Text style={styles.modalTitle}>Temporary Access Created</Text>
            <Text style={styles.modalSubtitle}>
              Please share these credentials with the guest. The passcode will not be shown again.
            </Text>

            {createdModal && (
              <View style={styles.credBox}>
                <View style={styles.credRow}>
                  <Text style={styles.credLabel}>Name:</Text>
                  <Text style={styles.credVal}>{createdModal.name}</Text>
                </View>
                <View style={styles.credRow}>
                  <Text style={styles.credLabel}>Access ID:</Text>
                  <Text style={styles.credValHighlight}>{createdModal.access_id}</Text>
                </View>
                <View style={styles.credRow}>
                  <Text style={styles.credLabel}>Passcode:</Text>
                  <Text style={styles.credValHighlight}>{createdModal.passcode}</Text>
                </View>
                <View style={styles.credRow}>
                  <Text style={styles.credLabel}>Valid from:</Text>
                  <Text style={styles.credVal}>{createdModal.start_time}</Text>
                </View>
                <View style={styles.credRow}>
                  <Text style={styles.credLabel}>Valid until:</Text>
                  <Text style={styles.credVal}>{createdModal.end_time}</Text>
                </View>
              </View>
            )}

            <Pressable
              style={styles.modalCloseBtn}
              onPress={() => setCreatedModal(null)}
            >
              <Text style={styles.modalCloseText}>Done</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0f172a',
  },
  loadingText: {
    marginTop: 14,
    color: '#94a3b8',
    fontSize: 14,
  },
  container: {
    flexGrow: 1,
    backgroundColor: '#0f172a',
    paddingHorizontal: 20,
    paddingTop: 55,
    paddingBottom: 40,
  },
  backButton: {
    alignSelf: 'flex-start',
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: '#1e293b',
    borderRadius: 8,
    marginBottom: 16,
  },
  backButtonText: {
    color: '#94a3b8',
    fontSize: 14,
    fontWeight: '600',
  },
  brand: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 3,
    color: '#38bdf8',
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: '#ffffff',
    marginTop: 2,
  },
  subtitle: {
    fontSize: 14,
    color: '#94a3b8',
    marginTop: 4,
    marginBottom: 20,
  },
  formCard: {
    backgroundColor: '#1e293b',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#334155',
    marginBottom: 24,
  },
  cardHeading: {
    fontSize: 12,
    fontWeight: '800',
    color: '#38bdf8',
    letterSpacing: 1.5,
    marginBottom: 16,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#cbd5e1',
    marginTop: 12,
    marginBottom: 6,
  },
  input: {
    height: 48,
    backgroundColor: '#0f172a',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 10,
    paddingHorizontal: 14,
    fontSize: 15,
    color: '#ffffff',
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  halfCol: {
    flex: 1,
  },
  presetRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 6,
  },
  presetBtn: {
    flex: 1,
    backgroundColor: '#0f172a',
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  presetText: {
    color: '#38bdf8',
    fontSize: 11,
    fontWeight: '700',
  },
  createButton: {
    height: 50,
    backgroundColor: '#0284c7',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 22,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  createButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 1,
  },
  listSection: {
    marginBottom: 20,
  },
  sectionHeading: {
    fontSize: 12,
    fontWeight: '800',
    color: '#64748b',
    letterSpacing: 1.5,
    marginBottom: 12,
  },
  emptyCard: {
    backgroundColor: '#1e293b',
    padding: 20,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  emptyText: {
    color: '#64748b',
    fontSize: 14,
  },
  userCard: {
    backgroundColor: '#1e293b',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#334155',
    marginBottom: 12,
  },
  userCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  userName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#ffffff',
  },
  userAccessId: {
    fontSize: 13,
    color: '#94a3b8',
    marginTop: 2,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: '#334155',
  },
  badgeActive: {
    backgroundColor: '#065f46',
  },
  badgePending: {
    backgroundColor: '#854d0e',
  },
  badgeExpired: {
    backgroundColor: '#374151',
  },
  badgeRevoked: {
    backgroundColor: '#7f1d1d',
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: 0.5,
  },
  userTimeInfo: {
    paddingVertical: 8,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#334155',
    gap: 4,
    marginVertical: 6,
  },
  userTimeText: {
    fontSize: 12,
    color: '#94a3b8',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  disableBtn: {
    flex: 1,
    paddingVertical: 8,
    backgroundColor: '#334155',
    borderRadius: 8,
    alignItems: 'center',
  },
  disableBtnText: {
    color: '#f59e0b',
    fontSize: 12,
    fontWeight: '700',
  },
  revokeBtn: {
    flex: 1,
    paddingVertical: 8,
    backgroundColor: '#450a0a',
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#dc2626',
  },
  revokeBtnText: {
    color: '#f87171',
    fontSize: 12,
    fontWeight: '700',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalCard: {
    backgroundColor: '#1e293b',
    borderRadius: 20,
    padding: 24,
    width: '100%',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#38bdf8',
  },
  modalSuccessIcon: {
    fontSize: 40,
    marginBottom: 8,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#ffffff',
    textAlign: 'center',
  },
  modalSubtitle: {
    fontSize: 13,
    color: '#94a3b8',
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 16,
    lineHeight: 18,
  },
  credBox: {
    backgroundColor: '#0f172a',
    borderRadius: 12,
    padding: 16,
    width: '100%',
    gap: 8,
    borderWidth: 1,
    borderColor: '#334155',
    marginBottom: 20,
  },
  credRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  credLabel: {
    fontSize: 13,
    color: '#94a3b8',
  },
  credVal: {
    fontSize: 13,
    fontWeight: '600',
    color: '#ffffff',
  },
  credValHighlight: {
    fontSize: 14,
    fontWeight: '800',
    color: '#38bdf8',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  modalCloseBtn: {
    backgroundColor: '#0284c7',
    paddingVertical: 12,
    paddingHorizontal: 36,
    borderRadius: 10,
  },
  modalCloseText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
  },
});
