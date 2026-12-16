import { Feather } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { C } from '@/theme';

const pad = (n: number) => String(n).padStart(2, '0');
export const toIso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayIso = () => toIso(new Date());
export const fromIso = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const fmtField = (iso: string) =>
  fromIso(iso).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
const DOW = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/**
 * Compact date picker: a field that opens a small month calendar right under it
 * (no long dropdown of dates). Value is YYYY-MM-DD, '' when empty.
 */
export function DateField({
  label,
  value,
  onChange,
  clearable,
  placeholder = 'Pick a date',
}: {
  label?: string;
  value: string;
  onChange: (iso: string) => void;
  clearable?: boolean;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(() => {
    const d = value ? fromIso(value) : new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });

  const cells = useMemo(() => {
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const lead = (first.getDay() + 6) % 7; // Monday first
    const days = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
    return Array.from({ length: Math.ceil((lead + days) / 7) * 7 }, (_, i) => {
      const n = i - lead + 1;
      return n >= 1 && n <= days ? new Date(cursor.getFullYear(), cursor.getMonth(), n) : null;
    });
  }, [cursor]);

  const today = todayIso();
  const move = (delta: number) => setCursor((c) => new Date(c.getFullYear(), c.getMonth() + delta, 1));

  return (
    <View style={{ gap: 5, flex: 1 }}>
      {label ? <Text style={s.label}>{label}</Text> : null}
      <Pressable
        onPress={() => {
          if (!open) {
            const d = value ? fromIso(value) : new Date();
            setCursor(new Date(d.getFullYear(), d.getMonth(), 1));
          }
          setOpen((o) => !o);
        }}
        style={s.field}
      >
        <Feather name="calendar" size={16} color={C.muted} />
        <Text style={{ flex: 1, fontSize: 14, color: value ? C.ink : '#b3a998' }} numberOfLines={1}>
          {value ? fmtField(value) : placeholder}
        </Text>
        {clearable && value ? (
          <Pressable onPress={() => onChange('')} hitSlop={8}>
            <Feather name="x" size={16} color={C.muted} />
          </Pressable>
        ) : (
          <Feather name={open ? 'chevron-up' : 'chevron-down'} size={16} color={C.muted} />
        )}
      </Pressable>
      {open && (
        <View style={s.cal}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
            <Pressable onPress={() => move(-1)} hitSlop={8} style={s.nav}>
              <Feather name="chevron-left" size={18} color={C.ink2} />
            </Pressable>
            <Text style={{ fontSize: 13.5, fontWeight: '800', color: C.ink }}>
              {cursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
            </Text>
            <Pressable onPress={() => move(1)} hitSlop={8} style={s.nav}>
              <Feather name="chevron-right" size={18} color={C.ink2} />
            </Pressable>
          </View>
          <View style={{ flexDirection: 'row' }}>
            {DOW.map((d, i) => (
              <Text key={i} style={s.dow}>
                {d}
              </Text>
            ))}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {cells.map((d, i) => {
              const iso = d ? toIso(d) : '';
              const on = iso && iso === value;
              return (
                <View key={i} style={{ width: `${100 / 7}%`, alignItems: 'center', paddingVertical: 2 }}>
                  {d ? (
                    <Pressable
                      onPress={() => {
                        onChange(iso);
                        setOpen(false);
                      }}
                      style={[s.day, on && { backgroundColor: C.amber500 }, !on && iso === today && { borderWidth: 1.5, borderColor: C.amber500 }]}
                    >
                      <Text style={{ fontSize: 12.5, fontWeight: on || iso === today ? '800' : '500', color: on ? '#fff' : C.ink }}>{d.getDate()}</Text>
                    </Pressable>
                  ) : (
                    <View style={s.day} />
                  )}
                </View>
              );
            })}
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
            <Pressable
              onPress={() => {
                onChange(today);
                setOpen(false);
              }}
              hitSlop={6}
            >
              <Text style={{ fontSize: 12.5, fontWeight: '800', color: C.amber600 }}>Today</Text>
            </Pressable>
            <Pressable onPress={() => setOpen(false)} hitSlop={6}>
              <Text style={{ fontSize: 12.5, fontWeight: '700', color: C.muted }}>Close</Text>
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}

const hhmm = (h: number) => `${pad(Math.floor(h))}:${h % 1 ? '30' : '00'}`;
export const fmtTime = (h: number) => {
  const hh = Math.floor(h);
  const mm = h % 1 ? '30' : '00';
  return `${hh % 12 === 0 ? 12 : hh % 12}:${mm} ${hh >= 12 ? 'PM' : 'AM'}`;
};
const SLOTS = Array.from({ length: 48 }, (_, i) => i / 2);

/** Time picker: field that opens a compact scrollable grid of half-hour slots. */
export function TimeField({ label, value, onChange }: { label?: string; value: number; onChange: (hours: number) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={{ gap: 5, flex: 1 }}>
      {label ? <Text style={s.label}>{label}</Text> : null}
      <Pressable onPress={() => setOpen((o) => !o)} style={s.field}>
        <Feather name="clock" size={16} color={C.muted} />
        <Text style={{ flex: 1, fontSize: 14, color: C.ink }} numberOfLines={1}>
          {fmtTime(value)}
        </Text>
        <Feather name={open ? 'chevron-up' : 'chevron-down'} size={16} color={C.muted} />
      </Pressable>
      {open && (
        <View style={[s.cal, { maxHeight: 168, padding: 6 }]}>
          <ScrollView nestedScrollEnabled showsVerticalScrollIndicator={false}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {SLOTS.map((h) => {
                const on = h === value;
                return (
                  <Pressable
                    key={h}
                    onPress={() => {
                      onChange(h);
                      setOpen(false);
                    }}
                    style={[s.slot, on && { backgroundColor: C.amber500, borderColor: C.amber500 }]}
                  >
                    <Text style={{ fontSize: 11.5, fontWeight: '700', color: on ? '#fff' : C.ink2 }}>{fmtTime(h)}</Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>
        </View>
      )}
    </View>
  );
}

export { hhmm };

const s = StyleSheet.create({
  label: { fontSize: 12.5, fontWeight: '700', color: C.ink2 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: '#fff',
    borderRadius: 14,
    paddingHorizontal: 12,
    minHeight: 42,
  },
  cal: { borderWidth: 1, borderColor: C.line, borderRadius: 14, backgroundColor: '#fff', padding: 8 },
  nav: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff6e6' },
  dow: { width: `${100 / 7}%`, textAlign: 'center', fontSize: 11, fontWeight: '800', color: C.muted, paddingBottom: 2 },
  day: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  slot: { paddingHorizontal: 9, paddingVertical: 6, borderRadius: 99, borderWidth: 1, borderColor: C.line, backgroundColor: '#fff' },
});
