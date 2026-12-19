// Tap-to-pick date / time field. Reads and writes the same text formats the
// screen already uses ("YYYY-MM-DD" and "HH:MM"), so validation logic is unchanged.
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import DateTimePicker, {
  DateTimePickerAndroid,
} from '@react-native-community/datetimepicker';
import * as Haptics from 'expo-haptics';

import { C, F, s as lairStyles } from './lair';

type Mode = 'date' | 'time';

function pad(n: number) {
  return String(n).padStart(2, '0');
}

function toDate(mode: Mode, value: string): Date {
  const now = new Date();
  if (mode === 'date') {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
    if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), now.getHours(), now.getMinutes());
  } else {
    const m = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
    if (m) {
      const d = new Date();
      d.setHours(Number(m[1]), Number(m[2]), 0, 0);
      return d;
    }
  }
  return now;
}

function toText(mode: Mode, d: Date): string {
  return mode === 'date'
    ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
    : `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function pretty(mode: Mode, value: string): string {
  const d = toDate(mode, value);
  if (!value) return mode === 'date' ? 'PICK DATE' : 'PICK TIME';
  return mode === 'date'
    ? d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
    : d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

export function DateTimeField({
  label,
  mode,
  value,
  onChangeText,
}: {
  label: string;
  mode: Mode;
  value: string;
  onChangeText: (text: string) => void;
}) {
  const [iosOpen, setIosOpen] = useState(false);
  const current = toDate(mode, value);

  function apply(d?: Date) {
    if (d) onChangeText(toText(mode, d));
  }

  function open() {
    Haptics.selectionAsync().catch(() => {});
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: current,
        mode,
        is24Hour: true,
        onValueChange: (_e, d) => apply(d),
      });
    } else if (Platform.OS === 'ios') {
      setIosOpen((v) => !v);
    }
  }

  return (
    <View style={{ marginTop: 14 }}>
      <Text style={lairStyles.fieldLabel}>{label.toUpperCase()}</Text>
      <Pressable
        onPress={open}
        style={({ pressed }) => [lairStyles.input, st.field, pressed && { opacity: 0.75 }]}
      >
        <Text style={st.value} numberOfLines={1}>
          {pretty(mode, value)}
        </Text>
        <Text style={st.icon}>{mode === 'date' ? '▦' : '◷'}</Text>
      </Pressable>

      {Platform.OS === 'ios' && iosOpen && (
        <View style={st.iosBox}>
          <DateTimePicker
            value={current}
            mode={mode}
            display="spinner"
            themeVariant="dark"
            textColor={C.text}
            onValueChange={(_e, d) => apply(d)}
          />
          <Pressable onPress={() => setIosOpen(false)} style={st.done}>
            <Text style={st.doneText}>DONE</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  value: {
    fontFamily: F.bodySemi,
    fontSize: 17,
    color: C.text,
    flexShrink: 1,
  },
  icon: {
    fontSize: 16,
    color: C.cyan,
    marginLeft: 6,
  },
  iosBox: {
    marginTop: 8,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 4,
    backgroundColor: C.panelDeep,
  },
  done: {
    alignSelf: 'flex-end',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  doneText: {
    fontFamily: F.display,
    fontSize: 12,
    letterSpacing: 2,
    color: C.cyan,
  },
});
