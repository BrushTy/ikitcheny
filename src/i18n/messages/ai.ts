import type { Messages } from "./index";

export default {
  "ai.ideasNoKey": [
    "Cook suggestions need an ILMU API key. Ask the hackathon team for one and put it in .env.local as ILMU_API_KEY.",
    "Cadangan masakan perlukan kunci API ILMU. Minta daripada pasukan hackathon dan letak dalam .env.local sebagai ILMU_API_KEY.",
  ],
  "ai.ideasNetwork": ["Cook suggestions failed. Check your connection and try again.", "Cadangan masakan gagal. Semak sambungan anda dan cuba lagi."],
  "ai.ideasFailed": ["Cook suggestions failed ({error}). Try again in a moment.", "Cadangan masakan gagal ({error}). Cuba lagi sebentar nanti."],
  "ai.noRecipes": ["No recipes came back. Try again.", "Tiada resipi diterima. Cuba lagi."],
  "ai.emptyRecipes": ["The recipes came back empty. Try again.", "Resipi yang diterima kosong. Cuba lagi."],
  "ai.typeDish": ["Type the name of a dish you'd like to cook.", "Taip nama hidangan yang anda mahu masak."],
  "ai.searchNoKey": ["Recipe search needs an ILMU API key (ILMU_API_KEY).", "Carian resipi perlukan kunci API ILMU (ILMU_API_KEY)."],
  "ai.searchNetwork": ["Recipe search failed. Check your connection and try again.", "Carian resipi gagal. Semak sambungan anda dan cuba lagi."],
  "ai.searchFailed": ["Recipe search failed ({error}). Try again in a moment.", "Carian resipi gagal ({error}). Cuba lagi sebentar nanti."],
  "ai.noRecipeFor": ["Miso couldn't find a recipe for \"{query}\". Try another dish name.", "Miso tidak jumpa resipi untuk \"{query}\". Cuba nama hidangan lain."],
  "ai.householdNotFound": ["Household not found. Check your link.", "Rumah tidak dijumpai. Semak pautan anda."],
  "ai.photoUnreadable": ["That photo could not be read. Try taking it again.", "Foto itu tidak dapat dibaca. Cuba ambil semula."],
  "ai.scanNoKey": ["Scanning needs an ILMU API key. Add ILMU_API_KEY to .env.local — see README.", "Pengimbasan perlukan kunci API ILMU. Tambah ILMU_API_KEY ke .env.local — lihat README."],
  "ai.scanNetwork": ["Could not reach the scanning service. Check your connection and try again.", "Tidak dapat menghubungi perkhidmatan imbasan. Semak sambungan anda dan cuba lagi."],
  "ai.scanFailed": ["Scanning failed (service returned {error}). Try again in a moment.", "Imbasan gagal (perkhidmatan memulangkan {error}). Cuba lagi sebentar nanti."],
  "ai.scanFormat": ["The scanner replied in an unexpected format. Try again.", "Pengimbas membalas dalam format yang tidak dijangka. Cuba lagi."],
  "ai.noGroceries": ["No groceries were recognised in that photo. Try taking it in better light.", "Tiada barang dapur dikenal pasti dalam foto itu. Cuba ambil dalam cahaya yang lebih terang."],
  "ai.nothingToSave": ["Nothing to save.", "Tiada apa untuk disimpan."],
} as const satisfies Messages;
