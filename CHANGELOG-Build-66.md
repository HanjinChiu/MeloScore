# Build 66 — Stable MSCZ page sizing during transitions

- Fixed the transient page-size jump after an MSCZ page turn. The incoming SVG is now fitted to the Native viewer's actual content area and configured CSS padding immediately after it is attached to the transition stage, before the first animated frame is painted.
- Layout fitting now explicitly targets the incoming page instead of the first SVG in the stage (which is the outgoing page). Fullscreen score cropping uses the same active-page selection so page turns do not briefly fit the wrong sheet.
- Preserved the Build 65 post-render Saved Key workflow, the two-sheet page-turn animations, and all existing Setlist behavior.

Version: 1.4.0 (66)
