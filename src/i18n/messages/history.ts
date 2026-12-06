import type { Messages } from "./index";

export default {
  "historyPage.eyebrow": ["What left the kitchen", "Apa yang keluar dari dapur"],
  "historyPage.title": ["Kitchen history", "Sejarah dapur"],
  "historyPage.subtitle": [
    "Everything used up, run out of, or thrown away — so nothing disappears without a trace.",
    "Semua yang habis diguna, kehabisan, atau dibuang — supaya tiada apa yang hilang tanpa jejak.",
  ],
  "history.summaryUsed": ["Used up in 30 days", "Habis dalam 30 hari"],
  "history.summaryWasted": ["Thrown away in 30 days", "Dibuang dalam 30 hari"],
  "history.summaryShare": ["Thrown-away share", "Bahagian dibuang"],
  "history.filterAll": ["All", "Semua"],
  "history.usedUp": ["Used up", "Habis diguna"],
  "history.thrownAway": ["Thrown away", "Dibuang"],
  "history.byName": ["by {name}", "oleh {name}"],
  "history.byGuest": ["by a guest", "oleh tetamu"],
  "history.putBack": ["Put back", "Kembalikan"],
  "history.putBackDone": ["{name} is back in your kitchen.", "{name} kembali ke dapur anda."],
  "history.emptyTitle": ["Nothing has left the kitchen yet.", "Belum ada apa yang keluar dari dapur."],
  "history.emptyText": [
    "When something is used up or thrown away, it shows up here for {n} days.",
    "Apabila sesuatu habis diguna atau dibuang, ia muncul di sini selama {n} hari.",
  ],
  "history.basketHint": ["want it back on the shelf? Add it there and tick it when you buy it.", "nak balik ke rak? Tambah di sana dan tanda bila sudah beli."],
} as const satisfies Messages;
