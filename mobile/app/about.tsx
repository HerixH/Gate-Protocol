import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { ABOUT } from '../lib/site-copy';
import { colors } from '../lib/theme';

export default function AboutScreen() {
    return (
        <ScrollView contentContainerStyle={styles.screen}>
            <Text style={styles.kicker}>{ABOUT.kicker}</Text>
            <Text style={styles.title}>{ABOUT.title}</Text>
            <Text style={styles.lead}>{ABOUT.lead}</Text>
            {ABOUT.paragraphs.map((text) => (
                <Text key={text} style={styles.body}>
                    {text}
                </Text>
            ))}
            <Text style={styles.section}>Key features of the platform</Text>
            <View style={styles.stats}>
                {ABOUT.stats.map((item) => (
                    <View key={item.label} style={styles.stat}>
                        <Text style={styles.statLabel}>{item.label}</Text>
                        <Text style={styles.statValue}>{item.value}</Text>
                    </View>
                ))}
            </View>
            <Text style={styles.heading}>How it works</Text>
            {ABOUT.steps.map((step, index) => (
                <Text key={step} style={styles.body}>
                    {String(index + 1).padStart(2, '0')}  {step}
                </Text>
            ))}
            <Text style={styles.heading}>Unified payments</Text>
            <Text style={styles.body}>{ABOUT.payments}</Text>
            <Text style={styles.heading}>Benefits</Text>
            {ABOUT.benefits.map((item) => (
                <Text key={item} style={styles.benefit}>
                    {item}
                </Text>
            ))}
            <Text style={styles.heading}>Architecture</Text>
            {ABOUT.architecture.map((item) => (
                <Text key={item} style={styles.arch}>
                    {item}
                </Text>
            ))}
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    screen: { padding: 20, gap: 14, paddingBottom: 48 },
    kicker: { color: colors.faint, letterSpacing: 1.6, textTransform: 'uppercase', fontSize: 11, fontWeight: '700' },
    title: { color: colors.text, fontSize: 36, fontWeight: '800', lineHeight: 38 },
    lead: { color: colors.muted, fontSize: 15, lineHeight: 22 },
    body: { color: colors.muted, fontSize: 16, lineHeight: 24 },
    section: { color: colors.faint, letterSpacing: 1.4, textTransform: 'uppercase', fontSize: 11, fontWeight: '700', marginTop: 8 },
    stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
    stat: { width: '47%', gap: 4 },
    statLabel: { color: colors.faint, textTransform: 'uppercase', letterSpacing: 1.2, fontSize: 10, fontWeight: '700' },
    statValue: { color: colors.text, fontSize: 20, fontWeight: '800' },
    heading: { color: colors.text, fontSize: 16, fontWeight: '800', textTransform: 'uppercase', marginTop: 8 },
    benefit: { color: colors.muted, borderWidth: 1, borderColor: colors.line, padding: 10, fontSize: 14 },
    arch: { color: colors.text, borderWidth: 1, borderColor: colors.line, padding: 12, textAlign: 'center', fontWeight: '700', fontSize: 12 },
});
