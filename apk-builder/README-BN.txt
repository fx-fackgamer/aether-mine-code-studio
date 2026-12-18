AETHER MINE Android APK Cloud Builder

এই Android WebView wrapper-এ games/<slug>/ থেকে প্রকাশিত PWA ফাইল কপি করে assets/game/ এ রাখা হয়। GitHub Actions Gradle দিয়ে signed Release APK তৈরি করে GitHub Release-এ aether-game.apk নামে প্রকাশ করে।

APK signing:
- APK Builder এখন AETHER_RELEASE_KEYSTORE_BASE64, AETHER_RELEASE_STORE_PASSWORD, AETHER_RELEASE_KEY_ALIAS এবং AETHER_RELEASE_KEY_PASSWORD GitHub Actions secrets ব্যবহার করে।
- এই secrets-গুলো AAB Builder-এর জন্য ব্যবহৃত একই স্থায়ী release keystore-এর হতে হবে, যাতে একই developer signing identity বজায় থাকে।
- কোনো keystore/password কখনো Repository-তে commit করবেন না।
- প্রতিটি build-এ GitHub Actions run number দিয়ে versionCode নির্ধারিত হয়।

Loading:
- Android AETHER MINE splash screen এখন WebView-এর outer page এবং nested local game/Three.js readiness যাচাই না করে সরবে না।
- Activity পুনরায় তৈরি হলে WebView-এর state restore করার চেষ্টা করে, যাতে অকারণে game reload না হয়।
- সর্বোচ্চ ৩৫ সেকেন্ড পরে fallback হিসেবে splash সরবে, যাতে network/game error হলে screen স্থায়ীভাবে আটকে না থাকে।

Google Play Protect:
- নতুন বা Play Store-এর বাইরে থেকে ইনস্টল করা APK-তে Google Play Protect “App blocked to protect your device” সতর্কতা দেখাতে পারে, কারণ Google ওই signing identity/app সম্পর্কে পর্যাপ্ত reputation বা Play Store verification পায়নি।
- এটি APK-এর loading code দিয়ে বন্ধ করা যায় না এবং নিরাপত্তা সতর্কতা bypass করার চেষ্টা করা হবে না।
- স্থায়ী release signing একই developer identity বজায় রাখতে সাহায্য করে, কিন্তু প্রথমবারের সতর্কতা সম্পূর্ণ দূর হওয়ার নিশ্চয়তা দেয় না।
- সাধারণ ব্যবহারকারীদের জন্য সবচেয়ে নির্ভরযোগ্য বিতরণপথ হলো Google Play Console-এ AAB প্রকাশ করা এবং Play App Signing ব্যবহার করা।

Play Store-এ প্রকাশের আগে package id, app icon, privacy policy এবং Play policy review করতে হবে।
