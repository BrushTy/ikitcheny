import type { Messages } from "./index";

export default {
  "tour.hiName": ["Hi {name}, I'm Miso!", "Hai {name}, saya Miso!"],
  "tour.hi": ["Hi, I'm Miso!", "Hai, saya Miso!"],
  "tour.home.welcome": [
    "Welcome to iKitcheny, your shared kitchen with your housemates. Let me show you how to get started.",
    "Selamat datang ke iKitcheny, dapur yang anda kongsi bersama rakan serumah. Jom saya tunjukkan cara bermula.",
  ],
  "tour.home.createTitle": ["Start your own kitchen", "Mulakan dapur anda sendiri"],
  "tour.home.createText": [
    "Give your house a name and tap Create. You'll be the owner, and you get a private link to share.",
    "Beri nama rumah anda dan ketik Cipta. Anda akan jadi pemilik, dan dapat pautan peribadi untuk dikongsi.",
  ],
  "tour.home.joinTitle": ["Got an invite?", "Ada jemputan?"],
  "tour.home.joinText": [
    "If a housemate already made a house, tap here and paste their link or code, or scan their QR code.",
    "Jika rakan serumah sudah cipta rumah, ketik di sini dan tampal pautan atau kod mereka, atau imbas kod QR mereka.",
  ],
  "tour.home.howTitle": ["Then I'll help out", "Kemudian saya akan bantu"],
  "tour.home.howText": [
    "Add your groceries, and I'll warn you before food expires and suggest what to cook with it.",
    "Tambah barang dapur anda, dan saya akan beri amaran sebelum makanan luput serta cadangkan apa nak dimasak.",
  ],
  "tour.house.welcome": [
    "Welcome to {house}. Let me show you the 4 things that matter most. It only takes a moment.",
    "Selamat datang ke {house}. Jom saya tunjukkan 4 perkara paling penting. Sekejap sahaja.",
  ],
  "tour.house.addTitle": ["Add your groceries", "Tambah barang dapur anda"],
  "tour.house.addText": [
    "Type them in, or snap a photo of your shopping and I'll list everything for you, with expiry dates.",
    "Taip sendiri, atau ambil gambar barang yang dibeli dan saya akan senaraikan semuanya, siap dengan tarikh luput.",
  ],
  "tour.house.soonTitle": ["I'll watch the dates", "Saya akan pantau tarikhnya"],
  "tour.house.soonText": [
    "Food that's about to expire shows up here, so you can use it before it goes to waste.",
    "Makanan yang hampir luput akan muncul di sini, supaya anda boleh gunakannya sebelum terbuang.",
  ],
  "tour.house.recipesTitle": ["Not sure what to cook?", "Tak pasti nak masak apa?"],
  "tour.house.recipesText": [
    "Tap here and I'll suggest recipes using what's already in your kitchen.",
    "Ketik di sini dan saya akan cadangkan resipi menggunakan apa yang sudah ada di dapur anda.",
  ],
  "tour.house.inviteTitle": ["Bring your housemates", "Ajak rakan serumah"],
  "tour.house.inviteText": [
    "Open Members to share your house link or QR code, so everyone sees the same kitchen.",
    "Buka Ahli untuk kongsi pautan atau kod QR rumah anda, supaya semua orang nampak dapur yang sama.",
  ],
  "tour.house.invitePhone": [
    "Tap More, then Members, to share your house link or QR code, so everyone sees the same kitchen.",
    "Ketik Lagi, kemudian Ahli, untuk kongsi pautan atau kod QR rumah anda, supaya semua orang nampak dapur yang sama.",
  ],
  "tour.skip": ["Skip tour", "Langkau lawatan"],
  "tour.step": ["Step {n} of {total}", "Langkah {n} daripada {total}"],
  "tour.showMe": ["Show me", "Tunjukkan"],
  "tour.createHouse": ["Create my house", "Cipta rumah saya"],
  "tour.letsGo": ["Let's go!", "Jom!"],
  "tour.misoAlt": ["Miso the kitchen cat", "Miso si kucing dapur"],
} as const satisfies Messages;
