# MeloScore V1.7.0 Build 90 — Fix 7

## Changes
- Removed the explanatory footer beneath **Keep Screen Awake** while keeping the setting and its default enabled behavior unchanged.
- Reformatted **Bluetooth Page Turner** help text into three separate lines: pairing requirement, next-page keys, and previous-page keys.
- Reworked folder-picker presentation. The `UIDocumentPickerViewController` is now presented directly from a UIKit presenter rather than being embedded as the content of a SwiftUI sheet. This addresses the brief flash/dismiss behavior reported on iPadOS.
- Kept the folder-only picker mode, recursive folder import, progress reporting, and existing Bluetooth key handling.

## Validation
- Project structure and Info.plist remain unchanged.
- Swift source parsing and static checks are performed for this fix; a full Xcode build and on-device folder-picker test still need to be completed on macOS/iPad.
