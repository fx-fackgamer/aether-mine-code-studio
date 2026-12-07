AETHER MINE CODE STUDIO V3 — PWA GAME PUBLISHER V2

এই ZIP-এ মূল ওয়েবসাইটের আপডেটেড index.html এবং প্রয়োজনীয় PWA ফাইল রয়েছে।

নতুন সংযোজন:
- Large code paste handling এবং dynamic line numbers
- Run preview UI update-এর পর শুরু হয়
- Dashboard-এ generated ZIP সংরক্ষণ
- Dashboard > ⋮ > File Show থেকে ZIP file list এবং Download ZIP
- Dashboard > ⋮ > Install Again
- Generated game ZIP-এ GitHub Actions Pages workflow
- Generate-এর পরে With Mobile / With GitHub নির্বাচন

গুরুত্বপূর্ণ:
With Mobile চালাতে Cloudflare Publisher Worker URL এবং PUBLISHER_ACCESS_KEY প্রয়োজন।
With GitHub বোতাম GitHub-এর New Repository পেজ খোলে। GitHub নিরাপত্তার কারণে ওয়েবসাইট নিজে থেকে ব্যবহারকারীর লগইন/অনুমতি ছাড়া repository তৈরি বা ফাইল আপলোড করতে পারে না; ব্যবহারকারীকে GitHub-এ sign in করে ZIP-এর সব ফাইল upload ও commit করতে হবে।

পুরোনো ফিচার:
Code Editor, Project Manager, Preview, Main Applied, Dashboard, PWA Installer এবং offline PWA।


UPDATE 1.0.6: Large-code preview diagnostics and GitHub Pages workflow visibility copy are included in this release. The actual workflow remains at .github/workflows/deploy-pages.yml.

Workflow note (Update 1.0.6): The GitHub Pages workflow is included at .github/workflows/deploy-pages.yml. Some Android file managers hide dot-prefixed folders; use WORKFLOW-SETUP-BN.txt and the visible WORKFLOW-DEPLOY-PAGES-COPY.yml copy if needed.
