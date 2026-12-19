import { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View } from 'react-native';
import { colors } from '../lib/theme';

const USE_NATIVE_DRIVER = Platform.OS !== 'web';

export function Loader({ label = 'Loading' }: { label?: string }) {
    const outer = useRef(new Animated.Value(0)).current;
    const inner = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        const spinOuter = Animated.loop(
            Animated.timing(outer, {
                toValue: 1,
                duration: 900,
                easing: Easing.linear,
                useNativeDriver: USE_NATIVE_DRIVER,
            })
        );
        const spinInner = Animated.loop(
            Animated.timing(inner, {
                toValue: 1,
                duration: 1400,
                easing: Easing.linear,
                useNativeDriver: USE_NATIVE_DRIVER,
            })
        );
        spinOuter.start();
        spinInner.start();
        return () => {
            spinOuter.stop();
            spinInner.stop();
        };
    }, [inner, outer]);

    return (
        <View style={styles.wrap} accessibilityRole="progressbar" accessibilityLabel={label}>
            <View style={styles.mark}>
                <View style={styles.track} />
                <Animated.View
                    style={[
                        styles.outer,
                        {
                            transform: [
                                {
                                    rotate: outer.interpolate({
                                        inputRange: [0, 1],
                                        outputRange: ['0deg', '360deg'],
                                    }),
                                },
                            ],
                        },
                    ]}
                />
                <Animated.View
                    style={[
                        styles.inner,
                        {
                            transform: [
                                {
                                    rotate: inner.interpolate({
                                        inputRange: [0, 1],
                                        outputRange: ['360deg', '0deg'],
                                    }),
                                },
                            ],
                        },
                    ]}
                />
            </View>
            <Text style={styles.label}>{label}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    wrap: { alignItems: 'center', justifyContent: 'center', gap: 12, paddingVertical: 48 },
    mark: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    track: {
        ...StyleSheet.absoluteFillObject,
        borderRadius: 22,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.15)',
    },
    outer: {
        ...StyleSheet.absoluteFillObject,
        borderRadius: 22,
        borderWidth: 2,
        borderColor: 'transparent',
        borderTopColor: colors.text,
    },
    inner: {
        position: 'absolute',
        top: 7,
        right: 7,
        bottom: 7,
        left: 7,
        borderRadius: 15,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
        borderBottomColor: 'rgba(255,255,255,0.7)',
    },
    label: { color: colors.muted, letterSpacing: 1.5, textTransform: 'uppercase', fontSize: 12 },
});
