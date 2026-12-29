/* AETHER MINE CRAFT — Phase A / Step 4: Project Workspace + Build Configuration
 * Stores project build settings only. It does not claim to compile WebAssembly/game targets yet.
 */
(function(w,d){
 'use strict';
 const api=w.AetherCraftProjects, bridge=w.AetherMineCraftBridge, explorer=w.AetherCraftFileExplorer;
 if(!api||!bridge||!explorer){console.error('CRAFT Step 4 dependencies missing.');return;}
 const cfgs={c:{panel:'cEditorPanel',standard:'cRunStandard',label:'C STUDIO',load:()=>bridge.load('c'),write:a=>bridge.write('c',a),lang:'c'},cpp:{panel:'cppEditorPanel',standard:'cppStandardSelect',label:'C++ STUDIO',load:()=>bridge.load('cpp'),write:a=>bridge.write('cpp',a),lang:'cpp'}};
 let active='c';
 const $=(id)=>d.getElementById(id);
 function current(lang){const p=bridge.project(lang);if(!p)throw new Error('আগে একটি Project খুলুন।');return api.normalize(p,lang);}
 function sourceFiles(p,lang){return Object.keys(p.files).filter(x=>lang==='c'?/\.c$/i.test(x):/\.(cpp|cc|cxx)$/i.test(x)).sort();}
 function open(lang){try{active=lang;const p=current(lang),m=$('craft-build-config');const b=p.buildConfig||{};
   $('craft-build-main').innerHTML='';sourceFiles(p,lang).forEach(path=>{const o=d.createElement('option');o.value=path;o.textContent=path;$('craft-build-main').appendChild(o);});
   $('craft-build-main').value=sourceFiles(p,lang).includes(b.mainSource)?b.mainSource:p.mainFile;
   const stdSource=$(cfgs[lang].standard),stdTarget=$('craft-build-standard');stdTarget.innerHTML='';
   if(stdSource)Array.from(stdSource.options||[]).forEach(o=>{const n=d.createElement('option');n.value=o.value;n.textContent=o.textContent;stdTarget.appendChild(n);});
   stdTarget.value=p.standard;
   $('craft-build-target').value=b.target||'console';$('craft-build-opt').value=b.optimization||'O0';$('craft-build-backend').value=b.graphicsBackend||'none';$('craft-build-output').value=b.outputName||p.name;
   $('craft-build-includes').value=(b.includeDirs||[]).join('\n');$('craft-build-defines').value=(b.defines||[]).join('\n');
   $('craft-build-subtitle').textContent=cfgs[lang].label+' · '+p.name;
   $('craft-build-warning').textContent='এই সেটিংস Project-এ সংরক্ষিত হবে। Web Game / raylib Build চালানোর Compiler Integration পরবর্তী Phase-এ হবে।';
   m.classList.add('open');m.setAttribute('aria-hidden','false');
  }catch(e){bridge.toast(e.message);}}
 function close(){const m=$('craft-build-config');m.classList.remove('open');m.setAttribute('aria-hidden','true');}
 function parseLines(id,kind){const lines=$(id).value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);if(kind==='dir'){return lines.map(x=>api.cleanPath?api.cleanPath(x):x.replace(/\\/g,'/'));}return lines;}
 function save(){try{const p=current(active),lang=active,main=$('craft-build-main').value;if(!sourceFiles(p,lang).includes(main))throw new Error('Main Source নির্বাচন সঠিক নয়।');
   const targetValue=$('craft-build-target').value,backendValue=$('craft-build-backend').value,optValue=$('craft-build-opt').value;
   if(targetValue==='web-game'&&backendValue!=='raylib')throw new Error('Web Game-এর জন্য Graphics Backend = raylib নির্বাচন করো।');
   if(targetValue==='web-game'&&!['O0','O2','O3'].includes(optValue))throw new Error('Emscripten pipeline-এ O0, O2 অথবা O3 নির্বাচন করো।');
   const dirs=parseLines('craft-build-includes','dir');if(dirs.length>32)throw new Error('সর্বোচ্চ ৩২টি Include Directory দেওয়া যাবে।');
   const defines=parseLines('craft-build-defines','define');if(defines.length>64||defines.some(x=>!/^[A-Za-z_][A-Za-z0-9_]*(=[A-Za-z0-9_.+-]+)?$/.test(x)))throw new Error('Define format ভুল। উদাহরণ: DEBUG বা SCREEN_WIDTH=800');
   p.mainFile=main;p.code=p.files[main];p.standard=$('craft-build-standard').value;
   p.buildConfig={mainSource:main,target:targetValue,optimization:optValue,graphicsBackend:backendValue,outputName:$('craft-build-output').value,includeDirs:dirs,defines};
   const list=cfgs[lang].load(),i=list.findIndex(x=>x.id===p.id);if(i>=0)list[i]=p;else list.unshift(p);cfgs[lang].write(list);bridge.setProject(lang,p);explorer.select(lang,main);bridge.toast('Build Configuration সংরক্ষণ হয়েছে।');close();
  }catch(e){bridge.toast('Save হয়নি: '+e.message);}}
 function buildUI(){if($('craft-build-config'))return;const m=d.createElement('section');m.id='craft-build-config';m.className='craft-build-modal';m.setAttribute('aria-hidden','true');m.innerHTML=`<div class="craft-build-backdrop" data-close="1"></div><div class="craft-build-dialog" role="dialog" aria-modal="true" aria-labelledby="craft-build-title"><header><div><strong id="craft-build-title">CRAFT BUILD CONFIGURATION</strong><small id="craft-build-subtitle"></small></div><button type="button" data-close="1">✕</button></header><div class="craft-build-body"><label>Main Source File<select id="craft-build-main"></select></label><label>Language Standard<select id="craft-build-standard"></select></label><label>Build Target<select id="craft-build-target"><option value="console">Console Application</option><option value="web-game">Web Game (Emscripten + raylib)</option></select></label><label>Optimization<select id="craft-build-opt"><option>O0</option><option>O2</option><option>O3</option></select></label><label>Graphics Backend<select id="craft-build-backend"><option value="none">None / Console</option><option value="raylib">raylib (Emscripten)</option></select></label><label>Output Name<input id="craft-build-output" maxlength="48"></label><label class="wide">Include Directories <small>প্রতি লাইনে একটি Project-relative Folder, যেমন include</small><textarea id="craft-build-includes" rows="3" placeholder="include"></textarea></label><label class="wide">Preprocessor Defines <small>প্রতি লাইনে একটি, যেমন DEBUG অথবা SCREEN_WIDTH=800</small><textarea id="craft-build-defines" rows="3"></textarea></label><p id="craft-build-warning" class="craft-build-warning"></p></div><footer><button type="button" data-close="1">Cancel</button><button type="button" id="craft-build-save">Save Configuration</button></footer></div>`;d.body.appendChild(m);
   m.querySelectorAll('[data-close]').forEach(x=>x.addEventListener('click',close));$('craft-build-save').addEventListener('click',save);
 }
 function styles(){if($('craft-build-style'))return;const s=d.createElement('style');s.id='craft-build-style';s.textContent=`.craft-build-open{margin:4px 6px;padding:6px 8px!important;background:#173654!important;border:1px solid #315a7b!important;border-radius:6px!important;color:#e4f3ff!important;font-size:10px!important;cursor:pointer}.craft-build-modal{display:none;position:fixed;inset:0;z-index:100001}.craft-build-modal.open{display:flex;align-items:center;justify-content:center;padding:16px}.craft-build-backdrop{position:absolute;inset:0;background:#020812c9}.craft-build-dialog{position:relative;width:min(650px,100%);max-height:92vh;overflow:auto;background:#0c1b2b;color:#e6f1fc;border:1px solid #31506d;border-radius:12px;box-shadow:0 20px 70px #000a}.craft-build-dialog header,.craft-build-dialog footer{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:13px 15px;border-bottom:1px solid #294057}.craft-build-dialog header div{display:flex;flex-direction:column;gap:4px}.craft-build-dialog header small{color:#91abc3;font-size:11px}.craft-build-dialog button{background:#17334e;color:#e7f3ff;border:1px solid #365675;border-radius:7px;padding:8px 11px;cursor:pointer}.craft-build-body{display:grid;grid-template-columns:1fr 1fr;gap:12px;padding:15px}.craft-build-body label{display:flex;flex-direction:column;gap:5px;font-size:11px;color:#c8d9e9}.craft-build-body label small{color:#8ea9c1;font-size:9px}.craft-build-body input,.craft-build-body select,.craft-build-body textarea{box-sizing:border-box;width:100%;background:#071321;color:#e8f4ff;border:1px solid #34506a;border-radius:6px;padding:8px;font:inherit}.craft-build-body .wide,.craft-build-warning{grid-column:1/-1}.craft-build-warning{margin:0;padding:9px;background:#122b40;border-radius:7px;color:#a9c8e2;font-size:10px;line-height:1.5}.craft-build-dialog footer{border-top:1px solid #294057;border-bottom:0;justify-content:flex-end}@media(max-width:560px){.craft-build-body{grid-template-columns:1fr}.craft-build-body .wide,.craft-build-warning{grid-column:auto}}`;d.head.appendChild(s);}
 function mountButtons(){
  Object.keys(cfgs).forEach(lang=>{
   const panel=$(cfgs[lang].panel),side=panel&&panel.querySelector('.craft-file-explorer');
   if(!side||side.querySelector('.craft-build-open'))return;
   const b=d.createElement('button');b.type='button';b.className='craft-build-open';
   b.textContent='⚙ Build Config';b.title=cfgs[lang].label+' Build Configuration';
   b.addEventListener('click',()=>open(lang));
   const head=side.querySelector('.craft-explorer-head');
   if(head)head.appendChild(b);else side.insertBefore(b,side.firstChild);
  });
 }
 function init(){
  buildUI();styles();mountButtons();
  if(!w.MutationObserver)return;
  const observer=new MutationObserver(()=>mountButtons());
  observer.observe(d.body,{childList:true,subtree:true});
 }
 if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',init);else init();
 w.AetherCraftBuildConfig=Object.freeze({open,close,save});
})(window,document);
