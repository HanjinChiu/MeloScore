# MeloScore Privacy Report

**App:** MeloScore  
**Reviewed source version:** 1.7.4 (Build 127)  
**Review date:** 28 December 2026  
**Starting repository snapshot:** `main` at Build 123 commit `068b7a141a17f25a4389d7b73d2796f0319873bc`; Builds 124–126 are incremental source updates based on that snapshot and are not yet represented by a Git commit

## 1. Executive summary

The Build 118 source assessment remains the baseline for the current app. Incremental reviews of the Build 124 image-adjustment and handwriting changes, the Build 125 saved-image-settings restoration fix, and the Build 126 UI/navigation changes and Build 127 Mixer/image-adjustment refinements found that these changes continue to process user content locally on the iPad. The reviewed native app code does not implement user accounts, advertising, analytics, or an app-operated cloud storage service. It does not appear to transmit the user's score library, setlists, handwriting, or uploaded fonts to a MeloScore-operated server.

Based on the source reviewed for this report:

- **Tracking:** No tracking is implemented or declared.
- **Data collected by the developer:** No data types are identified as collected by MeloScore in the reviewed source.
- **Local data:** Scores, PDFs, images, setlists, handwriting annotations, uploaded fonts, and app preferences are used or stored locally in the app's sandbox.
- **User-directed sharing:** A user can explicitly export/share a Setlist bundle through the iPadOS share sheet. The user chooses the destination or recipient.
- **Local rendering server:** The score viewer uses a local HTTP listener bound to the IPv4 loopback address `127.0.0.1` to serve viewer resources to the app's own web view. This is on-device communication, not an app-operated remote service.

This report is a source-code privacy assessment. It is not Apple's generated Xcode Privacy Report, an independent security audit, or legal advice.

## 2. Review scope and method

The original baseline review covered the Build 117–118 privacy manifest, app storage, local viewer service, and StoreKit 2 integration. The Build 124 incremental review covered the image-adjustment and annotation changes in `ScoreViewerScreen.swift` and the associated image-setting/Setlist serialization in `SetlistSharingService.swift`. These changes add a local zoom setting and change the coordinate basis used for locally saved PencilKit image annotations. The Build 125 incremental review covers the image-settings loading handshake in `ScoreViewerScreen.swift`: the WebView no longer publishes its initial default zoom/pan before saved native settings have been applied. This changes only local state restoration and does not add a remote service, analytics, advertising, tracking, external SDK, or data upload path. This is a source-level review only; no compiled Build 127 archive or runtime network capture was inspected in this environment.

The review searched the native source for:
- Required Reason API use, including UserDefaults and file metadata access.
- Analytics, advertising, crash-reporting, and tracking integrations.
- Outbound networking APIs and local network listeners.
- File import, local storage, and explicit Setlist export/sharing paths.

The review did not execute a compiled archive or inspect runtime network traffic. Any newly added SDK, package, analytics component, network integration, or data-collection feature requires this assessment and the App Store privacy declarations to be revisited.

## 3. Data handled by the app

| Data or content | App use | Storage / transmission assessment |
|---|---|---|
| Music scores (`.mscz`, `.mscx`) | Import, render, play, organize | Stored and processed locally in the app's library |
| PDF and image documents | Import and display | Stored and processed locally in the app's library |
| Setlists and Setlist bundles | Create, organize, import, export | Stored locally; an export is shared only after an explicit user action |
| Handwriting annotations | Create and display annotations | Stored locally alongside app-managed score data |
| User-uploaded fonts | Make score fonts available in the viewer | Stored locally in the app's font directory |
| App preferences and cached purchase state | Remember font/viewer settings and a cached StoreKit entitlement result | Stored in the app's own UserDefaults domain; StoreKit remains the source of current entitlement checks |
| File metadata | Cache invalidation, thumbnail/score metadata checks, and safe import-size checks | Read locally; not used as an advertising or analytics identifier |
| In-app purchase entitlement | Unlock the lifetime product and restore access | Product and verified transaction/entitlement state are obtained from Apple StoreKit; payment credentials are handled by Apple |

The app does not require a MeloScore user account in the reviewed source. The reviewed source does not identify a mechanism for sending the above content to a MeloScore-operated server.

When the user exports a Setlist, iPadOS presents the system share interface. The user chooses the destination (for example, Files or another installed sharing provider); data handling after the user hands content to that destination is governed by the selected provider's own policies.

## 4. Network behavior

The native score viewer creates a Network.framework listener with a required local endpoint of IPv4 loopback and constructs a URL using `http://127.0.0.1:<port>/viewer.html`. This listener serves bundled viewer files to the app's embedded web view on the same device.

