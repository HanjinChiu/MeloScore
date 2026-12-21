# MeloScore V1.7.3 — Build 118

## New features

### TIFF document registration
- Added the system type identifier `public.tiff` to the **MeloScore File** document type in `Info.plist`.
- Files and other document providers can now advertise `.tif` and `.tiff` documents for opening in MeloScore. Existing TIFF import and viewing code is retained.

### MeloScore Lite and lifetime unlock
- Added the **MeloScore Lite** free edition. It can store up to **two physical score/document files** in the Score Library.
- Only the physical-file quota is restricted in Lite; Setlists, viewing, playback, handwriting, fonts and all other app functions remain available. A one-time, non-consumable StoreKit 2 purchase unlocks **MeloScore**. The product identifier is `com.app.cch.meloscore.fullunlock`.
- The purchase is designed for a USD 4.99 base price in App Store Connect. The displayed price comes from StoreKit and is localized by the storefront.
- Family Sharing is supported by the StoreKit entitlement flow when the product's Family Sharing option is enabled in App Store Connect.
- There are no subscription products or recurring charges.

### Score Library quota
The Lite quota is applied to physical files under the complete `Documents/MeloScore` Score Library root, including nested folders and the imported Shared Setlists / Shared Scores area.

The following score/document types count as one file each:

- `.mscz`, `.mscx`
- `.pdf`
- `.png`, `.jpg`, `.jpeg`, `.gif`, `.heic`
- `.tif`, `.tiff`

All currently supported Score Library ingress paths use the same quota reservation:

- Import one or more files.
- Import a folder, including nested score/document files.
- Import ZIP archives.
- Open a supported document through Files / Open In.
- Drag and drop an external file into the Score Library.
- Add an external score to a Setlist when doing so requires a copy into the Score Library.
- Import a `.msset` Shared Setlist bundle and its physical score attachments.
- Copy an imported Shared Scores item into My Library.

For a batch import that exceeds the remaining Lite capacity, the app imports only the number of files that fit and shows the limit alert. Folder and archive contents are selected in stable sorted path order. Importing a Shared Setlist bundle is atomic with respect to the quota: if all its unique physical score files cannot fit, the bundle is not imported.

The following actions do not consume another score slot because they do not create another physical score file:

- Reordering or adding another Setlist track that refers to an existing score.
- Creating a Personal Copy of an imported Shared Setlist when it only creates a new Setlist document and track identities.
- Renaming or moving a score file inside the library.
- Recovering a file from Trash.

Files in the Score Library Trash **continue to count** until Trash is permanently emptied. This prevents moving files to Trash from creating additional import capacity while the files remain recoverable.

### Limit alert and unlock screen
- Reaching the two-file Lite limit displays the alert **Reached Scores Limit** with the requested message and **Details** / **Cancel** actions.
- **Cancel** dismisses the alert. **Details** opens Settings directly to **Unlock MeloScore**.
- Settings now has an **Unlock MeloScore** section below About, with an **Unlock** row.
- The unlock screen provides **In-app Purchases** and **Restore Purchases** actions and displays StoreKit's localized product price.
- A restore with no available entitlement displays **Unlock Failed.**

### Offline and developer testing
- The app caches the last verified StoreKit entitlement locally. A previously unlocked customer retains access offline; a previously resolved Lite state remains Lite offline.
- If StoreKit cannot be reached on a first-ever launch and no previous entitlement result exists, access remains temporarily unrestricted until StoreKit can resolve the state. This fail-open behavior avoids locking a customer out while the store is unavailable, but it means the Lite quota is not enforced until the first successful entitlement resolution.
- Added `MeloScore.storekit` with a local non-consumable test product and linked it to the shared Xcode Debug Run scheme.
- Debug builds include a **Developer Testing** control on the unlock screen to force Lite, force MeloScore, or return to StoreKit status. The override is compiled out of Release builds.

## Existing behavior retained
- Version remains **1.7.3**; build number is **118**.
- Build 117 handwriting-coordinate and PDF page-transition fixes are retained.
- The existing local-only viewer resource server and local library storage architecture are retained.


## Build 118 packaging corrections (final source package)

- Fixed `FolderPanel` to receive the existing `LibraryAccessController` through `EnvironmentObject`, resolving the Build 118 `accessController` scope error.
- Added Debug-only StoreKit product lookup diagnostics to help inspect local and Sandbox product resolution.
- Corrected the `MeloScore.storekit` configuration version metadata to the Xcode-supported `major` / `minor` version object. This is the StoreKit file opened and used successfully for local purchase simulation.
- Removed obsolete `preview_10000`, `preview_mercy`, and `preview_worship` image sets from `Assets.xcassets`. File-browser thumbnails now consistently use `LibraryGeneratedThumbnail` instead of references to those removed assets.
- Marketing version remains `1.7.3`; build number remains `118`.
