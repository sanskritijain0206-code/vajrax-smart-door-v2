import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';

import { getAdminSession } from '../../lib/session';
import { supabase } from '../../lib/supabase';

type LogItem = {
  id: string;
  event_type: string;
  status: string;
  created_at: string;
  metadata: Record<string, any>;
  admin_id: string | null;
  temporary_user_id: string | null;
};

type TempUser = {
  id: string;
  name: string;
  access_id: string;
  status: string;
};

export default function ActivityScreen() {
  const [loading, setLoading] = useState(true);
  const [logs, setLogs] = useState<LogItem[]>([]);
  const [users, setUsers] = useState<TempUser[]>([]);

  useEffect(() => {
    fetchActivity();
  }, []);

  async function fetchActivity() {
    try {
      const session = await getAdminSession();
      if (!session) {
        router.replace('/admin/login');
        return;
      }

      // Fetch logs
      const { data: logsData } = await supabase.functions.invoke(
        'temporary-access-manage',
        {
          body: { action: 'logs' },
          headers: { Authorization: `Bearer ${session.sessionToken}` },
        },
      );

      // Fetch users
      const { data: usersData } = await supabase.functions.invoke(
        'temporary-access-manage',
        {
          body: { action: 'list' },
          headers: { Authorization: `Bearer ${session.sessionToken}` },
        },
      );

      if (logsData?.success && Array.isArray(logsData.logs)) {
        setLogs(logsData.logs);
      }

      if (usersData?.success && Array.isArray(usersData.users)) {
        setUsers(usersData.users);
      }
    } catch (e) {
      console.error('Error fetching activity:', e);
    } finally {
      setLoading(false);
    }
  }

  function formatEventName(eventType: string): string {
    switch (eventType) {
      case 'REMOTE_OPEN_REQUEST':
        return 'Admin Door Open Request';
      case 'REMOTE_OPEN_EXECUTED':
        return 'Door Unlocked (Relay Triggered)';
      case 'REMOTE_OPEN_FAILED':
        return 'Door Open Failed';
      case 'TEMPORARY_REMOTE_OPEN_REQUEST':
        return 'Temp User Door Open Request';
      case 'TEMPORARY_REMOTE_OPEN_FAILED':
        return 'Temp User Door Open Failed';
      case 'TEMPORARY_LOGIN_SUCCESS':
        return 'Temporary User Logged In';
      case 'TEMPORARY_LOGIN_FAILED':
        return 'Failed Login Attempt';
      case 'TEMPORARY_ACCESS_CREATED':
        return 'Temporary Access Created';
      case 'TEMPORARY_ACCESS_REVOKED':
        return 'Temporary Access Revoked';
      case 'TEMPORARY_ACCESS_DISABLED':
        return 'Temporary Access Disabled';
      case 'TEMPORARY_ACCESS_EXPIRED':
        return 'Temporary Access Expired';
      default:
        return eventType.replace(/_/g, ' ');
    }
  }

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#0284c7" />
        <Text style={styles.loadingText}>Loading activity logs...</Text>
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
      <Text style={styles.title}>System Activity</Text>
      <Text style={styles.subtitle}>
        Real-time security log and temporary user access monitoring
      </Text>

      {/* TEMPORARY USERS SUMMARY */}
      <Text style={styles.sectionTitle}>Temporary Users</Text>
      {users.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>No temporary users registered.</Text>
        </View>
      ) : (
        <View style={styles.userList}>
          {users.slice(0, 5).map((user) => (
            <View style={styles.userCard} key={user.id}>
              <View>
                <Text style={styles.userName}>{user.name || 'Guest'}</Text>
                <Text style={styles.userId}>{user.access_id}</Text>
              </View>
              <Text
                style={[
                  styles.userStatus,
                  user.status === 'ACTIVE'
                    ? styles.active
                    : user.status === 'PENDING'
                      ? styles.pending
                      : styles.expired,
                ]}
              >
                {user.status}
              </Text>
            </View>
          ))}
        </View>
      )}

      {/* RECENT ACTIVITY LOGS */}
      <Text style={styles.sectionTitle}>Recent Activity Logs</Text>
      {logs.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>No activity logs recorded yet.</Text>
        </View>
      ) : (
        <View style={styles.activityList}>
          {logs.map((activity) => {
            const timeStr = new Date(activity.created_at).toLocaleString(
              undefined,
              {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              },
            );

            const isFail =
              activity.status === 'FAILED' ||
              activity.status === 'REJECTED' ||
              activity.event_type.includes('FAILED');

            return (
              <View style={styles.activityCard} key={activity.id}>
                <View style={styles.activityIcon}>
                  <Text>{isFail ? '⚠️' : '🔓'}</Text>
                </View>

                <View style={styles.activityInfo}>
                  <Text style={styles.activityEvent}>
                    {formatEventName(activity.event_type)}
                  </Text>

                  {activity.metadata?.access_id && (
                    <Text style={styles.activityUser}>
                      User: {activity.metadata.access_id}{' '}
                      {activity.metadata.name ? `(${activity.metadata.name})` : ''}
                    </Text>
                  )}

                  <Text style={styles.activityTime}>{timeStr}</Text>

                  <Text
                    style={[
                      styles.activityStatus,
                      isFail ? styles.statusFail : styles.statusSuccess,
                    ]}
                  >
                    {isFail ? '✗ ' : '✓ '}
                    {activity.status || (isFail ? 'FAILED' : 'RECORDED')}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
      )}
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
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#64748b',
    letterSpacing: 1.5,
    marginTop: 18,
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
  userList: {
    gap: 10,
  },
  userCard: {
    backgroundColor: '#1e293b',
    borderRadius: 12,
    padding: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  userName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#ffffff',
  },
  userId: {
    fontSize: 12,
    color: '#94a3b8',
    marginTop: 2,
  },
  userStatus: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  active: {
    color: '#10b981',
  },
  pending: {
    color: '#f59e0b',
  },
  expired: {
    color: '#ef4444',
  },
  activityList: {
    gap: 10,
  },
  activityCard: {
    backgroundColor: '#1e293b',
    borderRadius: 14,
    padding: 16,
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: '#334155',
  },
  activityIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#0f172a',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  activityInfo: {
    flex: 1,
  },
  activityEvent: {
    fontSize: 15,
    fontWeight: '700',
    color: '#ffffff',
  },
  activityUser: {
    fontSize: 13,
    color: '#38bdf8',
    marginTop: 2,
  },
  activityTime: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 4,
  },
  activityStatus: {
    fontSize: 12,
    marginTop: 4,
    fontWeight: '700',
  },
  statusSuccess: {
    color: '#10b981',
  },
  statusFail: {
    color: '#ef4444',
  },
});
