import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { Fonts, avatarColor } from '@/constants/theme';
import { initials } from '@/lib/money';
import { useTheme } from '@/theme/theme-provider';

type AvatarProps = {
  name: string;
  color?: string;
  avatarUri?: string;
  size?: number;
  textColor?: string;
  ringColor?: string;
  dimmed?: boolean;
};

export function Avatar({
  name,
  color,
  avatarUri,
  size = 44,
  textColor,
  ringColor,
  dimmed = false,
}: AvatarProps) {
  const { palette } = useTheme();

  return (
    <View
      style={[
        styles.avatar,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color ?? avatarColor(name),
          borderColor: ringColor,
          borderWidth: ringColor ? 2 : 0,
          opacity: dimmed ? 0.45 : 1,
        },
      ]}>
      {avatarUri ? (
        <Image
          source={{ uri: avatarUri }}
          style={{ width: '100%', height: '100%' }}
          contentFit="cover"
          transition={140}
          accessibilityLabel={`Фото ${name}`}
        />
      ) : (
        <AppText
          style={{
            fontFamily: Fonts.extrabold,
            fontSize: size * 0.34,
            lineHeight: size * 0.42,
            letterSpacing: -0.2,
            color: textColor ?? palette.onAccent,
          }}>
          {initials(name)}
        </AppText>
      )}
    </View>
  );
}

type AvatarStackProps = {
  people: { name: string; color?: string; avatarUri?: string }[];
  size?: number;
  max?: number;
  ringColor?: string;
  extraColor?: string;
  extraTextColor?: string;
};

export function AvatarStack({
  people,
  size = 30,
  max = 4,
  ringColor,
  extraColor,
  extraTextColor,
}: AvatarStackProps) {
  const { palette } = useTheme();
  const visible = people.slice(0, max);
  const rest = people.length - visible.length;
  const ring = ringColor ?? palette.surface;

  return (
    <View style={styles.stack}>
      {visible.map((person, index) => (
        <View key={`${person.name}-${index}`} style={index > 0 ? { marginLeft: -size * 0.3 } : undefined}>
          <Avatar
            name={person.name}
            color={person.color}
            avatarUri={person.avatarUri}
            size={size}
            ringColor={ring}
          />
        </View>
      ))}
      {rest > 0 && (
        <View
          style={[
            styles.rest,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              marginLeft: -size * 0.3,
              backgroundColor: extraColor ?? palette.surfaceStrong,
              borderColor: ring,
            },
          ]}>
          <AppText
            style={{
              fontFamily: Fonts.bold,
              fontSize: size * 0.3,
              color: extraTextColor ?? palette.inkSoft,
            }}>
            +{rest}
          </AppText>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  stack: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rest: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
  },
});
