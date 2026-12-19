// Copy / WhatsApp helpers for sharing guest credentials.
import { Alert, Linking, Share } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';

export type GuestCredentials = {
  name: string;
  access_id: string;
  passcode: string;
  start_time: string;
  end_time: string;
};

export function credentialsMessage(c: GuestCredentials): string {
  return [
    'VAJRAX Smart Door: temporary access',
    '',
    `Name: ${c.name}`,
    `Access ID: ${c.access_id}`,
    `Passcode: ${c.passcode}`,
    `Valid from: ${c.start_time}`,
    `Valid until: ${c.end_time}`,
    '',
    'Open the VAJRAX app, choose "Temporary", and log in with the ID and passcode above.',
  ].join('\n');
}

export async function copyCredentials(c: GuestCredentials) {
  await Clipboard.setStringAsync(credentialsMessage(c));
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  Alert.alert('Copied', 'Access details copied to the clipboard.');
}

export async function shareCredentialsWhatsApp(c: GuestCredentials) {
  const text = credentialsMessage(c);
  try {
    await Linking.openURL(`https://wa.me/?text=${encodeURIComponent(text)}`);
  } catch {
    // WhatsApp not available: fall back to the system share sheet.
    await Share.share({ message: text });
  }
}
