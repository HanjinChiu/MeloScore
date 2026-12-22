# MeloScore Privacy Policy

**Effective date: 22 December 2026**

MeloScore is an iPad app for organizing, viewing, annotating, and playing music scores. This policy explains how the current MeloScore V1.7.3 (Build 125) app handles information.

## 1. Information stored on your iPad

MeloScore is designed to keep your music library on your device. Depending on the features you use, the app stores and processes the following in its local app storage:

- Music scores and documents you import, including MuseScore files, PDFs, and supported images.
- Setlists and imported Setlist bundles.
- Handwriting annotations you create. Image-document handwriting is stored in the viewer viewport coordinate space so later image zooming does not alter the saved strokes.
- Fonts you choose to upload.
- App preferences, such as your selected fallback font and viewer settings.

The current app does not require you to create an account. Based on the current Build 125 implementation, MeloScore does not send your music scores, Setlists, annotations, or uploaded fonts to a MeloScore-operated server.

## 2. Network and score rendering

MeloScore uses a local-only network listener at the loopback address `127.0.0.1` to serve bundled score-viewer resources to the app's own web view on the same iPad. This local connection is used for rendering and does not make your score library available to a remote MeloScore server.

The current Build 125 implementation does not include advertising or analytics services. StoreKit contacts Apple to load the in-app purchase product, process the purchase, and check or restore the entitlement. Payment credentials are handled by Apple; MeloScore does not receive payment card details.

## 3. Sharing

MeloScore can create a Setlist bundle for sharing. Sharing is initiated by you through the iPadOS system share interface. You choose the destination or recipient. Once you share a file with another app or service, that provider's privacy policy and practices apply to its handling of the file.

## 4. Permissions and file access

When you import a score, document, ZIP archive, Setlist bundle, or font, iPadOS may ask you to select or grant access to the file. MeloScore uses the selected content to perform the function you requested and stores imported content in its app-managed storage as needed.

## 5. Data retention and deletion

Your imported files, Setlists, annotations, uploaded fonts, and preferences remain in the app's local storage until you remove them using the app's available controls or remove the app and its app-managed data. Device backups and any file destinations you choose to share with are governed by the applicable Apple and third-party provider settings and policies.

## 6. Children's privacy

The current app does not require account registration and does not knowingly collect personal information from children or other users through a MeloScore-operated service.

## 7. Changes to this policy

This policy may be updated when app functionality or data practices change. The effective date above will be revised when a new policy version is published. The privacy report in the source repository documents the Build 118 baseline assessment and an incremental review of the Build 124 image-adjustment and handwriting changes plus the Build 125 image-settings restoration fix.

## 8. Contact and support

For privacy questions or support, use the MeloScore project repository:

https://github.com/HanjinChiu/MeloScore

This repository link must be publicly accessible before it is used as the Privacy Policy URL in App Store Connect. If the project repository remains private, publish this policy at another public website and use that public URL instead.
