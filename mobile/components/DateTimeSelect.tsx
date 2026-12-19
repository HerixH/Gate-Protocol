import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../lib/theme';

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = [0, 15, 30, 45];

function pad2(n: number) {
    return String(n).padStart(2, '0');
}

function parseLocal(value: string) {
    const m = value.trim().match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
    if (!m) return null;
    return { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]), hh: Number(m[4]), mm: Number(m[5]) };
}

function toLocalValue(y: number, m: number, d: number, hh: number, mm: number) {
    return `${y}-${pad2(m)}-${pad2(d)}T${pad2(hh)}:${pad2(mm)}`;
}

function formatDisplay(value: string, placeholder: string) {
    const p = parseLocal(value);
    if (!p) return placeholder;
    const dt = new Date(p.y, p.m - 1, p.d, p.hh, p.mm);
    if (Number.isNaN(dt.getTime())) return placeholder;
    return dt.toLocaleString(undefined, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
}

function daysInMonth(y: number, m: number) {
    return new Date(y, m, 0).getDate();
}

export function DateTimeSelect({
    value,
    onChange,
    placeholder,
    min,
}: {
    value: string;
    onChange: (value: string) => void;
    placeholder: string;
    min?: string;
}) {
    const parsed = parseLocal(value);
    const now = new Date();
    const [open, setOpen] = useState(false);
    const [year, setYear] = useState(parsed?.y || now.getFullYear());
    const [month, setMonth] = useState(parsed?.m || now.getMonth() + 1);
    const [day, setDay] = useState(parsed?.d || now.getDate());
    const [hour, setHour] = useState(parsed?.hh ?? 18);
    const [minute, setMinute] = useState(parsed?.mm ?? 0);

    const cells = useMemo(() => {
        const first = new Date(year, month - 1, 1).getDay();
        const count = daysInMonth(year, month);
        const blanks = Array.from({ length: first }, () => 0);
        const days = Array.from({ length: count }, (_, i) => i + 1);
        return [...blanks, ...days];
    }, [year, month]);

    function shiftMonth(delta: number) {
        const next = new Date(year, month - 1 + delta, 1);
        setYear(next.getFullYear());
        setMonth(next.getMonth() + 1);
    }

    function confirm() {
        let next = toLocalValue(year, month, day, hour, minute);
        if (min && next < min.slice(0, 16)) next = min.slice(0, 16);
        onChange(next);
        setOpen(false);
    }

    return (
        <View style={styles.wrap}>
            <Pressable
                style={styles.field}
                onPress={() => {
                    const current = parseLocal(value);
                    if (current) {
                        setYear(current.y);
                        setMonth(current.m);
                        setDay(current.d);
                        setHour(current.hh);
                        setMinute(MINUTES.includes(current.mm) ? current.mm : 0);
                    }
                    setOpen((v) => !v);
                }}
            >
                <Text style={[styles.fieldText, !parseLocal(value) && styles.placeholder]}>
                    {formatDisplay(value, placeholder)}
                </Text>
                <Text style={styles.pick}>{open ? 'Close' : 'Select'}</Text>
            </Pressable>
            {open ? (
                <View style={styles.panel}>
                    <View style={styles.monthRow}>
                        <Pressable onPress={() => shiftMonth(-1)} style={styles.navBtn}>
                            <Text style={styles.navText}>Prev</Text>
                        </Pressable>
                        <Text style={styles.monthLabel}>
                            {new Date(year, month - 1, 1).toLocaleString(undefined, { month: 'long', year: 'numeric' })}
                        </Text>
                        <Pressable onPress={() => shiftMonth(1)} style={styles.navBtn}>
                            <Text style={styles.navText}>Next</Text>
                        </Pressable>
                    </View>
                    <View style={styles.weekRow}>
                        {WEEKDAYS.map((d) => (
                            <Text key={d} style={styles.weekday}>
                                {d}
                            </Text>
                        ))}
                    </View>
                    <View style={styles.grid}>
                        {cells.map((n, i) =>
                            n === 0 ? (
                                <View key={`b-${i}`} style={styles.day} />
                            ) : (
                                <Pressable key={n} style={[styles.day, day === n && styles.dayOn]} onPress={() => setDay(n)}>
                                    <Text style={[styles.dayText, day === n && styles.dayTextOn]}>{n}</Text>
                                </Pressable>
                            )
                        )}
                    </View>
                    <Text style={styles.section}>Hour</Text>
                    <View style={styles.chips}>
                        {HOURS.map((h) => (
                            <Pressable key={h} style={[styles.chip, hour === h && styles.chipOn]} onPress={() => setHour(h)}>
                                <Text style={[styles.chipText, hour === h && styles.chipTextOn]}>{pad2(h)}</Text>
                            </Pressable>
                        ))}
                    </View>
                    <Text style={styles.section}>Minute</Text>
                    <View style={styles.chips}>
                        {MINUTES.map((m) => (
                            <Pressable key={m} style={[styles.chip, minute === m && styles.chipOn]} onPress={() => setMinute(m)}>
                                <Text style={[styles.chipText, minute === m && styles.chipTextOn]}>{pad2(m)}</Text>
                            </Pressable>
                        ))}
                    </View>
                    <Pressable style={styles.done} onPress={confirm}>
                        <Text style={styles.doneText}>Use this date and time</Text>
                    </Pressable>
                </View>
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    wrap: { gap: 8 },
    field: {
        borderWidth: 1,
        borderColor: colors.line,
        minHeight: 48,
        paddingHorizontal: 12,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 8,
    },
    fieldText: { color: colors.text, flex: 1, fontSize: 14 },
    placeholder: { color: colors.faint },
    pick: { color: colors.text, fontSize: 11, fontWeight: '800', textTransform: 'uppercase' },
    panel: { borderWidth: 1, borderColor: colors.line, padding: 10, gap: 8 },
    monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    navBtn: { paddingHorizontal: 8, paddingVertical: 6, borderWidth: 1, borderColor: colors.line },
    navText: { color: colors.text, fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
    monthLabel: { color: colors.text, fontWeight: '800' },
    weekRow: { flexDirection: 'row' },
    weekday: { width: '14.28%', textAlign: 'center', color: colors.faint, fontSize: 11, fontWeight: '700' },
    grid: { flexDirection: 'row', flexWrap: 'wrap' },
    day: { width: '14.28%', minHeight: 36, alignItems: 'center', justifyContent: 'center' },
    dayOn: { backgroundColor: colors.text },
    dayText: { color: colors.text, fontWeight: '700' },
    dayTextOn: { color: '#000' },
    section: { color: colors.faint, textTransform: 'uppercase', letterSpacing: 1, fontSize: 11, fontWeight: '700' },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    chip: { borderWidth: 1, borderColor: colors.line, paddingHorizontal: 8, paddingVertical: 6 },
    chipOn: { backgroundColor: colors.text },
    chipText: { color: colors.muted, fontSize: 11, fontWeight: '700' },
    chipTextOn: { color: '#000' },
    done: { backgroundColor: colors.text, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
    doneText: { color: '#000', fontWeight: '800', textTransform: 'uppercase', fontSize: 12 },
});
