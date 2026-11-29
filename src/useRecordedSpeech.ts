import { useCallback, useEffect, useRef, useState } from "react";
import type { SpeechState } from "./useBrowserSpeech";
const supported = () =>
  !!navigator.mediaDevices?.getUserMedia &&
  typeof MediaRecorder !== "undefined";
export function useRecordedSpeech() {
  const [state, setState] = useState<SpeechState>("idle"),
    [transcript, setTranscript] = useState(""),
    [error, setError] = useState(""),
    [seconds, setSeconds] = useState(0);
  const generation = useRef(0),
    recorder = useRef<MediaRecorder | null>(null),
    stream = useRef<MediaStream | null>(null),
    request = useRef<AbortController | null>(null),
    timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined),
    clock = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const detach = useCallback(() => {
    generation.current++;
    clearTimeout(timer.current);
    clearInterval(clock.current);
    request.current?.abort();
    request.current = null;
    const r = recorder.current;
    recorder.current = null;
    if (r) {
      r.ondataavailable = null;
      r.onstop = null;
      r.onerror = null;
      if (r.state !== "inactive")
        try {
          r.stop();
        } catch {}
    }
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  }, []);
  const cancel = useCallback(() => {
    detach();
    setState("idle");
    setTranscript("");
    setError("");
    setSeconds(0);
  }, [detach]);
  const stop = useCallback(() => {
    const r = recorder.current;
    if (!r || r.state === "inactive") return;
    clearInterval(clock.current);
    setState("stopping");
    r.stop();
  }, []);
  const start = useCallback(
    async (language: string) => {
      detach();
      setError("");
      setTranscript("");
      setSeconds(0);
      if (!window.isSecureContext) {
        setError("secure");
        setState("error");
        return;
      }
      if (!supported()) {
        setError("unsupported");
        setState("error");
        return;
      }
      const token = generation.current;
      setState("requesting");
      const fail = (code: string) => {
        if (token !== generation.current) return;
        detach();
        setError(code);
        setState("error");
      };
      timer.current = setTimeout(() => fail("generic"), 20000);
      try {
        const media = await navigator.mediaDevices.getUserMedia({
          audio: {
            channelCount: 1,
            echoCancellation: true,
            noiseSuppression: true,
          },
        });
        if (token !== generation.current) {
          media.getTracks().forEach((t) => t.stop());
          return;
        }
        stream.current = media;
        clearTimeout(timer.current);
        const mime = [
          "audio/webm;codecs=opus",
          "audio/mp4",
          "audio/ogg;codecs=opus",
          "audio/webm",
        ].find((t) => MediaRecorder.isTypeSupported(t));
        const r = new MediaRecorder(
          media,
          mime ? { mimeType: mime, audioBitsPerSecond: 64000 } : undefined,
        );
        recorder.current = r;
        const chunks: Blob[] = [];
        let size = 0;
        r.ondataavailable = (e) => {
          if (token !== generation.current) return;
          if (e.data.size) {
            size += e.data.size;
            if (size > 8 * 1024 * 1024) {
              fail("audioTooLarge");
              return;
            }
            chunks.push(e.data);
          }
        };
        r.onerror = () => fail("device");
        r.onstop = async () => {
          if (token !== generation.current) return;
          clearInterval(clock.current);
          media.getTracks().forEach((t) => t.stop());
          stream.current = null;
          recorder.current = null;
          setState("stopping");
          if (!size) {
            fail("empty");
            return;
          }
          const controller = new AbortController();
          request.current = controller;
          timer.current = setTimeout(() => controller.abort(), 75000);
          try {
            const response = await fetch(
              `/api/transcriptions?language=${language === "th-TH" ? "th" : "en"}`,
              {
                method: "POST",
                credentials: "same-origin",
                headers: {
                  "Content-Type": r.mimeType || mime || "audio/webm",
                  "X-Rechat-Request": "1",
                },
                body: new Blob(chunks, {
                  type: r.mimeType || mime || "audio/webm",
                }),
                signal: controller.signal,
              },
            );
            const result = await response.json();
            if (token !== generation.current) return;
            if (!response.ok) {
              const code = result?.error?.code;
              fail(
                code === "NO_SPEECH" || code === "EMPTY_AUDIO"
                  ? "empty"
                  : code === "TRANSCRIPTION_DAILY_LIMIT" ||
                      response.status === 429
                    ? "voiceLimit"
                    : code === "AUDIO_TOO_LONG" || code === "AUDIO_TOO_LARGE"
                      ? "audioTooLarge"
                      : "transcriptionUnavailable",
              );
              return;
            }
            if (typeof result.text !== "string" || !result.text.trim()) {
              fail("empty");
              return;
            }
            clearTimeout(timer.current);
            request.current = null;
            setTranscript(result.text);
            setState("review");
          } catch {
            fail("network");
          }
        };
        r.start(250);
        setState("listening");
        let elapsed = 0;
        clock.current = setInterval(() => {
          elapsed++;
          setSeconds(elapsed);
          if (elapsed >= 60) stop();
        }, 1000);
      } catch (e) {
        fail(
          e instanceof DOMException &&
            ["NotAllowedError", "SecurityError"].includes(e.name)
            ? "denied"
            : e instanceof DOMException && e.name === "NotFoundError"
              ? "device"
              : "generic",
        );
      }
    },
    [detach, stop],
  );
  useEffect(() => {
    const hide = () => {
      if (document.hidden) cancel();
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
    supported: supported(),
  };
}
