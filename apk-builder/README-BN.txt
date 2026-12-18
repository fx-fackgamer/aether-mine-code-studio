AETHER MINE Android APK Cloud Builder

এই Android WebView wrapper-এ games/<slug>/ থেকে প্রকাশিত PWA ফাইল কপি করে assets/game/ এ রাখা হয়। GitHub Actions Gradle দিয়ে Debug APK তৈরি করে GitHub Release-এ aether-game.apk নামে প্রকাশ করে।

APK টি Android test/install-এর জন্য debug-signed। Play Store-এ প্রকাশের আগে নিজের release keystore দিয়ে signed release build, package id, app icon, privacy policy এবং Play policy review করতে হবে।

