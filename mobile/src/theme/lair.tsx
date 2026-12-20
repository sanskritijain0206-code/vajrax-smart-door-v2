// VAJRAX "Command Center" theme — underground robotics lair look.
// Visual-only building blocks. No app logic lives here.
import { ReactNode } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native';
import * as Haptics from 'expo-haptics';

export const C = {
  void: '#030508',
  panel: 'rgba(6, 14, 20, 0.86)',
  panelDeep: 'rgba(2, 8, 12, 0.92)',
  line: 'rgba(34, 211, 238, 0.22)',
  lineStrong: 'rgba(34, 211, 238, 0.6)',
  cyan: '#22d3ee',
  cyanSoft: '#a5f3fc',
  cyanDeep: '#0e7490',
  text: '#e6f1f5',
  mute: '#8aa0ad',
  dim: '#4f6370',
  green: '#34d399',
  amber: '#fbbf24',
  red: '#f43f5e',
  redDeep: 'rgba(244, 63, 94, 0.12)',
};

export const F = {
  display: 'Orbitron_800ExtraBold',
  displaySemi: 'Orbitron_600SemiBold',
  body: 'Rajdhani_500Medium',
  bodySemi: 'Rajdhani_600SemiBold',
  bodyBold: 'Rajdhani_700Bold',
  mono: Platform.select({ ios: 'Menlo', default: 'monospace' }) as string,
};

const BG = require('../../assets/images/lair-bg.jpg');
const EMBLEM = require('../../assets/images/vajrax-emblem.png');

/** Full-screen cave + circuit background. Put it first inside a flex:1 root. */
export function LairBackground() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <View style={[StyleSheet.absoluteFill, { backgroundColor: C.void }]} />
      <Image source={BG} style={StyleSheet.absoluteFill} resizeMode="cover" />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(2,5,8,0.25)' }]} />
    </View>
  );
}

/** Root wrapper: background + children. */
export function LairRoot({ children }: { children: ReactNode }) {
  return (
    <View style={{ flex: 1, backgroundColor: C.void }}>
      <LairBackground />
      {children}
    </View>
  );
}

export function Emblem({ size = 72 }: { size?: number }) {
  return <Image source={EMBLEM} style={{ width: size, height: size }} resizeMode="contain" />;
}

/** Small uppercase label with a glowing tick in front. */
export function Kicker({ children, color = C.cyan }: { children: ReactNode; color?: string }) {
  return (
    <View style={s.kickerRow}>
      <View style={[s.kickerTick, { backgroundColor: color, shadowColor: color }]} />
      <Text style={[s.kicker, { color }]}>{children}</Text>
    </View>
  );
}

export function LairTitle({
  kicker,
  title,
  subtitle,
  center,
  emblem,
}: {
  kicker?: string;
  title: string;
  subtitle?: ReactNode;
  center?: boolean;
  emblem?: number;
}) {
  return (
    <View style={[s.titleWrap, center && { alignItems: 'center' }]}>
      {emblem ? <View style={{ marginBottom: 14 }}><Emblem size={emblem} /></View> : null}
      {kicker ? <Kicker>{kicker}</Kicker> : null}
      <Text style={[s.title, center && { textAlign: 'center' }]}>{title}</Text>
      {subtitle ? (
        <Text style={[s.subtitle, center && { textAlign: 'center' }]}>{subtitle}</Text>
      ) : null}
    </View>
  );
}

/** HUD panel with corner brackets and an optional header tag. */
export function HudPanel({
  title,
  right,
  children,
  style,
  accent = C.cyan,
}: {
  title?: string;
  right?: ReactNode;
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  accent?: string;
}) {
  return (
    <View style={[s.panel, style]}>
      <Corner pos="tl" color={accent} />
      <Corner pos="tr" color={accent} />
      <Corner pos="bl" color={accent} />
      <Corner pos="br" color={accent} />
      {title ? (
        <View style={s.panelHead}>
          <Text style={[s.panelTitle, { color: accent }]}>{title}</Text>
          <View style={[s.panelRule, { backgroundColor: accent }]} />
          {right}
        </View>
      ) : null}
      {children}
    </View>
  );
}

