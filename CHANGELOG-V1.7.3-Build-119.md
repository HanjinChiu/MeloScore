# MeloScore V1.7.3 — Build 119

## StoreKit Offer Code redemption reliability

- Added launch-time processing of `Transaction.unfinished` alongside the existing `Transaction.updates` listener. Verified unfinished transactions for `com.app.cch.meloscore.fullunlock` now use the same entitlement update and transaction-finish path as live updates.
- Updated StoreKit status refresh so `Transaction.currentEntitlements` is checked even when product metadata lookup fails. An existing verified lifetime entitlement can therefore still be recognised while the product catalogue is temporarily unavailable; an account is only resolved as Lite when the product is available and no matching entitlement exists.
- Retained the existing Non-Consumable purchase, Restore Purchases, Family Sharing-compatible entitlement handling, local entitlement cache, Lite quota, and all viewer features.

## Build information

- Marketing version remains **1.7.3**.
- Build number is **119** (incremented from Build 118 for the next App Store Connect upload).
- Product ID remains `com.app.cch.meloscore.fullunlock`.

## Validation notes

- Source-level checks and ZIP integrity validation are performed on the packaged project.
- A macOS Xcode Archive and device/Sandbox Offer Code redemption test are still required before submitting the new build to App Store Connect.
