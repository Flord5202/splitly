import { Platform, Switch, type SwitchProps } from 'react-native';

import { useTheme } from '@/theme/theme-provider';

type ThemedSwitchProps = SwitchProps & {
  /** Thumb colour in the "on" state (React Native Web needs this separately). */
  activeThumbColor?: string;
  /** Track colour in the "on" state (React Native Web needs this separately). */
  activeTrackColor?: string;
};

export function ThemedSwitch({
  activeThumbColor,
  activeTrackColor,
  ...rest
}: ThemedSwitchProps) {
  const { palette } = useTheme();
  const activeThumb = activeThumbColor ?? palette.lime;
  const activeTrack = activeTrackColor ?? palette.limeDeep;
  const webProps =
    Platform.OS === 'web'
      ? ({ activeThumbColor: activeThumb, activeTrackColor: activeTrack } as Record<string, unknown>)
      : {};

  return (
    <Switch
      {...rest}
      {...webProps}
      trackColor={{ false: palette.surfaceStrong, true: activeTrack }}
      thumbColor={rest.value ? activeThumb : palette.surface}
      ios_backgroundColor={palette.surfaceStrong}
    />
  );
}
