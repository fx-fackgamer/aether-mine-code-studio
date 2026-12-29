/* AETHER MINE CRAFT — Phase A / Step 3
 * Project Manager + portable ZIP Import/Export.
 * ZIP writer emits standards-compliant STORE entries; importer accepts STORE and DEFLATE.
 */
(function (w, d) {
  'use strict';
  const api = w.AetherCraftProjects, bridge = w.AetherMineCraftBridge, explorer = w.AetherCraftFileExplorer;
  if (!api || !bridge || !explorer) { console.error('CRAFT Step 3 dependencies are missing.'); return; }
  const cfgs = {
    c: { title: 'C STUDIO', ext: '.c', current: () => bridge.project('c'), set: p => bridge.setProject('c', p), load: () => bridge.load('c'), write: a => bridge.write('c', a), show: () => bridge.show('c'), standard: () => bridge.standard('c'), select: p => explorer.select('c', p), save: () => explorer.saveAll('c'), main: 'main.c' },
    cpp: { title: 'C++ STUDIO', ext: '.cpp', current: () => bridge.project('cpp'), set: p => bridge.setProject('cpp', p), load: () => bridge.load('cpp'), write: a => bridge.write('cpp', a), show: () => bridge.show('cpp'), standard: () => bridge.standard('cpp'), select: p => explorer.select('cpp', p), save: () => explorer.saveAll('cpp'), main: 'main.cpp' }
  };
  const MAX_ZIP = 128 * 1024 * 1024;
  const enc = new TextEncoder(), dec = new TextDecoder();
  const crcTable = (() => { const t = new Uint32Array(256); for (let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=(c&1)?(0xedb88320^(c>>>1)):(c>>>1);t[n]=c>>>0;}return t; })();
  function crc32(bytes) { let c=0xffffffff; for (let i=0;i<bytes.length;i++) c=crcTable[(c^bytes[i])&255]^(c>>>8); return (c^0xffffffff)>>>0; }
  function u16(v){return [v&255,(v>>>8)&255];}
  function u32(v){return [v&255,(v>>>8)&255,(v>>>16)&255,(v>>>24)&255];}
  function cat(parts){let n=parts.reduce((a,b)=>a+b.length,0),out=new Uint8Array(n),p=0;parts.forEach(b=>{out.set(b,p);p+=b.length;});return out;}
  function makeZip(entries) {
    const locals=[], centrals=[]; let offset=0;
    entries.forEach(entry=>{
      const name=enc.encode(entry.name), data=entry.data instanceof Uint8Array?entry.data:enc.encode(entry.data), crc=crc32(data);
      const local=cat([new Uint8Array([0x50,0x4b,0x03,0x04]),new Uint8Array([...u16(20),...u16(0),...u16(0),...u16(0),...u16(0),...u32(crc),...u32(data.length),...u32(data.length),...u16(name.length),...u16(0)]),name,data]);
      locals.push(local);
      const central=cat([new Uint8Array([0x50,0x4b,0x01,0x02]),new Uint8Array([...u16(20),...u16(20),...u16(0),...u16(0),...u16(0),...u16(0),...u32(crc),...u32(data.length),...u32(data.length),...u16(name.length),...u16(0),...u16(0),...u16(0),...u16(0),...u32(0),...u32(offset)]),name]);
      centrals.push(central); offset+=local.length;
    });
    const centralBytes=cat(centrals), localBytes=cat(locals);
    const end=cat([new Uint8Array([0x50,0x4b,0x05,0x06]),new Uint8Array([...u16(0),...u16(0),...u16(entries.length),...u16(entries.length),...u32(centralBytes.length),...u32(localBytes.length),...u16(0)])]);
    return cat([localBytes,centralBytes,end]);
  }
  function readU16(v,p){return v[p]|(v[p+1]<<8);}
  function readU32(v,p){return (v[p]|(v[p+1]<<8)|(v[p+2]<<16)|(v[p+3]<<24))>>>0;}
  async function unzip(buffer) {
    const b=new Uint8Array(buffer), view=b; let eocd=-1;
    for(let i=b.length-22;i>=Math.max(0,b.length-65558);i--){if(readU32(view,i)===0x06054b50){eocd=i;break;}}
    if(eocd<0)throw new Error('সঠিক ZIP ফাইল পাওয়া যায়নি।');
    const count=readU16(view,eocd+10), centralSize=readU32(view,eocd+12), centralOffset=readU32(view,eocd+16);
    if(count>250 || centralOffset+centralSize>b.length)throw new Error('ZIP-এর ফাইল তালিকা অবৈধ বা অতিরিক্ত বড়।');
    const result={}; let p=centralOffset,total=0;
    for(let i=0;i<count;i++){
      if(readU32(view,p)!==0x02014b50)throw new Error('ZIP central directory নষ্ট।');
      const method=readU16(view,p+10),crc=readU32(view,p+16),compressed=readU32(view,p+20),size=readU32(view,p+24);
      const nameLen=readU16(view,p+28),extraLen=readU16(view,p+30),commentLen=readU16(view,p+32),localOffset=readU32(view,p+42);
      const name=dec.decode(b.slice(p+46,p+46+nameLen)); p+=46+nameLen+extraLen+commentLen;
      if(!name || name.endsWith('/'))continue;
      if(name.startsWith('/') || name.split('/').some(x=>x==='..'||x==='.'||x===''))throw new Error('ZIP-এ অনিরাপদ File Path রয়েছে।');
      if(size>api.LIMITS.fileBytes+65536)throw new Error('ZIP-এর একটি ফাইল অনুমোদিত সীমার চেয়ে বড়।');
      total+=size;if(total>MAX_ZIP)throw new Error('ZIP Project 128 MB সীমা অতিক্রম করেছে।');
      if(readU32(view,localOffset)!==0x04034b50)throw new Error('ZIP local entry নষ্ট।');
      const nl=readU16(view,localOffset+26),el=readU16(view,localOffset+28),start=localOffset+30+nl+el;
      const packed=b.slice(start,start+compressed); let data;
      if(method===0)data=packed;
      else if(method===8 && typeof DecompressionStream!=='undefined'){
        const stream=new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
        data=new Uint8Array(await new Response(stream).arrayBuffer());
      } else throw new Error('এই ZIP compression পদ্ধতি সমর্থিত নয়। STORE অথবা DEFLATE ZIP ব্যবহার করো।');
      if(data.length!==size || crc32(data)!==crc)throw new Error('ZIP ফাইলের ডেটা যাচাই ব্যর্থ: '+name);
      result[name]=data;
    }
    return result;
  }
  function download(name,bytes) {
    const url=URL.createObjectURL(new Blob([bytes],{type:'application/zip'})),a=d.createElement('a');
    a.href=url;a.download=name;a.style.display='none';d.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);
  }
  function safeName(s){return String(s||'CRAFT-Project').replace(/[<>:"/\\|?*\x00-\x1f]/g,'-').trim().slice(0,70)||'CRAFT-Project';}
  function exportProject(lang, project) {
    const p=api.normalize(project,lang), manifest={format:'AETHER-MINE-CRAFT-PROJECT',formatVersion:2,schemaVersion:api.VERSION,language:lang,name:p.name,standard:p.standard,mainFile:p.mainFile,buildConfig:p.buildConfig,createdAt:p.createdAt,updatedAt:p.updatedAt,files:Object.keys(p.files).sort()};
    const entries=[{name:'project.json',data:JSON.stringify(manifest,null,2)}];
    Object.keys(p.files).sort().forEach(path=>entries.push({name:path,data:p.files[path]}));
    download(safeName(p.name)+'-'+(lang==='c'?'C':'CPP')+'.zip',makeZip(entries));
  }
  function ensureUniqueName(lang,name,exceptId) {
    const lower=name.trim().toLocaleLowerCase();
    if(!lower)throw new Error('Project-এর নাম খালি রাখা যাবে না।');
    if(cfgs[lang].load().some(p=>p.id!==exceptId&&p.name.toLocaleLowerCase()===lower))throw new Error('এই নামে Project আগে থেকেই আছে।');
  }
  function openProject(lang,p) {
    const c=cfgs[lang]; c.set(api.normalize(p,lang)); c.show();
    setTimeout(()=>{c.select(p.mainFile);const el=d.getElementById(lang==='c'?'cRunStandard':'cppStandardSelect');if(el)el.value=p.standard;},80);
  }
  function renderManager(lang) {
    const c=cfgs[lang],host=d.getElementById('craft-manager-list'); host.textContent='';
    const list=c.load().sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0));
    if(!list.length){const empty=d.createElement('p');empty.className='craft-manager-empty';empty.textContent='এই Studio-তে কোনো সংরক্ষিত Project নেই।';host.appendChild(empty);return;}
    list.forEach(p=>{
      const card=d.createElement('article');card.className='craft-manager-card';
      const info=d.createElement('div');info.className='craft-manager-info';
      const title=d.createElement('strong');title.textContent=p.name;
      const meta=d.createElement('small');meta.textContent=(lang==='c'?'C':'C++')+' · '+p.standard+' · '+Object.keys(p.files).length+' files · '+new Date(p.updatedAt||Date.now()).toLocaleString();
      info.append(title,meta);
      const actions=d.createElement('div');actions.className='craft-manager-card-actions';
      [['Open','open'],['Rename','rename'],['Duplicate','duplicate'],['Export ZIP','export'],['Delete','delete']].forEach(([label,act])=>{
        const b=d.createElement('button');b.type='button';b.textContent=label;b.dataset.action=act;b.dataset.id=p.id;actions.appendChild(b);
      });
      card.append(info,actions);host.appendChild(card);
    });
  }
  let activeLang='c';
  function showManager(lang) {
    activeLang=lang;renderManager(lang);
    const modal=d.getElementById('craft-project-manager');modal.classList.add('open');modal.setAttribute('aria-hidden','false');
  }
  function closeManager(){const modal=d.getElementById('craft-project-manager');modal.classList.remove('open');modal.setAttribute('aria-hidden','true');}
  async function importZip(lang,file) {
    if(file.size>MAX_ZIP)throw new Error('ZIP ফাইল 128 MB-এর বেশি।');
    const entries=await unzip(await file.arrayBuffer());
    if(!entries['project.json'])throw new Error('project.json পাওয়া যায়নি। এটি AETHER MINE CRAFT Project ZIP নয়।');
    const manifest=JSON.parse(dec.decode(entries['project.json']));
    if(manifest.format!=='AETHER-MINE-CRAFT-PROJECT'||![1,2].includes(manifest.formatVersion))throw new Error('এই Project ZIP-এর Format সমর্থিত নয়।');
    if(manifest.language!==lang)throw new Error('এটি '+(manifest.language==='c'?'C':'C++')+' Project ZIP; '+cfgs[lang].title+'-এ Import করা যাবে না।');
    if(!Array.isArray(manifest.files)||manifest.files.length<1||manifest.files.length>api.LIMITS.files)throw new Error('Project File List অবৈধ।');
    const files={};
    manifest.files.forEach(path=>{if(!entries[path])throw new Error('ZIP-এ File পাওয়া যায়নি: '+path);files[path]=dec.decode(entries[path]);});
    let name=String(manifest.name||file.name.replace(/\.zip$/i,'')).trim().slice(0,80)||'Imported Project';
    try{ensureUniqueName(lang,name,'');}catch(_){const renamed=prompt('এই নামে Project আছে। Import-এর জন্য নতুন নাম লিখুন:',name+' (Imported)');if(!renamed)return null;name=renamed.trim();ensureUniqueName(lang,name,'');}
    const mainFile=String(manifest.mainFile||'');
    const project=api.normalize({id:lang+'-'+Date.now()+'-'+Math.random().toString(36).slice(2,8),name,language:lang,standard:manifest.standard,mainFile,files,buildConfig:manifest.buildConfig,createdAt:Date.now(),updatedAt:Date.now()},lang);
    const list=cfgs[lang].load();list.unshift(project);cfgs[lang].write(list);return project;
  }
  function act(lang,action,id) {
    const c=cfgs[lang],list=c.load(),p=list.find(x=>x.id===id);if(!p)return;
    try{
      if(action==='open'){openProject(lang,p);closeManager();return;}
      if(action==='export'){exportProject(lang,p);return;}
      if(action==='rename'){
        const name=prompt('Project-এর নতুন নাম লিখুন:',p.name);if(name===null)return;
        const clean=name.trim();ensureUniqueName(lang,clean,p.id);p.name=clean;p.updatedAt=Date.now();c.write(list);
        if(c.current()&&c.current().id===p.id)c.set(p);renderManager(lang);return;
      }
      if(action==='duplicate'){
        const name=prompt('নতুন Duplicate Project-এর নাম লিখুন:',p.name+' Copy');if(name===null)return;
        ensureUniqueName(lang,name,'');const copy=api.normalize({...p,id:lang+'-'+Date.now()+'-'+Math.random().toString(36).slice(2,7),name:name.trim(),createdAt:Date.now(),updatedAt:Date.now()},lang);
        list.unshift(copy);c.write(list);renderManager(lang);return;
      }
      if(action==='delete'){
        if(!confirm('এই Project এবং এর সব সংরক্ষিত ফাইল মুছে ফেলবে?\\n'+p.name))return;
        c.write(list.filter(x=>x.id!==id));renderManager(lang);return;
      }
    }catch(e){alert('কাজটি সম্পন্ন হয়নি: '+e.message);}
  }
  function buildUI(){
    if(d.getElementById('craft-project-manager'))return;
    const modal=d.createElement('section');modal.id='craft-project-manager';modal.className='craft-manager-modal';modal.setAttribute('aria-hidden','true');
    modal.innerHTML='<div class="craft-manager-backdrop" data-close="1"></div><div class="craft-manager-dialog" role="dialog" aria-modal="true" aria-labelledby="craft-manager-title"><header class="craft-manager-header"><div><strong id="craft-manager-title">CRAFT PROJECT MANAGER</strong><small id="craft-manager-subtitle">Project management</small></div><button type="button" data-close="1" aria-label="Close">✕</button></header><div class="craft-manager-toolbar"><button type="button" id="craft-manager-import">⇧ Import ZIP</button><button type="button" id="craft-manager-new">＋ New Project</button><input id="craft-manager-file" type="file" accept=".zip,application/zip" hidden></div><div id="craft-manager-list" class="craft-manager-list"></div><footer class="craft-manager-footer">C এবং C++ Project আলাদা থাকে। Import করা ZIP-এর ফাইল যাচাই করা হয়।</footer></div>';
    d.body.appendChild(modal);
    modal.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',closeManager));
    modal.querySelector('#craft-manager-import').onclick=()=>d.getElementById('craft-manager-file').click();
    modal.querySelector('#craft-manager-file').addEventListener('change',async e=>{
      const f=e.target.files&&e.target.files[0];e.target.value='';if(!f)return;
      try{const p=await importZip(activeLang,f);if(p){renderManager(activeLang);alert('Project Import সফল হয়েছে: '+p.name);}}
      catch(err){alert('Import ব্যর্থ: '+err.message);}
    });
    modal.querySelector('#craft-manager-new').onclick=()=>{closeManager();bridge.create(activeLang);};
    modal.querySelector('#craft-manager-list').addEventListener('click',e=>{
      const b=e.target.closest('button[data-action]');if(b)act(activeLang,b.dataset.action,b.dataset.id);
    });
    d.addEventListener('keydown',e=>{if(e.key==='Escape')closeManager();});
  }
  function addManagerButtons(){
    ['c','cpp'].forEach(lang=>{
      const panel=d.getElementById(lang==='c'?'cEditorPanel':'cppEditorPanel');
      const shell=panel&&panel.querySelector('.cpp-editor-shell');if(!shell||shell.dataset.managerReady)return;
      shell.dataset.managerReady='1';
      const btn=d.createElement('button');btn.type='button';btn.className='craft-manager-open';btn.textContent='▦ Projects';btn.addEventListener('click',()=>{
        try{cfgs[lang].save();}catch(e){bridge.toast('Save warning: '+e.message);}
        showManager(lang);
      });
      const side=shell.querySelector('.craft-file-explorer');if(side){const head=side.querySelector('.craft-explorer-head');if(head)head.appendChild(btn);}
    });
  }
  function styles(){
    if(d.getElementById('craft-project-manager-style'))return;
    const st=d.createElement('style');st.id='craft-project-manager-style';st.textContent=`
      .craft-manager-open{margin:5px 6px 6px;padding:5px 8px!important;background:#173654!important;border:1px solid #315a7b!important;border-radius:6px!important;color:#e4f3ff!important;font-size:10px!important;cursor:pointer}
      .craft-manager-modal{display:none;position:fixed;inset:0;z-index:99999}.craft-manager-modal.open{display:flex;align-items:center;justify-content:center;padding:14px}
      .craft-manager-backdrop{position:absolute;inset:0;background:rgba(1,8,16,.78);backdrop-filter:blur(5px)}
      .craft-manager-dialog{position:relative;width:min(760px,100%);max-height:min(82vh,760px);display:flex;flex-direction:column;background:#0c1a29;border:1px solid #2b4964;border-radius:14px;box-shadow:0 24px 80px #0009;color:#e3effb;overflow:hidden}
      .craft-manager-header,.craft-manager-toolbar,.craft-manager-footer{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 14px;border-bottom:1px solid #243b52}
      .craft-manager-header div{display:flex;flex-direction:column;gap:3px}.craft-manager-header small,.craft-manager-footer{color:#8ea9c2;font-size:11px}
      .craft-manager-header button,.craft-manager-toolbar button,.craft-manager-card-actions button{background:#142b40;color:#d9eafa;border:1px solid #31516d;border-radius:7px;padding:7px 10px;font-size:11px;cursor:pointer}
      .craft-manager-toolbar{justify-content:flex-start;flex-wrap:wrap}.craft-manager-list{padding:10px;overflow:auto;display:flex;flex-direction:column;gap:8px}
      .craft-manager-card{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:11px;background:#102338;border:1px solid #29435b;border-radius:9px}
      .craft-manager-info{display:flex;flex-direction:column;gap:5px;min-width:0}.craft-manager-info strong{overflow-wrap:anywhere}.craft-manager-info small{font-size:10px;color:#91abc3}
      .craft-manager-card-actions{display:flex;gap:5px;flex-wrap:wrap;justify-content:flex-end}.craft-manager-card-actions button{padding:6px 8px}.craft-manager-card-actions button[data-action=delete]{border-color:#70404a;color:#ffc5cb}
      .craft-manager-empty{padding:25px;text-align:center;color:#92a9bf}.craft-manager-footer{border-top:1px solid #243b52;border-bottom:0;line-height:1.5}
      @media(max-width:620px){.craft-manager-modal.open{padding:6px}.craft-manager-dialog{max-height:90vh}.craft-manager-card{align-items:flex-start;flex-direction:column}.craft-manager-card-actions{justify-content:flex-start}.craft-manager-card-actions button{font-size:10px}.craft-manager-toolbar{padding:9px}}
    `;d.head.appendChild(st);
  }
  function init(){buildUI();styles();addManagerButtons();}
  if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',init);else init();
  w.AetherCraftProjectManager=Object.freeze({open:showManager,close:closeManager,exportProject,importZip});
})(window,document);
