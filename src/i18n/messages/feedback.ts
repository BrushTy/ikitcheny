import type { Messages } from "./index";

export default {
  "feedback.menu": ["Send feedback", "Hantar maklum balas"],
  "feedback.title": ["Send feedback", "Hantar maklum balas"],
  "feedback.sub": ["Ideas, problems, anything. We read every one.", "Idea, masalah, apa sahaja. Kami baca setiap satu."],
  "feedback.kindLabel": ["What kind of feedback?", "Jenis maklum balas?"],
  "feedback.kind.idea": ["Idea", "Idea"],
  "feedback.kind.problem": ["Problem", "Masalah"],
  "feedback.kind.other": ["Something else", "Lain-lain"],
  "feedback.messageLabel": ["Your feedback", "Maklum balas anda"],
  "feedback.placeholder.idea": ["It would be great if iKitcheny could…", "Bagus kalau iKitcheny boleh…"],
  "feedback.placeholder.problem": ["What happened, and on which page?", "Apa yang berlaku, dan di halaman mana?"],
  "feedback.placeholder.other": ["Tell us anything…", "Beritahu kami apa sahaja…"],
  "feedback.send": ["Send", "Hantar"],
  "feedback.sending": ["Sending…", "Menghantar…"],
  "feedback.thanks": ["Thank you!", "Terima kasih!"],
  "feedback.thanksSub": ["Your feedback reached the iKitcheny team.", "Maklum balas anda sudah sampai kepada pasukan iKitcheny."],
  "feedback.tooShort": ["Write a little more first.", "Tulis sedikit lagi dahulu."],
  "feedback.tooMany": ["That's a lot of feedback at once. Try again in a few minutes.", "Banyak sangat maklum balas sekaligus. Cuba lagi dalam beberapa minit."],
  "feedback.failed": ["Couldn't send your feedback. Please try again.", "Tidak dapat menghantar maklum balas. Sila cuba lagi."],
} as const satisfies Messages;
