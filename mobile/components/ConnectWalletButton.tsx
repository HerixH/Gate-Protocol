import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { clearWalletAddress, connectWallet, readWalletAddress, saveWalletAddress, shortAddr } from '../lib/wallet';
import { colors } from '../lib/theme';

const ADDR = /^G[A-Z0-9]{55}$/;

export function ConnectWalletButton({
    compact = false,
    stayOnPage = false,
    onAddress,
}: {
    compact?: boolean;
    stayOnPage?: boolean;
    onAddress?: (address: string | null) => void;
}) {
    const router = useRouter();
    const [address, setAddress] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [paste, setPaste] = useState('');
    const [showPaste, setShowPaste] = useState(false);

    const sync = useCallback(() => {
        void readWalletAddress().then(setAddress);
    }, []);

    useEffect(() => {
        sync();
    }, [sync]);

    function openProfile() {
        if (!stayOnPage) router.push('/signup');
    }

    async function onConnect() {
        setBusy(true);
        setError('');
        const result = await connectWallet();
        setBusy(false);
        if (!result.ok) {
            setError(result.error);
            setShowPaste(true);
            return;
        }
        setAddress(result.address);
        onAddress?.(result.address);
        setShowPaste(false);
        openProfile();
    }

    async function onPaste() {
        const next = paste.trim().toUpperCase();
        if (!ADDR.test(next)) {
            setError('Enter a Stellar address that starts with G.');
            return;
        }
        try {
            await saveWalletAddress(next);
        } catch (e) {
            setError(e instanceof Error ? e.message : 'This email is locked to another wallet.');
            return;
        }
        setAddress(next);
        onAddress?.(next);
        setPaste('');
        setShowPaste(false);
        setError('');
        openProfile();
    }

    async function onDisconnect() {
        setBusy(true);
        await clearWalletAddress();
        setAddress(null);
        onAddress?.(null);
        setBusy(false);
    }

    if (address) {
        return (
            <Pressable
                style={[styles.connected, compact && styles.compact]}
                disabled={busy}
                onPress={() => {
                    if (stayOnPage) void onDisconnect();
                    else openProfile();
                }}
            >
                <Text style={styles.connectedText}>
                    {busy ? 'Disconnecting…' : `Stellar ${shortAddr(address)}`}
                </Text>
            </Pressable>
        );
    }

    return (
        <View style={styles.wrap}>
            <Pressable style={[styles.btn, compact && styles.compact]} disabled={busy} onPress={() => void onConnect()}>
                <Text style={styles.btnText}>{busy ? 'Connecting…' : 'Connect Wallet'}</Text>
            </Pressable>
            {showPaste ? (
                <View style={styles.paste}>
                    <TextInput
                        value={paste}
                        onChangeText={setPaste}
                        autoCapitalize="characters"
                        placeholder="Or paste any Stellar address G…"
                        placeholderTextColor={colors.faint}
                        style={styles.input}
                    />
                    <Pressable style={styles.secondary} onPress={() => void onPaste()}>
                        <Text style={styles.secondaryText}>Save address</Text>
                    </Pressable>
                </View>
            ) : null}
            {error ? <Text style={styles.error}>{error}</Text> : null}
        </View>
    );
}

const styles = StyleSheet.create({
    wrap: { gap: 8, width: '100%' },
    btn: { backgroundColor: colors.text, minHeight: 44, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
    compact: { minHeight: 44, paddingHorizontal: 14, alignSelf: 'flex-end' },
    btnText: { color: '#000', fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.8, fontSize: 11 },
    connected: { borderWidth: 1, borderColor: colors.line, minHeight: 44, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
    connectedText: { color: colors.text, fontWeight: '700', fontSize: 12 },
    paste: { gap: 8 },
    input: { borderWidth: 1, borderColor: colors.line, color: colors.text, paddingHorizontal: 12, minHeight: 44 },
    secondary: { borderWidth: 1, borderColor: colors.line, minHeight: 40, alignItems: 'center', justifyContent: 'center' },
    secondaryText: { color: colors.text, fontWeight: '700', fontSize: 12, textTransform: 'uppercase' },
    error: { color: colors.danger, fontSize: 12, lineHeight: 16 },
});
