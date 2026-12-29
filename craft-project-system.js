/* AETHER MINE CRAFT — Phase A Project Data Layer
 * Backward-compatible project model for C and C++ studios.
 * Storage remains isolated by the existing C/C++ localStorage keys.
 */
(function (global) {
  'use strict';
  const VERSION = 3;
  // Assets are stored as data URLs so the existing Project ZIP workflow can carry them.
  // Conservative limits protect localStorage and keep projects portable.
  const LIMITS = { files: 200, fileBytes: 1024 * 1024, assetBytes: 512 * 1024, assetTotalBytes: 3 * 1024 * 1024, projectBytes: 8 * 1024 * 1024 };
  const ASSET_EXTENSIONS = {
    image: ['.png','.jpg','.jpeg','.gif','.webp','.bmp','.svg'],
    texture: ['.png','.jpg','.jpeg','.webp','.bmp','.tga','.ktx','.dds'],
    model: ['.obj','.gltf','.glb','.stl','.fbx'],
    audio: ['.wav','.mp3','.ogg','.flac','.m4a']
  };
  const ALL_ASSET_EXTENSIONS = [...new Set(Object.values(ASSET_EXTENSIONS).flat())];
  const LANG = {
    c: { extensions: ['.c', '.h'], main: 'main.c', standard: ['c11', 'c17'] },
    cpp: { extensions: ['.cpp', '.cc', '.cxx', '.hpp', '.hh', '.h'], main: 'main.cpp', standard: ['c++17', 'c++20', 'c++23'] }
  };
  function cleanPath(path) {
    const value = String(path || '').replace(/\\/g, '/').replace(/^\/+/, '');
    if (!value || value.length > 180 || value.split('/').some(p => !p || p === '.' || p === '..')) throw new Error('Invalid project file path: ' + value);
    if (!/^[a-zA-Z0-9 _.-]+(?:\/[a-zA-Z0-9 _.-]+)*$/.test(value)) throw new Error('Unsupported characters in file path: ' + value);
    return value;
  }
  function normalize(project, language) {
    if (!LANG[language]) throw new Error('Unsupported CRAFT language');
    const config = LANG[language];
    const p = project && typeof project === 'object' ? project : {};
    const name = String(p.name || 'Untitled Project').trim().slice(0, 80) || 'Untitled Project';
    const legacyCode = typeof p.code === 'string' ? p.code : '';
    const defaultBase = name.toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || 'main';
    const mainFile = cleanPath(p.mainFile || (defaultBase + (language === 'c' ? '.c' : '.cpp')));
    const inputFiles = p.files && typeof p.files === 'object' && !Array.isArray(p.files) ? p.files : { [mainFile]: legacyCode };
    const files = {};
    const paths = Object.keys(inputFiles);
    if (!paths.length) files[mainFile] = legacyCode;
    if (paths.length > LIMITS.files) throw new Error('Project has too many files (max ' + LIMITS.files + ')');
    let total = 0;
    paths.forEach(raw => {
      const path = cleanPath(raw);
      const content = String(inputFiles[raw] == null ? '' : inputFiles[raw]);
      const ext = path.slice(path.lastIndexOf('.')).toLowerCase();
      const isSource = config.extensions.includes(ext);
      const isAsset = ALL_ASSET_EXTENSIONS.includes(ext) && /^assets\//i.test(path);
      if (!isSource && !isAsset) throw new Error('File type is not allowed for ' + language.toUpperCase() + ': ' + path);
      const bytes = new TextEncoder().encode(content).length;
      const isDataAsset = isAsset && /^data:[^,]+;base64,/i.test(content);
      if (isAsset && !isDataAsset) throw new Error('Asset data must be stored as a Base64 data URL: ' + path);
      if (isAsset && bytes > Math.ceil(LIMITS.assetBytes * 1.4)) throw new Error('Asset is too large (max 512 KB): ' + path);
      if (!isAsset && bytes > LIMITS.fileBytes) throw new Error('File is too large: ' + path);
      total += bytes;
      files[path] = content;
    });
    if (total > LIMITS.projectBytes) throw new Error('Project exceeds 8 MB limit');
    const assetBytes = Object.keys(files).filter(path => /^assets\//i.test(path)).reduce((sum,path)=>sum+new TextEncoder().encode(files[path]).length,0);
    if (assetBytes > LIMITS.assetTotalBytes * 1.4) throw new Error('Project assets exceed the 3 MB total limit');
    if (!Object.prototype.hasOwnProperty.call(files, mainFile)) throw new Error('Main file is missing: ' + mainFile);
    const standard = config.standard.includes(p.standard) ? p.standard : config.standard[0];
    const rawBuild = p.buildConfig && typeof p.buildConfig === 'object' ? p.buildConfig : {};
    const sourceFiles = Object.keys(files).filter(path => language === 'c' ? /\.c$/i.test(path) : /\.(cpp|cc|cxx)$/i.test(path));
    const requestedMain = typeof rawBuild.mainSource === 'string' ? rawBuild.mainSource : mainFile;
    const mainSource = sourceFiles.includes(requestedMain) ? requestedMain : mainFile;
    const cleanDirs = value => {
      const list = Array.isArray(value) ? value : [];
      return [...new Set(list.map(x => String(x).trim()).filter(Boolean).map(x => cleanPath(x)))].slice(0, 32);
    };
    const cleanDefines = value => {
      const list = Array.isArray(value) ? value : [];
      return [...new Set(list.map(x => String(x).trim()).filter(x => /^[A-Za-z_][A-Za-z0-9_]*(=[A-Za-z0-9_.+-]+)?$/.test(x)))].slice(0, 64);
    };
    const buildConfig = {
      mainSource,
      target: rawBuild.target === 'web-game' ? 'web-game' : 'console',
      optimization: ['O0','O1','O2','O3','Os'].includes(rawBuild.optimization) ? rawBuild.optimization : 'O0',
      includeDirs: cleanDirs(rawBuild.includeDirs),
      defines: cleanDefines(rawBuild.defines),
      graphicsBackend: rawBuild.graphicsBackend === 'raylib' ? 'raylib' : 'none',
      outputName: String(rawBuild.outputName || name).trim().replace(/[^A-Za-z0-9_-]/g, '-').slice(0, 48) || 'aether-game'
    };
    return {
      schemaVersion: VERSION,
      id: String(p.id || language + '-' + Date.now()),
      language,
      name,
      standard,
      mainFile,
      files,
      buildConfig,
      // Compatibility mirror for the current single-file editor and compiler.
      code: files[mainFile],
      createdAt: Number(p.createdAt || p.updatedAt || Date.now()),
      updatedAt: Number(p.updatedAt || Date.now())
    };
  }
  function load(key, language) {
    let data;
    try { data = JSON.parse(global.localStorage.getItem(key) || '[]'); } catch (_) { data = []; }
    if (!Array.isArray(data)) data = [];
    return data.map(p => normalize(p, language));
  }
  function save(key, language, list) {
    if (!Array.isArray(list)) throw new Error('Project list must be an array');
    const normalized = list.map(p => normalize(p, language));
    const ids = new Set(), names = new Set();
    normalized.forEach(p => {
      const n = p.name.toLocaleLowerCase();
      if (ids.has(p.id)) throw new Error('Duplicate project ID: ' + p.id);
      if (names.has(n)) throw new Error('Duplicate project name: ' + p.name);
      ids.add(p.id); names.add(n);
    });
    global.localStorage.setItem(key, JSON.stringify(normalized));
    return normalized;
  }
  function updateMain(project, language, code) {
    const p = normalize(project, language);
    p.files[p.mainFile] = String(code == null ? '' : code);
    p.code = p.files[p.mainFile];
    p.updatedAt = Date.now();
    return p;
  }
  function manifest(project, language) {
    const p = normalize(project, language);
    return {
      schemaVersion: VERSION,
      project: { id: p.id, name: p.name, language: p.language, standard: p.standard, mainFile: p.mainFile, buildConfig: p.buildConfig },
      files: Object.keys(p.files).sort().map(path => ({ path, type: path.slice(path.lastIndexOf('.') + 1).toLowerCase() }))
    };
  }
  global.AetherCraftProjects = Object.freeze({ VERSION, LIMITS, ASSET_EXTENSIONS, ALL_ASSET_EXTENSIONS, normalize, load, save, updateMain, manifest });
})(window);
