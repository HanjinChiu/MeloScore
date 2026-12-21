# Build 19 — MSCZ Viewer JavaScript Import Fix

- Remove a duplicate top-level `MscReader` import from `MeloScore/Resources/MSCZViewer/core/index.js`.
- Keep the original import used by the MuseScore score-loading code.
- This fixes the WebKit ES module parse error: `Cannot declare an imported binding name twice: 'MscReader'`.
- Increment the Xcode build number to 19.

## Validation

- Confirmed the duplicate imported binding no longer exists in `core/index.js`.
- Parsed the affected JavaScript modules with Node.js in ES module mode.
- Full iPadOS runtime validation still requires running the app on the user's iPad or in Xcode Simulator.
