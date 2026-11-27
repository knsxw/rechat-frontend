import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowUp,
  ArrowUpRight,
  ArrowLeft,
  Mic,
  Plus,
  Check,
  X,
  Volume2,
  BookOpen,
  MessageCircle,
  ThumbsUp,
  ThumbsDown,
  ShieldCheck,
  StopCircle,
  RotateCcw,
  Car,
  Users,
  Globe2,
  Menu,
} from "lucide-react";
import { copy, services, mockAnswer, type Lang, type Topic } from "./data";
import { useSpeech } from "./useSpeech";
type Message = {
  id: number;
  role: "user" | "assistant";
  text: string;
  topic?: Topic;
  feedback?: boolean;
};
function Modal({
  children,
  close,
  label,
}: {
  children: ReactNode;
  close: () => void;
  label: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement;
    ref.current?.showModal();
    return () => {
      ref.current?.close();
      before?.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          const r = e.currentTarget.getBoundingClientRect();
          if (
            e.clientX < r.left ||
            e.clientX > r.right ||
            e.clientY < r.top ||
            e.clientY > r.bottom
          )
            close();
        }
      }}
      aria-label={label}
    >
      <button
        className="icon-button modal-close"
        onClick={close}
        aria-label="Close"
      >
        <X size={22} />
      </button>
      {children}
    </dialog>
  );
}
export default function App() {
  const [lang, setLang] = useState<Lang>("en"),
    [large, setLarge] = useState(false),
    [messages, setMessages] = useState<Message[]>([]),
    [draft, setDraft] = useState(""),
    [busy, setBusy] = useState(false),
    [voice, setVoice] = useState(false),
    [spoken, setSpoken] = useState("en-US"),
    [source, setSource] = useState<Topic | null>(null),
    [menu, setMenu] = useState(false),
    [sendError, setSendError] = useState("");
  const c = copy[lang],
    speech = useSpeech(),
    input = useRef<HTMLTextAreaElement>(null),
    end = useRef<HTMLDivElement>(null),
    pending = useRef<ReturnType<typeof setTimeout> | undefined>(undefined),
    serial = useRef(0),
    busyRef = useRef(false);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  useEffect(() => {
    const conversation = end.current?.parentElement;
    conversation?.scrollTo({
      top: conversation.scrollHeight,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }, [messages, busy]);
  useEffect(() => () => clearTimeout(pending.current), []);
  const closeVoice = () => {
    speech.cancel();
    setVoice(false);
  };
  function newChat() {
    clearTimeout(pending.current);
    busyRef.current = false;
    setBusy(false);
    setMessages([]);
    setDraft("");
    setMenu(false);
    setSendError("");
    closeVoice();
    input.current?.focus();
  }
  function send(value = draft) {
    const q = value.trim();
    if (!q || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setSendError("");
    setDraft("");
    setMenu(false);
    const previous = [...messages].reverse().find((m) => m.topic)?.topic;
    setMessages((m) => [...m, { id: ++serial.current, role: "user", text: q }]);
    pending.current = setTimeout(() => {
      try {
        const answer = mockAnswer(q, lang, previous);
        setMessages((m) => [
          ...m,
          { id: ++serial.current, role: "assistant", ...answer },
        ]);
      } catch {
        setSendError(copy[lang].error);
        setDraft(q);
      } finally {
        busyRef.current = false;
        setBusy(false);
        input.current?.focus();
      }
    }, 700);
  }
  const question = (t: Topic) =>
    lang === "en"
      ? `What is ${services[t].name}?`
      : `${services[t].name} คืออะไร?`;
  const active = ["requesting", "listening", "stopping"].includes(speech.state);
  const voiceError = c[speech.error as keyof typeof c] || c.generic;
  return (
    <div
      className={`app ${large ? "large-text" : ""} ${messages.length ? "has-chat" : ""}`}
    >
      <header className="topbar">
        <button className="brand" onClick={newChat} aria-label="REChat home">
          <span className="brand-mark">RE</span>
          <span>
            RE<span className="brand-light">Chat</span>
          </span>
        </button>
        <span className="header-note">{c.introLabel}</span>
        <div className="header-tools">
          <span className="demo-badge">
            <span />
            {c.demo}
          </span>
          <button
            className="quiet-button"
            onClick={() => setLang(lang === "en" ? "th" : "en")}
            aria-label="Change language"
          >
            <Globe2 size={17} />
            {lang === "en" ? "ไทย" : "English"}
          </button>
          <button
            className="quiet-button text-size"
            onClick={() => setLarge((v) => !v)}
            aria-pressed={large}
            aria-label={c.textSize}
          >
            Aa<span>{c.textSize}</span>
          </button>
          {messages.length > 0 && (
            <button
              className="icon-button mobile-menu"
              onClick={() => setMenu((v) => !v)}
              aria-expanded={menu}
              aria-label="Menu"
            >
              <Menu />
            </button>
          )}
        </div>
      </header>
      <div className="workspace">
        {messages.length > 0 && (
          <aside className={menu ? "sidebar open" : "sidebar"}>
            <button className="primary new-chat" onClick={newChat}>
              <Plus size={20} />
              {c.newChat}
            </button>
            <p className="eyebrow">{c.explore}</p>
            {(["rely", "reconnect"] as Topic[]).map((t) => (
              <button
                className="nav-service"
                key={t}
                disabled={busy}
                onClick={() => send(question(t))}
              >
                {t === "rely" ? <Car size={19} /> : <Users size={19} />}
                <span>{services[t].name}</span>
                <ArrowUpRight size={16} />
              </button>
            ))}
            <div className="sidebar-note">
              <ShieldCheck size={25} />
              <strong>{c.about}</strong>
              <p>{c.aboutBody}</p>
            </div>
            <span className="sidebar-bottom">
              RE ECOSYSTEM <span>✦</span>
            </span>
          </aside>
        )}
        <main
          id="main-content"
          className={messages.length ? "chat-page" : "welcome-page"}
        >
          {!messages.length ? (
            <>
              <section className="hero">
                <div className="hero-badge">
                  <span />
                  {c.tag}
                </div>
                <h1>
                  {c.title}
                  <br />
                  <span>{c.title2}</span>
                </h1>
                <p>{c.intro}</p>
              </section>
              <div className="service-grid">
                {(["rely", "reconnect"] as Topic[]).map((t) => (
                  <button
                    className={`service-card ${t}`}
                    key={t}
                    onClick={() => send(question(t))}
                  >
                    <div className="service-top">
                      {t === "rely" ? (
                        <img src="/rely-logo.png" alt="RELY" />
                      ) : (
                        <span className="reconnect-word">
                          ReConnect<span>Creative Social Activities</span>
                        </span>
                      )}
                      <span className="service-arrow">
                        <ArrowUpRight size={21} />
                      </span>
                    </div>
                    <div>
                      <h2>{services[t][lang]}</h2>
                      <p>{services[t].description[lang]}</p>
                    </div>
                    <div className="card-bottom">
                      {lang === "en" ? "Explore service" : "ดูข้อมูลบริการ"}
                      <ArrowUpRight size={16} />
                    </div>
                  </button>
                ))}
              </div>
              <div className="suggestions">
                <span>
                  {lang === "en"
                    ? "Not sure where to start?"
                    : "เริ่มต้นด้วยคำถามเหล่านี้"}
                </span>
                <button onClick={() => send(question("rely"))}>
                  {question("rely")}
                  <Plus size={14} />
                </button>
                <button onClick={() => send(question("reconnect"))}>
                  {question("reconnect")}
                  <Plus size={14} />
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="chat-heading">
                <div>
                  <span className="eyebrow">RECHAT</span>
                  <h1>{c.assistant}</h1>
                  <p>{c.simple}</p>
                </div>
                <span className="status-dot">
                  <span />
                  {lang === "en" ? "Ready to help" : "พร้อมช่วยเหลือ"}
                </span>
              </div>
              <div
                className="messages"
                tabIndex={0}
                role="log"
                aria-live="polite"
                aria-label={c.assistant}
              >
                {messages.map((m) => (
                  <div className={`message ${m.role}`} key={m.id}>
                    {m.role === "assistant" && (
                      <span className="assistant-avatar">
                        <MessageCircle size={20} />
                      </span>
                    )}
                    <div className="message-content">
                      {m.role === "assistant" && (
                        <div className="answer-label">
                          REChat
                          <span>
                            {lang === "en" ? "Sample answer" : "คำตอบตัวอย่าง"}
                          </span>
                        </div>
                      )}
                      <p>{m.text}</p>
                      {m.topic && (
                        <button
                          className={`source-button ${m.topic}`}
                          onClick={() => setSource(m.topic!)}
                        >
                          <BookOpen size={17} />
                          {services[m.topic].name} · {c.source}
                          <ArrowUpRight size={16} />
                        </button>
                      )}
                      {m.role === "assistant" && (
                        <div className="feedback">
                          {m.feedback === undefined ? (
                            <>
                              <span>{c.helpful}</span>
                              <button
                                aria-label={c.yes}
                                onClick={() =>
                                  setMessages((v) =>
                                    v.map((x) =>
                                      x.id === m.id
                                        ? { ...x, feedback: true }
                                        : x,
                                    ),
                                  )
                                }
                              >
                                <ThumbsUp size={15} />
                              </button>
                              <button
                                aria-label={c.no}
                                onClick={() =>
                                  setMessages((v) =>
                                    v.map((x) =>
                                      x.id === m.id
                                        ? { ...x, feedback: false }
                                        : x,
                                    ),
                                  )
                                }
                              >
                                <ThumbsDown size={15} />
                              </button>
                            </>
                          ) : (
                            <span>
                              <Check size={14} />
                              {c.thanks}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
                {busy && (
                  <div className="thinking">
                    <span />
                    <span />
                    <span />
                    <p>{c.thinking}</p>
                  </div>
                )}
                <div ref={end} />
              </div>
            </>
          )}
          <div className="composer-wrap">
            {sendError && (
              <p className="error" role="alert">
                {sendError}
              </p>
            )}
            <form
              className="composer"
              onSubmit={(e) => {
                e.preventDefault();
                send();
              }}
            >
              <label className="sr-only" htmlFor="question">
                {c.ask}
              </label>
              <textarea
                id="question"
                ref={input}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={c.ask}
                maxLength={2000}
                rows={1}
                onKeyDown={(e) => {
                  if (
                    e.key === "Enter" &&
                    !e.shiftKey &&
                    !e.nativeEvent.isComposing
                  ) {
                    e.preventDefault();
                    send();
                  }
                }}
              />
              <button
                type="button"
                className="mic-button"
                title={c.voice}
                aria-label={c.voice}
                disabled={busy}
                onClick={() => {
                  speech.cancel();
                  setSpoken(lang === "th" ? "th-TH" : "en-US");
                  setVoice(true);
                }}
              >
                <Mic size={22} />
              </button>
              <button
                className="send-button"
                disabled={!draft.trim() || busy}
                aria-label={c.send}
              >
                <ArrowUp size={23} />
              </button>
            </form>
            <div className="composer-footer">
              <span>
                <ShieldCheck size={13} />
                {c.note}
              </span>
              <span className="character-count">{draft.length}/2000</span>
            </div>
          </div>
          {!messages.length && (
            <footer className="page-footer">
              <span>RE ECOSYSTEM</span>
              <span>
                {lang === "en"
                  ? "Thoughtfully designed for every generation."
                  : "ออกแบบด้วยความใส่ใจสำหรับทุกวัย"}
              </span>
            </footer>
          )}
        </main>
      </div>
      {source && (
        <Modal close={() => setSource(null)} label={c.sourceTitle}>
          <span className="modal-symbol">
            <BookOpen />
          </span>
          <span className="eyebrow">
            {lang === "en" ? "TRANSPARENCY" : "แหล่งข้อมูล"}
          </span>
          <h2>{c.sourceTitle}</h2>
          <h3>{services[source].name}</h3>
          <blockquote>{services[source].answer[lang]}</blockquote>
          <p className="muted">{c.mockSource}</p>
          <button className="primary full" onClick={() => setSource(null)}>
            <ArrowLeft size={18} />
            {lang === "en" ? "Back to conversation" : "กลับสู่การสนทนา"}
          </button>
        </Modal>
      )}
      {voice && (
        <Modal close={closeVoice} label={c.voiceTitle}>
          <span
            className={`modal-symbol ${speech.state === "listening" ? "recording" : ""}`}
          >
            <Mic size={27} />
          </span>
          <span className="eyebrow">
            {lang === "en" ? "VOICE INPUT" : "ถามด้วยเสียง"}
          </span>
          <h2>
            {speech.state === "review"
              ? c.review
              : speech.state === "listening"
                ? c.listening
                : c.voiceTitle}
          </h2>
          <p className="muted">
            {speech.state === "review" ? c.reviewNote : c.voiceIntro}
          </p>
          {!active && speech.state !== "review" && (
            <label className="select-label">
              {c.voiceLang}
              <select
                value={spoken}
                onChange={(e) => setSpoken(e.target.value)}
              >
                <option value="en-US">English</option>
                <option value="th-TH">ไทย</option>
              </select>
            </label>
          )}
          {active && (
            <div className="recording-panel" role="status">
              <div
                className={
                  speech.state === "listening" ? "wave active" : "wave"
                }
              >
                {[14, 26, 38, 22, 44, 30, 18, 34, 24].map((h, i) => (
                  <span
                    key={i}
                    style={{ height: h, animationDelay: `${i * 0.12}s` }}
                  />
                ))}
              </div>
              <strong>
                {speech.state === "requesting"
                  ? c.requesting
                  : speech.state === "stopping"
                    ? c.stopping
                    : `${c.listening} ${Math.floor(speech.seconds / 60)}:${String(speech.seconds % 60).padStart(2, "0")}`}
              </strong>
              {speech.transcript && <p>{speech.transcript}</p>}
            </div>
          )}
          {speech.state === "review" && (
            <>
              <label className="sr-only" htmlFor="transcript">
                {c.review}
              </label>
              <textarea
                className="transcript"
                id="transcript"
                value={speech.transcript}
                onChange={(e) => speech.setTranscript(e.target.value)}
                rows={4}
                maxLength={2000}
              />
            </>
          )}
          {(speech.state === "error" || !speech.supported) && (
            <p className="error" role="alert">
              {!speech.supported ? c.unsupported : voiceError}
            </p>
          )}
          {speech.state === "review" ? (
            <>
              <button
                className="primary full"
                disabled={!speech.transcript.trim()}
                onClick={() => {
                  setDraft((d) =>
                    (
                      (d.trim() ? d.trim() + " " : "") +
                      speech.transcript.trim()
                    ).slice(0, 2000),
                  );
                  closeVoice();
                  setTimeout(() => input.current?.focus(), 0);
                }}
              >
                <Check size={18} />
                {c.use}
              </button>
              <button
                className="secondary full"
                onClick={() => speech.start(spoken)}
              >
                <RotateCcw size={18} />
                {c.again}
              </button>
            </>
          ) : active ? (
            <button
              className="primary full"
              disabled={speech.state === "stopping"}
              onClick={speech.state === "requesting" ? closeVoice : speech.stop}
            >
              {speech.state === "requesting" ? (
                <X size={18} />
              ) : (
                <StopCircle size={18} />
              )}{" "}
              {speech.state === "requesting" ? c.cancel : c.stop}
            </button>
          ) : (
            <button
              className="primary full"
              disabled={!speech.supported}
              onClick={() => speech.start(spoken)}
            >
              <Mic size={18} />
              {c.start}
            </button>
          )}
          <button className="text-button full" onClick={closeVoice}>
            {lang === "en" ? "Continue typing" : "พิมพ์คำถามแทน"}
          </button>
          <p className="privacy-note">
            <Volume2 size={15} />
            {c.voicePrivacy}
          </p>
        </Modal>
      )}
    </div>
  );
}
