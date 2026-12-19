import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { BrandMark } from '../../components/BrandMark';
import { colors } from '../../lib/theme';

const ITEMS: { label: string; href: '/signup' | '/about' | '/leaderboard' | '/host' | '/developer' | '/terms' | '/privacy'; icon: keyof typeof Ionicons.glyphMap }[] = [
    { label: 'Sign up', href: '/signup', icon: 'person-outline' },
    { label: 'Your events', href: '/host', icon: 'calendar-outline' },
    { label: 'Leaderboard', href: '/leaderboard', icon: 'trophy-outline' },
    { label: 'About', href: '/about', icon: 'information-circle-outline' },
    { label: 'Developer', href: '/developer', icon: 'code-slash-outline' },
    { label: 'Terms', href: '/terms', icon: 'document-text-outline' },
    { label: 'Privacy', href: '/privacy', icon: 'shield-checkmark-outline' },
];

export default function MenuScreen() {
    const router = useRouter();

    return (
        <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
            <BrandMark size={40} />
            <Text style={styles.title}>Menu</Text>
            <View style={styles.list}>
                {ITEMS.map((item) => (
                    <Pressable key={item.href} style={styles.row} onPress={() => router.push(item.href)}>
                        <Ionicons name={item.icon} size={20} color="#fff" />
                        <Text style={styles.label}>{item.label}</Text>
                        <Ionicons name="chevron-forward" size={18} color="rgba(255,255,255,0.35)" />
                    </Pressable>
                ))}
            </View>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg },
    content: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 40, gap: 8 },
    title: { color: colors.text, fontSize: 32, fontWeight: '700', marginBottom: 12 },
    list: { borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
    row: {
        minHeight: 56,
        paddingHorizontal: 16,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        borderBottomWidth: 1,
        borderBottomColor: colors.line,
    },
    label: { flex: 1, color: colors.text, fontSize: 15, fontWeight: '700' },
});
