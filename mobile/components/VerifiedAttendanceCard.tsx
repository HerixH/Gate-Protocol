import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { colors } from '../lib/theme';
import { publicMintPendingCopy } from '../lib/mint-copy';

export function VerifiedAttendanceCard({
    eventName,
    name,
    email,
    tokenId,
    paymentTx,
    paymentExplorer,
    checkInTx,
    checkInExplorer,
    baseTx,
    baseExplorer,
    mintError,
    minting,
    onMint,
}: {
    eventName?: string;
    name?: string;
    email?: string;
    tokenId?: string;
    paymentTx?: string;
    paymentExplorer?: string;
    checkInTx?: string;
    checkInExplorer?: string;
    baseTx?: string;
    baseExplorer?: string;
    mintError?: string;
    minting?: boolean;
    onMint?: () => void;
}) {
    const minted = !!checkInTx;
    return (
        <View style={styles.ticket}>
            <View style={styles.statusRow}>
                <View style={styles.statusDot} />
                <Text style={styles.statusLabel}>Attendance verified</Text>
            </View>
            <Text style={styles.copy}>You have checked in for this event.</Text>
            {eventName ? <Text style={styles.eventName}>{eventName}</Text> : null}
            {name || email ? <Text style={styles.name}>{name || email}</Text> : null}
            {email && name ? <Text style={styles.email}>{email}</Text> : null}

            {minted ? (
                <View style={styles.proofOk}>
                    <Text style={styles.minted}>Minted on-chain</Text>
                    {tokenId ? <Text style={styles.token}>Token #{tokenId}</Text> : null}
                </View>
            ) : (
                <View style={styles.proofWait}>
                    <Text style={styles.pendingLabel}>On-chain proof pending</Text>
                    <Text style={styles.pending}>{publicMintPendingCopy(mintError)}</Text>
                    {onMint ? (
                        <Pressable
                            style={[styles.mintBtn, minting && styles.mintBtnBusy]}
                            disabled={minting}
                            onPress={onMint}
                        >
                            <Text style={styles.mintBtnText}>{minting ? 'Minting…' : 'Mint proof'}</Text>
                        </Pressable>
                    ) : null}
                </View>
            )}

            {paymentTx ? (
                <View style={styles.hashBlock}>
                    <Text style={styles.hashLabel}>Payment tx</Text>
                    <Text style={styles.hashValue}>{paymentTx}</Text>
                    {paymentExplorer ? (
                        <Pressable style={styles.hashBtn} onPress={() => void WebBrowser.openBrowserAsync(paymentExplorer)}>
                            <Text style={styles.hashBtnText}>View payment hash</Text>
                        </Pressable>
                    ) : null}
                </View>
            ) : null}
            {checkInTx ? (
                <View style={styles.hashBlock}>
                    <Text style={styles.hashLabel}>Check-in tx</Text>
                    <Text style={styles.hashValue}>{checkInTx}</Text>
                    {checkInExplorer ? (
                        <Pressable style={styles.hashBtn} onPress={() => void WebBrowser.openBrowserAsync(checkInExplorer)}>
                            <Text style={styles.hashBtnText}>View on Stellar Expert</Text>
                        </Pressable>
                    ) : null}
                </View>
            ) : null}
            {baseTx && baseTx !== checkInTx ? (
                <View style={styles.hashBlock}>
                    <Text style={styles.hashLabel}>Base tx</Text>
                    <Text style={styles.hashValue}>{baseTx}</Text>
                    {baseExplorer ? (
                        <Pressable style={styles.hashBtn} onPress={() => void WebBrowser.openBrowserAsync(baseExplorer)}>
                            <Text style={styles.hashBtnText}>View on Basescan</Text>
                        </Pressable>
                    ) : null}
                </View>
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    ticket: {
        borderWidth: 1,
        borderColor: 'rgba(110,231,183,0.28)',
        backgroundColor: '#07110d',
        padding: 16,
        gap: 10,
    },
    statusRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    statusDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.ok },
    statusLabel: { color: colors.ok, fontWeight: '800', fontSize: 13, letterSpacing: 1.2, textTransform: 'uppercase' },
    copy: { color: colors.muted, fontSize: 13 },
    eventName: { color: colors.text, fontSize: 13, fontWeight: '700', letterSpacing: 0.4 },
    name: { color: colors.text, fontSize: 20, fontWeight: '800' },
    email: { color: colors.muted, fontSize: 13 },
    proofOk: {
        borderWidth: 1,
        borderColor: 'rgba(103,232,249,0.28)',
        backgroundColor: '#041014',
        padding: 12,
        gap: 6,
    },
    proofWait: {
        borderWidth: 1,
        borderColor: 'rgba(251,191,36,0.28)',
        backgroundColor: '#120e05',
        padding: 12,
        gap: 6,
    },
    minted: { color: '#67e8f9', fontWeight: '800', fontSize: 12, letterSpacing: 1.1, textTransform: 'uppercase' },
    pendingLabel: { color: '#fbbf24', fontWeight: '800', fontSize: 11, letterSpacing: 1.1, textTransform: 'uppercase' },
    pending: { color: 'rgba(255,255,255,0.72)', fontSize: 13, lineHeight: 18 },
    mintBtn: {
        marginTop: 4,
        minHeight: 44,
        backgroundColor: '#fff',
        alignItems: 'center',
        justifyContent: 'center',
    },
    mintBtnBusy: { opacity: 0.6 },
    mintBtnText: { color: '#000', fontWeight: '800', fontSize: 12, letterSpacing: 1, textTransform: 'uppercase' },
    token: { color: 'rgba(255,255,255,0.7)', fontSize: 12, fontWeight: '700', letterSpacing: 0.6 },
    hashBlock: {
        borderWidth: 1,
        borderColor: colors.line,
        backgroundColor: '#000',
        padding: 12,
        gap: 8,
    },
    hashLabel: { color: colors.faint, fontSize: 11, fontWeight: '700', letterSpacing: 1.1, textTransform: 'uppercase' },
    hashValue: { color: colors.text, fontSize: 12, lineHeight: 18 },
    hashBtn: {
        minHeight: 40,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.22)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    hashBtnText: { color: colors.text, fontWeight: '800', fontSize: 11, letterSpacing: 1, textTransform: 'uppercase' },
});