function Corner({ pos, color }: { pos: 'tl' | 'tr' | 'bl' | 'br'; color: string }) {
  const L = 14;
  const t = 2;
  const base: ViewStyle = { position: 'absolute', width: L, height: L, borderColor: color };
  const map: Record<string, ViewStyle> = {
    tl: { top: -1, left: -1, borderTopWidth: t, borderLeftWidth: t },
    tr: { top: -1, right: -1, borderTopWidth: t, borderRightWidth: t },
    bl: { bottom: -1, left: -1, borderBottomWidth: t, borderLeftWidth: t },
    br: { bottom: -1, right: -1, borderBottomWidth: t, borderRightWidth: t },
  };
  return <View pointerEvents="none" style={[base, map[pos]]} />;
}

type BtnVariant = 'primary' | 'ghost' | 'danger' | 'warn';

/** Glowing console button. Pass the same onPress/disabled the screen already used. */
export function HudButton({
  label,
  onPress,
  disabled,
  loading,
  variant = 'primary',
  icon,
  style,
  compact,
}: {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  loading?: boolean;
  variant?: BtnVariant;
  icon?: string;
  style?: StyleProp<ViewStyle>;
  compact?: boolean;
}) {
  const v = btnVariants[variant];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        s.btn,
        compact && s.btnCompact,
        { backgroundColor: v.bg, borderColor: v.border, shadowColor: v.glow },
        pressed && s.btnPressed,
        disabled && s.btnDisabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={v.fg} />
      ) : (
        <Text style={[s.btnText, compact && s.btnTextCompact, { color: v.fg }]}>
          {icon ? `${icon}  ` : ''}
          {label}
        </Text>
      )}
    </Pressable>
  );
}

const btnVariants: Record<BtnVariant, { bg: string; border: string; fg: string; glow: string }> = {
  primary: { bg: C.cyan, border: C.cyanSoft, fg: '#01161c', glow: C.cyan },
  ghost: { bg: 'rgba(34,211,238,0.06)', border: C.line, fg: C.cyanSoft, glow: 'transparent' },
  danger: { bg: C.redDeep, border: 'rgba(244,63,94,0.6)', fg: '#fda4af', glow: C.red },
  warn: { bg: 'rgba(251,191,36,0.08)', border: 'rgba(251,191,36,0.5)', fg: C.amber, glow: 'transparent' },
};

/** Back link shown at the top-left of inner screens. */
export function BackLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={10} style={({ pressed }) => [s.back, pressed && { opacity: 0.6 }]}>
      <Text style={s.backText}>‹  {label.toUpperCase()}</Text>
    </Pressable>
  );
}

/** Labelled console input. */
export function HudField({ label, style, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={{ marginTop: 14 }}>
      <Text style={s.fieldLabel}>{label.toUpperCase()}</Text>
      <TextInput
        placeholderTextColor={C.dim}
        selectionColor={C.cyan}
        {...props}
        style={[s.input, props.editable === false && { opacity: 0.6 }, style]}
      />
    </View>
  );
}

export function FieldLabel({ children }: { children: ReactNode }) {
  return <Text style={[s.fieldLabel, { marginTop: 14 }]}>{String(children).toUpperCase()}</Text>;
}

