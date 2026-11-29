import { useCallback, useEffect, useRef, useState } from "react";
export type SpeechState =
  "idle" | "requesting" | "listening" | "stopping" | "review" | "error";
interface Result {
  isFinal: boolean;
  [index: number]: { transcript: string };
}
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((e: { results: ArrayLike<Result> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type SpeechWindow = Window & {
  SpeechRecognition?: new () => Recognition;
  webkitSpeechRecognition?: new () => Recognition;
};
function constructor() {
  const w = window as SpeechWindow;
  return w.SpeechRecognition || w.webkitSpeechRecognition;
}
export function useBrowserSpeech() {
  const [state, setState] = useState<SpeechState>("idle"),
    [transcript, setTranscript] = useState(""),
    [error, setError] = useState(""),
    [seconds, setSeconds] = useState(0);
  const ref = useRef<Recognition | null>(null),
    text = useRef(""),
    timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined),
    clock = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const clear = useCallback(() => {
    clearTimeout(timer.current);
    clearInterval(clock.current);
  }, []);
  const detach = useCallback(() => {
    clear();
    const r = ref.current;
    ref.current = null;
    if (r) {
      r.onstart = null;
      r.onresult = null;
      r.onerror = null;
      r.onend = null;
      try {
        r.abort();
      } catch {
        /* Already ended. */
      }
    }
  }, [clear]);
  const cancel = useCallback(() => {
    detach();
    setState("idle");
    setTranscript("");
    text.current = "";
    setError("");
    setSeconds(0);
  }, [detach]);
  const stop = useCallback(() => {
    const r = ref.current;
    if (!r) return;
    clear();
    setState("stopping");
    try {
      r.stop();
      timer.current = setTimeout(() => {
        if (ref.current !== r) return;
        detach();
        setState(text.current.trim() ? "review" : "error");
        if (!text.current.trim()) setError("empty");
      }, 6000);
    } catch {
      detach();
      setState("error");
      setError("generic");
    }
  }, [clear, detach]);
  const start = useCallback(
    (lang: string) => {
      detach();
      text.current = "";
      setTranscript("");
      setError("");
      setSeconds(0);
      const C = constructor();
      if (!C) {
        setError("unsupported");
        setState("error");
        return;
      }
      if (!window.isSecureContext) {
        setError("secure");
        setState("error");
        return;
      }
      const r = new C();
      ref.current = r;
      r.lang = lang;
      r.continuous = true;
      r.interimResults = true;
      r.maxAlternatives = 1;
      setState("requesting");
      timer.current = setTimeout(() => {
        if (ref.current === r) {
          detach();
          setError("generic");
          setState("error");
        }
      }, 20000);
      r.onstart = () => {
        if (ref.current !== r) return;
        clear();
        setState("listening");
        let elapsed = 0;
        clock.current = setInterval(() => {
          elapsed++;
          setSeconds(elapsed);
          if (elapsed >= 60) stop();
        }, 1000);
      };
      r.onresult = (e) => {
        if (ref.current !== r) return;
        let all = "";
        for (let i = 0; i < e.results.length; i++)
          all += e.results[i][0].transcript + " ";
        text.current = all.trim();
        setTranscript(text.current);
      };
      r.onerror = (e) => {
        if (ref.current !== r) return;
        const code =
          (
            {
              "not-allowed": "denied",
              "service-not-allowed": "denied",
              "audio-capture": "device",
              network: "network",
              "no-speech": "empty",
              "language-not-supported": "generic",
            } as Record<string, string>
          )[e.error] || "generic";
        detach();
        setError(code);
        setState("error");
      };
      r.onend = () => {
        if (ref.current !== r) return;
        clear();
        ref.current = null;
        r.onresult = null;
        r.onerror = null;
        r.onstart = null;
        r.onend = null;
        setState(text.current.trim() ? "review" : "error");
        if (!text.current.trim()) setError("empty");
      };
      try {
        r.start();
      } catch {
        detach();
        setError("generic");
        setState("error");
      }
    },
    [detach, clear, stop],
  );
  useEffect(() => {
    const hide = () => {
      if (document.hidden && ref.current) cancel();
    };
    document.addEventListener("visibilitychange", hide);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      detach();
    };
  }, [cancel, detach]);
  return {
    state,
    transcript,
    setTranscript,
    error,
    seconds,
    start,
    stop,
    cancel,
    supported: !!constructor(),
  };
}
