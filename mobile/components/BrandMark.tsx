import { View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

export function BrandMark({ size = 40 }: { size?: number }) {
    return (
        <View
            style={{
                width: size,
                height: size,
                borderWidth: 1,
                borderColor: 'rgba(255,255,255,0.18)',
                backgroundColor: '#000',
                overflow: 'hidden',
            }}
            accessibilityLabel="Gate Protocol"
        >
            <Svg width={size} height={size} viewBox="0 0 64 64">
                <Rect width="64" height="64" fill="#000" />
                <Path
                    d="M8 20V8h12M44 8h12v12M8 44v12h12M44 56h12V44"
                    fill="none"
                    stroke="#fff"
                    strokeWidth="2.4"
                    strokeLinecap="square"
                />
                <Path d="M18 50V20h28v30h-8V28H26v22h-8Z" fill="#fff" />
                <Circle cx="32" cy="36" r="4" fill="#22d3ee" />
            </Svg>
        </View>
    );
}
