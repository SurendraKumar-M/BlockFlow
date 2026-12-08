import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, typography } from '@/theme';
import { ModalFrame } from './modal-frame';
import { PrimaryButton } from './primary-button';

type GameOverModalProps = {
  readonly visible: boolean;
  readonly score: number;
  readonly onPlayAgain: () => void;
  readonly onHome: () => void;
};

/** Terminal state overlay. It offers only restart or return home. */
export function GameOverModal({ visible, score, onPlayAgain, onHome }: GameOverModalProps) {
  return (
    <ModalFrame
      accessibilityLabel="Game over"
      onRequestClose={onHome}
      testID="game-over-modal"
      visible={visible}
    >
      <View style={styles.content}>
        <Text style={typography.title}>Game Over</Text>
        <Text style={typography.body}>No remaining block fits on the board.</Text>
        <View style={styles.scoreBlock}>
          <Text style={typography.caption}>FINAL SCORE</Text>
          <Text style={typography.score} testID="game-over-score">
            {score}
          </Text>
        </View>
      </View>
      <View style={styles.actions}>
        <PrimaryButton onPress={onPlayAgain} testID="game-over-restart-button" title="Play Again" />
        <PrimaryButton
          onPress={onHome}
          testID="game-over-home-button"
          title="Home"
          variant="secondary"
        />
      </View>
    </ModalFrame>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.sm,
  },
  scoreBlock: {
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.backgroundElevated,
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
    marginTop: spacing.sm,
  },
  actions: {
    gap: spacing.sm,
  },
});
