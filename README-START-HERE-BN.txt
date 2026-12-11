AETHER MINE DUAL GAME BUILDER — Version 1.0.8

এই ZIP-এ আছে:
1) index.html — ওয়েবসাইটের আপডেট করা সম্পূর্ণ HTML।
2) worker/publisher-worker-v2.1-dual-builder.js — বর্তমান Login, Google Sign-In, D1, PWA Publish API অক্ষুণ্ণ রেখে APK Build API যুক্ত Worker।
3) .github/workflows/build-game-apk.yml — GitHub Actions Cloud APK Build workflow।
4) apk-builder/ — Android WebView APK project; প্রতিটি গেমের আলাদা applicationId ও নিজস্ব icon তৈরি হবে।
5) docs/ — সেটআপ ও টেস্ট নির্দেশনা।

গুরুত্বপূর্ণ সীমাবদ্ধতা:
- APK Cloud Build GitHub Actions-এ সম্পন্ন হয়। এই প্যাকেজে APK আগে থেকে তৈরি নেই।
- APK হলো debug-signed test APK; Play Store প্রকাশের জন্য পরে release keystore দিয়ে signed release build দরকার।
- Dashboard record ও ZIP Blob এই browser-এর IndexedDB-তে থাকে। Browser/App Data clear করলে স্থানীয় Dashboard data হারাতে পারে। Cloud backup পরবর্তী ধাপ।
- GitHub Pages URL deploy workflow শেষ হওয়ার আগে সাময়িক 404 দেখাতে পারে। Pages deploy সফল হওয়ার পর URL খুলবে।
- গেমে বাইরের CDN/remote assets থাকলে সেগুলো offline-এ কাজ নাও করতে পারে। Offline-এর জন্য assets local bundle করতে হবে।

শুরু করার আগে backup:
বর্তমান GitHub index.html এবং Cloudflare Worker source আলাদা করে নিরাপদে রেখে দাও।

প্রথমে GitHub:
1. Repository fx-fackgamer/aether-mine-code-studio খুলে root-এর index.html Replace করে এই ZIP-এর index.html upload/commit করো।
2. .github/workflows/ নামে folder না থাকলে তৈরি করো। build-game-apk.yml ফাইলটি .github/workflows/build-game-apk.yml path-এ upload করো।
3. apk-builder/ folder-এর সব ফাইল একই path structure-এ upload করো।
4. Repository Settings → Actions → General → Workflow permissions-এ Read and write permissions চালু করো (Release asset প্রকাশের জন্য)।
5. Settings → Pages-এ GitHub Actions source আগের মতোই রাখো।

তারপর Cloudflare Worker:
1. বর্তমান aether-mine-pwa-publisher Worker-এ আগে Backup/Download করে রাখো। নতুন Worker তৈরি কোরো না।
2. এই ZIP-এর worker/publisher-worker-v2.1-dual-builder.js সম্পূর্ণ কোড দিয়ে বর্তমান Worker code Replace করে Deploy করো।
3. আগের সব Environment Variables, Secrets ও D1 DB binding অপরিবর্তিত রাখো। বিশেষ করে DB, ALLOWED_ORIGIN, GITHUB_OWNER, GITHUB_REPO, GITHUB_BRANCH, PAGES_BASE_URL, GOOGLE_CLIENT_ID, APP_URL, GITHUB_TOKEN, RESEND_API_KEY।
4. GITHUB_TOKEN হলো Secret; এতে target repository-তে Contents: Read and write এবং Metadata: Read permissions থাকতে হবে, যাতে Worker PWA commit ও repository_dispatch করতে পারে। Token কখনো ওয়েবসাইটের input field-এ দেবে না।
5. Worker /health খুলে version 2.1.0 দেখো।

ওয়েবসাইটে:
1. Game Installer-এ Backend URL হিসেবে একই Worker URL দাও।
2. Google OAuth Client ID public value আগের মতো সেট করো; Google Client Secret নয়।
3. Google Sign-In বা Username/Email দিয়ে verified account-এ Login করো।
4. Test game Generate করো। AETHER MINE loading চলবে যতক্ষণ PWA Publish ও APK Cloud Build status পাওয়া যায়। ZIP ডাউনলোড হবে; APK তৈরি হলে APK download link খুলবে এবং Dashboard-এ game entry থাকবে।

Cloud Build:
- Worker /apk/build endpoint repository_dispatch পাঠায়।
- GitHub Actions games/<slug>/ PWA files থেকে Android WebView APK তৈরি করে।
- প্রতিটি game-এর আলাদা applicationId হয়; একই Game Name বা icon অন্য গেম overwrite করে না।
- APK Release tag apk-<buildId> এ aether-game.apk নামে রাখা হয়।
- Worker /apk/status endpoint Release asset দেখে ready/failed status দেয়।

নিরাপত্তা:
- /publish, /apk/build এবং /apk/status verified account session চায়।
- Worker GitHub token বা Google Client Secret browser-এ প্রকাশ করে না।
- Production-এ Cloudflare Rate Limiting/WAF চালু করা উচিত।
