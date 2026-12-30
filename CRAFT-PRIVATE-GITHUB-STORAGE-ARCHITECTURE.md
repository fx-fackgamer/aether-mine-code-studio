# CRAFT Private GitHub Storage Architecture

- Storage repository: `fx-fackgamer/aether-mine-craft-build-storage` (private).
- Each build gets an isolated temporary branch named `craft-build-<build_id>`.
- Package path on that branch: `craft-builds/<build_id>.json`.
- Worker secret: `CRAFT_STORAGE_GITHUB_TOKEN` (Contents read/write on the storage repository only).
- Worker variables: `CRAFT_STORAGE_OWNER`, `CRAFT_STORAGE_REPO`, `CRAFT_STORAGE_BRANCH`.
- Runner authentication: `CRAFT_BUILD_FETCH_SECRET`, shared only between the Worker and the main repository Actions secret.
- The runner does not receive the storage token.
- When terminal build status is polled, the Worker deletes that build's temporary branch. Git hosting garbage collection timing is outside this system's control.
- No R2 bucket or R2 binding is used by this implementation.
