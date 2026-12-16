import { Feather } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useState, type ComponentProps, type ReactNode } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Svg, { Circle, Defs, LinearGradient as SvgGrad, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TopBar } from '@/components/topbar';
import { C, GRAD, priorityMeta, shadow } from '@/theme';
import type { Priority } from '@/lib/types';

export type IconName = ComponentProps<typeof Feather>['name'];

export function Txt({
  style,
  size = 14,
  weight = '500',
  color = C.ink,
  ...rest
}: {
  size?: number;
  weight?: TextStyle['fontWeight'];
  color?: string;
} & ComponentProps<typeof Text>) {
  return <Text {...rest} style={[{ fontSize: size, fontWeight: weight, color }, style]} />;
}

export function Card({ style, children, onPress }: { style?: StyleProp<ViewStyle>; children: ReactNode; onPress?: () => void }) {
  const inner = [s.card, style];
  if (onPress)
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [inner, pressed && { opacity: 0.85 }]}>
        {children}
      </Pressable>
    );
  return <View style={inner}>{children}</View>;
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  loading,
  disabled,
  style,
}: {
  title: string;
  onPress?: () => void;
  variant?: 'primary' | 'outline' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const h = size === 'sm' ? 36 : size === 'md' ? 42 : 50;
  const fs = size === 'sm' ? 13 : size === 'md' ? 14 : 15.5;
  const fg = variant === 'primary' ? '#fff' : variant === 'danger' ? '#d92d20' : C.ink;
  const content = (
    <View style={[s.btnRow, { height: h, paddingHorizontal: size === 'sm' ? 14 : 20 }]}>
      {loading ? (
        <ActivityIndicator color={fg} size="small" />
      ) : (
        <>
          {icon && <Feather name={icon} size={fs + 2} color={fg} />}
          <Text style={{ color: fg, fontSize: fs, fontWeight: '700' }}>{title}</Text>
        </>
      )}
    </View>
  );
  const wrap: ViewStyle = { borderRadius: 999, overflow: 'hidden', opacity: disabled ? 0.5 : 1, ...(variant === 'primary' ? { backgroundColor: C.btnB } : null) };
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [wrap, pressed && { opacity: 0.85 }, style]}
    >
      {variant === 'primary' ? (
        <LinearGradient colors={GRAD} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
          {content}
        </LinearGradient>
      ) : (
        <View
          style={
            variant === 'outline'
              ? { borderWidth: 1, borderColor: C.line, backgroundColor: '#fff', borderRadius: 999 }
              : { backgroundColor: variant === 'danger' ? '#ffe3e1' : 'transparent', borderRadius: 999 }
          }
        >
          {content}
        </View>
      )}
    </Pressable>
  );
}

export function Badge({ label, bg = '#ffecc2', fg = '#b86e00', icon }: { label: string; bg?: string; fg?: string; icon?: IconName }) {
  return (
    <View style={[s.badge, { backgroundColor: bg }]}>
      {icon && <Feather name={icon} size={11} color={fg} />}
      <Text style={{ color: fg, fontSize: 11.5, fontWeight: '700' }}>{label}</Text>
    </View>
  );
}

export function PriorityBadge({ priority }: { priority: Priority }) {
  const m = priorityMeta[priority];
  return (
    <View style={[s.badge, { backgroundColor: m.bg }]}>
      <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: m.dot }} />
      <Text style={{ color: m.fg, fontSize: 11.5, fontWeight: '700' }}>{m.label}</Text>
    </View>
  );
}

export function Progress({ value, height = 6 }: { value: number; height?: number }) {
  return (
    <View style={{ height, borderRadius: 99, backgroundColor: C.track, overflow: 'hidden' }}>
      <LinearGradient
        colors={['#ffc93c', '#f68a05']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={{ height: '100%', width: `${Math.min(100, Math.max(0, value))}%`, borderRadius: 99 }}
      />
    </View>
  );
}

export function Ring({ value, size = 84, stroke = 9, children }: { value: number; size?: number; stroke?: number; children?: ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
        <Defs>
          <SvgGrad id="ringg" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#ffc93c" />
            <Stop offset="1" stopColor="#f68a05" />
          </SvgGrad>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke="#fde9c9" strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke="url(#ringg)"
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (c * Math.min(100, value)) / 100}
        />
      </Svg>
      <View style={StyleSheet.absoluteFill}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>{children}</View>
      </View>
    </View>
  );
}

