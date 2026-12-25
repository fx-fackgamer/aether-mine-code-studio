# Folder and File Structure — V1.0

## 1. Proposed repository layout

```text
repository/
├── graphics/
│   ├── README.md
│   ├── compiler/
│   │   ├── README.md
│   │   ├── c-graphics.worker.js       [future implementation]
│   │   ├── cpp-graphics.worker.js     [future implementation]
│   │   ├── graphics-build.js          [future implementation]
│   │   ├── build-config.js            [future implementation]
│   │   └── schemas/
│   │       └── build-manifest.schema.json
│   ├── engine/
│   │   ├── README.md
│   │   ├── include/
│   │   │   ├── aether_mine.h
│   │   │   ├── am_types.h
│   │   │   ├── am_core.h
│   │   │   ├── am_2d.h
│   │   │   ├── am_3d.h
│   │   │   ├── am_input.h
│   │   │   ├── am_asset.h
│   │   │   ├── am_audio.h
│   │   │   ├── am_scene.h
│   │   │   └── am_object.h
│   │   ├── src/                       [future implementation]
│   │   ├── backend/
│   │   │   ├── raylib/                [future implementation]
│   │   │   └── platform/              [future implementation]
│   │   └── tests/
│   │       └── README.md
│   ├── runtime/
│   │   ├── README.md
│   │   ├── game-runtime.html          [future implementation]
│   │   ├── game-runtime.js            [future implementation]
│   │   ├── game-runtime.css           [future implementation]
│   │   └── runtime-worker.js          [future implementation]
│   ├── assets/
│   │   └── README.md
│   ├── templates/
│   │   └── README.md
│   ├── native/
│   │   ├── README.md
│   │   ├── android/
│   │   │   └── README.md
│   │   └── desktop/
│   │       └── README.md
│   ├── publishing/
│   │   └── README.md
│   ├── tests/
│   │   └── README.md
│   └── docs/
│       └── README.md
├── .github/
│   └── workflows/
│       └── graphics-build.yml         [future implementation]
└── existing files (preserved)
```

## 2. Directory ownership

| Directory | Responsibility |
|---|---|
| `graphics/compiler` | Browser graphics build orchestration and workers |
| `graphics/engine/include` | Public C/C++ API contract |
| `graphics/engine/src` | Engine implementation |
| `graphics/engine/backend/raylib` | raylib adapter and vendored/build integration |
| `graphics/engine/backend/platform` | Platform-specific services |
| `graphics/runtime` | Browser game host and runtime controller |
| `graphics/assets` | Shared engine-level assets only; game assets stay in projects |
| `graphics/templates` | New project templates |
| `graphics/native/android` | Android-specific build configuration |
| `graphics/native/desktop` | Desktop-specific build configuration |
| `graphics/publishing` | Export manifests and packaging contracts |
| `graphics/tests` | Cross-layer integration tests |
| `graphics/docs` | User and developer documentation |

## 3. Naming rules

- Public headers use `am_*.h`.
- Public functions use `am` prefix and PascalCase after prefix, e.g. `amInitWindow`.
- Private implementation functions use `am_internal_` prefix.
- Browser artifacts use lowercase stable names: `game.js`, `game.wasm`, `game.data`.
- Project asset paths use forward slashes and relative paths.
- Generated build output must not be committed unless a release process explicitly requires it.

## 4. Project layout (user game)

```text
My-Game/
├── project.json
├── src/
│   ├── main.c OR main.cpp
│   └── additional source files
├── include/
├── assets/
│   ├── textures/
│   ├── models/
│   ├── audio/
│   └── fonts/
├── config/
│   └── game.json
└── build/                 [generated; normally ignored]
```

A project may choose C or C++ as its primary language. Mixing C and C++ sources is a later explicit build feature, not assumed in the first compiler milestone.

## 5. File status convention

- `contract`: declarations/specification only.
- `planned`: directory or filename reserved for a later implementation.
- `implemented`: source exists and has passed its stated tests.
- `verified`: integration behavior has passed documented tests.

A directory README may reserve a future path but must not imply that its implementation already exists.
