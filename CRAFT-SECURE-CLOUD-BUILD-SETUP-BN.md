# AETHER MINE CRAFT — Secure Game Build Control & Live CI Integration

## নতুন API
- `POST /craft/build` — verified session দিয়ে C/C++ project private R2 storage-এ upload করে GitHub Actions dispatch।
- `GET /craft/build/status?buildId=...` — GitHub Actions run/job/step status polling।
- `POST /craft/build/cancel` — GitHub Actions run cancellation request।
- `GET /craft/build/package?buildId=...` — GitHub runner-এর জন্য private package download; shared secret ছাড়া কাজ করে না।

## নিরাপত্তা নকশা
- User source/assets public GitHub repository-তে commit হয় না; private Cloudflare R2 bucket-এ রাখা হয়।
- Browser-এ GitHub token বা package-fetch secret নেই। GitHub token কেবল Cloudflare Worker secret `GITHUB_TOKEN`।
- সব browser API endpoint exact `ALLOWED_ORIGIN` এবং verified AETHER MINE session পরীক্ষা করে।
- D1 row-তে `user_id` ownership check; অন্য Account-এর Build ID দেখা/বাতিল করা যায় না।
- প্রতি Account-এ সর্বোচ্চ ৪টি Cloud Build / rolling hour।
- সর্বোচ্চ ১২৮টি project file, ৫ MB decoded total upload, ২ MB প্রতি source/header; JSON request cap ৮ MB।
- GitHub Actions workflow permission `contents: read`; project source build runner-এ compile হয়, repository write permission পায় না।
- Runner package download-এর জন্য `CRAFT_BUILD_FETCH_SECRET` ব্যবহার করে; এটি Cloudflare Worker ও GitHub Actions secret-এ একই value হতে হবে।

## Cloudflare সেটআপ (একবার)
1. Cloudflare R2-তে private bucket তৈরি করো: `wrangler r2 bucket create aether-mine-craft-builds`। Public Development URL চালু করবে না।
2. Worker `aether-mine-pwa-publisher` → Settings → Bindings → R2 Bucket যোগ করো: Variable name `CRAFT_BUILDS`, Bucket `aether-mine-craft-builds`। `wrangler.toml`-এও binding দেওয়া আছে।
3. ৩২+ অক্ষরের random secret তৈরি করো (উদাহরণ: `openssl rand -hex 32`)। Worker secret হিসেবে `wrangler secret put CRAFT_BUILD_FETCH_SECRET` দিয়ে value সেট করো, অথবা Dashboard → Variables and Secrets থেকে যোগ করো।
4. একই value GitHub Repository → Settings → Secrets and variables → Actions → New repository secret-এ `CRAFT_BUILD_FETCH_SECRET` নামে যোগ করো।
5. Worker-এর `GITHUB_TOKEN` secret-এ `Actions: Read and write` permission থাকতে হবে। বিদ্যমান Publisher-এর `/publish` route ব্যবহার অব্যাহত রাখতে `Contents: Read and write`-ও প্রয়োজন হতে পারে।
6. `GITHUB_OWNER`, `GITHUB_REPO`, `GITHUB_BRANCH`, `ALLOWED_ORIGIN` ঠিক আছে নিশ্চিত করো।
7. `database/CRAFT-CLOUD-BUILDS-MIGRATION.sql` একবার বিদ্যমান D1 database-এ Apply করো (Cloudflare D1 Console অথবা `wrangler d1 execute aether-mine-accounts --remote --file=database/CRAFT-CLOUD-BUILDS-MIGRATION.sql`)।
8. `worker/publisher-worker-v2.1.1.js` deploy করো। Dashboard deploy করলে R2 binding এবং secrets অক্ষত আছে নিশ্চিত করো।
9. R2 bucket-এ `craft-builds/` object prefix-এর জন্য ২৪ ঘণ্টা পরে object expiration lifecycle rule যোগ করো; browser বন্ধ হয়ে গেলে terminal cleanup polling নাও হতে পারে।

## GitHub Actions setup
- C ও C++ workflow-এ `build_id` input যুক্ত হয়েছে। Manual repository smoke build-এর জন্য `incoming` default রেখে Run করা যাবে।
- Secure browser build-এ Worker workflow dispatch করবে এবং runner private R2 package endpoint থেকে source/assets ডাউনলোড করবে।
- Workflow-এর `CRAFT_BUILD_FETCH_SECRET` repository secret না থাকলে secure build ব্যর্থ হবে।

## ব্যবহার
1. C/C++ Studio-তে Project খুলে Save করো।
2. Build Config-এ `Web Game` এবং `raylib` নির্বাচন করে Save Configuration করো।
3. Verified AETHER MINE Account-এ Login করো।
4. Editor থেকে `Cloud Game Build` অথবা Run page থেকে `Secure Cloud Build` চাপো।
5. Progress ও GitHub Actions step status দেখো; চলমান Build বাতিল করতে `Cancel Cloud Build` চাপো।
6. সফল/ব্যর্থ Run-এর পূর্ণ log দেখতে `GitHub Actions Details` খুলবে।

## সীমা ও সতর্কতা
- Cloud Build upload size ৫ MB decoded project content; বড় assets হলে আপাতত manual package workflow ব্যবহার করতে হবে।
- Progress প্রতি ৫ সেকেন্ডে GitHub Actions job-step status থেকে আপডেট হয়; এটি compiler-এর প্রতিটি command-এর byte-level progress নয়।
- Cancel asynchronous; GitHub Actions cancellation complete না হওয়া পর্যন্ত status `cancel_requested` থাকতে পারে।
- Terminal Build status poll হলে Worker R2 object delete করে। Poll না হলে lifecycle rule সর্বোচ্চ ২৪ ঘণ্টায় object সরাবে।
- GitHub Actions runner-এ C/C++ source compile হয়; source code execute করার step নেই। Workflow-এর default token `contents: read`-এ সীমাবদ্ধ।
