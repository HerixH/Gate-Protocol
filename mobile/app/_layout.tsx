import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { colors } from '../lib/theme';

export default function RootLayout() {
    return (
        <>
            <StatusBar style="light" />
            <Stack
                screenOptions={{
                    headerStyle: { backgroundColor: colors.bg },
                    headerTintColor: colors.text,
                    headerTitleStyle: { fontWeight: '700' },
                    contentStyle: { backgroundColor: colors.bg },
                }}
            >
                <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                <Stack.Screen name="signup" options={{ title: 'Sign up' }} />
                <Stack.Screen name="event/[id]" options={{ title: 'Event' }} />
                <Stack.Screen name="host-event/[id]" options={{ title: 'Manage event' }} />
                <Stack.Screen name="chat/[id]" options={{ title: 'Chat' }} />
                <Stack.Screen name="notifications" options={{ title: 'Updates' }} />
                <Stack.Screen name="leaderboard" options={{ title: 'Leaderboard' }} />
                <Stack.Screen name="about" options={{ title: 'About' }} />
                <Stack.Screen name="developer" options={{ title: 'Developer' }} />
                <Stack.Screen name="terms" options={{ title: 'Terms' }} />
                <Stack.Screen name="privacy" options={{ title: 'Privacy' }} />
            </Stack>
        </>
    );
}
