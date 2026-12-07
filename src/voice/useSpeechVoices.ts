import { useEffect, useState } from "react";
import { listSpeechVoices, type VoiceOption } from "./providers";

/**
 * Windows can report voices asynchronously after the speech engine boots. This
 * hook refreshes once on mount, on the voiceschanged event, and after a short
 * fallback delay. It performs no network work.
 */
export function useSpeechVoices(active: boolean) {
  const [voices, setVoices] = useState<VoiceOption[]>([]);

  useEffect(() => {
    if (!active) {
      setVoices([]);
      return;
    }

    let cancelled = false;
    const load = () => {
      if (!cancelled) setVoices(listSpeechVoices());
    };

    load();
    const synth = window.speechSynthesis;
    synth?.addEventListener?.("voiceschanged", load);
    const timer = window.setTimeout(load, 500);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      synth?.removeEventListener?.("voiceschanged", load);
    };
  }, [active]);

  return voices;
}
