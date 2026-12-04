AETHER MINE CODE STUDIO V3 — PWA package

ফাইলগুলো একই ফোল্ডারের গঠন বজায় রেখে HTTPS-সমর্থিত static hosting-এ আপলোড করুন।
প্রধান ফাইল: index.html
PWA manifest: manifest.webmanifest
Offline cache: sw.js
Icons: icons/

প্রথমবার ওয়েবসাইট অনলাইনে খুললে Service Worker মূল ফাইলগুলো cache করবে। এরপর সমর্থিত ব্রাউজারে offline-এ খোলা যাবে। IndexedDB-তে সংরক্ষিত project ডেটা একই browser/device-এ থাকে; অন্য ফোনে স্বয়ংক্রিয়ভাবে sync হয় না।

ইনস্টল: Chrome Android-এ Install App বাটন দেখালে সেটি চাপুন। না দেখালে Chrome menu > Add to Home screen / Install app ব্যবহার করুন।
PWA install ও Service Worker-এর জন্য HTTPS (অথবা localhost) প্রয়োজন।


AETHER MINE CODE STUDIO V3 — PWA GAME PUBLISHING (বাংলা)

এই সংস্করণে কী যুক্ত হয়েছে
1. Main Applied-এর তিন-ডট > Install থেকে Game Installer খুলবে।
2. Gallery থেকে Game Icon নির্বাচন করা যাবে (সর্বোচ্চ 2 MB)।
3. Game Name, Description এবং optional Developer Email দেওয়া যাবে।
4. SAVE DETAILS & EXPORT PWA ZIP চাপলে আলাদা Game PWA package ZIP ডাউনলোড হবে।
5. ZIP-এর মধ্যে থাকবে:
   - index.html (তোমার HTML/CSS/JS গেম + AETHER MINE startup splash)
   - manifest.webmanifest
   - sw.js (offline app-shell cache)
   - icons/icon-192.png
   - icons/icon-512.png
   - README-BN.txt
6. Game-এর তথ্য Dashboard-এ থাকবে। তিন-ডট > About-এ বিবরণ/তারিখ/URL দেখা যাবে।
7. তিন-ডট > Set Published URL দিয়ে Deploy করা গেমের HTTPS URL সংরক্ষণ করা যাবে।
8. Open Game PWA দিয়ে আলাদা PWA page খোলা যাবে।

গুরুত্বপূর্ণ: Export ZIP মানেই গেম ইতিমধ্যে ফোনে Install হয়েছে এমন নয়।
প্রতিটি Game PWA-কে HTTPS-এ প্রকাশ করতে হবে। এই ওয়েবসাইটের ব্রাউজার থেকে GitHub repository-তে নিজে নিজে ফাইল লিখে Deploy করা যায় না; তাই Cloudflare Worker বা GitHub token ব্যবহার না করে নিরাপদ পদ্ধতি হিসেবে ZIP export + manual GitHub Pages upload রাখা হয়েছে।

প্রতিটি গেম Publish করার নিয়ম
A. Game Installer-এ ZIP Export করো।
B. ZIP extract করো।
C. GitHub-এর public Pages repository (fx-fackgamer/aether-mine-code-studio) খোলো।
D. games/<game-slug>/ নামে folder তৈরি করো।
E. ZIP-এর index.html, manifest.webmanifest, sw.js, README-BN.txt এবং icons folder-এর দুই PNG ওই folder-এ upload করো।
F. Commit করো এবং Actions > Deploy workflow Success হওয়া পর্যন্ত অপেক্ষা করো।
G. গেমের URL হবে:
   https://fx-fackgamer.github.io/aether-mine-code-studio/games/<game-slug>/
H. Dashboard > তিন-ডট > Set Published URL-এ URL সংরক্ষণ করো।
I. Open Game PWA চাপো। Chrome menu > Install app / Add to Home screen ব্যবহার করো, অথবা গেম পেজের Install Game button ব্যবহার করো।

Offline সীমাবদ্ধতা
- PWA shell, generated index, manifest ও icons cache হয়।
- গেমের কোডে যদি remote CDN, remote image, remote model, remote audio বা অন্য external file থাকে, সেগুলো offline নাও চলতে পারে।
- সম্পূর্ণ Offline game চাইলে প্রয়োজনীয় assets গেমের সঙ্গে local/bundled রাখতে হবে।
- Landscape/Portrait support গেমের নিজস্ব code এবং device orientation settings-এর ওপর নির্ভর করবে।

Uninstall
Dashboard থেকে Remove করলে শুধু Dashboard-এর record মুছবে। Android/Chrome-এ সত্যিকারের installed PWA uninstall করতে ফোনের App info বা Chrome-এর installed apps তালিকা থেকে uninstall করতে হবে। ওয়েবসাইট অন্য origin/path-এর PWA-কে দূর থেকে uninstall করতে পারে না।

আগের Code Editor, Project Manager, Main Applied, Game Runner ও Website PWA ফিচারগুলো রাখা হয়েছে।
