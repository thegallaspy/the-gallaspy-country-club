# Gallaspy portable release and recovery preparation

This read-only preflight does not build the app, use production credentials, edit configuration, migrate databases, or move/delete anything. Run it on the development Mac before deciding how to consolidate.

## Canonical portable layout (proposed; do not move active folders yet)

    The-Gallaspy/
      Gallaspy-Expo/                 Native Expo source, assets, native Xcode project, locks
      the-gallaspy-country-club/     Website/API repo, Git history, migrations, release code
      recovery/                     Square iOS repair scripts/patches, restore instructions
      sandbox-reference/            Isolated local Supabase schema and test tooling only
      release/                      App Store metadata, screenshots, signed archives (when built)
      documentation/                Environment-variable names, tools and restore guide

Keep each project separate inside the master folder. Some old installers use absolute paths in the user's home; audit and update those paths before moving any working directory. Do not replace the working native iOS project with a regenerated prebuild until the Square framework embedding/signing steps are reproducible. Keep all untracked code/assets, source lockfiles, project files, Git history, and manual dependency patches.

## Safe storage sequence

1. Inventory original working source trees, Git status, dependency folders, signed archives and candidate derived caches.
2. Connect a separate private encrypted drive (or use an encrypted disk image on a drive). Do not erase a disk with existing data.
3. Copy and verify both exact original project trees, including Git history and uncommitted files. Retain current native Pods/patches until a rebuild from source is proven. Keep secrets, provisioning/recovery material and any sensitive data in encrypted storage, never in a public Git repository or chat. Include private local configuration only in an authorized encrypted backup, not a source-only archive. Hosted database backups require a separate appropriate confidential backup.
4. Create a compact reproducible source snapshot, record Node/npm, Expo/Xcode/CocoaPods versions and native repair steps, use lockfiles, identify cloud deployment and auth configuration, and verify that it can be restored on another Mac.
5. Only then consolidate working paths and remove individually verified obsolete duplicates and rebuildable caches. Never bulk-delete all of Developer, Downloads, DerivedData, Pods, node_modules or Docker volumes; several may contain the only working patched copy or unrelated data. Derived data can be rebuilt but removing it forces recompilation.
6. Maintain at least two copies (private version control + encrypted local/external backups), not only one external drive.

Portability means the source and build procedure can work from another compatible Mac. A public release must bundle its JS/assets and use the approved production HTTPS backend, not Metro/Expo dev client, the local sandbox, Docker, a Mac IP, or a Tailscale bridge. Supabase, hosting, payment-provider and Apple team accounts remain external services; an external copy of code alone does not replace them or their backups. iOS distribution signing/build requires a compatible Mac/Xcode or an authorized iOS build service.

## Release preparation while Apple organization enrollment is pending

- Verify actual Release configuration, production bundle identifier against future App Store Connect record, minimum Apple SDK, version/build numbers and team access once activated.
- Preserve working membership/authentication and server isolation. Do not advertise or enable unfinished championship checkout or synthetic tools. Confirm release code only exposes supported features.
- Review public listing metadata, real device screenshots, support and privacy URLs, required privacy disclosures/permissions, in-app account deletion and reviewer access. Do not invent a working feature or policy.
- Create a signed distribution archive only when organization distribution credentials are available; inspect its bundle ID, code signatures, embedded frameworks, release JS/assets and entitlements. Then upload and submit for Apple review.

No paid enrollment is initiated by this preflight. No App Store upload is attempted.
