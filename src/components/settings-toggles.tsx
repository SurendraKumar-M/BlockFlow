import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, typography } from '@/theme';

type SettingsTogglesProps = {
  readonly soundEnabled: boolean;
  readonly hapticsEnabled: boolean;
  readonly onToggleSound: (next: boolean) => void;
  readonly onToggleHaptics: (next: boolean) => void;
  readonly disabled?: boolean;
  readonly testIDPrefix?: string;
};

type TogglePillProps = {
  readonly label: string;
  readonly enabled: boolean;
  readonly disabled: boolean;
  readonly onPress: () => void;
  readonly testID: string;
};

function TogglePill({ label, enabled, disabled, onPress, testID }: TogglePillProps) {
  return (
    <Pressable
      accessibilityLabel={`${label} ${enabled ? 'on' : 'off'}`}
      accessibilityRole="switch"
      accessibilityState={{ checked: enabled, disabled }}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.pill,
        enabled ? styles.pillOn : styles.pillOff,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <Text style={[typography.small, styles.label]}>{label}</Text>
      <Text style={[typography.label, enabled ? styles.valueOn : styles.valueOff]}>
        {enabled ? 'ON' : 'OFF'}
      </Text>
    </Pressable>
  );
}

/** Shared Sound and Haptics toggles used on Home and inside the Pause overlay. */
export function SettingsToggles({
  soundEnabled,
  hapticsEnabled,
  onToggleSound,
  onToggleHaptics,
  disabled = false,
  testIDPrefix = 'settings',
}: SettingsTogglesProps) {
  return (
    <View style={styles.row}>
      <TogglePill
        disabled={disabled}
        enabled={soundEnabled}
        label="Sound"
        onPress={() => onToggleSound(!soundEnabled)}
        testID={`${testIDPrefix}-sound-toggle`}
      />
      <TogglePill
        disabled={disabled}
        enabled={hapticsEnabled}
        label="Haptics"
        onPress={() => onToggleHaptics(!hapticsEnabled)}
        testID={`${testIDPrefix}-haptics-toggle`}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
    width: '100%',
    maxWidth: 360,
    alignSelf: 'center',
  },
  pill: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  pillOn: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
  },
  pillOff: {
    backgroundColor: colors.backgroundElevated,
    borderColor: colors.surface,
  },
  label: {
    color: colors.textSecondary,
  },
  valueOn: {
    color: colors.accent,
  },
  valueOff: {
    color: colors.textMuted,
  },
  pressed: {
    opacity: 0.78,
  },
  disabled: {
    opacity: 0.45,
  },
});
