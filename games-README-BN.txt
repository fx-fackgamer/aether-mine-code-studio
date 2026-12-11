AETHER PLAY — গেম যোগ করার নিয়ম

১. GitHub Repository-এর Root-এ games নামে Folder তৈরি করুন।
২. প্রতিটি গেমের জন্য games-এর ভিতরে ছোট হাতের ইংরেজি slug দিয়ে আলাদা Folder তৈরি করুন।
   উদাহরণ: games/my-first-game/
৩. প্রতিটি গেম ফোল্ডারে অন্তত এই ফাইলগুলো রাখুন:
   - index.html
   - manifest.webmanifest
   - icons/icon-192.png (ঐচ্ছিক কিন্তু সুপারিশকৃত)
৪. manifest.webmanifest-এ name, description এবং icons সঠিকভাবে দিন। Icon path গেম ফোল্ডারের তুলনায় relative হতে হবে, যেমন ./icons/icon-192.png।
৫. GitHub-এ Commit করুন। Deploy workflow স্বয়ংক্রিয়ভাবে games ফোল্ডার স্ক্যান করে aether-play-library.json তৈরি করবে।
৬. Deploy শেষ হলে গেমটি AETHER PLAY-তে OPEN হিসেবে দেখা যাবে।
৭. games-এর ভিতর থেকে কোনো গেমের ফোল্ডার Delete করলে পরবর্তী Deploy-এ সেটি Library থেকে বাদ যাবে।

Offline:
প্রতিটি গেম প্রথমবার Internet থাকা অবস্থায় OPEN করে সম্পূর্ণ Load হতে দিন। একই-origin static assets ও খোলা game page cache হবে। External CDN/API বা remote server-নির্ভর ফিচার offline-এ কাজ নাও করতে পারে।

নিরাপত্তা:
শুধু Repository-তে Write access থাকা ব্যক্তি গেম যোগ/পরিবর্তন/মুছতে পারবে। Public GitHub Repository হলে গেমের source code public থাকবে।