/** Status light: dot + label + value. */
export function StatusLight({
  label,
  value,
  tone = 'green',
  detail,
  style,
}: {
  label: string;
  value: string;
  tone?: 'green' | 'cyan' | 'amber' | 'red' | 'dim';
  detail?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const color = { green: C.green, cyan: C.cyan, amber: C.amber, red: C.red, dim: C.mute }[tone];
  return (
    <View style={[s.status, style]}>
      <Text style={s.statusLabel}>{label.toUpperCase()}</Text>
      <View style={s.statusRow}>
        <View style={[s.dot, { backgroundColor: color, shadowColor: color }]} />
        <Text style={[s.statusValue, { color }]}>{value}</Text>
      </View>
      {detail ? <Text style={s.statusDetail}>{detail}</Text> : null}
    </View>
  );
}

/** Compact status badge used in lists. */
export function Badge({ text, tone }: { text: string; tone: 'green' | 'amber' | 'red' | 'dim' | 'cyan' }) {
  const color = { green: C.green, amber: C.amber, red: C.red, dim: C.mute, cyan: C.cyan }[tone];
  return (
    <View style={[s.badge, { borderColor: color }]}>
      <View style={[s.badgeDot, { backgroundColor: color }]} />
      <Text style={[s.badgeText, { color }]}>{text}</Text>
    </View>
  );
}

/** Big circular "reactor" unlock control. */
export type CorePhase = 'idle' | 'sent' | 'received' | 'unlocked' | 'failed' | 'noresponse';

const CORE_PHASES: Record<CorePhase, { label: string; hint: string; icon: string; color: string; ring: string }> = {
  idle: { label: 'OPEN DOOR', hint: 'TAP TO RELEASE LOCK', icon: '⏻', color: C.cyan, ring: C.lineStrong },
  sent: { label: 'SENT', hint: 'WAITING FOR THE DOOR…', icon: '↯', color: C.cyan, ring: C.cyanSoft },
  received: { label: 'RECEIVED', hint: 'DOOR IS RELEASING THE LOCK…', icon: '◎', color: C.cyan, ring: C.cyanSoft },
  unlocked: { label: 'UNLOCKED', hint: 'DOOR CONFIRMED · LOCK RELEASED', icon: '✓', color: C.green, ring: C.green },
  failed: { label: 'FAILED', hint: 'THE DOOR REPORTED A FAULT', icon: '✕', color: C.red, ring: C.red },
  noresponse: { label: 'NO REPLY', hint: 'DOOR DID NOT CONFIRM · CHECK POWER / WI-FI', icon: '!', color: C.amber, ring: C.amber },
};

export function UnlockCore({
  onPress,
  disabled,
  loading,
  phase = 'idle',
  offline,
}: {
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  phase?: CorePhase;
  offline?: boolean;
}) {
  const ph = CORE_PHASES[phase];
  const tracking = phase === 'sent' || phase === 'received';
  const hint = loading
    ? 'TRANSMITTING COMMAND…'
    : phase === 'idle' && offline
      ? 'DOOR OFFLINE · COMMAND MAY NOT RUN'
      : ph.hint;
  return (
    <View style={{ alignItems: 'center', paddingVertical: 8 }}>
      <View style={s.coreRingOuter}>
        <View style={[s.coreRingMid, { borderColor: ph.ring }]}>
          <Pressable
            onPress={onPress}
            onPressIn={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
            }}
            disabled={disabled || tracking}
            style={({ pressed }) => [
              s.core,
              { backgroundColor: ph.color, borderColor: ph.color, shadowColor: ph.color },
              pressed && s.corePressed,
              (disabled || tracking) && !loading && phase === 'idle' && { opacity: 0.6 },
            ]}
          >
            {loading || tracking ? (
              <>
                <ActivityIndicator size="large" color="#01161c" />
                {tracking ? <Text style={[s.coreLabel, { marginTop: 6 }]}>{ph.label}</Text> : null}
              </>
            ) : (
              <>
                <Text style={s.coreIcon}>{ph.icon}</Text>
                <Text style={s.coreLabel}>{ph.label}</Text>
              </>
            )}
          </Pressable>
        </View>
      </View>
      <Text style={[s.coreHint, phase !== 'idle' && { color: ph.color }]}>{hint}</Text>
    </View>
  );
}

/** Full-screen loading state. */
export function LairLoader({ text }: { text: string }) {
  return (
    <LairRoot>
      <View style={s.loaderWrap}>
        <Emblem size={96} />
        <ActivityIndicator size="large" color={C.cyan} style={{ marginTop: 28 }} />
        <Text style={s.loaderText}>{text.toUpperCase()}</Text>
      </View>
    </LairRoot>
  );
}

