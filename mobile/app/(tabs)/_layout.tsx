import { Tabs, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../../lib/theme';

const TABS: {
    name: string;
    label: string;
    icon: keyof typeof Ionicons.glyphMap;
    iconFocused: keyof typeof Ionicons.glyphMap;
}[] = [
    { name: 'index', label: 'Home', icon: 'home-outline', iconFocused: 'home' },
    { name: 'checkin', label: 'Scan', icon: 'scan-outline', iconFocused: 'scan' },
    { name: 'host', label: 'Host', icon: 'calendar-outline', iconFocused: 'calendar' },
    { name: 'mine', label: 'Mine', icon: 'person-outline', iconFocused: 'person' },
    { name: 'menu', label: 'Menu', icon: 'menu-outline', iconFocused: 'menu' },
];

function TabBar({
    state,
}: {
    state: { index: number; routes: { key: string; name: string }[] };
}) {
    const insets = useSafeAreaInsets();
    const router = useRouter();

    return (
        <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8) }]}>
            {state.routes.map((route, index) => {
                const tab = TABS.find((item) => item.name === route.name);
                if (!tab) return null;
                const focused = state.index === index;
                const color = focused ? colors.text : colors.faint;
                return (
                    <Pressable
                        key={route.key}
                        onPress={() => router.navigate(route.name === 'index' ? '/' : `/${route.name}`)}
                        style={styles.item}
                        accessibilityRole="tab"
                        accessibilityState={{ selected: focused }}
                    >
                        <Ionicons name={focused ? tab.iconFocused : tab.icon} size={22} color={color} />
                        <Text style={[styles.label, { color }]} numberOfLines={1}>
                            {tab.label}
                        </Text>
                    </Pressable>
                );
            })}
        </View>
    );
}

export default function TabLayout() {
    return (
        <Tabs
            tabBar={(props) => <TabBar state={props.state} />}
            screenOptions={{
                headerStyle: { backgroundColor: colors.bg },
                headerTintColor: colors.text,
                headerTitleStyle: { fontWeight: '700' },
                sceneStyle: { backgroundColor: colors.bg },
            }}
        >
            <Tabs.Screen name="index" options={{ title: 'Home', headerShown: false }} />
            <Tabs.Screen name="checkin" options={{ title: 'Scan', unmountOnBlur: true }} />
            <Tabs.Screen name="host" options={{ title: 'Host', headerShown: false }} />
            <Tabs.Screen name="mine" options={{ title: 'Mine', headerShown: false }} />
            <Tabs.Screen name="menu" options={{ title: 'Menu', headerShown: false }} />
        </Tabs>
    );
}

const styles = StyleSheet.create({
    bar: {
        flexDirection: 'row',
        backgroundColor: '#050505',
        borderTopWidth: 1,
        borderTopColor: colors.line,
        paddingTop: 8,
        minHeight: 64,
    },
    item: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 4,
        minHeight: 48,
        paddingHorizontal: 2,
    },
    label: {
        fontSize: 11,
        fontWeight: '700',
        letterSpacing: 0.2,
        textAlign: 'center',
    },
});
