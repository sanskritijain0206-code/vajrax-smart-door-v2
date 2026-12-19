import { useEffect, useState } from 'react';
import {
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
  HudPanel,
  LairLoader,
  LairRoot,
  LairTitle,
} from '../../theme/lair';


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
    return <LairLoader text="Loading activity logs…" />;
  }

  return (
    <LairRoot>
      <ScrollView contentContainerStyle={styles.container}>
        <BackLink label="Dashboard" onPress={() => router.replace('/admin/dashboard')} />

        <LairTitle
          kicker="SURVEILLANCE"
          title="ACTIVITY LOG"
          subtitle="Security events and temporary user monitoring"
        />

        {/* TEMPORARY USERS SUMMARY */}
        <HudPanel title="TEMPORARY USERS" accent={C.amber}>
          {users.length === 0 ? (
            <Text style={styles.emptyText}>NO TEMPORARY USERS REGISTERED</Text>
          ) : (
            users.slice(0, 5).map((user, idx) => (
              <View
                style={[styles.userRow, idx === Math.min(users.length, 5) - 1 && styles.rowLast]}
                key={user.id}
              >
                <View style={styles.userInfo}>
                  <Text style={styles.userName}>{user.name || 'Guest'}</Text>
                  <Text style={styles.userId}>{user.access_id}</Text>
                </View>
                <Badge
                  text={user.status}
                  tone={
                    user.status === 'ACTIVE'
                      ? 'green'
                      : user.status === 'PENDING'
                        ? 'amber'
                        : 'red'
                  }
                />
              </View>
            ))
          )}
        </HudPanel>

        {/* RECENT ACTIVITY LOGS */}
        <HudPanel title="RECENT EVENTS">
          {logs.length === 0 ? (
            <Text style={styles.emptyText}>NO ACTIVITY RECORDED YET</Text>
          ) : (
            <View style={styles.timeline}>
              <View style={styles.timelineLine} />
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
                  <View style={styles.event} key={activity.id}>
                    <View
                      style={[
                        styles.eventNode,
                        { borderColor: isFail ? C.red : C.cyan },
                      ]}
                    >
                      <View
                        style={[
                          styles.eventNodeCore,
                          { backgroundColor: isFail ? C.red : C.cyan },
                        ]}
                      />
                    </View>

                    <View style={styles.eventBody}>
                      <View style={styles.eventTop}>
                        <Text style={styles.eventTime}>{timeStr}</Text>
                        <Text
                          style={[
                            styles.eventStatus,
                            { color: isFail ? C.red : C.green },
                          ]}
                        >
                          {isFail ? '✗ ' : '✓ '}
                          {activity.status || (isFail ? 'FAILED' : 'RECORDED')}
                        </Text>
                      </View>

                      <Text style={styles.eventName}>
                        {formatEventName(activity.event_type)}
                      </Text>

                      {activity.metadata?.access_id && (
                        <Text style={styles.eventUser}>
                          USER: {activity.metadata.access_id}{' '}
                          {activity.metadata.name ? `(${activity.metadata.name})` : ''}
                        </Text>
                      )}
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </HudPanel>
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
  emptyText: {
    fontFamily: F.displaySemi,
    fontSize: 10,
    letterSpacing: 2,
    color: C.dim,
    textAlign: 'center',
    paddingVertical: 10,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: C.line,
  },
  rowLast: {
    borderBottomWidth: 0,
  },
  userInfo: {
    flex: 1,
    marginRight: 10,
  },
  userName: {
    fontFamily: F.bodyBold,
    fontSize: 17,
    color: C.text,
  },
  userId: {
    fontFamily: F.mono,
    fontSize: 12,
    color: C.mute,
    marginTop: 1,
  },
  timeline: {
    position: 'relative',
  },
  timelineLine: {
    position: 'absolute',
    left: 8,
    top: 6,
    bottom: 6,
    width: 1,
    backgroundColor: C.line,
  },
  event: {
    flexDirection: 'row',
    paddingVertical: 9,
  },
  eventNode: {
    width: 17,
    height: 17,
    borderRadius: 9,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.void,
    marginTop: 2,
    marginRight: 12,
  },
  eventNodeCore: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  eventBody: {
    flex: 1,
  },
  eventTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  eventTime: {
    fontFamily: F.mono,
    fontSize: 11,
    color: C.mute,
  },
  eventStatus: {
    fontFamily: F.displaySemi,
    fontSize: 9,
    letterSpacing: 1.4,
  },
  eventName: {
    fontFamily: F.bodyBold,
    fontSize: 16,
    color: C.text,
    marginTop: 3,
  },
  eventUser: {
    fontFamily: F.bodySemi,
    fontSize: 14,
    color: C.cyan,
    marginTop: 1,
  },
});
