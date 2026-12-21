# MeloScore V1.7.0 — Build 92 Fix1

## 修正
- 修正 `FolderNode.name` 使用 `displayName(for:)` 時漏寫型別名稱，導致 `Static member 'displayName' cannot be used on instance of type 'FolderNode'` 編譯錯誤。
- 改為明確呼叫 `FolderNode.displayName(for: url)`。

此修正不改動資料夾 tree 行為、檔案路徑、Core Data 資料或 Bundle ID；Build number 維持 92。
