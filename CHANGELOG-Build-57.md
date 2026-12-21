# V1.4.0 Build 57 — Named Setlist Composer

- The Setlist Browser toolbar plus button opens a **New Setlist** modal.
- The modal contains a **Setlist Name** field and a **Music Score** list.
- The Music Score plus button opens **Score Library**, where users can browse folders, move into nested folders, and select multiple supported MeloScore files with checkmarks.
- Score Library selection is retained while navigating between folders and returns to the composer with its icon-only Save action.
- The composer shows an **Edit** control only when the Music Score list contains files. Edit mode supports removing score references and reordering them.
- Saving creates a `.setlist` document in the current Setlist Browser folder. Tapping an existing Setlist document remains a no-op; use its three-dot menu and choose **Edit** to edit it.
- Removing a score from a setlist only removes its path from the setlist document; it never deletes, moves, or alters the original MeloScore file.
- Existing loose `.scorelink` items, Setlist folders, drag-and-drop, and the separate Setlist Trash remain supported.


## Build 57 UI refinements

- Setlist New/Edit modal controls are icon-only with plain, borderless button styling: close, save, add score, and edit/done.
- Score Library modal navigation, cancel, and save controls are icon-only and borderless.
- Music Score entries support a trailing red icon-only Trash swipe action; Edit mode also shows an icon-only remove control and supports reordering. Removing an entry only removes its Setlist reference.
- MeloScore File Browser List View swipe-to-trash now tracks the finger continuously while swiping, then settles open or closed on release. The Trash action is icon-only.
- Setlist Browser rows now support the same finger-following left-swipe Trash interaction, with a single revealed row at a time.
- Tapping a saved Setlist document in the Setlist Browser remains a no-op; its three-dot menu now includes **Edit** for opening the editor.

- Setlist Browser item menus now include **Edit** for `.setlist` documents. The destructive action uses a trash icon and the label **Move to Trash**.
- In Edit Setlist mode, the red remove icon now appears at the leading edge of each Music Score row.
- The Setlist Trash empty state now reads **Trash is Empty** and uses the same explanatory subtitle and visual styling as the MeloScore File Browser Trash.
- Setlist Browser's empty-folder helper text now reads: “Add a folder, create a setlist, or drag setlists here.”
- New Setlist, Edit Setlist, and Score Library modal navigation-bar close/cancel and save buttons use plain transparent styling without button frames.
- File Browser and Setlist Browser List View Trash buttons scale up responsively as the row is swiped left, matching the expanding affordance used in the Setlist Music Score editing list.

### Modal header and swipe-trash animation refinements
- Replaced the native navigation-bar controls in New Setlist, Edit Setlist, and Score Library sheets with a dedicated borderless header. The Cancel and Save controls now render as plain icon buttons without the system toolbar button container.
- Updated File Browser and Setlist Browser list swipe-to-trash feedback so the full red rounded trash button scales as it is revealed, rather than scaling only the trash symbol.


## UI refinement — modal header and swipe-to-trash reveal

- Updated the title strip in New Setlist, Edit Setlist, and Score Library modals to use the grouped gray background instead of white.
- Updated File Browser and Setlist Browser list-row Trash controls so the entire red rounded button (background and icon) scales from 0% to 100% and fades from 0% to 100% in sync with the swipe reveal progress. Swiping right reverses both effects back to 0%.


## Setlist continuous score reader and per-Setlist state

- Setlist Browser rows now show each score in saved order as a numbered list. Display names omit the file extension while retaining a compact file-type badge.
- MSCZ entries show Original Key, Saved Key, and BPM attributes. Saved Key begins at the original key for newly added tracks.
- Tapping a saved Setlist opens a continuous reader at the first page of its first available score. Forward swipes move to the next score after the last page; backward swipes move to the previous score's last page.
- MSCZ, PDF, multi-page TIFF, and single-page image documents use the existing reader and its appropriate controls. PDF and image playback controls retain only metronome and tempo adjustment; image adjustment remains limited to supported image formats.
- Handwriting is saved in a Setlist-specific namespace for each score, separate from MeloScore handwriting.
- MSCZ transposition is saved per Setlist and score path, restored when revisiting that score, and reflected in the Saved Key row attribute.
- The reader's back control now identifies Setlist Browser when reading from a Setlist.