Build 118 introduced StoreKit 2 for a one-time non-consumable purchase; this purchase flow remains present in Build 126. The app requests the product from Apple, initiates the transaction through StoreKit, checks `Transaction.currentEntitlements`, observes `Transaction.updates`, and invokes `AppStore.sync()` for restore. Apple handles the payment flow; the app does not collect or receive payment-card details. This is communication with Apple, not a MeloScore-operated backend.

The reviewed native Swift sources do not show a remote `URLSession` upload client, analytics endpoint, advertising endpoint, or crash-reporting service. The SpessaSynth build script downloads pinned npm packages at build time on the developer's Mac; this is a development/build operation, not a runtime upload of user content by the installed app.

## 5. Apple Privacy Manifest — Required Reason APIs

The accompanying `PrivacyInfo.xcprivacy` declares the following Required Reason API categories:

| Apple API category | Reason code | Source usage and reason |
|---|---|---|
| `NSPrivacyAccessedAPICategoryUserDefaults` | `CA92.1` | App-only preferences such as selected fallback font, uploaded-font metadata, and viewer settings |
| `NSPrivacyAccessedAPICategoryFileTimestamp` | `C617.1` | Read file size / modification metadata for files stored in the app's own library, including cache invalidation and score verification |
| `NSPrivacyAccessedAPICategoryFileTimestamp` | `3B52.1` | Read metadata such as the size of a Setlist bundle selected by the user for import through the Files/document picker flow |

No other Required Reason API category was identified in the reviewed native Swift files.

## 6. Tracking and collected data declarations

The accompanying manifest declares:

- `NSPrivacyTracking = false`
- `NSPrivacyTrackingDomains = []`
- `NSPrivacyCollectedDataTypes = []`

These declarations reflect the Build 118 baseline and the incremental Builds 124–126 source review. The Build 124 image-adjustment/handwriting changes, Build 125 settings-restoration fix, and Build 126 UI/navigation changes and Build 127 Mixer/image-adjustment refinements do not introduce additional data collection, tracking, or remote service communication. Purchase validation is handled by Apple StoreKit rather than a MeloScore-operated service. They must be updated if future versions introduce data collection, tracking, advertising, analytics, or third-party SDK behavior that changes the app's privacy practices.

## 7. Third-party components

The repository includes a MuseEncore-derived engraving engine, SpessaSynth audio components, font libraries, fonts, and other dependencies. The repository's `THIRD-PARTY-LICENSES.md` records the identified components and their licenses.

No analytics or advertising SDK integration was identified in the reviewed native app source or the listed audio build script. This is not a blanket certification of every upstream dependency: the final archived app should be checked using Xcode's privacy report and the current Apple third-party SDK requirements. Any SDK that ships its own privacy manifest must retain that manifest in the final app bundle.

## 8. App Store Connect privacy answers — source-based recommendation

For the reviewed Build 126 source (Build 118 privacy baseline plus incremental Builds 124–126 reviews), the source supports the following provisional answers:

- **Do you or your third-party partners collect data from this app?** No, based on the reviewed implementation.
- **Do you track users?** No, based on the reviewed implementation.
- **Privacy manifest collected data types:** None declared.

These are provisional source-based recommendations, not a substitute for the developer's final App Store Connect declarations. The developer is responsible for reviewing the actual release archive, all embedded SDKs, any services or providers configured outside the repository, and the final behavior of the submitted app.

## 9. Required release checks

Before App Store submission:

1. Add `PrivacyInfo.xcprivacy` to the MeloScore app target's resources in Xcode. Merely storing the file in the repository without including it in the app bundle is insufficient.
2. Archive the Release configuration and generate/review Xcode's App Privacy Report for the archive.
3. Check that the manifest is present in the built app bundle and that Xcode reports no invalid manifest entries.
4. Revisit App Store Connect's App Privacy answers after checking the final archive and every integrated SDK.
5. Publish the companion `PRIVACY-POLICY.md` at a publicly accessible URL and enter that URL in App Store Connect. The GitHub URL in this repository will not be publicly accessible while the repository is private.
6. Update this report whenever app behavior, third-party packages, or data flows change.

## 10. Companion documents

- `PRIVACY-POLICY.md` — user-facing privacy policy.
- `THIRD-PARTY-LICENSES.md` — third-party software, font, and asset notices.

---

This report describes the Build 118 privacy baseline plus incremental source reviews of the Build 124 image-adjustment/handwriting changes, Build 125 image-settings restoration fix, and Build 126 UI/navigation changes and Build 127 Mixer/image-adjustment refinements. It is not a full audit of the compiled Build 127 archive and should not be treated as a guarantee that every runtime dependency or future build has identical privacy behavior.
