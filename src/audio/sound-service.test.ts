import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSoundService, type SoundCue, type SoundPlayerHandle } from './sound-service';

const SOURCES: Readonly<Record<SoundCue, string>> = {
  select: 'select.wav',
  place: 'place.wav',
  invalid: 'invalid.wav',
  clear: 'clear.wav',
  gameOver: 'game-over.wav',
  button: 'button.wav',
};

function createFakePlayerTracker() {
  const created: {
    source: string;
    plays: number;
    pauses: number;
    seeks: number[];
    removed: boolean;
  }[] = [];

  function createPlayer(source: string): SoundPlayerHandle {
    const record = { source, plays: 0, pauses: 0, seeks: [] as number[], removed: false };
    created.push(record);
    return {
      play() {
        record.plays += 1;
      },
      pause() {
        record.pauses += 1;
      },
      async seekTo(seconds: number) {
        record.seeks.push(seconds);
      },
      remove() {
        record.removed = true;
      },
    };
  }

  return { created, createPlayer };
}

test('creates at most one pooled player per cue and rewinds on repeat plays', async () => {
  const tracker = createFakePlayerTracker();
  let modeCalls = 0;
  const service = createSoundService({
    sources: SOURCES,
    createPlayer: tracker.createPlayer,
    configureAudioMode: async () => {
      modeCalls += 1;
    },
  });

  service.playCue('place');
  service.playCue('place');
  service.playCue('clear');

  await new Promise((resolve) => setTimeout(resolve, 0));

  assert.equal(modeCalls, 1);
  assert.equal(service.getPlayerCount(), 2);
  assert.equal(tracker.created.length, 2);
  assert.equal(tracker.created[0]?.source, 'place.wav');
  assert.equal(tracker.created[0]?.plays, 2);
  assert.deepEqual(tracker.created[0]?.seeks, [0]);
  assert.equal(tracker.created[1]?.source, 'clear.wav');
  assert.equal(tracker.created[1]?.plays, 1);
});

test('does not play or allocate players when disabled and pauses active players on mute', () => {
  const tracker = createFakePlayerTracker();
  const service = createSoundService({
    sources: SOURCES,
    createPlayer: tracker.createPlayer,
  });

  service.setEnabled(false);
  assert.equal(service.isEnabled(), false);
  service.playCue('select');
  assert.equal(service.getPlayerCount(), 0);

  service.setEnabled(true);
  service.playCue('select');
  assert.equal(service.getPlayerCount(), 1);

  service.setEnabled(false);
  assert.equal(tracker.created[0]?.pauses, 1);
});

test('releases all pooled players on dispose and ignores subsequent cues', () => {
  const tracker = createFakePlayerTracker();
  const activeStates: boolean[] = [];
  const service = createSoundService({
    sources: SOURCES,
    createPlayer: tracker.createPlayer,
    setAudioActive: async (active) => {
      activeStates.push(active);
    },
  });

  service.playCue('button');
  service.playCue('gameOver');
  service.setActive(false);
  service.setActive(true);
  assert.deepEqual(activeStates, [false, true]);

  service.dispose();
  assert.equal(service.getPlayerCount(), 0);
  assert.ok(tracker.created.every((entry) => entry.removed));

  service.playCue('place');
  assert.equal(service.getPlayerCount(), 0);
});

test('swallows native audio errors gracefully', async () => {
  const service = createSoundService({
    sources: SOURCES,
    createPlayer: () => {
      throw new Error('audio hardware unavailable');
    },
    configureAudioMode: async () => {
      throw new Error('audio mode rejected');
    },
    setAudioActive: async () => {
      throw new Error('focus rejected');
    },
  });

  assert.doesNotThrow(() => {
    service.playCue('place');
    service.setActive(false);
    service.dispose();
  });
});
