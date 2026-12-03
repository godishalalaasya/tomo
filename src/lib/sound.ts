let audioContext: AudioContext | null = null;

/**
 * A short, quiet two-note chime for the start of a break. It is opt-in, uses
 * no audio file, stores nothing, and never loops. Browsers may require a user
 * gesture first; confirming the session provides one.
 */
export function playBreakChime() {
  try {
    const Context =
      window.AudioContext ??
      (window as Window & { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Context) return;
    audioContext ??= new Context();
    if (audioContext.state === "suspended") {
      void audioContext.resume();
    }

    const now = audioContext.currentTime;
    const gain = audioContext.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.035, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.7);
    gain.connect(audioContext.destination);

    const first = audioContext.createOscillator();
    first.type = "sine";
    first.frequency.setValueAtTime(523.25, now);
    first.frequency.exponentialRampToValueAtTime(659.25, now + 0.16);
    first.connect(gain);
    first.start(now);
    first.stop(now + 0.34);

    const second = audioContext.createOscillator();
    second.type = "sine";
    second.frequency.setValueAtTime(783.99, now + 0.2);
    second.connect(gain);
    second.start(now + 0.2);
    second.stop(now + 0.7);
  } catch {
    // Sound is a comfort feature, never a requirement.
  }
}
