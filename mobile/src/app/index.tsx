import { useEffect, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';

import { C, F, Kicker, LairLoader, LairRoot, LairTitle } from '../theme/lair';


import { getAdminSession, getTemporarySession } from '../lib/session';

export default function IndexScreen() {
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    checkExistingSession();
  }, []);

  async function checkExistingSession() {
    console.log('APP START: checking saved sessions');

    try {
      // 1. Check for valid Admin session first
      const adminSession = await getAdminSession();
      if (adminSession) {
        console.log('APP START: saved admin session found for', adminSession.adminId);
        router.replace('/admin/dashboard');
        return;
      }

      // 2. Check for valid Temporary User session
      const tempSession = await getTemporarySession();
      if (tempSession) {
        console.log('APP START: saved temporary session found for', tempSession.accessId);
        router.replace('/temporary/dashboard');
        return;
      }

      console.log('APP START: no active session found, presenting login selection');
    } catch (error) {
      console.error('APP START: session check failed:', error);
    } finally {
      setChecking(false);
    }
  }

  if (checking) {
    return <LairLoader text="Verifying secure session…" />;
  }

  return (
    <LairRoot>
      <View style={styles.container}>
        <LairTitle
          center
          emblem={112}
          kicker="COMMAND CENTER"
          title="VAJRAX"
          subtitle="Secure laboratory access system"
        />

        <View style={styles.options}>
          <Kicker color={C.mute}>SELECT ACCESS CLEARANCE</Kicker>

          <Pressable
            style={({ pressed }) => [
              styles.option,
              styles.optionPrimary,
              pressed && styles.optionPressed,
            ]}
            onPress={() => router.push('/admin/login')}
          >
            <View style={[styles.optionIcon, { borderColor: C.cyan }]}>
              <Text style={[styles.optionGlyph, { color: C.cyan }]}>◆</Text>
            </View>
            <View style={styles.optionContent}>
              <Text style={styles.optionTitle}>ADMIN</Text>
              <Text style={styles.optionDesc}>
                Full door control & credential management
              </Text>
            </View>
            <Text style={styles.optionArrow}>›</Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.option,
              pressed && styles.optionPressed,
            ]}
            onPress={() => router.push('/temporary/login')}
          >
            <View style={[styles.optionIcon, { borderColor: C.amber }]}>
              <Text style={[styles.optionGlyph, { color: C.amber }]}>◷</Text>
            </View>
            <View style={styles.optionContent}>
              <Text style={styles.optionTitle}>TEMPORARY</Text>
              <Text style={styles.optionDesc}>
                Time-limited guest access with ID & passcode
              </Text>
            </View>
            <Text style={styles.optionArrow}>›</Text>
          </Pressable>
        </View>

        <View style={styles.footer}>
          <View style={styles.footerDot} />
          <Text style={styles.footerText}>
            SMART DOOR V2 · ENCRYPTED LINK
          </Text>
        </View>
      </View>
    </LairRoot>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 84,
    paddingBottom: 36,
    justifyContent: 'space-between',
  },
  options: {
    gap: 14,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.panel,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 4,
    paddingVertical: 18,
    paddingHorizontal: 16,
  },
  optionPrimary: {
    borderColor: C.lineStrong,
    shadowColor: C.cyan,
    shadowOpacity: 0.35,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 0 },
  },
  optionPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.99 }],
  },
  optionIcon: {
    width: 46,
    height: 46,
    borderWidth: 1,
    borderRadius: 3,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
    backgroundColor: C.panelDeep,
  },
  optionGlyph: {
    fontSize: 20,
  },
  optionContent: {
    flex: 1,
  },
  optionTitle: {
    fontFamily: F.display,
    fontSize: 16,
    letterSpacing: 2.5,
    color: C.text,
  },
  optionDesc: {
    fontFamily: F.body,
    fontSize: 15,
    color: C.mute,
    marginTop: 3,
    lineHeight: 19,
  },
  optionArrow: {
    fontFamily: F.display,
    fontSize: 24,
    color: C.cyan,
    marginLeft: 8,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: C.green,
    marginRight: 8,
  },
  footerText: {
    fontFamily: F.displaySemi,
    fontSize: 9,
    letterSpacing: 2,
    color: C.dim,
  },
});
