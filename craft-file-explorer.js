/* AETHER MINE CRAFT — Phase A / Step 2
 * File Explorer + multi-file editor model integration.
 * Existing console workers remain unchanged; compile currently targets main file only.
 */
(function (w, d) {
  'use strict';
  const api = w.AetherCraftProjects;
  const bridge = w.AetherMineCraftBridge;
  if (!bridge) { console.error('CRAFT editor bridge is missing.'); return; }
  if (!api) { console.error('CRAFT Project System is required before File Explorer.'); return; }
  const states = {
    c: { editor: () => bridge.editor('c'), fallback: 'cFallbackEditor', host: 'cMonacoHost', panel: 'cEditorPanel',
      current: () => bridge.project('c'), setCurrent: p => bridge.setProject('c', p),
      status: m => bridge.status('c', m), store: () => bridge.load('c'), save: list => bridge.write('c', list),
      standard: () => bridge.standard('c'), lang: 'c', mainExt: '.c' },
    cpp: { editor: () => bridge.editor('cpp'), fallback: 'cppFallbackEditor', host: 'cppMonacoHost', panel: 'cppEditorPanel',
      current: () => bridge.project('cpp'), setCurrent: p => bridge.setProject('cpp', p),
      status: m => bridge.status('cpp', m), store: () => bridge.load('cpp'), save: list => bridge.write('cpp', list),
      standard: () => bridge.standard('cpp'), lang: 'cpp', mainExt: '.cpp' }
  };
  const runtime = {};
  function state(lang) {
    if (!runtime[lang]) runtime[lang] = { active: '', dir: '', models: new Map(), expanded: new Set(['']) };
    return runtime[lang];
  }
  function current(lang) {
    const cfg = states[lang];
    let p = cfg.current();
    if (!p) throw new Error('কোনো Project খোলা নেই।');
    if (p.schemaVersion !== api.VERSION || !p.files || !p.mainFile) { p = api.normalize(p, lang); cfg.setCurrent(p); }
    return p;
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
  function activePath(lang) {
    const s = state(lang), p = current(lang);
    return s.active && Object.prototype.hasOwnProperty.call(p.files, s.active) ? s.active : p.mainFile;
  }
  function readEditor(lang) {
    const cfg = states[lang], ed = cfg.editor(), p = current(lang), path = activePath(lang);
    const value = ed ? ed.getValue() : d.getElementById(cfg.fallback).value;
    p.files[path] = value; if (path === p.mainFile) p.code = value;
    return value;
  }
  function syncActive(lang) { try { readEditor(lang); } catch (_) {} }
  function getModel(lang, path) {
    const cfg = states[lang], s = state(lang), p = current(lang), ed = cfg.editor();
    if (!ed || !w.monaco) return null;
    const key = p.id + '::' + path;
    if (s.models.has(key)) return s.models.get(key);
    const ext = path.slice(path.lastIndexOf('.')).toLowerCase();
    const language = lang === 'c' ? 'c' : 'cpp';
    const model = w.monaco.editor.createModel(p.files[path] || '', language,
      w.monaco.Uri.parse('inmemory://aether-craft/' + lang + '/' + encodeURIComponent(p.id) + '/' + path.split('/').map(encodeURIComponent).join('/')));
    model.onDidChangeContent(() => {
      const now = cfg.current();
      if (now && now.id === p.id) {
        now.files[path] = model.getValue();
        if (path === now.mainFile) now.code = model.getValue();
        now.updatedAt = Date.now();
        renderTree(lang);
      }
    });
    s.models.set(key, model);
    return model;
  }
  function selectFile(lang, path) {
    const cfg = states[lang], s = state(lang), p = current(lang);
    if (!Object.prototype.hasOwnProperty.call(p.files, path)) return;
    syncActive(lang); s.active = path;
    const ed = cfg.editor();
    if (ed) {
      const model = getModel(lang, path);
      if (model) ed.setModel(model);
    } else d.getElementById(cfg.fallback).value = p.files[path] || '';
    const label = d.getElementById(lang === 'c' ? 'cCurrentFile' : 'cppCurrentFile');
    if (label) label.textContent = '● ' + path;
    renderTree(lang);
    cfg.status('File opened · ' + path);
  }
  function collectTree(files) {
    const root = { dirs: {}, files: [] };
    Object.keys(files).sort().forEach(path => {
      const parts = path.split('/'); let node = root;
      parts.slice(0, -1).forEach(part => { node.dirs[part] ||= { dirs: {}, files: [] }; node = node.dirs[part]; });
      node.files.push({ name: parts[parts.length - 1], path });
    });
    return root;
  }
  function renderTree(lang) {
    const p = current(lang), s = state(lang), host = d.getElementById('craft-' + lang + '-tree');
    if (!host) return;
    const codeFiles = Object.fromEntries(Object.entries(p.files).filter(([path]) => !/^assets\//i.test(path)));
    const tree = collectTree(codeFiles);
    function folder(node, prefix, depth) {
      let html = '';
      Object.keys(node.dirs).sort().forEach(name => {
        const path = prefix ? prefix + '/' + name : name, open = s.expanded.has(path);
        html += '<div class="craft-tree-folder"><button type="button" class="craft-tree-row" data-folder="'+esc(path)+'"><span>'+ (open ? '▾' : '▸') +'</span><span>📁 '+esc(name)+'</span></button>';
        if (open) html += '<div class="craft-tree-children">'+folder(node.dirs[name], path, depth+1)+'</div>';
        html += '</div>';
      });
      node.files.forEach(file => {
        const selected = activePath(lang) === file.path;
        html += '<button type="button" class="craft-tree-row craft-tree-file '+(selected?'active':'')+'" data-file="'+esc(file.path)+'"><span>　</span><span>📄 '+esc(file.name)+'</span></button>';
      });
      return html;
    }
    host.innerHTML = folder(tree, '', 0) || '<div class="craft-tree-empty">কোনো ফাইল নেই</div>';
    host.querySelectorAll('[data-file]').forEach(b => b.addEventListener('click', () => selectFile(lang, b.dataset.file)));
    host.querySelectorAll('[data-folder]').forEach(b => b.addEventListener('click', () => { const path=b.dataset.folder; s.expanded.has(path)?s.expanded.delete(path):s.expanded.add(path); renderTree(lang); }));
    const count = d.getElementById('craft-' + lang + '-filecount'); if (count) count.textContent = Object.keys(codeFiles).length + ' code files';
  }
  function validFilePath(lang, path) {
    const p = api.normalize({ name: 'validation', mainFile: path, files: { [path]: '' } }, lang);
    return p.mainFile;
  }
  function newFile(lang) {
    const cfg=states[lang], s=state(lang), p=current(lang);
    let name=prompt('নতুন ফাইলের নাম লিখুন (যেমন src/player'+cfg.mainExt+' বা include/player.h):', s.dir ? s.dir+'/new'+cfg.mainExt : 'new'+cfg.mainExt);
    if (name===null) return;
    name=name.trim();
    try {
      const path=validFilePath(lang,name);
      if (Object.prototype.hasOwnProperty.call(p.files,path)) throw new Error('এই নামে ফাইল আগে থেকেই আছে।');
      syncActive(lang); p.files[path]=''; p.updatedAt=Date.now(); s.active=path;
      const ed=cfg.editor(); if(ed) ed.setModel(getModel(lang,path)); else d.getElementById(cfg.fallback).value='';
      const parts=path.split('/'); if(parts.length>1) s.expanded.add(parts.slice(0,-1).join('/'));
      renderTree(lang); updateFileLabel(lang,path); cfg.status('New file created · Unsaved');
    } catch(e) { alert('ফাইল তৈরি করা যায়নি: '+e.message); }
  }
  function newFolder(lang) {
    const s=state(lang); const name=prompt('নতুন Folder-এর path লিখুন (যেমন src বা include/math):', s.dir || 'src');
    if(name===null)return; const path=name.trim().replace(/\\/g,'/').replace(/^\/+|\/+$/g,'');
    if(!path || path.split('/').some(x=>!x || x==='.' || x==='..') || !/^[a-zA-Z0-9 _.-]+(?:\/[a-zA-Z0-9 _.-]+)*$/.test(path)) { alert('Folder path সঠিক নয়।'); return; }
    s.dir=path; path.split('/').forEach((_,i)=>s.expanded.add(path.split('/').slice(0,i+1).join('/')));
    alert('Folder path নির্বাচন হয়েছে। এখন ＋ File চাপলে এই Folder-এর ভেতরে ফাইল তৈরি করতে পারবে।');
  }
  function updateFileLabel(lang,path) { const el=d.getElementById(lang==='c'?'cCurrentFile':'cppCurrentFile'); if(el)el.textContent='● '+path; }
  function renameFile(lang) {
    const cfg=states[lang],p=current(lang),s=state(lang),old=activePath(lang);
    const next=prompt('নতুন File path লিখুন:',old); if(next===null)return;
    try { const path=validFilePath(lang,next.trim()); if(path!==old && Object.prototype.hasOwnProperty.call(p.files,path))throw new Error('এই নামে ফাইল আছে।');
      syncActive(lang); p.files[path]=p.files[old]; delete p.files[old];
      if(old===p.mainFile){p.mainFile=path;p.code=p.files[path];}
      const ed=cfg.editor(); const oldKey=p.id+'::'+old; if(s.models.has(oldKey)){s.models.get(oldKey).dispose();s.models.delete(oldKey);}
      s.active=path; if(ed)ed.setModel(getModel(lang,path)); else d.getElementById(cfg.fallback).value=p.files[path];
      updateFileLabel(lang,path);renderTree(lang);cfg.status('Renamed · '+path+' · Unsaved');
    } catch(e){alert('Rename করা যায়নি: '+e.message);}
  }
  function deleteFile(lang) {
    const cfg=states[lang],p=current(lang),s=state(lang),path=activePath(lang);
    if(path===p.mainFile){alert('Main File Delete করা যাবে না। আগে অন্য ফাইলকে Main File করতে হবে।');return;}
    if(!confirm('এই ফাইলটি Delete করবে?\n'+path))return;
    syncActive(lang); delete p.files[path]; const key=p.id+'::'+path;
    if(s.models.has(key)){s.models.get(key).dispose();s.models.delete(key);}
    s.active=p.mainFile; const ed=cfg.editor(); if(ed)ed.setModel(getModel(lang,p.mainFile)); else d.getElementById(cfg.fallback).value=p.files[p.mainFile]||'';
    updateFileLabel(lang,p.mainFile);renderTree(lang);cfg.status('File deleted · Unsaved');
  }
  function makeMain(lang) {
    const cfg=states[lang],p=current(lang),path=activePath(lang);
    if(path===p.mainFile)return;
    if(!confirm('এই ফাইলটিকে Main File করবে?\n'+path))return;
    syncActive(lang);p.mainFile=path;p.code=p.files[path]||'';p.updatedAt=Date.now();
    updateFileLabel(lang,path);renderTree(lang);cfg.status('Main file changed · Save required');
  }
  function saveAll(lang) {
    const cfg=states[lang],p=current(lang); syncActive(lang);
    if(!p.files[p.mainFile] && p.files[p.mainFile] !== '') throw new Error('Main file missing.');
    p.code=p.files[p.mainFile];p.standard=cfg.standard();p.updatedAt=Date.now();
    const list=cfg.store();const index=list.findIndex(x=>x.id===p.id);
    if(list.some(x=>x.id!==p.id && String(x.name).toLowerCase()===String(p.name).toLowerCase()))throw new Error('এই নামে অন্য Project আছে।');
    if(index>=0)list[index]=p;else list.unshift(p);
    cfg.save(list);cfg.setCurrent(p);cfg.status('All files saved · '+new Date(p.updatedAt).toLocaleString());
    renderTree(lang); bridge.toast((lang==='c'?'C':'C++')+' Project-এর সব ফাইল Save হয়েছে।');
  }
  function setup(lang) {
    const cfg=states[lang],panel=d.getElementById(cfg.panel); if(!panel || panel.dataset.craftExplorerReady)return;
    panel.dataset.craftExplorerReady='1';
    const shell=panel.querySelector('.cpp-editor-shell'),host=d.getElementById(cfg.host),fallback=d.getElementById(cfg.fallback);
    const stage=d.createElement('div');stage.className='craft-editor-stage';shell.appendChild(stage);stage.append(host,fallback);
    const side=d.createElement('aside');side.className='craft-file-explorer';side.innerHTML='<div class="craft-explorer-head"><strong>EXPLORER</strong><span id="craft-'+lang+'-filecount">0 files</span></div><div class="craft-explorer-actions"><button type="button" data-act="file">＋ File</button><button type="button" data-act="folder">＋ Folder</button></div><div class="craft-explorer-tree" id="craft-'+lang+'-tree"></div><div class="craft-explorer-footer"><button type="button" data-act="rename">Rename</button><button type="button" data-act="main">Set Main</button><button type="button" data-act="delete">Delete</button></div><div class="craft-explorer-note">Folder path virtualভাবে সংরক্ষিত হয়। Empty folder একা Save হয় না।</div>';
    shell.insertBefore(side,stage);
    side.querySelector('[data-act="file"]').onclick=()=>newFile(lang);
    side.querySelector('[data-act="folder"]').onclick=()=>newFolder(lang);
    side.querySelector('[data-act="rename"]').onclick=()=>renameFile(lang);
    side.querySelector('[data-act="main"]').onclick=()=>makeMain(lang);
    side.querySelector('[data-act="delete"]').onclick=()=>deleteFile(lang);
    const bar=panel.querySelector('.cpp-filebar');
    const saveHint=d.createElement('span');saveHint.className='craft-multi-hint';saveHint.textContent='Multi-file project · Run compiles Main File only';bar.appendChild(saveHint);
    const newRead=function(){ return readEditor(lang); };
    bridge.setRead(lang,newRead);
    const newSet=function(code){
      const p=current(lang),s=state(lang); const path=p.mainFile || ('main'+cfg.mainExt);
      p.files[path]=String(code||'');p.mainFile=path;p.code=p.files[path];s.active=path;
      const ed=cfg.editor(); if(ed){const model=getModel(lang,path);ed.setModel(model);model.setValue(String(code||''));} else fallback.value=String(code||'');
      updateFileLabel(lang,path);renderTree(lang);
    };
    bridge.setCode(lang,newSet);
    const originalShow=bridge.getShow(lang);
    bridge.setShow(lang,function(){originalShow();const p=current(lang),s=state(lang);if(!s.active)s.active=p.mainFile;selectFile(lang,s.active);});
    bridge.setSave(lang,function(){try{saveAll(lang);}catch(e){bridge.toast('Save হয়নি: '+e.message);}});
    const originalInit=bridge.getInit(lang);
    if(typeof originalInit==='function')bridge.setInit(lang,function(){originalInit();let tries=0;const timer=setInterval(()=>{tries++;const ed=cfg.editor();if(ed){clearInterval(timer);const path=state(lang).active||current(lang).mainFile;selectFile(lang,path);ed.layout();}else if(tries>40)clearInterval(timer);},100);});
    const fallbackInput=()=>{const p=current(lang),path=activePath(lang);p.files[path]=fallback.value;if(path===p.mainFile)p.code=fallback.value;renderTree(lang);};
    fallback.addEventListener('input',fallbackInput);
    const p=current(lang); if(!p.files || !Object.keys(p.files).length){p.files={[p.mainFile||('main'+cfg.mainExt)]:p.code||''};p.mainFile=Object.keys(p.files)[0];}
    state(lang).active=p.mainFile; renderTree(lang); updateFileLabel(lang,p.mainFile);
  }
  function addStyles(){
    if(d.getElementById('craft-file-explorer-styles'))return;
    const style=d.createElement('style');style.id='craft-file-explorer-styles';style.textContent=`
      .cpp-editor-shell{display:flex;align-items:stretch;position:relative}
      .craft-file-explorer{position:relative;z-index:2;flex:0 0 218px;width:218px;min-width:0;display:flex;flex-direction:column;background:#0b1725;border-right:1px solid #263d54;color:#dce9f7;overflow:hidden;font-size:11px}
      .craft-explorer-head{display:flex;align-items:center;justify-content:space-between;padding:10px 9px;border-bottom:1px solid #263d54;letter-spacing:.8px}.craft-explorer-head span{color:#8fa9c2;font-size:10px}
      .craft-explorer-actions,.craft-explorer-footer{display:flex;gap:4px;padding:7px 6px;border-bottom:1px solid #263d54;flex-wrap:wrap}
      .craft-file-explorer button{font:inherit;color:#cfe0f1;background:#14263a;border:1px solid #2a435e;border-radius:6px;padding:6px 7px;min-height:28px;cursor:pointer}
      .craft-explorer-actions button{flex:1}.craft-explorer-tree{flex:1;overflow:auto;padding:5px 4px}.craft-tree-row{width:100%;display:flex;align-items:center;gap:3px;text-align:left;margin:1px 0;border-color:transparent!important;background:transparent!important;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.craft-tree-row.active{background:#173858!important;border-color:#32618c!important;color:#fff}.craft-tree-children{padding-left:10px;border-left:1px solid #253d55;margin-left:9px}.craft-explorer-footer button{flex:1}.craft-explorer-note{padding:7px;color:#829bb3;font-size:9px;line-height:1.45;border-top:1px solid #263d54}.craft-tree-empty{padding:10px;color:#91a8bd}.craft-editor-stage{position:relative;flex:1;min-width:0;height:100%;overflow:hidden}.craft-editor-stage #cppMonacoHost,.craft-editor-stage #cMonacoHost{position:absolute;inset:0;width:100%;height:100%}.craft-editor-stage .cpp-fallback{position:absolute;inset:0;width:100%;height:100%}.craft-multi-hint{color:#91abc4;font-size:9px;white-space:nowrap}
      @media(max-width:600px){.craft-file-explorer{flex-basis:142px;width:142px}.craft-explorer-head{padding:8px 5px}.craft-explorer-actions,.craft-explorer-footer{padding:5px 3px;gap:3px}.craft-file-explorer button{font-size:9px;padding:5px 4px}.craft-multi-hint{display:none}.craft-explorer-note{font-size:8px}}
      `;d.head.appendChild(style);
  }
  function init(){ addStyles();setup('c');setup('cpp'); }
  if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',init);else init();
  w.AetherCraftFileExplorer=Object.freeze({refresh:renderTree,select:selectFile,saveAll});
})(window, document);