export const s = StyleSheet.create({
  kickerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  kickerTick: {
    width: 14,
    height: 3,
    marginRight: 8,
    shadowOpacity: 0.9,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 0 },
  },
  kicker: { fontFamily: F.displaySemi, fontSize: 11, letterSpacing: 3 },
  titleWrap: { marginBottom: 22 },
  title: { fontFamily: F.display, fontSize: 26, color: C.text, letterSpacing: 1.5 },
  subtitle: { fontFamily: F.body, fontSize: 16, color: C.mute, marginTop: 6, lineHeight: 21 },

  panel: {
    backgroundColor: C.panel,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 4,
    padding: 18,
    marginBottom: 16,
  },
  panelHead: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  panelTitle: { fontFamily: F.displaySemi, fontSize: 11, letterSpacing: 2.5 },
  panelRule: { flex: 1, height: 1, opacity: 0.25, marginLeft: 10 },

  btn: {
    height: 54,
    borderRadius: 4,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    shadowOpacity: 0.55,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 0 },
    elevation: 4,
  },
  btnCompact: { height: 40, elevation: 0 },
  btnPressed: { transform: [{ scale: 0.98 }], opacity: 0.85 },
  btnDisabled: { opacity: 0.5 },
  btnText: { fontFamily: F.display, fontSize: 14, letterSpacing: 2.5 },
  btnTextCompact: { fontSize: 11, letterSpacing: 1.5 },

  back: { alignSelf: 'flex-start', paddingVertical: 6, marginBottom: 18 },
  backText: { fontFamily: F.displaySemi, fontSize: 11, letterSpacing: 2.5, color: C.cyan },

  fieldLabel: { fontFamily: F.displaySemi, fontSize: 10, letterSpacing: 2.2, color: C.mute, marginBottom: 7 },
  input: {
    height: 52,
    backgroundColor: C.panelDeep,
    borderWidth: 1,
    borderColor: C.line,
    borderLeftWidth: 3,
    borderLeftColor: C.cyan,
    borderRadius: 3,
    paddingHorizontal: 14,
    fontFamily: F.bodySemi,
    fontSize: 18,
    letterSpacing: 0.5,
    color: C.text,
  },

  status: {
    flex: 1,
    backgroundColor: C.panel,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 4,
    padding: 14,
  },
  statusLabel: { fontFamily: F.displaySemi, fontSize: 9, letterSpacing: 2, color: C.mute },
  statusRow: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  dot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    marginRight: 8,
    shadowOpacity: 1,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 0 },
  },
  statusValue: { fontFamily: F.display, fontSize: 15, letterSpacing: 1.5 },
  statusDetail: { fontFamily: F.body, fontSize: 13, color: C.mute, marginTop: 4 },

  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 3,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  badgeDot: { width: 6, height: 6, borderRadius: 3, marginRight: 6 },
  badgeText: { fontFamily: F.displaySemi, fontSize: 9, letterSpacing: 1.5 },

  coreRingOuter: {
    width: 228,
    height: 228,
    borderRadius: 114,
    borderWidth: 1,
    borderColor: C.line,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  coreRingMid: {
    width: 196,
    height: 196,
    borderRadius: 98,
    borderWidth: 2,
    borderColor: C.lineStrong,
    backgroundColor: 'rgba(34,211,238,0.05)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  core: {
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: C.cyan,
    borderWidth: 3,
    borderColor: C.cyanSoft,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: C.cyan,
    shadowOpacity: 0.9,
    shadowRadius: 28,
    shadowOffset: { width: 0, height: 0 },
    elevation: 12,
  },
  corePressed: { transform: [{ scale: 0.95 }] },
  coreIcon: { fontSize: 34, color: '#01161c', marginBottom: 2 },
  coreLabel: { fontFamily: F.display, fontSize: 14, letterSpacing: 2, color: '#01161c' },
  coreHint: { fontFamily: F.displaySemi, fontSize: 10, letterSpacing: 2.5, color: C.mute, marginTop: 14 },

  loaderWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  loaderText: { fontFamily: F.displaySemi, fontSize: 11, letterSpacing: 2.5, color: C.mute, marginTop: 16 },
});
