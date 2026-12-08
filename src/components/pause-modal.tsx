import { StyleSheet, Text, View } from 'react-native';
import { spacing, typography } from '@/theme';
import { ModalFrame } from './modal-frame';
import { PrimaryButton } from './primary-button';
import { SettingsToggles } from './settings-toggles';

type PauseModalProps = {
  readonly visible: boolean;
  readonly soundEnabled: boolean;
  readonly hapticsEnabled: boolean;
  readonly onToggleSound: (next: boolean) => void;
  readonly onToggleHaptics: (next: boolean) => void;
  readonly onResume: () => void;
  readonly onNewGame: () => void;
  readonly onHome: () => void;
};

/** Presentation-only pause overlay. Pausing never changes engine state. */
export function PauseModal({
  visible,
  soundEnabled,
  hapticsEnabled,
  onToggleSound,
  onToggleHaptics,
  onResume,
  onNewGame,
  onHome,
}: PauseModalProps) {
  return (
    <ModalFrame
      accessibilityLabel="Game paused"
      onRequestClose={onResume}
      testID="game-pause-modal"
      visible={visible}
    >
      <View style={styles.content}>
        <Text style={typography.title}>Paused</Text>
        <Text style={typography.body}>Your board and score are safe. Take your time.</Text>
      </View>
      <SettingsToggles
        hapticsEnabled={hapticsEnabled}
        onToggleHaptics={onToggleHaptics}
        onToggleSound={onToggleSound}
        soundEnabled={soundEnabled}
        testIDPrefix="pause"
      />
      <View style={styles.actions}>
        <PrimaryButton onPress={onResume} testID="game-resume-button" title="Resume" />
        <PrimaryButton
          onPress={onNewGame}
          testID="game-new-game-button"
          title="New Game"
          variant="secondary"
        />
        <PrimaryButton onPress={onHome} testID="game-home-button" title="Home" variant="ghost" />
      </View>
    </ModalFrame>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.sm,
  },
  actions: {
    gap: spacing.sm,
  },
});
