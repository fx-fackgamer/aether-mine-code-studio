#!/usr/bin/env python3
"""Safely extract a private CRAFT Cloud Build JSON package into a clean project directory."""
from __future__ import annotations
import argparse, base64, json, re, shutil
from pathlib import Path

def safe_path(value: str) -> Path:
    if not isinstance(value, str) or not value or value.startswith('/') or '\\' in value:
        raise SystemExit(f'Invalid project path: {value!r}')
    parts=value.split('/')
    if any(part in ('', '.', '..') for part in parts):
        raise SystemExit(f'Unsafe project path: {value!r}')
    if not re.fullmatch(r'[A-Za-z0-9 _.-]+(?:/[A-Za-z0-9 _.-]+)*', value):
        raise SystemExit(f'Unsupported project path: {value!r}')
    return Path(*parts)

def main() -> None:
    parser=argparse.ArgumentParser()
    parser.add_argument('--input', required=True)
    parser.add_argument('--out', required=True)
    parser.add_argument('--build-id', required=True)
    args=parser.parse_args()
    if not re.fullmatch(r'cb_[a-z0-9]{8,20}', args.build_id):
        raise SystemExit('Invalid CRAFT Build ID.')
    payload=json.loads(Path(args.input).read_text(encoding='utf-8'))
    if payload.get('buildId') != args.build_id or not isinstance(payload.get('manifest'), dict):
        raise SystemExit('Build package identity or manifest mismatch.')
    files=payload.get('files')
    if not isinstance(files,list) or not files or len(files)>128:
        raise SystemExit('Invalid CRAFT project file list.')
    output=Path(args.out).resolve()
    if output.exists(): shutil.rmtree(output)
    output.mkdir(parents=True, exist_ok=True)
    total=0; seen=set()
    for item in files:
        if not isinstance(item,dict): raise SystemExit('Invalid file entry.')
        rel=safe_path(item.get('path'))
        if rel.as_posix() in seen or rel.as_posix()=='project.json': raise SystemExit('Duplicate or reserved file path.')
        seen.add(rel.as_posix())
        if item.get('encoding')=='base64':
            try: data=base64.b64decode(item.get('content',''), validate=True)
            except Exception as exc: raise SystemExit(f'Invalid Base64 data: {rel}') from exc
        elif item.get('encoding')=='utf-8' and isinstance(item.get('content'),str):
            data=item['content'].encode('utf-8')
        else: raise SystemExit(f'Unsupported encoding: {rel}')
        total+=len(data)
        if total>5*1024*1024: raise SystemExit('Decoded project exceeds 5 MB.')
        target=(output/rel).resolve()
        if output not in target.parents: raise SystemExit('Project path escapes output directory.')
        target.parent.mkdir(parents=True,exist_ok=True)
        target.write_bytes(data)
    (output/'project.json').write_text(json.dumps(payload['manifest'],ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(f'Private CRAFT package extracted: {len(files)} files, {total} bytes.')

if __name__=='__main__': main()
