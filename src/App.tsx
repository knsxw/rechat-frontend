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
  Sun,
  Moon,
  Minus,
  UserRound,
  Trash2,
  Eye,
  EyeOff,
} from "lucide-react";
import { copy, services, type Lang, type Topic } from "./data";
import { useSpeech } from "./useSpeech";
import { api } from "./api";
type AnswerSource = { id: string; title: string; url: string; text: string; reviewedAt?: string; expiresAt?: string };
type Message = {
  id: number;
  role: "user" | "assistant";
  text: string;
  topic?: Topic;
  feedback?: boolean;
  sources?: AnswerSource[];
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
type SavedChat = {
  id: string;
  title: string;
  updated: number;
  revision: number;
  messages?: Message[];
};
export default function App() {
  const [account, setAccount] = useState("");
  const [accountRole, setAccountRole] = useState<"normal" | "caretaker">("normal");
  const [sessionReady, setSessionReady] = useState(false);
  const [accountDialog, setAccountDialog] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<SavedChat | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [register, setRegister] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState("");
  const [saving, setSaving] = useState(0);
  const [retrySave, setRetrySave] = useState(0);
  const [history, setHistory] = useState<SavedChat[]>([]);
  const saveQueue = useRef<Promise<void>>(Promise.resolve());
  const revisions = useRef(new Map<string, number>());
  const savedSnapshots = useRef(new Map<string, string>());
  const accountRef = useRef("");
  const [chatId, setChatId] = useState<string>(() => crypto.randomUUID());
  const [saveError, setSaveError] = useState("");

  const [lang, setLang] = useState<Lang>("en"),
    [textSize, setTextSize] = useState(() => {
      try {
        return Math.max(
          14,
          Math.min(24, Number(localStorage.getItem("rechat-text-size")) || 16),
        );
      } catch {
        return 16;
      }
    }),
    [settings, setSettings] = useState(false),
    [theme, setTheme] = useState<"light" | "dark">(() => {
      try {
        const saved = localStorage.getItem("rechat-theme");
        if (saved === "light" || saved === "dark") return saved;
      } catch {}
      return window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light";
    }),
    [messages, setMessages] = useState<Message[]>([]),
    [draft, setDraft] = useState(""),
    [pendingQuestion, setPendingQuestion] = useState<Message | null>(null),
    [voice, setVoice] = useState(false),
    [spoken, setSpoken] = useState("en-US"),
    [source, setSource] = useState<Message | null>(null),
    [menu, setMenu] = useState(false),
    [sendError, setSendError] = useState("");
  const c = copy[lang],
    speech = useSpeech(),
    input = useRef<HTMLTextAreaElement>(null),
    end = useRef<HTMLDivElement>(null),
    pending = useRef<AbortController | null>(null),
    serial = useRef(0);
  const busy = pendingQuestion !== null;
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.setProperty("--body", `${textSize}px`);
    try {
      localStorage.setItem("rechat-theme", theme);
      localStorage.setItem("rechat-text-size", String(textSize));
    } catch {}
  }, [theme, textSize]);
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
  useEffect(() => () => pending.current?.abort(), []);
  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      try {
        const result = await api<{ user: { email: string; role: "normal" | "caretaker" } | null }>(
          "/auth/me",
          { signal: controller.signal },
        );
        if (controller.signal.aborted) return;
        if (result.user) {
          const saved = await api<{ chats: SavedChat[] }>("/chats", {
            signal: controller.signal,
          });
          if (controller.signal.aborted) return;
          accountRef.current = result.user.email;
          setAccount(result.user.email);
          setAccountRole(result.user.role || "normal");
          setHistory(saved.chats);
          saved.chats.forEach((chat) =>
            revisions.current.set(chat.id, chat.revision),
          );
        }
      } catch {
        if (!controller.signal.aborted)
          setSaveError(
            "Could not connect to the server. Please refresh or try signing in again.",
          );
      } finally {
        if (!controller.signal.aborted) setSessionReady(true);
      }
    })();
    return () => controller.abort();
  }, []);
  useEffect(() => {
    if (!account || !messages.length) return;
    const owner = account;
    const snapshot = messages;
    const id = chatId;
    const serialized = JSON.stringify(snapshot);
    if (savedSnapshots.current.get(id) === serialized) return;
    setSaving((n) => n + 1);
    saveQueue.current = saveQueue.current
      .then(async () => {
        if (
          accountRef.current !== owner ||
          savedSnapshots.current.get(id) === serialized
        )
          return;
        try {
          const result = await api<{ chat: SavedChat }>(`/chats/${id}`, {
            method: "PUT",
            body: JSON.stringify({
              messages: snapshot,
              revision: revisions.current.get(id) || 0,
            }),
          });
          revisions.current.set(id, result.chat.revision);
          savedSnapshots.current.set(id, serialized);
          if (accountRef.current === owner) {
            setHistory((h) =>
              [result.chat, ...h.filter((c) => c.id !== id)].sort(
                (a, b) => b.updated - a.updated,
              ),
            );
            setSaveError("");
          }
        } catch (error) {
          if (accountRef.current === owner)
            setSaveError(
              `Chat not saved: ${error instanceof Error ? error.message : "Please try again."}`,
            );
        }
      })
      .finally(() => setSaving((n) => n - 1));
  }, [account, messages, chatId, retrySave]);
  async function signIn() {
    setAuthBusy(true);
    setAuthError("");
    try {
      const result = await api<{ user: { email: string; role: "normal" | "caretaker" } }>(
        register ? "/auth/register" : "/auth/login",
        { method: "POST", body: JSON.stringify({ email, password }) },
      );
      accountRef.current = result.user.email;
      setAccount(result.user.email);
          setAccountRole(result.user.role || "normal");
      setAccountDialog(false);
      setEmail("");
      setPassword("");
              setShowPassword(false);
      setSaveError("");
      const saved = await api<{ chats: SavedChat[] }>("/chats");
      setHistory((h) =>
        [
          ...saved.chats,
          ...h.filter((c) => !saved.chats.some((x) => x.id === c.id)),
        ].sort((a, b) => b.updated - a.updated),
      );
      saved.chats.forEach((chat) =>
        revisions.current.set(
          chat.id,
          Math.max(chat.revision, revisions.current.get(chat.id) || 0),
        ),
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unable to sign in.";
      if (accountRef.current)
        setSaveError(`Unable to load saved chats: ${message}`);
      else setAuthError(message);
    } finally {
      setAuthBusy(false);
    }
  }
  async function signOut() {
    setAuthBusy(true);
    setAuthError("");
    try {
      await saveQueue.current;
      await api<void>("/auth/logout", { method: "POST" });
      accountRef.current = "";
      setAccount("");
      setAccountRole("normal");
      setHistory([]);
      revisions.current.clear();
      savedSnapshots.current.clear();
      setAccountDialog(false);
      newChat();
    } catch (error) {
      setAuthError(
        error instanceof Error ? error.message : "Unable to sign out.",
      );
    } finally {
      setAuthBusy(false);
    }
  }
  async function openChat(chat: SavedChat) {
    if (authBusy) return;
    setAuthBusy(true);
    try {
      await saveQueue.current;
      const result = await api<{ chat: SavedChat & { messages: Message[] } }>(
        `/chats/${chat.id}`,
      );
      newChat();
      revisions.current.set(chat.id, result.chat.revision);
      savedSnapshots.current.set(chat.id, JSON.stringify(result.chat.messages));
      setChatId(chat.id);
      setMessages(result.chat.messages);
      serial.current = Math.max(0, ...result.chat.messages.map((m) => m.id));
    } catch (error) {
      setSaveError(
        error instanceof Error ? error.message : "Unable to open chat.",
      );
    } finally {
      setAuthBusy(false);
    }
  }
  async function deleteChat(id: string) {
    if (authBusy) return;
    setDeleteError("");
    setAuthBusy(true);
    try {
      // Cancel an in-flight answer before deleting the active conversation.
      if (id === chatId) {
        pending.current?.abort();
        pending.current = null;
        setPendingQuestion(null);
      }
      await saveQueue.current;
      await api<void>(`/chats/${id}`, { method: "DELETE" });
      setHistory((h) => h.filter((c) => c.id !== id));
      revisions.current.delete(id);
      savedSnapshots.current.delete(id);
      setDeleteTarget(null);
      if (id === chatId) newChat();
    } catch (error) {
      setDeleteError(
        error instanceof Error
          ? error.message
          : "Unable to delete chat. Please try again.",
      );
    } finally {
      setAuthBusy(false);
    }
  }
  const closeVoice = () => {
    speech.cancel();
    setVoice(false);
  };
  function newChat() {
    pending.current?.abort();
    pending.current = null;
    setPendingQuestion(null);
    setMessages([]);
    setChatId(crypto.randomUUID());
    setSaveError("");
    setDraft("");
    setMenu(false);
    setSendError("");
    closeVoice();
    input.current?.focus();
  }
  async function send(value = draft) {
    const q = value.trim();
    if (!q || pending.current || authBusy) return;
    const controller = new AbortController();
    const question: Message = { id: ++serial.current, role: "user", text: q };
    pending.current = controller;
    // Show the question immediately, but save it only with a successful reply.
    setPendingQuestion(question);
    setSendError("");
    setDraft("");
    setMenu(false);
    const previous = [...messages].reverse().find((m) => m.topic)?.topic;
    try {
      const answer = await api<{ text: string; topic?: Topic; sources?: AnswerSource[] }>("/answers", {
        method: "POST",
        signal: controller.signal,
        body: JSON.stringify({
          question: q,
          language: lang,
          previousTopic: previous,
        }),
      });
      if (controller.signal.aborted) return;
      const reply: Message = {
        id: ++serial.current,
        role: "assistant",
        text: answer.text,
        topic: answer.topic,
        sources: answer.sources,
      };
      setMessages((m) => [...m, question, reply]);
    } catch (error) {
      if (controller.signal.aborted) return;
      setSendError(error instanceof Error ? error.message : copy[lang].error);
      setDraft(q);
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setPendingQuestion(null);
        input.current?.focus();
      }
    }
  }
  const question = (t: Topic) =>
    lang === "en"
      ? `What is ${services[t].name}?`
      : `${services[t].name} คืออะไร?`;
  const active = ["requesting", "listening", "stopping"].includes(speech.state);
  const voiceError = c[speech.error as keyof typeof c] || c.generic;
  const visibleMessages = pendingQuestion
    ? [...messages, pendingQuestion]
    : messages;
  return (
    <div className={`app ${visibleMessages.length || account ? "has-chat" : ""}`}>
      <header className="topbar">
        <button
          className="brand"
          disabled={authBusy}
          onClick={newChat}
          aria-label="REChat home"
        >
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
            onClick={() => setSettings(true)}
            aria-haspopup="dialog"
            aria-label={c.textSize}
          >
            Aa<span>{c.textSize}</span>
          </button>
          <button
            className="quiet-button theme-toggle"
            onClick={() => setTheme((t) => (t === "light" ? "dark" : "light"))}
            aria-label={
              theme === "light" ? "Switch to dark mode" : "Switch to light mode"
            }
            title={theme === "light" ? "Dark mode" : "Light mode"}
          >
            {theme === "light" ? <Moon size={18} /> : <Sun size={18} />}
          </button>
          <button
            className="quiet-button account-button"
            onClick={() => setAccountDialog(true)}
            aria-label={account ? "Account" : "Sign in"}
          >
            <UserRound size={18} />
            <span>
              {account
                ? lang === "en"
                  ? "Account"
                  : "บัญชี"
                : lang === "en"
                  ? "Sign in"
                  : "เข้าสู่ระบบ"}
            </span>
          </button>
          {(visibleMessages.length > 0 || !!account) && (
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
        {(visibleMessages.length > 0 || !!account) && (
          <aside className={menu ? "sidebar open" : "sidebar"}>
            <button
              className="primary new-chat"
              disabled={authBusy}
              onClick={newChat}
            >
              <Plus size={20} />
              {c.newChat}
            </button>
            <p className="eyebrow">{c.explore}</p>
            {(["rely", "reconnect"] as Topic[]).map((t) => (
              <button
                className="nav-service"
                key={t}
                disabled={busy || t === "reconnect"}
                onClick={() => send(question(t))}
              >
                {t === "rely" ? <Car size={19} /> : <Users size={19} />}
                <span>{services[t].name}{t === "reconnect" && <small className="coming-soon">{lang === "en" ? "Information coming soon" : "ข้อมูลเร็ว ๆ นี้"}</small>}</span>
                <ArrowUpRight size={16} />
              </button>
            ))}
            <section className="chat-history" aria-label="Saved chats">
              <p className="eyebrow">
                {lang === "en" ? "SAVED CHATS" : "ประวัติการสนทนา"}
              </p>
              {account ? (
                <>
                  <p className="history-note">
                    {lang === "en"
                      ? "Saved to your account"
                      : "บันทึกไว้ในบัญชีของคุณ"}
                  </p>
                  {history.length ? (
                    history.map((chat) => (
                      <div
                        className={`history-row ${chat.id === chatId ? "selected" : ""}`}
                        key={chat.id}
                      >
                        <button
                          disabled={authBusy}
                          onClick={() => openChat(chat)}
                          title={chat.title}
                        >
                          {chat.title}
                        </button>
                        <button
                          disabled={authBusy}
                          aria-label={`Delete ${chat.title}`}
                          onClick={() => {
                            setDeleteError("");
                            setDeleteTarget(chat);
                          }}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    ))
                  ) : (
                    <p className="history-note">
                      {lang === "en"
                        ? "Your conversations will appear here."
                        : "การสนทนาของคุณจะปรากฏที่นี่"}
                    </p>
                  )}
                </>
              ) : (
                <>
                  <p className="history-note">
                    {lang === "en"
                      ? "Chat freely. Sign in to keep your conversations."
                      : "สนทนาได้ฟรี เข้าสู่ระบบเพื่อบันทึกประวัติ"}
                  </p>

                </>
              )}
            </section>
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
          className={visibleMessages.length ? "chat-page" : "welcome-page"}
        >
          {!visibleMessages.length ? (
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
                <p>{accountRole === "caretaker" ? (lang === "en" ? "Ask about RE services and Thai government support for elders." : "สอบถามบริการ RE และสวัสดิการภาครัฐสำหรับผู้สูงอายุ") : c.intro}</p>
                {accountRole === "caretaker" && <button className="secondary" style={{ display: "block", margin: "0 auto 24px" }} onClick={() => void send(lang === "en" ? "What are the elderly allowance rates?" : "เบี้ยยังชีพผู้สูงอายุได้รับเดือนละเท่าไร?")}>{lang === "en" ? "Elderly allowance information" : "ข้อมูลเบี้ยยังชีพผู้สูงอายุ"}</button>}
              </section>
              <div className="service-grid">
                {(["rely", "reconnect"] as Topic[]).map((t) => (
                  <button
                    className={`service-card ${t}`}
                    disabled={t === "reconnect"}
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
                      {t === "reconnect" ? (lang === "en" ? "Information coming soon" : "ข้อมูลเร็ว ๆ นี้") : (lang === "en" ? "Explore service" : "ดูข้อมูลบริการ")}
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
                {[lang === "en" ? "How can caregivers help?" : "ผู้ดูแลช่วยอะไรได้บ้าง?", lang === "en" ? "How do I book RELY?" : "จอง RELY อย่างไร?"].map(q => <button key={q} onClick={() => send(q)}>{q}<Plus size={14} /></button>)}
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
                {visibleMessages.map((m) => (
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
                            {m.sources?.length ? (lang === "en" ? "Approved information" : "ข้อมูลที่ยืนยันแล้ว") : (lang === "en" ? "RE assistant" : "ผู้ช่วย RE")}
                          </span>
                        </div>
                      )}
                      <p>{m.text}</p>
                      {(m.sources?.length || m.topic) && (
                        <button
                          className={`source-button ${m.topic}`}
                          onClick={() => setSource(m)}
                        >
                          <BookOpen size={17} />
                          {m.topic ? services[m.topic].name : "RE"} · {c.source}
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
            <div className="save-status" role="status">
              {saveError ? (
                <span className="error">
                  {saveError}{" "}
                  {account && (
                    <button
                      onClick={() => setRetrySave((n) => n + 1)}
                      disabled={saving > 0}
                    >
                      Retry save
                    </button>
                  )}
                </span>
              ) : !sessionReady ? (
                <span>Connecting…</span>
              ) : saving > 0 ? (
                <span>{lang === "en" ? "Saving…" : "กำลังบันทึก…"}</span>
              ) : account ? (
                <span>
                  {lang === "en"
                    ? "Chat history saved to your account"
                    : "บันทึกประวัติแชทไว้ในบัญชีของคุณ"}
                </span>
              ) : (
                <span>
                  {lang === "en"
                    ? "Free guest chat · History is not saved. "
                    : "สนทนาแบบผู้เยี่ยมชม · ไม่บันทึกประวัติ "}
                  <button onClick={() => setAccountDialog(true)}>
                    {lang === "en" ? "Sign in to save" : "เข้าสู่ระบบเพื่อบันทึก"}
                  </button>
                </span>
              )}
            </div>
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
                {accountRole === "caretaker" ? (lang === "en" ? "Answers use approved RE information and reviewed official elder-support sources. Questions are sent to OpenAI. Please avoid sharing personal details." : "คำตอบใช้ข้อมูล RE ที่อนุมัติและแหล่งข้อมูลภาครัฐที่ตรวจสอบแล้ว คำถามส่งไปยัง OpenAI กรุณาหลีกเลี่ยงข้อมูลส่วนบุคคล") : c.note}
              </span>
              <span className="character-count">{draft.length}/2000</span>
            </div>
          </div>
          {!visibleMessages.length && (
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
      {deleteTarget && (
        <Modal
          label={lang === "en" ? "Delete conversation?" : "ลบการสนทนา?"}
          close={() => {
            if (!authBusy) {
              setDeleteTarget(null);
              setDeleteError("");
            }
          }}
        >
          <span className="modal-symbol delete-symbol">
            <Trash2 size={26} />
          </span>
          <h2>{lang === "en" ? "Delete conversation?" : "ลบการสนทนา?"}</h2>
          <p className="muted">
            {lang === "en"
              ? "This conversation will be permanently removed from your saved history. This cannot be undone."
              : "การสนทนานี้จะถูกลบออกจากประวัติอย่างถาวร และไม่สามารถกู้คืนได้"}
          </p>
          <p className="delete-chat-title">{deleteTarget.title}</p>
          {deleteError && (
            <p className="error" role="alert">
              {deleteError}
            </p>
          )}
          <div className="delete-actions">
            <button
              className="secondary"
              autoFocus
              disabled={authBusy}
              onClick={() => {
                setDeleteTarget(null);
                setDeleteError("");
              }}
            >
              {lang === "en" ? "Cancel" : "ยกเลิก"}
            </button>
            <button
              className="danger-button"
              disabled={authBusy}
              onClick={() => void deleteChat(deleteTarget.id)}
            >
              {authBusy
                ? lang === "en"
                  ? "Deleting…"
                  : "กำลังลบ…"
                : lang === "en"
                  ? "Delete conversation"
                  : "ลบการสนทนา"}
            </button>
          </div>
        </Modal>
      )}
      {accountDialog && (
        <Modal
          close={() => {
            if (!authBusy) {
              setAccountDialog(false);
              setPassword("");
              setShowPassword(false);
              setAuthError("");
            }
          }}
          label={account ? "Account" : "Sign in"}
        >
          <span className="modal-symbol">
            <UserRound />
          </span>
          <h2>
            {account
              ? lang === "en"
                ? "Your account"
                : "บัญชีของคุณ"
              : register
                ? lang === "en"
                  ? "Create your account"
                  : "สร้างบัญชีของคุณ"
                : lang === "en"
                  ? "Welcome back"
                  : "ยินดีต้อนรับกลับ"}
          </h2>
          <p className="muted">{account ? (lang === "en" ? `Role: ${accountRole === "caretaker" ? "Caretaker" : "Normal"}` : `บทบาท: ${accountRole === "caretaker" ? "ผู้ดูแล" : "ทั่วไป"}`) : (lang === "en" ? "New accounts start as Normal. Caretaker access is assigned by the administrator." : "บัญชีใหม่เป็นผู้ใช้ทั่วไป สิทธิผู้ดูแลกำหนดโดยผู้ดูแลระบบ")}</p>
          <p className="muted">
            {lang === "en"
              ? "Chat for free. Sign in to save your conversations and return to them on another device."
              : "สนทนาได้ฟรี เข้าสู่ระบบเพื่อบันทึกและเปิดการสนทนาบนอุปกรณ์อื่น"}
          </p>
          {authError && (
            <p className="error" role="alert">
              {authError}
            </p>
          )}
          {account ? (
            <>
              <p className="account-email">{account}</p>
              <p className="muted">
                {lang === "en"
                  ? "Your saved chats stay in your account when you sign out."
                  : "แชทที่บันทึกไว้จะอยู่ในบัญชีเมื่อออกจากระบบ"}
              </p>
              <button
                className="primary full"
                disabled={authBusy || busy}
                onClick={signOut}
              >
                {authBusy
                  ? "Please wait…"
                  : lang === "en"
                    ? "Sign out"
                    : "ออกจากระบบ"}
              </button>
            </>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void signIn();
              }}
            >
              <label className="account-label" htmlFor="account-email">
                {lang === "en" ? "Email" : "อีเมล"}
              </label>
              <input
                className="account-input"
                id="account-email"
                type="email"
                autoComplete="email"
                maxLength={254}
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={authBusy}
                placeholder="you@example.com"
              />
              <label className="account-label" htmlFor="account-password">
                {lang === "en" ? "Password" : "รหัสผ่าน"}
              </label>
              <input
                className="account-input"
                id="account-password"
                type={showPassword ? "text" : "password"}
                autoComplete={register ? "new-password" : "current-password"}
                minLength={register ? 12 : undefined}
                maxLength={128}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={authBusy}
              />
              <button type="button" className="password-toggle" aria-pressed={showPassword} onClick={() => setShowPassword(v => !v)}>
                {showPassword ? <EyeOff size={18}/> : <Eye size={18}/>}
                {showPassword ? (lang === "en" ? "Hide password" : "ซ่อนรหัสผ่าน") : (lang === "en" ? "Show password" : "แสดงรหัสผ่าน")}
              </button>
              {register && <p className="muted">{lang === "en" ? "Use 12–128 characters." : "ใช้รหัสผ่าน 12–128 ตัวอักษร"}</p>}
              <p className="muted">{lang === "en" ? "Your current conversation will be saved after sign-in." : "การสนทนาปัจจุบันจะถูกบันทึกหลังเข้าสู่ระบบ"}</p>
              <button
                className="primary full"
                type="submit"
                disabled={authBusy || !sessionReady}
              >
                {authBusy
                  ? "Please wait…"
                  : register
                    ? lang === "en"
                      ? "Create account"
                      : "สร้างบัญชี"
                    : lang === "en"
                      ? "Sign in"
                      : "เข้าสู่ระบบ"}
              </button>
              <button
                className="text-button full"
                type="button"
                disabled={authBusy}
                onClick={() => {
                  setRegister((v) => !v);
                  setAuthError("");
                }}
              >
                {register
                  ? lang === "en"
                    ? "Already have an account? Sign in"
                    : "มีบัญชีแล้ว? เข้าสู่ระบบ"
                  : lang === "en"
                    ? "New here? Create an account"
                    : "ยังไม่มีบัญชี? สร้างบัญชี"}
              </button>
              <button
                className="text-button full"
                type="button"
                disabled={authBusy}
                onClick={() => {
                  setAccountDialog(false);
                  setPassword("");
              setShowPassword(false);
                  setAuthError("");
                }}
              >
                {lang === "en"
                  ? "Keep chatting as a guest"
                  : "สนทนาแบบผู้เยี่ยมชมต่อ"}
              </button>
            </form>
          )}
        </Modal>
      )}
      {settings && (
        <Modal close={() => setSettings(false)} label={c.textSize}>
          <span className="modal-symbol">Aa</span>
          <h2>
            {lang === "en"
              ? "Make yourself comfortable"
              : "ปรับการแสดงผลตามต้องการ"}
          </h2>
          <p className="muted">
            {lang === "en"
              ? "Choose a reading size that works for you. Your preference stays on this device."
              : "เลือกขนาดตัวอักษรที่อ่านสบาย การตั้งค่าจะบันทึกไว้บนอุปกรณ์นี้"}
          </p>
          <label className="size-label" htmlFor="reading-size">
            {c.textSize}
            <output>{textSize}px</output>
          </label>
          <div className="size-controls">
            <button
              className="icon-button"
              aria-label="Decrease text size"
              disabled={textSize <= 14}
              onClick={() => setTextSize((n) => n - 1)}
            >
              <Minus size={18} />
            </button>
            <input
              id="reading-size"
              type="range"
              min="14"
              max="24"
              step="1"
              value={textSize}
              onChange={(e) => setTextSize(Number(e.target.value))}
            />
            <button
              className="icon-button"
              aria-label="Increase text size"
              disabled={textSize >= 24}
              onClick={() => setTextSize((n) => n + 1)}
            >
              <Plus size={18} />
            </button>
          </div>
          <p className="reading-preview" style={{ fontSize: textSize }}>
            {lang === "en"
              ? "A little clarity. A lot of care. Ask about RE services at your own pace."
              : "ข้อมูลที่เข้าใจง่าย พร้อมความใส่ใจ สอบถามบริการ RE ได้ตามสะดวก"}
          </p>
          <button className="secondary full" onClick={() => setTextSize(16)}>
            {lang === "en" ? "Reset to default" : "คืนค่าเริ่มต้น"}
          </button>
          <button className="primary full" onClick={() => setSettings(false)}>
            {lang === "en" ? "Done" : "เสร็จสิ้น"}
          </button>
        </Modal>
      )}
      {source && (
        <Modal close={() => setSource(null)} label={c.sourceTitle}>
          <span className="modal-symbol">
            <BookOpen />
          </span>
          <span className="eyebrow">
            {lang === "en" ? "TRANSPARENCY" : "แหล่งข้อมูล"}
          </span>
          <h2>{c.sourceTitle}</h2>
          {source.sources?.length ? source.sources.map(item => (
            <div className="source-entry" key={item.id}>
              <a className="source-link" href={item.url} target="_blank" rel="noopener noreferrer">{item.id.startsWith("GOV-") ? item.title : (lang === "en" ? "RELY website" : "เว็บไซต์ RELY")} · {item.url.includes("/about") ? (lang === "en" ? "About us" : "เกี่ยวกับเรา") : item.url.includes("/contact") ? (lang === "en" ? "Contact" : "ติดต่อ") : (lang === "en" ? "Service information" : "ข้อมูลบริการ")} <ArrowUpRight size={16}/></a>
              {item.reviewedAt && <p className="muted">{lang === "en" ? "Source reviewed" : "ตรวจสอบแหล่งข้อมูล"}: {item.reviewedAt} · {lang === "en" ? "Review due" : "ทบทวนก่อน"}: {item.expiresAt}</p>}
              <details><summary>{lang === "en" ? "View approved excerpt" : "ดูข้อความที่ยืนยันแล้ว"}</summary><blockquote>{item.text}</blockquote></details>
            </div>
          )) : <p className="muted">{lang === "en" ? "This older message has no approved source attached. Ask again for current approved information." : "ข้อความเก่านี้ไม่มีแหล่งข้อมูลที่ยืนยันแนบไว้ กรุณาถามใหม่เพื่อรับข้อมูลที่ยืนยันแล้ว"}</p>}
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
            <span className="transcription-provider">
              {speech.provider === "openai"
                ? "OpenAI · " +
                  (lang === "en"
                    ? "Transcribes after recording"
                    : "ถอดเสียงหลังหยุดบันทึก")
                : lang === "en"
                  ? "Browser transcription"
                  : "ถอดเสียงผ่านเบราว์เซอร์"}
            </span>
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
            {speech.provider === "openai"
              ? c.voicePrivacyOpenAI
              : c.voicePrivacy}
          </p>
        </Modal>
      )}
    </div>
  );
}
