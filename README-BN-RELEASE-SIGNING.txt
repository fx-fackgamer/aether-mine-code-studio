AETHER MINE — RELEASE SIGNING SETUP

এই প্যাচটি APK Builder-কে Debug APK-এর বদলে Release APK তৈরি করতে প্রস্তুত করে। Release APK তৈরি হওয়ার আগে GitHub Repository Settings-এ নিচের চারটি Actions Secret যোগ করতে হবে:

1) AETHER_RELEASE_KEYSTORE_BASE64
2) AETHER_RELEASE_STORE_PASSWORD
3) AETHER_RELEASE_KEY_ALIAS
4) AETHER_RELEASE_KEY_PASSWORD

গুরুত্বপূর্ণ নিরাপত্তা:
- Keystore (.jks), private key বা password কখনো GitHub repository-তে commit করবেন না।
- ZIP/README/কোডে password লিখবেন না।
- Keystore-এর একাধিক encrypted/offline backup নিজের নিরাপদ স্থানে রাখুন।
- Keystore হারালে ভবিষ্যতে একই Android applicationId-এর নতুন APK দিয়ে আগের Release APK আপডেট করা নাও যেতে পারে।
- Password ভুলে গেলে একই key দিয়ে নতুন build করা সম্ভব নাও হতে পারে।
- Debug-signed পুরোনো APK-এর ওপর Release-signed APK সরাসরি update নাও হতে পারে; পরীক্ষার প্রয়োজনে পুরোনো app uninstall করতে হতে পারে, এতে তার local data মুছে যেতে পারে।

Keystore তৈরি:
Android Studio/Java JDK-সহ কম্পিউটারে keytool দিয়ে একটি RSA 2048-bit keystore তৈরি করুন। Alias এবং passwords আপনি নিজে নির্ধারণ করবেন। Google Android Developers-এর official signing guide অনুসরণ করুন:
https://developer.android.com/studio/publish/app-signing

তারপর keystore-কে Base64 string-এ রূপান্তর করে AETHER_RELEASE_KEYSTORE_BASE64 secret-এ দিন; বাকি তিনটি secret-এ যথাক্রমে store password, alias ও key password দিন। GitHub: Repository → Settings → Secrets and variables → Actions → New repository secret.

প্রথম Release build-এর আগে secret-গুলো ঠিকভাবে যোগ না করলে workflow নিরাপত্তার কারণে Debug APK-তে fallback করবে না; বরং build বন্ধ করবে।

এই প্যাচে কোনো keystore বা password অন্তর্ভুক্ত নেই। GitHub Actions-এর সফল build ও APK signature verification না হওয়া পর্যন্ত Release Signing-কে সম্পূর্ণ কার্যকর বলে ধরে নেবেন না.
