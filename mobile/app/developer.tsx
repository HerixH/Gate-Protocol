import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { DEVELOPER } from '../lib/site-copy';
import { colors } from '../lib/theme';

export default function DeveloperScreen() {
    return (
        <ScrollView contentContainerStyle={styles.screen}>
            <Text style={styles.title}>{DEVELOPER.title}</Text>
            <Text style={styles.role}>{DEVELOPER.role}</Text>
            <Text style={styles.version}>Version {DEVELOPER.version}</Text>
            <Text style={styles.body}>{DEVELOPER.bio}</Text>
            <View style={styles.card}>
                <Text style={styles.label}>Philosophy</Text>
                <Text style={styles.quote}>{DEVELOPER.philosophy}</Text>
            </View>
            <View style={styles.card}>
                <Text style={styles.label}>GATE API / SDK</Text>
                <Text style={styles.body}>{DEVELOPER.apiLead}</Text>
                {DEVELOPER.endpoints.map((line) => (
                    <Text key={line} style={styles.code}>
                        {line}
                    </Text>
                ))}
            </View>
            <View style={styles.card}>
                <Text style={styles.label}>Support My Journey</Text>
                <Text style={styles.body}>{DEVELOPER.support}</Text>
                <View style={styles.links}>
                    {DEVELOPER.links.map((link) => (
                        <Pressable key={link.href} style={styles.link} onPress={() => void Linking.openURL(link.href)}>
                            <Text style={styles.linkText}>{link.label}</Text>
                        </Pressable>
                    ))}
                </View>
            </View>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    screen: { padding: 20, gap: 12, paddingBottom: 48 },
    title: { color: colors.text, fontSize: 28, fontWeight: '800' },
    role: { color: colors.muted, textTransform: 'uppercase', letterSpacing: 1.4, fontSize: 11, fontWeight: '700' },
    version: { color: colors.faint, fontSize: 12 },
    body: { color: colors.muted, fontSize: 15, lineHeight: 22 },
    card: { borderWidth: 1, borderColor: colors.line, padding: 16, gap: 10 },
    label: { color: colors.faint, textTransform: 'uppercase', letterSpacing: 1.4, fontSize: 11, fontWeight: '700' },
    quote: { color: colors.text, fontSize: 16, lineHeight: 24, fontStyle: 'italic' },
    code: { color: colors.text, fontFamily: 'monospace', fontSize: 12 },
    links: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    link: { borderWidth: 1, borderColor: colors.line, paddingHorizontal: 12, paddingVertical: 10 },
    linkText: { color: colors.text, fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1 },
});
