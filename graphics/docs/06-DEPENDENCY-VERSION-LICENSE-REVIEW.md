# Dependency, Version and License Review — 25 December 2026

## 1. Review outcome

The following are candidate versions for the first integration spike. They are not yet production-locked because the exact raylib/Emscripten pair has not been built and tested in this repository.

| Component | Candidate | License / notes | Decision |
|---|---|---|---|
| raylib | 6.2 | zlib/libpng | Candidate backend |
| Emscripten SDK | 7.0.5 | MIT or University of Illinois/NCSA | Candidate toolchain |
| LLVM/Clang within SDK | SDK-pinned revision | LLVM Project license family; inspect exact SDK notices | Use via emsdk |
| Binaryen within SDK | SDK-pinned revision | upstream license notice must be retained | Use via emsdk |
| Node/Python tools | SDK-managed versions | each has its own license | Do not redistribute without audit |
| AETHER MINE wrapper | project-owned | project license to be decided | Keep original source notices |

## 2. Upstream evidence checked

- raylib release page lists raylib 6.2 (15 October 2026): https://github.com/raysan5/raylib/releases
- raylib repository states its license is unmodified zlib/libpng and points to separate dependency licenses: https://github.com/raysan5/raylib
- Emscripten release page lists 7.0.5 as the latest stable release observed in this review: https://github.com/emscripten-core/emscripten/releases
- Emscripten licensing documentation describes MIT and University of Illinois/NCSA licensing: https://emscripten.org/docs/introducing_emscripten/emscripten_license.html
- Emscripten WebGL documentation describes WebGL 2 settings: https://emscripten.org/docs/porting/multimedia_and_graphics/OpenGL-support.html
- Emscripten Pthreads documentation explains SharedArrayBuffer and COOP/COEP deployment requirements: https://emscripten.org/docs/porting/pthreads.html

## 3. Version policy

- Pin exact SDK version in CI; do not use floating `latest` for reproducible production builds.
- Pin raylib to a release tag or immutable commit.
- Record compiler version, raylib revision, build flags and dependency lock information in `build-manifest.json`.
- Upgrade dependencies only through a dedicated change with a clean build and regression test.
- The first integration spike must prove raylib 6.2 builds under Emscripten 7.0.5. If incompatible, test and document the nearest supported pair rather than silently changing versions.

## 4. License policy

raylib's main library uses zlib/libpng. Its repository also contains embedded third-party libraries; their individual notices must be included in a dependency inventory before redistribution.

Emscripten offers MIT and University of Illinois/NCSA license terms. The SDK bundles or downloads other tools with their own notices. Preserve the SDK's license files and audit all redistributed components.

Do not copy dependency source into this repository until:
1. exact version/revision is pinned;
2. source and binary redistribution terms are checked;
3. all required notices are captured;
4. a `THIRD_PARTY_NOTICES` file is generated;
5. the CI build can reproduce the dependency.

## 5. Not selected yet

- Physics: Box2D or another engine — defer until 2D/3D requirements and license are reviewed.
- 3D physics: Bullet or another engine — defer.
- Asset import/conversion tools — defer until formats and redistribution model are known.
- Native Android/desktop toolchains — review in Native Runtime phase.

No physics or model conversion dependency is required for the first graphics smoke test.

## 6. Release gate

The dependency baseline becomes locked only after:
- clean CI installation of the pinned SDK;
- raylib web library build;
- minimal C WebAssembly smoke build;
- minimal C++ WebAssembly smoke build;
- runtime launch in a WebGL 2 browser;
- license notice inventory is complete.
