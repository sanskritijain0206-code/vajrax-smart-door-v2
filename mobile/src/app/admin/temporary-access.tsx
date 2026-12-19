import { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import {
  BackLink,
  Badge,
  C,
  F,
  FieldLabel,
  HudButton,
  HudField,
  HudPanel,
  Kicker,
  LairLoader,
  LairRoot,
  LairTitle,
} from '../../theme/lair';
import { DateTimeField } from '../../theme/DateTimeField';
import { copyCredentials, shareCredentialsWhatsApp } from '../../theme/share';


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

  // Pull-to-refresh (UI)
  const [refreshing, setRefreshing] = useState(false);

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

  async function handlePullRefresh() {
    if (!adminToken) return;
    setRefreshing(true);
    await fetchUsers(adminToken);
    setRefreshing(false);
  }

  if (loading) {
    return <LairLoader text="Loading temporary access manager…" />;
  }

  return (
    <LairRoot>
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handlePullRefresh}
            tintColor={C.cyan}
            colors={[C.cyan]}
            progressBackgroundColor="#050d12"
          />
        }
      >
        <BackLink label="Dashboard" onPress={() => router.replace('/admin/dashboard')} />

        <LairTitle
          kicker="CLEARANCE OFFICE"
          title="TEMPORARY ACCESS"
          subtitle="Issue and manage time-limited door credentials"
        />

        {/* CREATE FORM */}
        <HudPanel title="ISSUE NEW CLEARANCE">
          <HudField
            label="Guest name / description"
            placeholder="E.G. DR. RAMANUJAN (GUEST)"
            value={name}
            onChangeText={setName}
          />

          <HudField
            label="Access ID (unique)"
            placeholder="E.G. TEMP1024"
            value={accessId}
            onChangeText={setAccessId}
            autoCapitalize="characters"
          />

          <HudField
            label="Passcode"
            placeholder="MIN 4 CHARACTERS"
            value={passcode}
            onChangeText={setPasscode}
            secureTextEntry
          />

          {/* Quick Presets */}
          <FieldLabel>Quick duration</FieldLabel>
          <View style={styles.presetRow}>
            <Pressable style={({ pressed }) => [styles.presetBtn, pressed && styles.presetPressed]} onPress={() => applyPresetHours(1)}>
              <Text style={styles.presetText}>+1H</Text>
            </Pressable>
            <Pressable style={({ pressed }) => [styles.presetBtn, pressed && styles.presetPressed]} onPress={() => applyPresetHours(4)}>
              <Text style={styles.presetText}>+4H</Text>
            </Pressable>
            <Pressable style={({ pressed }) => [styles.presetBtn, pressed && styles.presetPressed]} onPress={() => applyPresetHours(24)}>
              <Text style={styles.presetText}>+24H</Text>
            </Pressable>
            <Pressable style={({ pressed }) => [styles.presetBtn, pressed && styles.presetPressed]} onPress={() => applyPresetHours(168)}>
              <Text style={styles.presetText}>+7D</Text>
            </Pressable>
          </View>

          <View style={styles.row}>
            <View style={styles.halfCol}>
              <DateTimeField
                label="Start date"
                mode="date"
                value={startDate}
                onChangeText={setStartDate}
              />
            </View>
            <View style={styles.halfCol}>
              <DateTimeField
                label="Start time"
                mode="time"
                value={startTime}
                onChangeText={setStartTime}
              />
            </View>
          </View>

          <View style={styles.row}>
            <View style={styles.halfCol}>
              <DateTimeField
                label="Expiry date"
                mode="date"
                value={endDate}
                onChangeText={setEndDate}
              />
            </View>
            <View style={styles.halfCol}>
              <DateTimeField
                label="Expiry time"
                mode="time"
                value={endTime}
                onChangeText={setEndTime}
              />
            </View>
          </View>

          <HudButton
            label="ISSUE CLEARANCE"
            onPress={handleCreate}
            disabled={creating}
            loading={creating}
            style={styles.createButton}
          />
        </HudPanel>

        {/* EXISTING USERS LIST */}
        <Kicker color={C.mute}>ACTIVE FILES</Kicker>
        <View style={styles.listSection}>
          {users.length === 0 ? (
            <HudPanel>
              <Text style={styles.emptyText}>NO TEMPORARY USERS CREATED YET</Text>
            </HudPanel>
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
                <HudPanel
                  key={u.id}
                  accent={
                    isActive
                      ? C.green
                      : u.status === 'PENDING'
                        ? C.amber
                        : isRevoked || isDisabled
                          ? C.red
                          : C.dim
                  }
                >
                  <View style={styles.userCardHeader}>
                    <View style={styles.userInfo}>
                      <Text style={styles.userName}>{u.name || 'Unnamed Guest'}</Text>
                      <Text style={styles.userAccessId}>ID: {u.access_id}</Text>
                    </View>

                    <Badge
                      text={u.status}
                      tone={
                        isActive
                          ? 'green'
                          : u.status === 'PENDING'
                            ? 'amber'
                            : isRevoked || isDisabled
                              ? 'red'
                              : 'dim'
                      }
                    />
                  </View>

                  <View style={styles.userTimeInfo}>
                    <View style={styles.timeCol}>
                      <Text style={styles.timeLabel}>START</Text>
                      <Text style={styles.userTimeText}>{startStr}</Text>
                    </View>
                    <View style={styles.timeCol}>
                      <Text style={styles.timeLabel}>EXPIRES</Text>
                      <Text style={styles.userTimeText}>{endStr}</Text>
                    </View>
                  </View>

                  {!isRevoked && !isExpired && (
                    <View style={styles.actionRow}>
                      {!isDisabled && (
                        <HudButton
                          label="DISABLE"
                          variant="warn"
                          compact
                          style={styles.flex1}
                          onPress={() => handleDisable(u.id, u.access_id)}
                        />
                      )}
                      <HudButton
                        label="REVOKE"
                        variant="danger"
                        compact
                        style={styles.flex1}
                        onPress={() => handleRevoke(u.id, u.access_id)}
                      />
                    </View>
                  )}
                </HudPanel>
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
            <HudPanel title="CLEARANCE ISSUED" accent={C.green} style={styles.modalCard}>
              <Text style={styles.modalTitle}>ACCESS GRANTED</Text>
              <Text style={styles.modalSubtitle}>
                Share these credentials with the guest. The passcode will not be shown again.
              </Text>

              {createdModal && (
                <View style={styles.credBox}>
                  <View style={styles.credRow}>
                    <Text style={styles.credLabel}>NAME</Text>
                    <Text style={styles.credVal}>{createdModal.name}</Text>
                  </View>
                  <View style={styles.credRow}>
                    <Text style={styles.credLabel}>ACCESS ID</Text>
                    <Text style={styles.credValHighlight}>{createdModal.access_id}</Text>
                  </View>
                  <View style={styles.credRow}>
                    <Text style={styles.credLabel}>PASSCODE</Text>
                    <Text style={styles.credValHighlight}>{createdModal.passcode}</Text>
                  </View>
                  <View style={styles.credRow}>
                    <Text style={styles.credLabel}>VALID FROM</Text>
                    <Text style={styles.credVal}>{createdModal.start_time}</Text>
                  </View>
                  <View style={[styles.credRow, styles.credRowLast]}>
                    <Text style={styles.credLabel}>VALID UNTIL</Text>
                    <Text style={styles.credVal}>{createdModal.end_time}</Text>
                  </View>
                </View>
              )}

              {createdModal && (
                <View style={styles.shareRow}>
                  <HudButton
                    label="COPY"
                    icon="⧉"
                    variant="ghost"
                    compact
                    style={styles.flex1}
                    onPress={() => copyCredentials(createdModal)}
                  />
                  <HudButton
                    label="WHATSAPP"
                    icon="➤"
                    variant="ghost"
                    compact
                    style={[styles.flex1, styles.whatsapp]}
                    onPress={() => shareCredentialsWhatsApp(createdModal)}
                  />
                </View>
              )}

              <HudButton label="DONE" onPress={() => setCreatedModal(null)} />
            </HudPanel>
          </View>
        </Modal>
      </ScrollView>
    </LairRoot>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 56,
    paddingBottom: 36,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  halfCol: {
    flex: 1,
  },
  flex1: {
    flex: 1,
  },
  shareRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  whatsapp: {
    borderColor: 'rgba(52,211,153,0.6)',
    backgroundColor: 'rgba(52,211,153,0.08)',
  },
  presetRow: {
    flexDirection: 'row',
    gap: 8,
  },
  presetBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 3,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: 'rgba(34,211,238,0.06)',
  },
  presetPressed: {
    backgroundColor: 'rgba(34,211,238,0.2)',
  },
  presetText: {
    fontFamily: F.display,
    fontSize: 11,
    letterSpacing: 1.5,
    color: C.cyan,
  },
  createButton: {
    marginTop: 22,
  },
  listSection: {
    marginTop: 4,
    marginBottom: 12,
  },
  emptyText: {
    fontFamily: F.displaySemi,
    fontSize: 10,
    letterSpacing: 2,
    color: C.dim,
    textAlign: 'center',
  },
  userCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  userInfo: {
    flex: 1,
    marginRight: 10,
  },
  userName: {
    fontFamily: F.bodyBold,
    fontSize: 18,
    color: C.text,
  },
  userAccessId: {
    fontFamily: F.mono,
    fontSize: 12,
    color: C.mute,
    marginTop: 2,
  },
  userTimeInfo: {
    flexDirection: 'row',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: C.line,
  },
  timeCol: {
    flex: 1,
  },
  timeLabel: {
    fontFamily: F.displaySemi,
    fontSize: 9,
    letterSpacing: 1.8,
    color: C.dim,
  },
  userTimeText: {
    fontFamily: F.bodySemi,
    fontSize: 15,
    color: C.text,
    marginTop: 3,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(1,4,6,0.88)',
    justifyContent: 'center',
    padding: 22,
  },
  modalCard: {
    backgroundColor: '#050d12',
  },
  modalTitle: {
    fontFamily: F.display,
    fontSize: 22,
    letterSpacing: 2,
    color: C.green,
  },
  modalSubtitle: {
    fontFamily: F.body,
    fontSize: 15,
    color: C.mute,
    marginTop: 6,
    marginBottom: 16,
    lineHeight: 20,
  },
  credBox: {
    backgroundColor: C.panelDeep,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 3,
    paddingHorizontal: 14,
    marginBottom: 18,
  },
  credRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: C.line,
    gap: 12,
  },
  credRowLast: {
    borderBottomWidth: 0,
  },
  credLabel: {
    fontFamily: F.displaySemi,
    fontSize: 9,
    letterSpacing: 1.8,
    color: C.mute,
  },
  credVal: {
    flexShrink: 1,
    textAlign: 'right',
    fontFamily: F.bodySemi,
    fontSize: 15,
    color: C.text,
  },
  credValHighlight: {
    fontFamily: F.mono,
    fontSize: 16,
    fontWeight: '800',
    color: C.cyan,
  },
});
