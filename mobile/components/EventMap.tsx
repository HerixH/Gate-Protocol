import { WebView } from 'react-native-webview';
import { StyleSheet, View } from 'react-native';

export function EventMap({
    html,
    onSelectEvent,
}: {
    html: string;
    onSelectEvent?: (id: string) => void;
}) {
    return (
        <View style={styles.wrap}>
            <WebView
                key={html}
                originWhitelist={['*']}
                source={{ html }}
                style={styles.map}
                onMessage={(event) => {
                    const id = event.nativeEvent.data;
                    if (id) onSelectEvent?.(id);
                }}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    wrap: { height: 280, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' },
    map: { flex: 1, backgroundColor: '#111' },
});
