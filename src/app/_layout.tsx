import { useEffect } from 'react';
import { AppState, StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { soundService } from '@/audio';
import { flushPersistence, initializeSession } from '@/game/state/game-store-instance';
import { colors } from '@/theme';

export default function RootLayout() {
  useEffect(() => {
    void initializeSession();

    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'background' || nextState === 'inactive') {
        soundService.setActive(false);
        void flushPersistence();
      } else if (nextState === 'active') {
        soundService.setActive(true);
      }
    });

    return () => {
      subscription.remove();
      soundService.dispose();
    };
  }, []);

  return (
    <GestureHandlerRootView style={styles.root}>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="game" options={{ animation: 'slide_from_right' }} />
      </Stack>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
