import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { PRIVACY } from '../lib/site-copy';
import { colors } from '../lib/theme';

export default function PrivacyScreen() {
    return (
        <ScrollView contentContainerStyle={styles.screen}>
            <Text style={styles.kicker}>{PRIVACY.kicker}</Text>
            <Text style={styles.title}>{PRIVACY.title}</Text>
            <Text style={styles.effective}>{PRIVACY.effective}</Text>
            {PRIVACY.sections.map((section) => (
                <View key={section.title} style={styles.block}>
                    <Text style={styles.heading}>{section.title}</Text>
                    <Text style={styles.body}>{section.body}</Text>
                </View>
            ))}
            <Text style={styles.footer}>{PRIVACY.footer}</Text>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    screen: { padding: 20, gap: 12, paddingBottom: 48 },
    kicker: { color: colors.faint, letterSpacing: 1.6, textTransform: 'uppercase', fontSize: 11, fontWeight: '700' },
    title: { color: colors.text, fontSize: 36, fontWeight: '800', lineHeight: 38 },
    effective: { color: colors.faint, fontSize: 12, letterSpacing: 1 },
    block: { gap: 8, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: colors.line },
    heading: { color: colors.text, fontSize: 14, fontWeight: '800', textTransform: 'uppercase' },
    body: { color: colors.muted, fontSize: 15, lineHeight: 22 },
    footer: { color: colors.faint, fontSize: 11, letterSpacing: 1, textTransform: 'uppercase', marginTop: 8 },
});
