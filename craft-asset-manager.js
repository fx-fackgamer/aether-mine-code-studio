/* AETHER MINE CRAFT — Phase A / STEP 6: Asset Manager
 * Project assets are stored as Base64 data URLs under assets/<category>/.
 * Supported asset groups: image, model, audio, texture.
 */
(function(w,d){
 'use strict';
 const api=w.AetherCraftProjects, bridge=w.AetherMineCraftBridge, explorer=w.AetherCraftFileExplorer;
 if(!api||!bridge||!explorer){console.error('CRAFT Asset Manager dependencies are missing.');return;}
 const specs={
  image:{label:'Image',ext:['.png','.jpg','.jpeg','.gif','.webp','.bmp','.svg'],mime:'image/*'},
  model:{label:'3D Model',ext:['.obj','.gltf','.glb','.stl','.fbx'],mime:'.obj,.gltf,.glb,.stl,.fbx'},
  audio:{label:'Audio',ext:['.wav','.mp3','.ogg','.flac','.m4a'],mime:'audio/*,.flac'},
  texture:{label:'Texture',ext:['.png','.jpg','.jpeg','.webp','.bmp','.tga','.ktx','.dds'],mime:'.png,.jpg,.jpeg,.webp,.bmp,.tga,.ktx,.dds'}
 };
 const $=id=>d.getElementById(id);
 let active='c';
 function cfg(lang){return {load:()=>bridge.load(lang),write:a=>bridge.write(lang,a),current:()=>bridge.project(lang),set:p=>bridge.setProject(lang,p)};}
 function current(lang){const p=cfg(lang).current();if(!p)throw new Error('আগে একটি Project খুলুন।');return api.normalize(p,lang);}
 function category(path){const p=path.toLowerCase();if(p.startsWith('assets/models/'))return'model';if(p.startsWith('assets/audio/'))return'audio';if(p.startsWith('assets/textures/'))return'texture';if(p.startsWith('assets/images/'))return'image';return'other';}
 function assetPaths(p){return Object.keys(p.files).filter(x=>/^assets\//i.test(x)).sort();}
 function safeName(name){return String(name).replace(/[^a-zA-Z0-9 _.-]/g,'_').slice(0,90);}
 function persist(lang,p){
  p.updatedAt=Date.now();p=api.normalize(p,lang);const c=cfg(lang),list=c.load(),i=list.findIndex(x=>x.id===p.id);
  if(i>=0)list[i]=p;else list.unshift(p);
  c.write(list);c.set(p);return p;
 }
 function formatMB(bytes){return (bytes/(1024*1024)).toFixed(bytes%(1024*1024)?1:0)+' MB';}
 function dataUrlToBlob(url){const parts=url.split(','),mime=(parts[0].match(/data:([^;]+)/)||[])[1]||'application/octet-stream',raw=atob(parts[1]||''),bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);return new Blob([bytes],{type:mime});}
 function downloadAsset(path,data){const url=URL.createObjectURL(dataUrlToBlob(data)),a=d.createElement('a');a.href=url;a.download=path.split('/').pop();d.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);}
 function render(){
  const p=current(active),host=$('craft-asset-list');host.textContent='';
  const paths=assetPaths(p);$('craft-asset-count').textContent=paths.length+' assets';
  if(!paths.length){const empty=d.createElement('p');empty.className='craft-asset-empty';empty.textContent='এই Project-এ এখনো কোনো Asset নেই।';host.appendChild(empty);return;}
  paths.forEach(path=>{
   const row=d.createElement('article');row.className='craft-asset-row';
   const info=d.createElement('div');info.className='craft-asset-info';
   const name=d.createElement('strong');name.textContent=path.split('/').pop();
   const meta=d.createElement('small');meta.textContent=category(path).toUpperCase()+' · '+Math.max(1,Math.round(p.files[path].length*0.75/1024))+' KB';
   info.append(name,meta);
   const actions=d.createElement('div');actions.className='craft-asset-actions';
   const dl=d.createElement('button');dl.type='button';dl.textContent='Download';dl.onclick=()=>downloadAsset(path,p.files[path]);
   const del=d.createElement('button');del.type='button';del.textContent='Delete';del.onclick=()=>{if(!confirm('এই Asset মুছে ফেলবে?\\n'+path))return;const next=current(active);delete next.files[path];persist(active,next);render();explorer.refresh(active);};
   actions.append(dl,del);row.append(info,actions);
   if(category(path)==='image'||category(path)==='texture'){
    const preview=d.createElement('img');preview.className='craft-asset-preview';preview.alt=name.textContent;preview.src=p.files[path];row.insertBefore(preview,info);
   }else if(category(path)==='audio'){
    const audio=d.createElement('audio');audio.controls=true;audio.src=p.files[path];row.insertBefore(audio,info);
   }
   host.appendChild(row);
  });
 }
 async function importFiles(files,categoryName){
  const lang=active,p=current(lang),spec=specs[categoryName];if(!spec)throw new Error('Asset Category অবৈধ।');
  let assetTotal=assetPaths(p).reduce((n,path)=>n+Math.ceil(p.files[path].length*.75),0);
  for(const file of Array.from(files)){
   const ext='.'+file.name.split('.').pop().toLowerCase();
   if(!spec.ext.includes(ext))throw new Error(file.name+' এই Category-তে সমর্থিত নয়।');
   if(file.size>api.LIMITS.assetBytes)throw new Error(file.name+' '+formatMB(api.LIMITS.assetBytes)+'-এর বেশি।');
   if(assetTotal+file.size>api.LIMITS.assetTotalBytes)throw new Error('Project Asset-এর মোট সীমা '+formatMB(api.LIMITS.assetTotalBytes)+'।');
   const data=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result));r.onerror=()=>reject(new Error('ফাইল পড়া যায়নি: '+file.name));r.readAsDataURL(file);});
   const folder='assets/'+(categoryName==='image'?'images':categoryName==='model'?'models':categoryName==='audio'?'audio':'textures')+'/';
   let path=folder+safeName(file.name),n=1,base=path;
   while(Object.prototype.hasOwnProperty.call(p.files,path)){const dot=base.lastIndexOf('.');path=(dot>folder.length?base.slice(0,dot):base)+'-'+n+++(dot>folder.length?base.slice(dot):'');}
   p.files[path]=data;assetTotal+=file.size;
  }
  persist(lang,p);render();explorer.refresh(lang);alert('Asset Import সফল হয়েছে।');
 }
 function open(lang){
  active=lang;try{current(lang);render();$('craft-asset-modal').classList.add('open');$('craft-asset-modal').setAttribute('aria-hidden','false');}catch(e){alert(e.message);}
 }
 function close(){$('craft-asset-modal').classList.remove('open');$('craft-asset-modal').setAttribute('aria-hidden','true');}
 function init(){
  const modal=d.createElement('section');modal.id='craft-asset-modal';modal.className='craft-asset-modal';modal.setAttribute('aria-hidden','true');
  modal.innerHTML=`<div class="craft-asset-backdrop" data-asset-close="1"></div><div class="craft-asset-dialog" role="dialog" aria-modal="true" aria-labelledby="craft-asset-title"><header class="craft-asset-header"><div><strong id="craft-asset-title">CRAFT ASSET MANAGER</strong><small id="craft-asset-count">0 assets</small></div><button type="button" data-asset-close="1">Close</button></header><div class="craft-asset-toolbar"><label>Asset Type<select id="craft-asset-category"><option value="image">Image</option><option value="model">3D Model</option><option value="audio">Audio</option><option value="texture">Texture</option></select></label><button type="button" id="craft-asset-add">＋ Import Assets</button><input id="craft-asset-input" type="file" multiple hidden></div><p class="craft-asset-help">প্রতি Asset সর্বোচ্চ ${formatMB(api.LIMITS.assetBytes)}; Project-এর সব Asset মিলিয়ে সর্বোচ্চ ${formatMB(api.LIMITS.assetTotalBytes)}। Project IndexedDB-তে সংরক্ষিত হয় এবং Project ZIP Export/Import-এ Asset অন্তর্ভুক্ত থাকে।</p><div id="craft-asset-list" class="craft-asset-list"></div></div>`;
  d.body.appendChild(modal);
  modal.querySelectorAll('[data-asset-close]').forEach(x=>x.addEventListener('click',close));
  $('craft-asset-add').onclick=()=>{$('craft-asset-input').value='';$('craft-asset-input').click();};
  $('craft-asset-input').addEventListener('change',async e=>{const files=e.target.files;if(!files||!files.length)return;try{await importFiles(files,$('craft-asset-category').value);}catch(err){alert('Asset Import হয়নি: '+err.message);}});
  const style=d.createElement('style');style.id='craft-asset-style';style.textContent=`
   .craft-asset-open{margin:4px 6px;padding:6px 8px!important;background:#173654!important;border:1px solid #315a7b!important;border-radius:6px!important;color:#e4f3ff!important;font-size:10px!important;cursor:pointer}
   .craft-asset-modal{display:none;position:fixed;inset:0;z-index:10020}.craft-asset-modal.open{display:block}.craft-asset-backdrop{position:absolute;inset:0;background:#020914cc}
   .craft-asset-dialog{position:absolute;inset:5% 7%;background:#0d1b2b;border:1px solid #31506c;border-radius:12px;color:#e5f2ff;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 20px 70px #0009}
   .craft-asset-header,.craft-asset-toolbar{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 15px;border-bottom:1px solid #29445e}.craft-asset-header div{display:flex;flex-direction:column;gap:3px}.craft-asset-header small,.craft-asset-help{color:#9fb4c9;font-size:11px}
   .craft-asset-toolbar label{display:flex;align-items:center;gap:8px;font-size:12px}.craft-asset-toolbar select,.craft-asset-toolbar button,.craft-asset-header button,.craft-asset-actions button{background:#173653;color:#e8f5ff;border:1px solid #365d7d;border-radius:6px;padding:7px 10px}
   .craft-asset-help{margin:9px 15px}.craft-asset-list{overflow:auto;padding:8px 15px 18px}.craft-asset-row{display:flex;align-items:center;gap:12px;padding:9px;border-bottom:1px solid #20374d}.craft-asset-info{display:flex;flex:1;min-width:0;flex-direction:column;gap:3px}.craft-asset-info strong{overflow-wrap:anywhere}.craft-asset-info small{color:#9fb4c9}.craft-asset-preview{width:64px;height:52px;object-fit:contain;background:#17283a;border-radius:5px}.craft-asset-row audio{max-width:190px}.craft-asset-actions{display:flex;gap:5px}.craft-asset-empty{color:#a9bdd0;text-align:center;padding:30px}
   @media(max-width:650px){.craft-asset-dialog{inset:3% 2%}.craft-asset-row{flex-wrap:wrap}.craft-asset-actions{margin-left:auto}.craft-asset-row audio{max-width:130px}}
  `;d.head.appendChild(style);
  ['c','cpp'].forEach(lang=>{const panel=$(lang==='c'?'cEditorPanel':'cppEditorPanel'),side=panel&&panel.querySelector('.craft-file-explorer');if(!side)return;const actions=side.querySelector('.craft-explorer-actions');if(!actions||actions.querySelector('[data-asset-open]'))return;const b=d.createElement('button');b.type='button';b.className='craft-asset-open';b.dataset.assetOpen='1';b.textContent='▧ Assets';b.onclick=()=>open(lang);actions.appendChild(b);});
 }
 if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',init);else init();
 w.AetherCraftAssetManager=Object.freeze({open,close,refresh:render});
})(window,document);
