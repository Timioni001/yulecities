// Holiday confetti for the big moments: wrapping and unwrapping.
import confetti from 'canvas-confetti';

const COLORS = ['#c4161c', '#f5c451', '#ffffff', '#1f9d55', '#e53a3f'];

export function celebrate(): void {
  const base = { colors: COLORS, disableForReducedMotion: true, zIndex: 90, ticks: 220 };
  void confetti({ ...base, particleCount: 90, spread: 75, startVelocity: 42, origin: { y: 0.65 } });
  setTimeout(() => {
    void confetti({ ...base, particleCount: 50, angle: 60, spread: 60, origin: { x: 0, y: 0.75 } });
    void confetti({ ...base, particleCount: 50, angle: 120, spread: 60, origin: { x: 1, y: 0.75 } });
  }, 220);
}
