import { StyleSheet, Text, View } from 'react-native';

const activities = [
  {
    id: 'TEMP1024',
    event: 'Door opened',
    time: '18 Oct • 10:32 AM',
    status: 'Command executed',
  },
  {
    id: 'TEMP1024',
    event: 'Door opened',
    time: '18 Oct • 11:47 AM',
    status: 'Command executed',
  },
  {
    id: 'TEMP1025',
    event: 'Door opened',
    time: '18 Oct • 01:15 PM',
    status: 'Command executed',
  },
];

const users = [
  {
    id: 'TEMP1024',
    status: 'ACTIVE',
  },
  {
    id: 'TEMP1025',
    status: 'ACTIVE',
  },
  {
    id: 'TEMP1026',
    status: 'EXPIRED',
  },
];

export default function ActivityScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.logo}>VAJRAX</Text>

      <Text style={styles.title}>Activity</Text>

      <Text style={styles.subtitle}>
        Temporary user access and door activity
      </Text>

      <Text style={styles.sectionTitle}>Temporary Users</Text>

      <View style={styles.userList}>
        {users.map((user) => (
          <View style={styles.userCard} key={user.id}>
            <Text style={styles.userId}>{user.id}</Text>

            <Text
              style={[
                styles.userStatus,
                user.status === 'ACTIVE'
                  ? styles.active
                  : styles.expired,
              ]}
            >
              {user.status}
            </Text>
          </View>
        ))}
      </View>

      <Text style={styles.sectionTitle}>Recent Activity</Text>

      <View style={styles.activityList}>
        {activities.map((activity, index) => (
          <View style={styles.activityCard} key={index}>
            <View style={styles.activityIcon}>
              <Text>🔓</Text>
            </View>

            <View style={styles.activityInfo}>
              <Text style={styles.activityUser}>
                {activity.id}
              </Text>

              <Text style={styles.activityEvent}>
                {activity.event}
              </Text>

              <Text style={styles.activityTime}>
                {activity.time}
              </Text>

              <Text style={styles.activityStatus}>
                ✓ {activity.status}
              </Text>
            </View>
          </View>
        ))}
      </View>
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

  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#111827',
    marginTop: 28,
    marginBottom: 12,
  },

  userList: {
    gap: 10,
  },

  userCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 15,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  userId: {
    fontSize: 15,
    fontWeight: '600',
    color: '#111827',
  },

  userStatus: {
    fontSize: 11,
    fontWeight: '800',
  },

  active: {
    color: '#16a34a',
  },

  expired: {
    color: '#dc2626',
  },

  activityList: {
    gap: 10,
  },

  activityCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 15,
    flexDirection: 'row',
  },

  activityIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#f3f4f6',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 13,
  },

  activityInfo: {
    flex: 1,
  },

  activityUser: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111827',
  },

  activityEvent: {
    fontSize: 14,
    color: '#374151',
    marginTop: 2,
  },

  activityTime: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 4,
  },

  activityStatus: {
    fontSize: 12,
    color: '#16a34a',
    marginTop: 4,
    fontWeight: '600',
  },
});
