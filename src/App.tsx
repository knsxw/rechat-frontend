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
type SavedChat = {
  id: string;
  title: string;
  messages: Message[];
  updated: number;
};
const HISTORY_KEY = "rechat-demo-history-v1";
function readHistory(email: string): SavedChat[] {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY) || "{}")[email] || [];
  } catch {
    return [];
  }
}
export default function App() {
  const [account, setAccount] = useState(() => {
    try {
      return sessionStorage.getItem("rechat-demo-account") || "";
    } catch {
      return "";
    }
  });
  const [accountDialog, setAccountDialog] = useState(false);
  const [email, setEmail] = useState("");
  const [history, setHistory] = useState<SavedChat[]>(() => {
    try {
      return readHistory(sessionStorage.getItem("rechat-demo-account") || "");
    } catch {
      return [];
    }
  });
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
  useEffect(() => () => clearTimeout(pending.current), []);
  useEffect(() => {
    if (!account || !messages.length) return;
    const entry = {
      id: chatId,
      title:
        messages.find((m) => m.role === "user")?.text.slice(0, 65) ||
        "Conversation",
      messages,
      updated: Date.now(),
    };
    try {
      const all = JSON.parse(localStorage.getItem(HISTORY_KEY) || "{}");
      const next = [
        entry,
        ...readHistory(account).filter((c) => c.id !== chatId),
      ];
      all[account] = next;
      localStorage.setItem(HISTORY_KEY, JSON.stringify(all));
      setHistory(next);
      setSaveError("");
    } catch {
      setSaveError(
        lang === "en"
          ? "Unable to save on this browser. Check available storage and try again."
          : "บันทึกไม่ได้ กรุณาตรวจสอบพื้นที่จัดเก็บของเบราว์เซอร์",
      );
    }
  }, [account, messages, chatId, lang]);
  function signIn() {
    const normalized = email.trim().toLowerCase();
    try {
      sessionStorage.setItem("rechat-demo-account", normalized);
    } catch {
      setSaveError("Browser storage is unavailable.");
      return;
    }
    setHistory(readHistory(normalized));
    setAccount(normalized);
    setAccountDialog(false);
    setEmail("");
  }
  function signOut() {
    try {
      sessionStorage.removeItem("rechat-demo-account");
    } catch {}
    setAccount("");
    setHistory([]);
    setAccountDialog(false);
    newChat();
  }
  function openChat(chat: SavedChat) {
    newChat();
    setChatId(chat.id);
    setMessages(chat.messages);
    serial.current = Math.max(0, ...chat.messages.map((m) => m.id));
  }
  function deleteChat(id: string) {
    try {
      const all = JSON.parse(localStorage.getItem(HISTORY_KEY) || "{}");
      const next = readHistory(account).filter((c) => c.id !== id);
      all[account] = next;
      localStorage.setItem(HISTORY_KEY, JSON.stringify(all));
      setHistory(next);
      if (id === chatId) newChat();
    } catch {
      setSaveError("Unable to delete this conversation from browser storage.");
    }
  }
  const closeVoice = () => {
    speech.cancel();
    setVoice(false);
  };
  function newChat() {
    clearTimeout(pending.current);
    busyRef.current = false;
    setBusy(false);
    setMessages([]);
    setChatId(crypto.randomUUID());
    setSaveError("");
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
    <div className={`app ${messages.length || account ? "has-chat" : ""}`}>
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
          {(messages.length > 0 || !!account) && (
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
        {(messages.length > 0 || !!account) && (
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
            <section className="chat-history" aria-label="Saved chats">
              <p className="eyebrow">
                {lang === "en" ? "SAVED CHATS" : "ประวัติการสนทนา"}
              </p>
              {account ? (
                <>
                  <p className="history-note">
                    {lang === "en"
                      ? "Saved on this browser only"
                      : "บันทึกเฉพาะเบราว์เซอร์นี้"}
                  </p>
                  {history.length ? (
                    history.map((chat) => (
                      <div
                        className={`history-row ${chat.id === chatId ? "selected" : ""}`}
                        key={chat.id}
                      >
                        <button
                          onClick={() => openChat(chat)}
                          title={chat.title}
                        >
                          {chat.title}
                        </button>
                        <button
                          aria-label={`Delete ${chat.title}`}
                          onClick={() => {
                            if (
                              window.confirm(
                                lang === "en"
                                  ? "Delete this saved conversation?"
                                  : "ลบการสนทนานี้หรือไม่?",
                              )
                            )
                              deleteChat(chat.id);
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
                  <button
                    className="secondary full"
                    onClick={() => setAccountDialog(true)}
                  >
                    {lang === "en" ? "Sign in to save" : "เข้าสู่ระบบเพื่อบันทึก"}
                  </button>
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
            <div className="save-status" role="status">
              {saveError ? (
                <span className="error">{saveError}</span>
              ) : account ? (
                <span>
                  {lang === "en"
                    ? "Demo account · Chats saved on this browser"
                    : "บัญชีทดลอง · บันทึกแชทบนเบราว์เซอร์นี้"}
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
      {accountDialog && (
        <Modal
          close={() => setAccountDialog(false)}
          label={account ? "Account" : "Sign in"}
        >
          <span className="modal-symbol">
            <UserRound />
          </span>
          <h2>
            {account
              ? lang === "en"
                ? "Your demo account"
                : "บัญชีทดลองของคุณ"
              : lang === "en"
                ? "Keep your conversations"
                : "บันทึกการสนทนาของคุณ"}
          </h2>
          <p className="muted">
            {lang === "en"
              ? "Browser-only demo. No password or verified identity. Chats stay on this browser, do not sync across devices, and can be accessed by others using this browser. Clearing browser data removes them."
              : "ระบบทดลองในเบราว์เซอร์ ไม่มีรหัสผ่านหรือการยืนยันตัวตน แชทไม่ซิงค์ข้ามอุปกรณ์ ผู้ใช้งานเบราว์เซอร์เดียวกันสามารถเข้าถึงได้ และจะหายไปเมื่อล้างข้อมูลเบราว์เซอร์"}
          </p>
          {account ? (
            <>
              <p className="account-email">{account}</p>
              <p className="muted">
                {lang === "en"
                  ? "Signing out keeps saved chats on this browser."
                  : "เมื่อออกจากระบบ แชทที่บันทึกไว้ยังคงอยู่บนเบราว์เซอร์นี้"}
              </p>
              <button className="primary full" onClick={signOut}>
                {lang === "en" ? "Sign out" : "ออกจากระบบ"}
              </button>
            </>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                signIn();
              }}
            >
              <label className="account-label" htmlFor="account-email">
                {lang === "en"
                  ? "Email for your demo profile"
                  : "อีเมลสำหรับโปรไฟล์ทดลอง"}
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
                placeholder="you@example.com"
              />
              <p className="muted">
                {lang === "en"
                  ? "Your current conversation will be saved when you continue."
                  : "การสนทนาปัจจุบันจะถูกบันทึกเมื่อดำเนินการต่อ"}
              </p>
              <button className="primary full" type="submit">
                {lang === "en"
                  ? "Continue with demo account"
                  : "ดำเนินการต่อด้วยบัญชีทดลอง"}
              </button>
              <button
                className="text-button full"
                type="button"
                onClick={() => setAccountDialog(false)}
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
