# Build 36 — Fix native MSCZ page-drag bridge

- Fixed the MSCZ startup failure caused by native page-drag methods being referenced outside the `createNotationLayout` closure where they are defined.
- Exposed begin/update/end native drag functions through the layout controller and routed the outer viewer API through that controller.
- Routed interactive drag commits through the owning viewer state so page index, render callbacks, and handwriting page switching stay synchronized.
- Removed out-of-scope `state` / `api` references from the layout drag helpers by using the viewer API supplied by `getApi()`.
- Use UIKit pan velocity to determine the intended direction at gesture begin because the initial translation can be nearly zero.

Marketing version: 1.2.1
Build number: 36
