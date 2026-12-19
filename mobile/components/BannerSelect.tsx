import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { uploadBanner } from '../lib/api';
import { colors } from '../lib/theme';

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

function guessMime(asset: ImagePicker.ImagePickerAsset) {
    const raw = (asset.mimeType || asset.file?.type || '').toLowerCase();
    if (raw === 'image/jpg') return 'image/jpeg';
    if (ALLOWED.includes(raw)) return raw;
    const name = (asset.fileName || asset.uri).toLowerCase();
    if (name.endsWith('.png')) return 'image/png';
    if (name.endsWith('.webp')) return 'image/webp';
    if (name.endsWith('.gif')) return 'image/gif';
    if (name.endsWith('.jpg') || name.endsWith('.jpeg')) return 'image/jpeg';
    return raw || 'image/jpeg';
}

function guessName(asset: ImagePicker.ImagePickerAsset, mime: string) {
    if (asset.fileName) return asset.fileName;
    if (mime === 'image/png') return 'banner.png';
    if (mime === 'image/webp') return 'banner.webp';
    if (mime === 'image/gif') return 'banner.gif';
    return 'banner.jpg';
}

export function BannerSelect({
    value,
    onChange,
    eventId,
    organizerEmail,
}: {
    value: string;
    onChange: (url: string) => void;
    eventId?: string;
    organizerEmail?: string;
}) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    async function choose() {
        setError('');
        const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted) {
            setError('Allow photo access to add a banner image.');
            return;
        }
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            allowsEditing: true,
            aspect: [16, 9],
            quality: 0.8,
        });
        if (result.canceled || !result.assets[0]) return;
        const asset = result.assets[0];
        if (asset.fileSize && asset.fileSize > MAX_BYTES) {
            setError('File too large (max 5MB).');
            return;
        }
        const mime = guessMime(asset);
        if (!ALLOWED.includes(mime)) {
            setError('Use a JPEG, PNG, WebP, or GIF image.');
            return;
        }
        setBusy(true);
        try {
            const url = await uploadBanner(
                {
                    uri: asset.uri,
                    fileName: guessName(asset, mime),
                    mimeType: mime,
                    file: asset.file,
                },
                { eventId, organizerEmail }
            );
            onChange(url);
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Banner upload failed.');
        } finally {
            setBusy(false);
        }
    }

    return (
        <View style={styles.wrap}>
            {value ? (
                <View style={styles.preview}>
                    <Image source={{ uri: value }} style={styles.image} alt="" />
                    <Pressable style={styles.remove} onPress={() => onChange('')}>
                        <Text style={styles.removeText}>Remove</Text>
                    </Pressable>
                </View>
            ) : (
                <Pressable style={styles.choose} disabled={busy} onPress={() => void choose()}>
                    <Text style={styles.chooseText}>{busy ? 'Uploading…' : 'Choose image (optional)'}</Text>
                </Pressable>
            )}
            {value ? (
                <Pressable style={styles.replace} disabled={busy} onPress={() => void choose()}>
                    <Text style={styles.replaceText}>{busy ? 'Uploading…' : 'Replace image'}</Text>
                </Pressable>
            ) : null}
            {error ? <Text style={styles.error}>{error}</Text> : null}
        </View>
    );
}

const styles = StyleSheet.create({
    wrap: { gap: 8 },
    preview: { borderWidth: 1, borderColor: colors.line, minHeight: 128, overflow: 'hidden' },
    image: { width: '100%', height: 128 },
    remove: {
        position: 'absolute',
        top: 8,
        right: 8,
        backgroundColor: 'rgba(0,0,0,0.8)',
        borderWidth: 1,
        borderColor: colors.line,
        paddingHorizontal: 8,
        paddingVertical: 4,
    },
    removeText: { color: colors.text, fontSize: 10, fontWeight: '800', textTransform: 'uppercase' },
    choose: {
        borderWidth: 1,
        borderColor: colors.line,
        minHeight: 88,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(255,255,255,0.04)',
    },
    chooseText: { color: colors.faint, fontSize: 14 },
    replace: { borderWidth: 1, borderColor: colors.line, minHeight: 40, alignItems: 'center', justifyContent: 'center' },
    replaceText: { color: colors.text, fontSize: 12, fontWeight: '700' },
    error: { color: colors.danger, fontSize: 13 },
});
