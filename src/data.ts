export type Lang = "en" | "th";
export type Topic = "rely" | "reconnect";
export const services = {
  rely: {
    name: "RELY",
    en: "Transportation & care",
    th: "การเดินทางและการดูแล",
    description: {
      en: "Understand premium transport and personal care support.",
      th: "เรียนรู้เกี่ยวกับบริการรับส่งและการดูแลส่วนตัว",
    },
    answer: {
      en: "RELY provides premium transportation with personal care support. It is part of the RE Ecosystem’s services for older adults and their families.",
      th: "RELY ให้บริการรับส่งระดับพรีเมียมพร้อมการดูแลส่วนตัว เป็นส่วนหนึ่งของบริการในระบบ RE สำหรับผู้สูงวัยและครอบครัว",
    },
  },
  reconnect: {
    name: "ReConnect",
    en: "Community & activities",
    th: "ชุมชนและกิจกรรม",
    description: {
      en: "Discover opportunities to connect, learn, and stay active.",
      th: "ค้นพบโอกาสในการเข้าสังคม เรียนรู้ และร่วมกิจกรรม",
    },
    answer: {
      en: "ReConnect brings people together through creative social activities. It focuses on connection, learning, and staying active in a welcoming community.",
      th: "ReConnect เชื่อมโยงผู้คนผ่านกิจกรรมสร้างสรรค์และการเข้าสังคม เน้นการมีส่วนร่วม การเรียนรู้ และการใช้ชีวิตอย่างกระฉับกระเฉง",
    },
  },
};
export type Answer = { text: string; topic?: Topic };
export function mockAnswer(
  question: string,
  lang: Lang,
  previous?: Topic,
): Answer {
  const q = question.toLowerCase();
  if (
    /price|cost|book|pay|available|schedule|where|area|ราคา|จอง|ชำระ|พื้นที่|ตาราง|ที่ไหน/.test(
      q,
    )
  )
    return {
      text:
        lang === "en"
          ? "I don’t have confirmed pricing, schedules, or availability in this demo. Please check with the RE team for current details. I can explain what RELY and ReConnect are."
          : "ข้อมูลตัวอย่างยังไม่มีราคา ตารางกิจกรรม หรือพื้นที่ให้บริการที่ยืนยันแล้ว กรุณาสอบถามทีม RE เพื่อรับข้อมูลล่าสุด ฉันสามารถอธิบายเกี่ยวกับ RELY และ ReConnect ได้",
    };
  const topic: Topic | undefined =
    /reconnect|re connect|activity|activities|community|กิจกรรม|ชุมชน/.test(q)
      ? "reconnect"
      : /rely|transport|ride|care|รับส่ง|เดินทาง|ดูแล/.test(q)
        ? "rely"
        : /more|tell me|เพิ่มเติม/.test(q)
          ? previous
          : undefined;
  if (topic) return { text: services[topic].answer[lang], topic };
  return {
    text:
      lang === "en"
        ? "I can help with information about RELY transportation and care, or ReConnect community activities. Which service would you like to learn about?"
        : "ฉันช่วยให้ข้อมูลเกี่ยวกับ RELY บริการรับส่งและการดูแล หรือ ReConnect ชุมชนและกิจกรรมได้ คุณสนใจบริการใด?",
  };
}
export const copy = {
  en: {
    tag: "A little clarity. A lot of care.",
    title: "How can we help",
    title2: "you today?",
    intro: "Explore RE services in Thai or English, at your own pace.",
    ask: "Type or speak your question…",
    send: "Send question",
    voice: "Speak a question",
    newChat: "New conversation",
    explore: "EXPLORE SERVICES",
    assistant: "Your RE assistant",
    simple: "Service information, made simple.",
    helpful: "Was this helpful?",
    yes: "Helpful",
    no: "Not quite",
    thanks: "Thank you. Your feedback is saved for this session.",
    source: "View source",
    sourceTitle: "Where this answer comes from",
    close: "Close",
    demo: "Demo · Mock answers",
    note: "Answers use sample RE information. Please avoid sharing personal details.",
    voiceTitle: "Ask with your voice",
    voiceIntro:
      "Speak in Thai or English, then review your words before sending.",
    voicePrivacy:
      "Your browser may send audio to its speech service for transcription. This app does not store audio.",
    start: "Start microphone",
    listening: "Listening…",
    requesting: "Waiting for microphone permission…",
    stopping: "Finishing transcription…",
    stop: "Stop recording",
    cancel: "Cancel",
    review: "Review your question",
    reviewNote: "Edit the text below, then use it in your message.",
    use: "Use transcript",
    again: "Record again",
    voiceLang: "Spoken language",
    empty: "No speech was detected. Please try again.",
    unsupported:
      "Speech recognition is unavailable in this browser. Try Chrome or Edge, or type your question.",
    denied:
      "Microphone access was denied. Allow it in your browser’s site settings, then try again.",
    network:
      "The speech service could not connect. Check your connection and try again.",
    device:
      "No microphone was found. Check your microphone connection and permissions.",
    generic: "Speech recognition stopped unexpectedly. Please try again.",
    secure:
      "Microphone access requires localhost or a secure HTTPS connection.",
    thinking: "Finding an answer…",
    about: "Here to help you understand.",
    aboutBody: "Ask about services. We’ll guide you to relevant information.",
    mockSource:
      "Sample content based on the RE Ecosystem overview supplied for this project. Confirm details with the RE team before use.",
    textSize: "Text size",
    introLabel: "Your guide to the RE Ecosystem",
    error: "Something went wrong. Please try sending your question again.",
  },
  th: {
    tag: "ข้อมูลที่เข้าใจง่าย พร้อมความใส่ใจ",
    title: "วันนี้ให้เราช่วย",
    title2: "อะไรคุณดี?",
    intro: "สอบถามบริการ RE เป็นภาษาไทยหรืออังกฤษได้ตามสะดวก",
    ask: "พิมพ์หรือพูดคำถามของคุณ…",
    send: "ส่งคำถาม",
    voice: "พูดคำถาม",
    newChat: "เริ่มการสนทนาใหม่",
    explore: "บริการของเรา",
    assistant: "ผู้ช่วยข้อมูลบริการ RE",
    simple: "ข้อมูลบริการที่เข้าใจง่าย",
    helpful: "คำตอบนี้มีประโยชน์หรือไม่?",
    yes: "มีประโยชน์",
    no: "ไม่ค่อยมีประโยชน์",
    thanks: "ขอบคุณ บันทึกความคิดเห็นไว้สำหรับการใช้งานครั้งนี้แล้ว",
    source: "ดูแหล่งข้อมูล",
    sourceTitle: "แหล่งข้อมูลของคำตอบ",
    close: "ปิด",
    demo: "ตัวอย่าง · คำตอบจำลอง",
    note: "คำตอบใช้ข้อมูลตัวอย่างของ RE กรุณาหลีกเลี่ยงการแชร์ข้อมูลส่วนตัว",
    voiceTitle: "ถามด้วยเสียง",
    voiceIntro: "พูดเป็นภาษาไทยหรืออังกฤษ แล้วตรวจสอบข้อความก่อนส่ง",
    voicePrivacy: "เบราว์เซอร์อาจส่งเสียงไปยังบริการถอดเสียง แอปนี้ไม่จัดเก็บเสียงของคุณ",
    start: "เปิดไมโครโฟน",
    listening: "กำลังฟัง…",
    requesting: "กำลังรออนุญาตใช้ไมโครโฟน…",
    stopping: "กำลังประมวลผลเสียง…",
    stop: "หยุดบันทึก",
    cancel: "ยกเลิก",
    review: "ตรวจสอบคำถาม",
    reviewNote: "แก้ไขข้อความด้านล่าง แล้วนำไปใช้ในช่องข้อความ",
    use: "ใช้ข้อความนี้",
    again: "บันทึกเสียงใหม่",
    voiceLang: "ภาษาที่พูด",
    empty: "ไม่พบเสียงพูด กรุณาลองอีกครั้ง",
    unsupported:
      "เบราว์เซอร์นี้ไม่รองรับการถอดเสียง ลองใช้ Chrome หรือ Edge หรือพิมพ์คำถามแทน",
    denied: "ไม่ได้รับอนุญาตใช้ไมโครโฟน กรุณาอนุญาตในการตั้งค่าเว็บไซต์แล้วลองอีกครั้ง",
    network: "เชื่อมต่อบริการถอดเสียงไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองอีกครั้ง",
    device: "ไม่พบไมโครโฟน กรุณาตรวจสอบการเชื่อมต่อและสิทธิ์ใช้งาน",
    generic: "การถอดเสียงหยุดทำงาน กรุณาลองอีกครั้ง",
    secure: "การใช้ไมโครโฟนต้องเปิดผ่าน localhost หรือ HTTPS",
    thinking: "กำลังค้นหาคำตอบ…",
    about: "ข้อมูลที่ช่วยให้เข้าใจ",
    aboutBody: "ถามเกี่ยวกับบริการ เราจะช่วยแนะนำข้อมูลที่เกี่ยวข้อง",
    mockSource:
      "ข้อมูลตัวอย่างจากภาพรวม RE Ecosystem ที่ได้รับสำหรับโครงการนี้ กรุณายืนยันรายละเอียดกับทีม RE ก่อนใช้งานจริง",
    textSize: "ขนาดข้อความ",
    introLabel: "ผู้ช่วยแนะนำบริการ RE Ecosystem",
    error: "เกิดข้อผิดพลาด กรุณาลองส่งคำถามอีกครั้ง",
  },
};
