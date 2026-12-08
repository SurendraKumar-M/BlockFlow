import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, typography } from '@/theme';
import { ModalFrame } from './modal-frame';
import { PrimaryButton } from './primary-button';

const RULES: readonly string[] = [
  'Drag any block from the tray onto the 10×10 board (or tap a block, then tap a cell).',
  'Green highlights mean valid placement; red means blocked or out of bounds.',
  'Complete a full row or column to clear it.',
  'Cleared lines award bonus points.',
  'Plan ahead with the blocks you have left.',
  'The game ends when no remaining block fits.',
];

type HowToPlayModalProps = {
  readonly visible: boolean;
  readonly onClose: () => void;
};

/** Offline rules explanation; no network or remote content. */
export function HowToPlayModal({ visible, onClose }: HowToPlayModalProps) {
  return (
    <ModalFrame
      accessibilityLabel="How to play"
      onRequestClose={onClose}
      testID="how-to-play-modal"
      visible={visible}
    >
      <Text style={typography.title}>How to Play</Text>
      <ScrollView
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        style={styles.scroll}
      >
        {RULES.map((rule, index) => (
          <View key={rule} style={styles.row}>
            <View style={styles.number}>
              <Text style={typography.label}>{index + 1}</Text>
            </View>
            <Text style={[typography.body, styles.rule]}>{rule}</Text>
          </View>
        ))}
        <View style={styles.note}>
          <Text style={[typography.label, styles.noteText]}>
            Blocks cannot be rotated or flipped.
          </Text>
        </View>
      </ScrollView>
      <PrimaryButton onPress={onClose} testID="how-to-play-close-button" title="Got it" />
    </ModalFrame>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 0,
  },
  list: {
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  number: {
    width: 26,
    height: 26,
    borderRadius: radius.full,
    backgroundColor: colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rule: {
    flex: 1,
  },
  note: {
    marginTop: spacing.xs,
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.backgroundElevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  noteText: {
    color: colors.accent,
  },
});
