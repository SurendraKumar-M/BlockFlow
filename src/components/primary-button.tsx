import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';
import { colors, radius, spacing, typography } from '@/theme';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost';

type PrimaryButtonProps = {
  readonly title: string;
  readonly onPress: () => void;
  readonly variant?: ButtonVariant;
  readonly testID?: string;
  readonly accessibilityLabel?: string;
  readonly disabled?: boolean;
  readonly style?: StyleProp<ViewStyle>;
  readonly children?: ReactNode;
};

type Palette = {
  readonly background: string;
  readonly pressed: string;
  readonly text: string;
  readonly border: string;
};

const palettes: Record<ButtonVariant, Palette> = {
  primary: {
    background: colors.accent,
    pressed: colors.accentPressed,
    text: colors.accentText,
    border: colors.accent,
  },
  secondary: {
    background: colors.secondary,
    pressed: colors.secondaryPressed,
    text: colors.textPrimary,
    border: colors.border,
  },
  ghost: {
    background: colors.transparent,
    pressed: colors.ghostPressed,
    text: colors.textSecondary,
    border: colors.transparent,
  },
};

/** Shared action button with a consistent height, pressed feedback, and accessible state. */
export function PrimaryButton({
  title,
  onPress,
  variant = 'primary',
  testID,
  accessibilityLabel,
  disabled = false,
  style,
  children,
}: PrimaryButtonProps) {
  const palette = palettes[variant];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.base,
        {
          backgroundColor: pressed ? palette.pressed : palette.background,
          borderColor: palette.border,
        },
        pressed && styles.pressed,
        disabled && styles.disabled,
        style,
      ]}
    >
      {children ?? <Text style={[typography.button, { color: palette.text }]}>{title}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 52,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    transform: [{ scale: 0.985 }],
  },
  disabled: {
    opacity: 0.45,
  },
});
