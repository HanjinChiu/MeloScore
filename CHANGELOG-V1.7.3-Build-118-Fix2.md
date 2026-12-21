# MeloScore V1.7.3 Build 118 — Fix 2

## StoreKit diagnostics (Debug only)
- Added StoreKit product lookup diagnostics to the Unlock MeloScore screen.
- Displays the installed app Bundle ID, requested Product ID, lookup completion state, returned Product IDs, and whether the expected product matched.
- Shows the underlying StoreKit error or a specific no-matching-product explanation when product loading fails.
- Added Debug console logging for StoreKit product lookup success and failure.
- Purchase entitlement and Lite/Full access policy are unchanged.

## Testing notes
- This diagnostic UI is compiled only in Debug builds.
- It does not require an App Store Connect IAP product when running with the local `MeloScore.storekit` configuration.
- A macOS/Xcode build and on-device StoreKit test are still required.
