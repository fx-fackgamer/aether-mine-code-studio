# AETHER MINE CRAFT — Secure Game Build Control & Live CI Integration

## নতুন Storage Architecture
- C/C++ Project ও Assets শুধু আলাদা Private GitHub Repository-তে থাকবে: `fx-fackgamer/aether-mine-craft-build-storage`।
- Public Website Repository-তে ব্যবহারকারীর Project Source বা Assets commit হবে না।
- Cloudflare Worker GitHub Contents API ব্যবহার করে Private Repository-তে package upload/download করবে।
- Private Storage Token শুধু Cloudflare Worker-এ থাকবে; Browser বা GitHub Actions Runner-এ যাবে না।
- Runner Worker-এর `/craft/build/package` endpoint থেকে package নেবে; এর জন্য `CRAFT_BUILD_FETCH_SECRET` লাগবে।
- Terminal build status browser poll করলে Worker private package মুছে দেবে। Browser আগে বন্ধ হয়ে গেলে package private repository-তে থেকে যেতে পারে; stale `craft-builds/*.json` ফাইল সময় সময় মুছে দেবে।

## ধাপ ১ — Cloudflare Worker Secrets
Cloudflare Dashboard → Workers & Pages → `aether-mine-pwa-publisher` → Settings → Variables and Secrets খোলো।

নিচের Secret-গুলো যোগ করো:
- `GITHUB_TOKEN`: Main Website Repository-এর Actions API ব্যবহারের বিদ্যমান Token। Actions: Read and write permission থাকতে হবে। বিদ্যমান `/publish` route ব্যবহার করলে প্রয়োজনীয় Contents permission অক্ষত রাখবে।
- `CRAFT_STORAGE_GITHUB_TOKEN`: সদ্য তৈরি Fine-grained Token। এটি শুধু `aether-mine-craft-build-storage` Repository-তে সীমাবদ্ধ থাকবে; Contents: Read and write, Metadata: Read-only।
- `CRAFT_BUILD_FETCH_SECRET`: আলাদা random secret, কমপক্ষে ৩২ অক্ষর। একই value Cloudflare Worker এবং Main Repository-এর GitHub Actions Secret-এ বসাতে হবে।

Token/Secret কোনো source file-এ লিখবে না, Chat-এ পাঠাবে না, Screenshot-এ দেখাবে না।

## ধাপ ২ — Worker Variables
Worker → Settings → Variables and Secrets → Variables-এ এগুলো যোগ/যাচাই করো:
- `CRAFT_STORAGE_OWNER` = `fx-fackgamer`
- `CRAFT_STORAGE_REPO` = `aether-mine-craft-build-storage`
- `CRAFT_STORAGE_BRANCH` = `main`

এই তিনটি value `wrangler.toml`-এও আছে। কোনো Token value `wrangler.toml`-এ বসাবে না।

## ধাপ ৩ — GitHub Actions Secret
Main Website Repository `fx-fackgamer/aether-mine-code-studio` খোলো: Settings → Secrets and variables → Actions → New repository secret।
- Name: `CRAFT_BUILD_FETCH_SECRET`
- Secret: Worker-এ সেট করা একই random value।
`CRAFT_STORAGE_GITHUB_TOKEN` Main Repository Actions Secret-এ যোগ করবে না; এটি শুধু Worker-এর Secret।

## ধাপ ৪ — D1 Migration
বিদ্যমান Cloudflare D1 database `aether-mine-accounts`-এ একবার `database/CRAFT-CLOUD-BUILDS-MIGRATION.sql` Apply করো। Dashboard → Storage & databases → D1 → `aether-mine-accounts` → Console/SQL Console থেকে SQL file-এর content execute করো। Worker-এ বিদ্যমান D1 binding-এর নাম `DB` থাকতে হবে। Migration-এর আগে সঠিক database নিশ্চিত করো।

## ধাপ ৫ — Worker Deploy
1. Worker `aether-mine-pwa-publisher`-এ নতুন source `worker/publisher-worker-v2.1.1.js` deploy করো।
2. বিদ্যমান `DB` binding অক্ষত রাখো।
3. উপরের তিনটি Secret এবং তিনটি Variable ঠিক আছে নিশ্চিত করো।
4. `/health` endpoint-এ version `2.8.0` দেখা উচিত।
5. এই সংস্করণ CRAFT package-এর জন্য R2 ব্যবহার করে না; R2 bucket বা binding প্রয়োজন নেই।

## Workflow
ZIP-এর `github/workflows/` ফাইলগুলো GitHub Repository-তে প্রকৃত `.github/workflows/` directory-তে রাখতে হবে। `craft-c-game-build.yml` এবং `craft-cpp-game-build.yml` উভয় workflow `incoming` manual build সমর্থন করে। Browser Cloud Build হলে Worker private storage থেকে package runner-কে দেয়।

## Security ও Limits
- Browser build/status/cancel-এর জন্য verified AETHER MINE Account login প্রয়োজন।
- D1 user ownership check অন্য Account-এর Build দেখা বা cancel করা আটকায়।
- প্রতি Account-এ rolling ১ ঘণ্টায় সর্বোচ্চ ৪টি Build।
- সর্বোচ্চ ১২৮টি ফাইল; decoded total project ৫ MB; প্রতিটি source/header সর্বোচ্চ ২ MB; JSON request সর্বোচ্চ ৮ MB।
- Storage Token শুধু নির্দিষ্ট Private Repository-তে সীমাবদ্ধ এবং Browser/Runner-এ প্রকাশিত হয় না।
- প্রতিটি Build-এর জন্য আলাদা temporary branch (`craft-build-cb_...`) তৈরি হয়; package থাকে `craft-builds/<build_id>.json` path-এ। Terminal build status poll হলে Worker branch delete করে। Branch delete করলে branchটি আর repository-র default branch থেকে দেখা যায় না; Git hosting-এর internal garbage collection কখন সম্পূর্ণ হবে তা আমরা নিয়ন্ত্রণ করতে পারি না। Token-এর expiration-এর আগে নতুন Token তৈরি করে Worker Secret আপডেট করতে হবে।

## পরীক্ষা
1. C/C++ Studio Project Save করো।
2. Build Config-এ Web Game এবং raylib নির্বাচন করো।
3. Verified AETHER MINE Account-এ login করো।
4. Cloud Game Build / Secure Cloud Build চালাও।
5. GitHub Actions Details থেকে Build Log দেখো। প্রথমে ছোট C Project, তারপর ছোট C++ Project দিয়ে পরীক্ষা করো।

## গুরুত্বপূর্ণ
এই ZIP-এর local/static checks সফল হলেও Cloudflare Worker ও GitHub-এর live integration deploy করার পরই নিশ্চিত হবে। Live C এবং C++ Build সফল না হওয়া পর্যন্ত Phase C শুরু করবে না।
