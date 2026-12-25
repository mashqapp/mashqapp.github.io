// Sound and touch: small signs that something happened. Nothing here changes a test.
// Sounds are made on the spot, so there are no files to download. Off until the student turns them on.
import { getSetting, setSetting } from './db';

export interface Feel {
  sound: boolean;
  /** Short buzz for right and wrong, in Practice only. */
  vibrate: boolean;
}
const DEFAULT_FEEL: Feel = { sound: false, vibrate: true };
let feel = DEFAULT_FEEL;

export async function loadFeel(): Promise<Feel> {
  const p = await getSetting<Partial<Feel> | null>('feel', null);
  return (feel = { sound: p?.sound === true, vibrate: p?.vibrate !== false });
}
export async function saveFeel(next: Feel) {
  feel = next;
  await setSetting('feel', next);
}
export const canVibrate = () => typeof navigator.vibrate === 'function' && matchMedia('(pointer: coarse)').matches;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

type Note = [hz: number, at: number, length: number];
const SOUNDS = {
  tap: [[520, 0, 0.05]],
  right: [[659, 0, 0.1], [988, 0.09, 0.18]],
  wrong: [[233, 0, 0.13], [196, 0.11, 0.2]],
  submit: [[392, 0, 0.1], [523, 0.1, 0.18]],
  finish: [[523, 0, 0.12], [659, 0.11, 0.12], [784, 0.22, 0.12], [1047, 0.33, 0.35]],
} satisfies Record<string, Note[]>;

let audio: AudioContext | undefined;
export function play(name: keyof typeof SOUNDS, delay = 0) {
  if (!feel.sound) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') audio.resume().catch(() => {});
    for (const [hz, at, length] of SOUNDS[name]) {
      const from = audio.currentTime + delay + at;
      const tone = audio.createOscillator();
      const level = audio.createGain();
      tone.type = 'triangle';
      tone.frequency.value = hz;
      level.gain.setValueAtTime(0, from);
      level.gain.linearRampToValueAtTime(0.12, from + 0.008);
      level.gain.exponentialRampToValueAtTime(0.0001, from + length);
      tone.connect(level).connect(audio.destination);
      tone.start(from);
      tone.stop(from + length);
    }
  } catch {
    /* no audio on this device */
  }
}

/** An answer was given. `right` is null when it must not be told (Test mode, or no usable key). */
export function answered(right: boolean | null, practice: boolean) {
  play(right === null ? 'tap' : right ? 'right' : 'wrong');
  if (practice && right !== null && feel.vibrate && canVibrate() && !calm()) navigator.vibrate(right ? 15 : [30, 50, 30]);
}

/* ---- the moment after a test ---- */

let fresh: string | null = null;
/** The attempt handed in a moment ago, so its result can be celebrated once: not on a reload, and not from the history. */
export const handedIn = (id: string) => void (fresh = id);
export function justHandedIn(id: string): boolean {
  const yes = fresh === id;
  fresh = null;
  return yes;
}

const HIGH = 80;
const ENOUGH = 5; // questions: 2 out of 2 is not a high score
/** What a result deserves. `before`: the percentages of earlier attempts at the same quiz. */
export function celebration(pct: number, graded: number, before: number[]): { kind: 'best'; was: number } | { kind: 'high' } | null {
  if (graded < ENOUGH) return null;
  const was = Math.max(...before);
  if (before.length && pct > was) return { kind: 'best', was };
  return pct >= HIGH ? { kind: 'high' } : null;
}
