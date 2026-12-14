/* AETHER MINE PWA Package Generator — browser-side helper.
 * Generates the six files accepted by the Publisher Worker.
 * Call: await AetherPwaGenerator.create({slug,name,description,gameHtml,themeColor})
 * Returns: { files, downloadZipNotIncluded: true } — files are ready for /publish.
 * PNG icons are generated locally with Canvas; no third-party library required.
 */
(function (root) {
  'use strict';
  const REQUIRED = ['index.html','manifest.webmanifest','sw.js','icons/icon-192.png','icons/icon-512.png','README-BN.txt'];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function slugify(value) {
    const s = String(value || '').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,48);
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s)) throw new Error('Game name must produce a valid URL slug.');
    return s;
  }
  function iconData(size, title, theme) {
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createLinearGradient(0,0,size,size); grad.addColorStop(0,theme); grad.addColorStop(1,'#06101f');
    ctx.fillStyle=grad; ctx.fillRect(0,0,size,size);
    ctx.strokeStyle='#55d9ff'; ctx.lineWidth=Math.max(3,size*.018); ctx.strokeRect(size*.07,size*.07,size*.86,size*.86);
    ctx.fillStyle='#ffffff'; ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.font=`900 ${Math.floor(size*.34)}px system-ui,sans-serif`; ctx.fillText('AM',size/2,size*.43);
    ctx.font=`700 ${Math.floor(size*.075)}px system-ui,sans-serif`;
    const short=String(title||'GAME').toUpperCase().slice(0,14); ctx.fillText(short,size/2,size*.72);
    return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('Icon generation failed.')),'image/png'));
  }
  function toBase64(blob) {
    return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result).split(',')[1]);r.onerror=reject;r.readAsDataURL(blob);});
  }
  async function create(options) {
    if (!options || typeof options.gameHtml !== 'string' || !options.gameHtml.trim()) throw new Error('gameHtml is required.');
    const slug=slugify(options.slug || options.name), name=String(options.name||'').trim();
    if(!name || name.length>80) throw new Error('Game name must be 1–80 characters.');
    const description=String(options.description||'').slice(0,240), theme=/^#[0-9a-f]{6}$/i.test(options.themeColor||'')?options.themeColor:'#07182b';
    const boot = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="${theme}"><meta name="description" content="${esc(description)}"><link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="icons/icon-192.png"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"><title>${esc(name)}</title><style>*{box-sizing:border-box}html,body{margin:0;width:100%;height:100%;background:${theme};color:white;font-family:system-ui,sans-serif}#am-splash{position:fixed;inset:0;z-index:99999;display:grid;place-content:center;text-align:center;background:radial-gradient(circle at 50% 35%,#123d63 0,#07182b 58%,#030b14 100%);transition:opacity .28s}#am-splash .logo{font-size:clamp(28px,8vw,54px);font-weight:900;letter-spacing:.12em;color:#eafaff;text-shadow:0 0 24px #1dbfff}#am-splash .game{margin-top:12px;font-size:14px;letter-spacing:.16em;color:#9ceaff}#am-splash .bar{height:4px;width:150px;margin:22px auto 14px;background:#244766;overflow:hidden;border-radius:9px}#am-splash .bar:after{content:'';display:block;width:40%;height:100%;background:#24a8e8;animation:load 1.1s infinite ease-in-out}@keyframes load{from{transform:translateX(-110%)}to{transform:translateX(260%)}}#game-root{width:100%;height:100%;opacity:0;transition:opacity .25s}#game-root.ready{opacity:1}</style></head><body><div id="am-splash"><div class="logo">AETHER MINE</div><div class="game">${esc(name)}</div><div class="bar"></div></div><main id="game-root">${options.gameHtml}</main><script>const reveal=()=>{const s=document.getElementById('am-splash'),r=document.getElementById('game-root');if(r)r.classList.add('ready');if(s){s.style.opacity='0';s.style.pointerEvents='none';setTimeout(()=>s.remove(),300)}};
const releaseGameLoader=()=>{const l=document.querySelector('#loading,#loader,#loadingScreen,#loading-screen,.loading-screen,.loading-overlay,.splash-screen');if(!l)return;const e=document.querySelector('#err,#error,#errorMessage,.error-message');let msg=e&&e.textContent?e.textContent.trim():'';if(!msg&&document.querySelector('canvas')&&document.querySelector('script[src*="three"]')&&!window.THREE)msg='Three.js লোড হয়নি। Internet connection পরীক্ষা করে Retry চাপুন।';if(msg){l.innerHTML='<div style="max-width:340px;padding:24px;text-align:center;color:#fff;font:14px system-ui;background:#102b45;border:1px solid #426783;border-radius:16px"><b style="font-size:18px">Game could not start</b><p></p><button onclick="location.reload()" style="padding:11px 18px;border:0;border-radius:9px;background:#168bd2;color:white;font-weight:700">Retry</button></div>';const p=l.querySelector('p');if(p)p.textContent=msg;l.style.cssText='position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 50% 35%,#123d63 0,#07182b 58%,#030b14 100%)';}else l.style.setProperty('display','none','important');};
window.addEventListener('load',reveal,{once:true});setTimeout(reveal,2000);setTimeout(releaseGameLoader,2000);if('serviceWorker'in navigator){window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));}</script></body></html>`;
    const manifest={id:`./${slug}/`,name,short_name:name.slice(0,20),description,start_url:'./index.html',scope:'./',display:'standalone',orientation:'any',background_color:theme,theme_color:theme,icons:[{src:'icons/icon-192.png',sizes:'192x192',type:'image/png',purpose:'any maskable'},{src:'icons/icon-512.png',sizes:'512x512',type:'image/png',purpose:'any maskable'}]};
    const sw=`const CACHE='aether-mine-${slug}-v1';const CORE=['./','./index.html','./manifest.webmanifest','./icons/icon-192.png','./icons/icon-512.png'];self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting())));self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('aether-mine-${slug}-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==self.location.origin)return;e.respondWith(caches.match(e.request).then(hit=>hit||fetch(e.request).then(res=>{if(res.ok){const copy=res.clone();caches.open(CACHE).then(c=>c.put(e.request,copy));}return res;}).catch(()=>caches.match('./index.html'))));});`;
    const [i192,i512]=await Promise.all([iconData(192,name,theme),iconData(512,name,theme)]);
    const readme=`AETHER MINE PWA GAME\nName: ${name}\nSlug: ${slug}\nDescription: ${description}\n\nPublished as an installable Progressive Web App. Open the game URL in a supported browser and choose Install app / Add to Home Screen.\nThe AETHER MINE launch screen is included in index.html.\n`;
    const files=[
      {path:'index.html',encoding:'utf-8',content:boot},
      {path:'manifest.webmanifest',encoding:'utf-8',content:JSON.stringify(manifest,null,2)},
      {path:'sw.js',encoding:'utf-8',content:sw},
      {path:'icons/icon-192.png',encoding:'base64',content:await toBase64(i192)},
      {path:'icons/icon-512.png',encoding:'base64',content:await toBase64(i512)},
      {path:'README-BN.txt',encoding:'utf-8',content:readme}
    ];
    if(files.length!==REQUIRED.length) throw new Error('Internal package validation failed.');
    return {slug,name,description,files};
  }
  root.AetherPwaGenerator={create,slugify,requiredFiles:REQUIRED.slice()};
})(window);