export function CheckCircle({ done, onPress, size = 24 }: { done: boolean; onPress?: () => void; size?: number }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      style={[
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: 2,
          borderColor: done ? C.amber500 : '#e2dcd3',
          backgroundColor: done ? C.amber500 : '#fff',
        },
      ]}
    >
      {done && <Feather name="check" size={size * 0.6} color="#fff" />}
    </Pressable>
  );
}

export function Input({ label, error, style, ...rest }: TextInputProps & { label?: string; error?: string }) {
  return (
    <View style={{ gap: 5 }}>
      {label && <Text style={s.label}>{label}</Text>}
      <TextInput
        placeholderTextColor="#b3a998"
        {...rest}
        style={[s.input, rest.multiline && { minHeight: 84, textAlignVertical: 'top' }, style]}
      />
      {error ? <Text style={{ color: C.danger, fontSize: 12 }}>{error}</Text> : null}
    </View>
  );
}

export function Select<T extends string | number>({
  label,
  value,
  onChange,
  options,
}: {
  label?: string;
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
}) {
  const [open, setOpen] = useState(false);
  const cur = options.find((o) => o.value === value);
  return (
    <View style={{ gap: 5, flex: 1 }}>
      {label && <Text style={s.label}>{label}</Text>}
      <Pressable onPress={() => setOpen((o) => !o)} style={[s.input, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}>
        <Text style={{ fontSize: 14, color: C.ink, flexShrink: 1 }} numberOfLines={1}>
          {cur?.label ?? ''}
        </Text>
        <Feather name={open ? 'chevron-up' : 'chevron-down'} size={16} color={C.muted} />
      </Pressable>
      {open && (
        <View style={{ borderWidth: 1, borderColor: C.line, borderRadius: 14, backgroundColor: '#fff', maxHeight: 176, overflow: 'hidden' }}>
          <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled">
            {options.map((o) => (
              <Pressable
                key={String(o.value)}
                onPress={() => {
                  onChange(o.value);
                  setOpen(false);
                }}
                style={{ paddingHorizontal: 14, paddingVertical: 9, flexDirection: 'row', justifyContent: 'space-between', backgroundColor: o.value === value ? '#fff3de' : '#fff' }}
              >
                <Text style={{ fontSize: 14, color: C.ink, fontWeight: o.value === value ? '700' : '500' }}>{o.label}</Text>
                {o.value === value && <Feather name="check" size={16} color={C.amber600} />}
              </Pressable>
            ))}
          </ScrollView>
        </View>
      )}
    </View>
  );
}

export function Chips<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
  label?: string;
}) {
  return (
    <View style={{ gap: 5 }}>
      {label && <Text style={s.label}>{label}</Text>}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
        {options.map((o) => {
          const on = o.value === value;
          return (
            <Pressable
              key={o.value}
              onPress={() => onChange(o.value)}
              style={[s.chip, on && { backgroundColor: C.amber500, borderColor: C.amber500 }]}
            >
              <Text style={{ fontSize: 12.5, fontWeight: '700', color: on ? '#fff' : C.ink2 }}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
}) {
  return (
    <View style={s.seg}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable key={o.value} onPress={() => onChange(o.value)} style={{ flex: 1 }}>
            {on ? (
              <LinearGradient colors={GRAD} style={[s.segItem, { backgroundColor: C.btnB }]}>
                <Text style={{ color: '#fff', fontWeight: '700', fontSize: 12.5 }}>{o.label}</Text>
              </LinearGradient>
            ) : (
              <View style={s.segItem}>
                <Text style={{ color: C.muted, fontWeight: '700', fontSize: 12.5 }}>{o.label}</Text>
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose}>
          <BlurView intensity={35} tint="dark" experimentalBlurMethod="dimezisBlurView" style={StyleSheet.absoluteFill} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(30,20,5,0.35)' }]} />
        </Pressable>
        <View style={s.center} pointerEvents="box-none">
          <View style={s.dialog}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <Txt size={18} weight="800">
                {title}
              </Txt>
              <Pressable onPress={onClose} hitSlop={10}>
                <Feather name="x" size={22} color={C.muted} />
              </Pressable>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={{ flexGrow: 0 }}>
              <View style={{ gap: 12, paddingBottom: 2 }}>{children}</View>
            </ScrollView>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function Screen({
  title,
  subtitle,
  action,
  children,
  refreshing,
  onRefresh,
  back,
  scroll = true,
  bottomPad = 130,
  topbar = true,
}: {
  title?: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  back?: () => void;
  scroll?: boolean;
  bottomPad?: number;
  /** Search box + bell pinned at the top (default on, like the web app's mobile header). */
  topbar?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const head = title ? (
    <View style={s.head}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
        {back && (
          <Pressable onPress={back} hitSlop={10} style={s.backBtn}>
            <Feather name="chevron-left" size={22} color={C.ink} />
          </Pressable>
        )}
        <View style={{ flex: 1 }}>
          <Txt size={22} weight="800">
            {title}
          </Txt>
          {subtitle ? (
            <Txt size={12} color={C.muted}>
              {subtitle}
            </Txt>
          ) : null}
        </View>
      </View>
      {action}
    </View>
  ) : null;
  const padTop = topbar ? 4 : insets.top + 10;
  if (!scroll)
    return (
      <View style={{ flex: 1, backgroundColor: C.pageBg }}>
        {topbar && <TopBar />}
        <View style={{ flex: 1, paddingTop: padTop, paddingHorizontal: 16 }}>
          {head}
          {children}
        </View>
      </View>
    );
  return (
    <View style={{ flex: 1, backgroundColor: C.pageBg }}>
      {topbar && <TopBar />}
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingTop: padTop, paddingHorizontal: 16, paddingBottom: bottomPad, gap: 14 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={C.amber500} colors={[C.amber500]} /> : undefined}
      >
        {head}
        {children}
      </ScrollView>
    </View>
  );
}

export function Toggle({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <Pressable
      onPress={() => onChange(!value)}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      style={{ width: 46, height: 26, borderRadius: 13, backgroundColor: value ? C.amber500 : '#e6dccb', padding: 3, justifyContent: 'center' }}
    >
      <View
        style={{
          width: 20,
          height: 20,
          borderRadius: 10,
          backgroundColor: '#fff',
          alignSelf: value ? 'flex-end' : 'flex-start',
          shadowColor: '#000',
          shadowOpacity: 0.25,
          shadowRadius: 2,
          shadowOffset: { width: 0, height: 1 },
        }}
      />
    </Pressable>
  );
}

export function SectionHead({ icon, title, action, onAction }: { icon: IconName; title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 }}>
        <Feather name={icon} size={19} color={C.amber500} />
        <Txt size={16} weight="800">
          {title}
        </Txt>
      </View>
      {action && (
        <Pressable onPress={onAction} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Txt size={12.5} weight="700" color={C.amber600}>
            {action}
          </Txt>
          <Feather name="arrow-right" size={14} color={C.amber600} />
        </Pressable>
      )}
    </View>
  );
}

export function Empty({ text }: { text: string }) {
  return (
    <View style={{ paddingVertical: 24, alignItems: 'center' }}>
      <Txt size={13.5} color={C.muted}>
        {text}
      </Txt>
    </View>
  );
}

export function Loading() {
  return (
    <View style={{ paddingVertical: 40, alignItems: 'center' }}>
      <ActivityIndicator color={C.amber500} />
    </View>
  );
}

export function FAB({ onPress }: { onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={s.fab}>
      <LinearGradient colors={GRAD} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[s.fabIn, { backgroundColor: C.btnB }]}>
        <Feather name="plus" size={28} color="#fff" />
      </LinearGradient>
    </Pressable>
  );
}

const s = StyleSheet.create({
  card: {
    backgroundColor: C.surface,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: C.line,
    padding: 14,
    ...shadow,
  },
  btnRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99 },
  label: { fontSize: 12.5, fontWeight: '700', color: C.ink2 },
  input: {
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: '#fff',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === 'ios' ? 11 : 8,
    fontSize: 14,
    color: C.ink,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: '#fff',
  },
  seg: {
    flexDirection: 'row',
    borderRadius: 99,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: '#fff',
    padding: 3,
  },
  segItem: { paddingVertical: 7, alignItems: 'center', borderRadius: 99 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 14 },
  dialog: {
    width: '100%',
    maxWidth: 440,
    maxHeight: '88%',
    backgroundColor: '#fff',
    borderRadius: 26,
    padding: 16,
    ...shadow,
    shadowOpacity: 0.3,
  },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow,
  },
  fab: { position: 'absolute', right: 18, bottom: 96, ...shadow, shadowOpacity: 0.4 },
  fabIn: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
});

export function IconBtn({ icon, onPress, danger, size = 32, label, active }: { icon: IconName; onPress: () => void; danger?: boolean; size?: number; label?: string; active?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityLabel={label}
      style={({ pressed }) => ({
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: danger ? '#fff0ef' : active ? '#ffe3b3' : '#fff6e6',
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Feather name={icon} size={Math.round(size * 0.5)} color={danger ? '#d92d20' : active ? C.amber700 : C.ink2} />
    </Pressable>
  );
}
