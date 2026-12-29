/* AETHER MINE CRAFT — Phase B / Step 1
 * Creates a compiler-ready Emscripten/raylib project package from the active CRAFT project.
 * This exports source/header/assets only; it does not claim to run Emscripten in the browser.
 */
(function(w,d){
 'use strict';
 const api=w.AetherCraftProjects, bridge=w.AetherMineCraftBridge;
 if(!api||!bridge){console.error('CRAFT Game Build Package dependencies missing.');return;}
 const enc=new TextEncoder(), $=id=>d.getElementById(id);
 const u16=n=>[n&255,(n>>>8)&255], u32=n=>[n&255,(n>>>8)&255,(n>>>16)&255,(n>>>24)&255];
 const cat=parts=>{const out=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let at=0;parts.forEach(p=>{out.set(p,at);at+=p.length;});return out;};
 const crcTable=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=(c&1)?(0xedb88320^(c>>>1)):(c>>>1);t[n]=c>>>0;}return t;})();
 function crc32(b){let c=0xffffffff;for(let i=0;i<b.length;i++)c=crcTable[(c^b[i])&255]^(c>>>8);return(c^0xffffffff)>>>0;}
 function zip(entries){
  const local=[],central=[];let offset=0;
  for(const e of entries){
   const name=enc.encode(e.name),data=e.data instanceof Uint8Array?e.data:enc.encode(e.data),crc=crc32(data);
   const l=cat([new Uint8Array([80,75,3,4]),new Uint8Array([...u16(20),...u16(0),...u16(0),...u16(0),...u16(0),...u32(crc),...u32(data.length),...u32(data.length),...u16(name.length),...u16(0)]),name,data]);
   const c=cat([new Uint8Array([80,75,1,2]),new Uint8Array([...u16(20),...u16(20),...u16(0),...u16(0),...u16(0),...u16(0),...u32(crc),...u32(data.length),...u32(data.length),...u16(name.length),...u16(0),...u16(0),...u16(0),...u16(0),...u32(0),...u32(offset)]),name]);
   local.push(l);central.push(c);offset+=l.length;
  }
  const cd=cat(central),body=cat(local);
  return cat([body,cd,new Uint8Array([80,75,5,6,...u16(0),...u16(0),...u16(entries.length),...u16(entries.length),...u32(cd.length),...u32(body.length),...u16(0)])]);
 }
 function fromDataUrl(url,path){
  const m=/^data:([^;,]+)?(?:;[^,]*)?;base64,([A-Za-z0-9+/=\s]+)$/i.exec(url);
  if(!m)throw new Error('Asset Base64 data URL অবৈধ: '+path);
  const raw=atob(m[2].replace(/\s/g,'')),out=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i);
  return out;
 }
 function safeName(s){return String(s||'CRAFT-Game').replace(/[^A-Za-z0-9_-]+/g,'-').replace(/^-+|-+$/g,'').slice(0,48)||'CRAFT-Game';}
 function buildPackage(lang){
  const raw=bridge.project(lang);if(!raw)throw new Error('আগে একটি Project তৈরি করে Open করো।');
  const p=api.normalize(raw,lang),cfg=p.buildConfig||{};
  if(cfg.target!=='web-game'||cfg.graphicsBackend!=='raylib')throw new Error('Build Config-এ Build Target = Web Game এবং Graphics Backend = raylib নির্বাচন করে Save করো।');
  if(!['O0','O2','O3'].includes(cfg.optimization||'O0'))throw new Error('বর্তমান Emscripten Build pipeline শুধু O0, O2, O3 সমর্থন করে। Build Config পরিবর্তন করো।');
  const sourceExt=lang==='c'?/\.c$/i:/\.(cpp|cc|cxx)$/i;
  const sources=Object.keys(p.files).filter(path=>sourceExt.test(path)).sort();
  if(!sources.length)throw new Error('Project-এ '+(lang==='c'?'.c':'.cpp/.cc/.cxx')+' Source File নেই।');
  if(!sources.includes(cfg.mainSource||p.mainFile))throw new Error('Build Config-এর Main Source পাওয়া যায়নি।');
  const headers=Object.keys(p.files).filter(path=>/\.(h|hh|hpp|hxx)$/i.test(path));
  const includeDirs=[...new Set([...(cfg.includeDirs||[]),...headers.map(path=>path.includes('/')?path.slice(0,path.lastIndexOf('/')):'.').filter(x=>x!=='.')])];
  for(const dir of includeDirs){if(!Object.keys(p.files).some(path=>path.startsWith(dir+'/')))throw new Error('Include Directory-তে কোনো Project file নেই: '+dir);}
  const assetPaths=Object.keys(p.files).filter(path=>/^assets\//i.test(path)).sort();
  const manifest={projectId:p.id,name:p.name,language:lang,standard:p.standard,sources,includeDirs,defines:Array.isArray(cfg.defines)?cfg.defines:[],assetsDir:assetPaths.length?'assets':'',mainSource:cfg.mainSource||p.mainFile,outputName:cfg.outputName||p.name,optimization:cfg.optimization||'O0',graphicsBackend:'raylib',packageFormat:'AETHER-MINE-CRAFT-GAME-BUILD',packageVersion:1};
  const entries=[{name:'project.json',data:JSON.stringify(manifest,null,2)}];
  for(const path of Object.keys(p.files).sort()){
   const value=p.files[path];
   entries.push({name:path,data:/^assets\//i.test(path)?fromDataUrl(value,path):enc.encode(value)});
  }
  const bytes=zip(entries),blob=new Blob([bytes],{type:'application/zip'}),url=URL.createObjectURL(blob),a=d.createElement('a');
  a.href=url;a.download=safeName(p.name)+'-'+(lang==='c'?'C':'CPP')+'-GAME-BUILD.zip';d.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
  bridge.toast('Game Build Package তৈরি হয়েছে। এটি Emscripten + raylib CI compiler-এর input; Browser-এর মধ্যে সরাসরি compile হয়নি।');
  return {language:lang,sourceCount:sources.length,headerCount:headers.length,assetCount:assetPaths.length,bytes:bytes.length,manifest};
 }
 function open(lang){try{const result=buildPackage(lang);console.info('[CRAFT GAME PACKAGE]',result);}catch(e){bridge.toast('Game Package তৈরি হয়নি: '+e.message);}}
 function mountButtons(){
  ['c','cpp'].forEach(lang=>{
   const panel=$(lang==='c'?'cEditorPanel':'cppEditorPanel'),actions=panel&&panel.querySelector('.craft-explorer-actions');
   if(!actions||actions.querySelector('[data-game-package]'))return;
   const b=d.createElement('button');b.type='button';b.dataset.gamePackage='1';b.className='craft-game-package-open';
   b.textContent='🎮 Game Build ZIP';b.title='Emscripten + raylib compiler package export';
   b.addEventListener('click',()=>open(lang));actions.appendChild(b);
  });
 }
 function init(){
  if(!$('craft-game-package-style')){
   const st=d.createElement('style');st.id='craft-game-package-style';st.textContent='.craft-game-package-open{margin:4px 6px;padding:6px 8px!important;background:#174b42!important;border:1px solid #3b927e!important;border-radius:6px!important;color:#eafff8!important;font-size:10px!important;cursor:pointer}';
   d.head.appendChild(st);
  }
  mountButtons();
  if(w.MutationObserver){const observer=new MutationObserver(mountButtons);observer.observe(d.body,{childList:true,subtree:true});}
 }
 if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',init);else init();
 w.AetherCraftGameBuildPackage=Object.freeze({export:buildPackage});
})(window,document);
