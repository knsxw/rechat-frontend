import { useEffect, useState } from "react";
import { useBrowserSpeech } from "./useBrowserSpeech";
import { useRecordedSpeech } from "./useRecordedSpeech";
export function useSpeech() {
  const browser = useBrowserSpeech(),
    recorded = useRecordedSpeech();
  const [available, setAvailable] = useState<"browser" | "openai">("browser");
  const [active, setActive] = useState<"browser" | "openai" | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/transcriptions/config", { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((config) => {
        if (!controller.signal.aborted)
          setAvailable(config?.enabled ? "openai" : "browser");
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);
  const provider = active || available;
  const engine = provider === "openai" ? recorded : browser;
  return {
    ...engine,
    provider,
    start: (lang: string) => {
      setActive(available);
      void (available === "openai" ? recorded : browser).start(lang);
    },
    cancel: () => {
      browser.cancel();
      recorded.cancel();
      setActive(null);
    },
  };
}
