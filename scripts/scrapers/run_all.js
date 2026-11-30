const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { DEFAULT_TARGETS } = require('./targets');

// Varsayılan: küçük mağazalarda targets.csv'deki model kodlarıyla arama (search_targets.js).
// Eski kategori taraması için: node scripts/scrapers/run_all.js --kategori
const TARGET_STORES = ['civil', 'joker', 'ebebek', 'toyzz'];
const CATEGORY_SCRAPERS = [
  'civil_scraper.js',
  'ebebek_scraper.js',
  'toyzz_scraper.js',
  'joker_scraper.js',
  'kanz_scraper.js'
];

const useTargets = !process.argv.includes('--kategori') && fs.existsSync(DEFAULT_TARGETS);
const jobs = useTargets
  ? TARGET_STORES.map((s) => ({ name: `search_targets ${s}`, cmd: `node "${path.join(__dirname, 'search_targets.js')}" --store ${s}` }))
  : CATEGORY_SCRAPERS.map((s) => ({ name: s, cmd: `node "${path.join(__dirname, s)}"` }));

console.log("=========================================");
console.log(`🚀 PIINTI BOTLARI (${useTargets ? 'model koduyla hedefli arama' : 'kategori taraması'})`);
console.log("=========================================\n");

for (const job of jobs) {
  console.log(`\n▶️ BAŞLIYOR: ${job.name}`);
  try {
    // Mağazalar sırayla çalışır: aynı anda tek mağazaya istek gider.
    execSync(job.cmd, { stdio: 'inherit' });
    console.log(`✅ TAMAMLANDI: ${job.name}`);
  } catch (error) {
    console.error(`❌ HATA: ${job.name} çalışırken çöktü!`);
    console.error(error.message);
  }
}

console.log("\n=========================================");
console.log("🎉 TÜM BOTLAR ÇALIŞTIRILDI");
console.log("=========================================");
