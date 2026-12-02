AETHER MINE CODE STUDIO V3 — PWA package

ফাইলগুলো একই ফোল্ডারের গঠন বজায় রেখে HTTPS-সমর্থিত static hosting-এ আপলোড করুন।
প্রধান ফাইল: index.html
PWA manifest: manifest.webmanifest
Offline cache: sw.js
Icons: icons/

প্রথমবার ওয়েবসাইট অনলাইনে খুললে Service Worker মূল ফাইলগুলো cache করবে। এরপর সমর্থিত ব্রাউজারে offline-এ খোলা যাবে। IndexedDB-তে সংরক্ষিত project ডেটা একই browser/device-এ থাকে; অন্য ফোনে স্বয়ংক্রিয়ভাবে sync হয় না।

ইনস্টল: Chrome Android-এ Install App বাটন দেখালে সেটি চাপুন। না দেখালে Chrome menu > Add to Home screen / Install app ব্যবহার করুন।
PWA install ও Service Worker-এর জন্য HTTPS (অথবা localhost) প্রয়োজন।
