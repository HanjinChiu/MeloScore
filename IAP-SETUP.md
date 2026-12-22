# MeloScore In-App Purchase Setup

This guide describes the App Store Connect settings and test paths required by Build 125. MeloScore Lite has only the two-physical-file Score Library limit; the other app features are not restricted. The app source implements the StoreKit 2 flow, but the product and its live price still need to be created in App Store Connect.

## Product definition

Create one product in **App Store Connect → Apps → MeloScore → Monetization → In-App Purchases**:

| Setting | Value |
|---|---|
| Product type | **Non-Consumable** |
| Reference name | `Unlock MeloScore` |
| Product ID | `com.app.cch.meloscore.fullunlock` |
| Display name | `Unlock MeloScore` |
| Description | `Unlock all MeloScore features with a one-time purchase.` |
| Base territory price | **USD 4.99** |
| Subscription group | **None** |
| Family Sharing | **Turn On** |

There must be no auto-renewable or non-renewing subscription product for this unlock. The source code expects the exact Product ID shown above. Product ID cannot be changed after the product is created.

The app displays `Product.displayPrice`, not a hard-coded dollar string. The US storefront should show the USD 4.99 price configured in App Store Connect; other storefronts may show Apple's localized converted price.

### Family Sharing

Enable Family Sharing on this non-consumable product in App Store Connect. Apple allows non-consumable In-App Purchases to be shared with up to five additional family members. **Apple states that once Family Sharing is enabled for an In-App Purchase, it cannot be turned off**, so confirm the choice before enabling it. The app checks the normal StoreKit entitlement stream and includes Restore Purchases because a family member may need to restore a shared non-consumable purchase to receive access.

Apple setup references:
- [Turn on Family Sharing for In-App Purchases](https://developer.apple.com/help/app-store-connect/configure-in-app-purchase-settings/turn-on-family-sharing-for-in-app-purchases)
- [Supporting Family Sharing in your app](https://developer.apple.com/documentation/storekit/supporting-family-sharing-in-your-app)

## App Store Connect release preparation

1. Accept the **Paid Apps Agreement** in App Store Connect and complete any required tax and banking information.
2. Create the non-consumable product with the Product ID above.
3. Set its base price to **USD 4.99**.
4. Enable **Family Sharing** for this product and confirm the irreversible setting.
5. Complete the product's localization, availability and review information, including any review screenshot or metadata App Store Connect requests.
6. Submit the In-App Purchase with the app version as required by App Store Connect. Make sure the product is available to App Review and that the purchase and restore flows can be tested.

## Xcode local StoreKit testing

The project contains `MeloScore.storekit`, and the shared `MeloScore` scheme's Debug Run action is linked to it.

1. Open `MeloScore.xcodeproj` in Xcode.
2. Select the shared **MeloScore** scheme and a simulator or connected iPad.
3. Run the app. The local product `com.app.cch.meloscore.fullunlock` is supplied by the StoreKit configuration, so this test does not require the live product to have completed App Store Connect review.
4. Open **Settings → Unlock → Developer Testing** (Debug builds only).
5. Use **Force MeloScore Lite** to test the two-file quota; use **Force MeloScore** to verify unlimited imports; use **Use StoreKit** to return to the simulated purchase entitlement.
6. Purchase the local non-consumable and verify the app changes to MeloScore. Test Restore Purchases and relaunch persistence.

Xcode StoreKit testing is local and can run without connecting to the App Store. Its configured display price is test data, not the live App Store price. See [Setting up StoreKit Testing in Xcode](https://developer.apple.com/documentation/Xcode/setting-up-storekit-testing-in-xcode).

To test the real App Store Connect product using sandbox data from Xcode, choose **Product → Scheme → Edit Scheme → Run → Options → StoreKit Configuration** and set it to **None**. The local configuration otherwise takes precedence for that Run action.

## Sandbox and TestFlight testing

Use sandbox testing after creating the App Store Connect product:

1. Create a Sandbox Apple Account under **App Store Connect → Users and Access → Sandbox**.
2. On a development-signed iPad, install the app from Xcode and sign in with the Sandbox Apple Account in the iPadOS Developer settings when prompted / required.
3. Keep the scheme's StoreKit Configuration set to **None** for this test, so StoreKit loads the real App Store Connect sandbox product.
4. Test purchase, cancellation, pending approval, restore, and the Family Sharing entitlement flow.
5. Upload a build to TestFlight and repeat purchase/restore tests. TestFlight In-App Purchases use Apple's sandbox and do not charge the tester.

Apple testing references:
- [Testing Apple In-App Purchases with sandbox](https://developer.apple.com/documentation/storekit/testing-in-app-purchases-with-sandbox)
- [Testing at all stages of development with Xcode and the sandbox](https://developer.apple.com/documentation/StoreKit/testing-at-all-stages-of-development-with-xcode-and-the-sandbox)

## Build 125 quota test checklist

Run each test once with **Force MeloScore Lite**:

- Import one score file, then a second file: both should import.
- Try to import a third file: the **Reached Scores Limit** alert should appear.
- With two existing files, try a single-file import, a folder import, a ZIP import, a drag-and-drop import, and a Files / Open In import: each should show the same alert and should not add a third score file.
- Start with one existing file and import a folder / ZIP containing several supported files: only one additional file should be admitted, and the alert should appear.
- Import a `.msset` Shared Setlist bundle with enough score files to exceed the remaining capacity: the bundle should be rejected without leaving a partial Shared Setlist.
- Copy scores from Shared Scores into My Library: copied physical score files should consume slots.
- Move a score into Trash: it should continue to count. Empty Trash: the freed slot should become available.
- Move or rename a score, restore it from Trash, add another Setlist track pointing to the same score, or create a Personal Copy of a Shared Setlist: these should not create a second physical score file or consume an extra slot.

With **Force MeloScore**, repeat the import tests with more than two score files and verify that the quota no longer blocks them.

## Offline behavior to verify

- After a successful purchase has been verified once, disable network access and relaunch: the cached purchased entitlement should keep MeloScore unlocked.
- After StoreKit has resolved an account as Lite, disable network access and relaunch: the Lite state should remain and the two-file quota should still apply.
- On a clean installation with no cached entitlement and no network, the implementation temporarily fails open until StoreKit can resolve the account. Reconnect and open the Unlock screen to refresh StoreKit status.

## Product and implementation notes

- Product ID: `com.app.cch.meloscore.fullunlock`.
- The local `.storekit` test product is marked Non-Consumable and Family Shareable. The live App Store Connect product must be configured separately.
- The app uses StoreKit 2 `Transaction.currentEntitlements`, `Transaction.updates`, `Transaction.unfinished`, `Product.purchase()` and `AppStore.sync()`; it does not use a MeloScore payment server.
- At launch, the app listens for live transaction updates and processes unfinished verified transactions, so purchases and external Offer Code redemptions can be reconciled when the app next runs.
- Debug access overrides are compiled only in Debug and are not included in Release builds.
- StoreKit product price is localized by Apple. Do not hard-code `$4.99` into the user interface.
