import { Platform, StyleSheet, View } from 'react-native';
import Svg, { Circle, type CircleProps } from 'react-native-svg';

import { AppText } from '@/components/ui/app-text';
import { Fonts } from '@/constants/theme';
import { useTheme } from '@/theme/theme-provider';

export type DonutSlice = {
  key: string;
  label: string;
  value: number;
  color: string;
};

type DonutChartProps = {
  slices: DonutSlice[];
  size?: number;
  strokeWidth?: number;
  selectedKey?: string | null;
  centerLabel?: string;
  centerValue?: string;
  onSelect?: (key: string) => void;
};

export function DonutChart({
  slices,
  size = 124,
  strokeWidth = 13,
  selectedKey,
  centerLabel = 'всего',
  centerValue = '0 ₽',
  onSelect,
}: DonutChartProps) {
  const { palette } = useTheme();
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const total = slices.reduce((sum, slice) => sum + slice.value, 0);
  const gap = slices.filter((slice) => slice.value > 0).length > 1 ? 5 : 0;

  let offset = 0;

  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={palette.surfaceStrong}
          strokeWidth={strokeWidth}
          fill="transparent"
          opacity={0.35}
        />
        {total > 0 &&
          slices.map((slice) => {
            if (slice.value <= 0) return null;
            const portion = (slice.value / total) * circumference;
            const length = Math.max(portion - gap, 0.6);
            const rotation = (offset / circumference) * 360 - 90;
            offset += portion;
            const dimmed = selectedKey != null && selectedKey !== slice.key;

            const pressProps: CircleProps & { onClick?: () => void } = {};
            if (onSelect) {
              if (Platform.OS === 'web') {
                pressProps.onClick = () => onSelect(slice.key);
              } else {
                pressProps.onPress = () => onSelect(slice.key);
              }
            }

            return (
              <Circle
                key={slice.key}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                stroke={slice.color}
                strokeWidth={strokeWidth}
                strokeDasharray={`${length} ${circumference - length}`}
                strokeDashoffset={0}
                strokeLinecap="round"
                fill="transparent"
                opacity={dimmed ? 0.28 : 1}
                transform={`rotate(${rotation} ${size / 2} ${size / 2})`}
                {...pressProps}
              />
            );
          })}
      </Svg>

      <View pointerEvents="none" style={styles.center}>
        <AppText
          style={{
            fontFamily: Fonts.bold,
            fontSize: 9.5,
            letterSpacing: 1,
            textTransform: 'uppercase',
            color: 'rgba(255,255,255,0.5)',
          }}>
          {centerLabel}
        </AppText>
        <AppText
          style={{
            fontFamily: Fonts.extrabold,
            fontSize: size * 0.115,
            letterSpacing: -0.5,
            color: palette.white,
            fontVariant: ['tabular-nums'],
          }}>
          {centerValue}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
  },
});
