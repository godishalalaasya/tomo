let context: AudioContext | null = null;

/**
 * A short, quiet two-note chime generated locally. No audio asset is shipped
 * or stored. If the browser blocks audio, the cue silently does nothing.
 */
export function playBreakChime() {
  try {
    const AudioCtor = window.AudioContext;
    if (!AudioCtor) return;
    if (!context) context = new AudioCtor();
    if (context.state === "suspended") {
      void context.resume().catch(() => undefined);
    }
    if (context.state === "closed") {
      context = new AudioCtor();
    }

    const now = context.currentTime;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.035, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);
    gain.connect(context.destination);

    [523.25, 659.25].forEach((frequency, index) => {
      const oscillator = context!.createOscillator();
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(frequency, now + index * 0.16);
      oscillator.connect(gain);
      oscillator.start(now + index * 0.16);
      oscillator.stop(now + 0.75 + index * 0.16);
    });
  } catch {
    // A missing audio device or a blocked autoplay policy is not an error.
  }
}
