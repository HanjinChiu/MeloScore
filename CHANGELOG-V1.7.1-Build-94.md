# MeloScore V1.7.1 — Build 94

## Changes

1. **Shared Setlists sidebar label**
   - Keep the Shared Setlists system-folder label on one line from initial display.
   - The label retains its intrinsic width within the horizontally scrollable sidebar.

2. **Root folder tree behavior**
   - The MeloScore root and Setlist Library root no longer show expand/collapse controls.
   - Both roots remain expanded; child folders retain their individual expand/collapse controls.

3. **Trash support for score-side Shared Setlists**
   - Shared Setlists items can be moved to the existing MeloScore Trash from the toolbar, swipe action, context menu, or Trash drop target.
   - The Shared Setlists system root itself remains protected from deletion.
   - Existing recovery and path-remapping behavior is reused.

4. **Linked Setlist / score-folder Trash confirmation**
   - When a Shared Snapshot Setlist is moved to Setlist Trash and its matching score-assets folder exists in MeloScore > Shared Setlists, the app asks whether to move that folder to MeloScore Trash too.
   - **Yes** moves both; **No** moves only the Setlist item.
   - New imports write a hidden `.meloscore-setlist.json` marker containing the local Setlist ID, so matching remains reliable if the visible folder or Setlist is renamed.
   - Older imports without a marker are matched by their visible folder name, including the legacy eight-character ID suffix format.

## Version
- Marketing version: 1.7.1
- Build: 94
- Minimum iPadOS: 17.0
- Bundle ID unchanged.

## Validation
- All Swift source files passed `swiftc -parse`.
- Xcode project file passed `plutil -lint`.
- Static assertions verified version/build settings and the new Trash / root-tree code paths.
- A full Xcode iOS build and on-device test were not available in this environment.
