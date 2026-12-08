import type { ReactNode } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { colors, radius, spacing } from '@/theme';

type ModalFrameProps = {
  readonly visible: boolean;
  readonly onRequestClose: () => void;
  readonly testID: string;
  readonly accessibilityLabel: string;
  readonly children: ReactNode;
};

/**
 * Shared centered modal surface used by pause, game over, and how-to-play.
 * Android's back button is routed through `onRequestClose`.
 */
export function ModalFrame({
  visible,
  onRequestClose,
  testID,
  accessibilityLabel,
  children,
}: ModalFrameProps) {
  return (
    <Modal
      animationType="fade"
      onRequestClose={onRequestClose}
      statusBarTranslucent
      transparent
      visible={visible}
    >
      <View style={styles.backdrop} testID={testID}>
        <View accessibilityLabel={accessibilityLabel} accessibilityViewIsModal style={styles.card}>
          {children}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    maxHeight: '90%',
    backgroundColor: colors.surfaceRaised,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
    overflow: 'hidden',
  },
});
