AETHER MINE — LOADING SCREEN FIX V2
===================================

এই ZIP-এ শুধু পরিবর্তিত ফাইলগুলো আছে। মূল Repository-এর একই Path-এ Replace করুন।

ফাইল ও Path:
1. index.html
2. sw.js
3. aether-publisher-session-v2/generator/pwa-package-generator.js
4. apk-builder/app/src/main/java/com/aethermine/game/MainActivity.java
5. games/ha-op3dmkwds7/index.html
6. games/ha-op3dmkwds7/sw.js

কী পরিবর্তন:
- PWA/ZIP package shell-এর Loading Screen সর্বোচ্চ ২ সেকেন্ডে সরবে।
- Local iframe game-এর ভেতরের প্রচলিত loading overlay-ও ২ সেকেন্ডে সরবে।
- Three.js অনুপস্থিত থাকলে অনন্ত Loading-এর বদলে Retry-সহ Error Message দেখাবে।
- APK WebView-এ একই loader-release fallback যোগ হয়েছে; page finish এবং app start-এর ২ সেকেন্ডের fallback দুটোই আছে।
- Website ও test PWA service-worker cache version bump করা হয়েছে, যাতে পুরোনো HTML আটকে না থাকে।

Deploy ও Test:
1. ZIP Extract করুন।
2. উপরের ৬টি ফাইল Repository-তে একই Path-এ Replace করুন।
3. Commit ও Push করুন।
4. GitHub Actions-এ Pages deployment সফল হওয়া পর্যন্ত অপেক্ষা করুন।
5. PWA-তে পুরোনো cached version এলে Chrome-এ site data/cache refresh করে আবার খুলুন।
6. APK পরীক্ষা করতে নতুন Build ID দিয়ে নতুন APK build করুন।
7. ZIP/PWA package পরীক্ষা করতে Installer থেকে নতুন package তৈরি করুন। পুরোনো ZIP-এ নতুন code নিজে থেকে আসবে না।

গুরুত্বপূর্ণ সীমাবদ্ধতা:
- Cross-origin URL-এর ভেতরের নিজস্ব loading overlay PWA browser shell থেকে সরাসরি নিয়ন্ত্রণ করা যায় না; browser same-origin security এটি আটকায়। Local game HTML এবং APK WebView-তে native-side fallback প্রয়োগ করা হয়েছে।
- Android SDK/Gradle এই পরীক্ষার পরিবেশে নেই, তাই APK build চালানো যায়নি। Java source-এ compiler syntax error পাওয়া যায়নি; Android SDK classes অনুপস্থিত থাকায় পূর্ণ compilation করা সম্ভব হয়নি।
- Node.js দিয়ে website/package generator ও সংশ্লিষ্ট HTML inline JavaScript syntax check সফল হয়েছে।
