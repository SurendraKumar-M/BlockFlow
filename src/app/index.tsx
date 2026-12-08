import { useCallback, useState } from 'react';
import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { selectStatus } from '@/game/state/game-store';
import {
  dismissRecoveryNotice,
  notifyButtonPress,
  setHapticsEnabled,
  setSoundEnabled,
  startNewGame,
} from '@/game/state/game-store-instance';
import { useGameStore } from '@/hooks/use-game-store';
import { usePersistence } from '@/hooks/use-persistence';
import { BlockTile } from '@/components/block-tile';
import { HowToPlayModal } from '@/components/how-to-play-modal';
import { PrimaryButton } from '@/components/primary-button';
import { SettingsToggles } from '@/components/settings-toggles';
import type { BlockColor } from '@/game/engine';
import { colors, radius, spacing, typography } from '@/theme';

const LOGO_TILES: readonly BlockColor[] = ['coral', 'lime', 'sky', 'violet'];

/** Small four-cell mark using the tactile BlockTile look. */
function BlockMark() {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={styles.mark}
    >
      {LOGO_TILES.map((color) => (
        <BlockTile key={color} color={color} size={28} />
      ))}
    </View>
  );
}

export default function HomeScreen() {
  const router = useRouter();
  const gameStatus = useGameStore(selectStatus);
  const { hydrationStatus, hasSavedSession, stats, settings, recoveryNotice, persistenceError } =
    usePersistence();

  const [howToPlayVisible, setHowToPlayVisible] = useState(false);
  const [startingGame, setStartingGame] = useState(false);

  const isHydrating = hydrationStatus === 'idle' || hydrationStatus === 'hydrating';
  const canContinue = !isHydrating && hasSavedSession && gameStatus === 'playing';
  const controlsDisabled = isHydrating || startingGame;

  const handleContinueGame = useCallback(() => {
    if (controlsDisabled || !canContinue) {
      return;
    }
    notifyButtonPress();
    router.push('/game');
  }, [canContinue, controlsDisabled, router]);

  const handleNewGame = useCallback(async () => {
    if (controlsDisabled) {
      return;
    }
    notifyButtonPress();
    setStartingGame(true);
    try {
      await startNewGame();
      router.push('/game');
    } finally {
      setStartingGame(false);
    }
  }, [controlsDisabled, router]);

  const handleOpenHowToPlay = useCallback(() => {
    notifyButtonPress();
    setHowToPlayVisible(true);
  }, []);

  const handleCloseHowToPlay = useCallback(() => {
    notifyButtonPress();
    setHowToPlayVisible(false);
  }, []);

  return (
    <SafeAreaView style={styles.screen} testID="home-screen">
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <BlockMark />
          <Text style={typography.caption}>OFFLINE BLOCK PUZZLE</Text>
          <Text style={[typography.display, styles.title]}>BlockFlow</Text>
          <Text style={[typography.body, styles.description]}>
            Fit three blocks onto the 10×10 board. Clear full rows and columns, and keep the board
            alive for as long as you can.
          </Text>
        </View>

        <View
          accessibilityLabel={`Best score ${stats.bestScore}, games played ${stats.totalGames}`}
          style={styles.statsCard}
        >
          <View style={styles.statColumn}>
            <Text style={typography.caption}>BEST SCORE</Text>
            <Text style={typography.heading} testID="home-best-score">
              {stats.bestScore}
            </Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statColumn}>
            <Text style={typography.caption}>GAMES PLAYED</Text>
            <Text style={typography.heading} testID="home-total-games">
              {stats.totalGames}
            </Text>
          </View>
        </View>

        <SettingsToggles
          disabled={isHydrating}
          hapticsEnabled={settings.hapticsEnabled}
          onToggleHaptics={(next) => {
            void setHapticsEnabled(next);
          }}
          onToggleSound={(next) => {
            void setSoundEnabled(next);
          }}
          soundEnabled={settings.soundEnabled}
          testIDPrefix="home"
        />

        {isHydrating ? (
          <Text style={[typography.small, styles.statusNote]} testID="home-loading-status">
            Checking saved game…
          </Text>
        ) : null}

        {recoveryNotice ? (
          <View style={styles.noticeCard} testID="home-recovery-notice">
            <Text style={[typography.small, styles.noticeText]}>{recoveryNotice}</Text>
            <PrimaryButton
              onPress={dismissRecoveryNotice}
              style={styles.dismissButton}
              testID="home-dismiss-recovery-button"
              title="Dismiss"
              variant="ghost"
            />
          </View>
        ) : null}

        {persistenceError ? (
          <View style={styles.noticeCard} testID="home-persistence-error">
            <Text style={[typography.small, styles.noticeText]}>{persistenceError}</Text>
          </View>
        ) : null}

        <View style={styles.actions}>
          {canContinue ? (
            <PrimaryButton
              disabled={controlsDisabled}
              onPress={handleContinueGame}
              testID="home-continue-button"
              title="Continue Game"
            />
          ) : null}
          <PrimaryButton
            disabled={controlsDisabled}
            onPress={() => {
              void handleNewGame();
            }}
            testID="home-new-game-button"
            title="New Game"
            variant={canContinue ? 'secondary' : 'primary'}
          />
          <PrimaryButton
            onPress={handleOpenHowToPlay}
            testID="home-how-to-play-button"
            title="How to Play"
            variant={canContinue ? 'ghost' : 'secondary'}
          />
        </View>
      </ScrollView>

      <Text style={[typography.small, styles.footnote]}>No timer. No network. Just blocks.</Text>

      <HowToPlayModal onClose={handleCloseHowToPlay} visible={howToPlayVisible} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
    paddingHorizontal: spacing.lg,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  hero: {
    alignItems: 'center',
    gap: spacing.xs,
    maxWidth: 420,
    alignSelf: 'center',
  },
  title: {
    marginTop: spacing.xs,
  },
  description: {
    textAlign: 'center',
    marginTop: spacing.xs,
  },
  mark: {
    width: 76,
    height: 76,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    justifyContent: 'center',
    marginBottom: spacing.xs,
    padding: 6,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  statsCard: {
    width: '100%',
    maxWidth: 360,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  statColumn: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.xs,
  },
  statDivider: {
    width: 1,
    height: 32,
    backgroundColor: colors.border,
  },
  statusNote: {
    textAlign: 'center',
    color: colors.textMuted,
  },
  noticeCard: {
    width: '100%',
    maxWidth: 360,
    alignSelf: 'center',
    backgroundColor: colors.surfaceRaised,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.accent,
    padding: spacing.sm,
    gap: spacing.xs,
  },
  noticeText: {
    color: colors.textPrimary,
    textAlign: 'center',
  },
  dismissButton: {
    minHeight: 44,
  },
  actions: {
    width: '100%',
    maxWidth: 360,
    alignSelf: 'center',
    gap: spacing.sm,
  },
  footnote: {
    color: colors.textMuted,
    textAlign: 'center',
    paddingBottom: spacing.sm,
  },
});
