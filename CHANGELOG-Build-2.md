# Build 2 修正紀錄

- 修正 `MIInstallerErrorDomain Code 11 / MissingBundleExecutable`。
- 自訂 `Info.plist` 加入 `CFBundleExecutable = $(EXECUTABLE_NAME)`。
- Xcode Debug／Release target 明確設定 `INFOPLIST_EXPAND_BUILD_SETTINGS = YES`。
- `CURRENT_PROJECT_VERSION` 更新為 2；App 版本維持 0.0.0。
- 未修改 SwiftUI File Browser、拖放、播放清單或測試樂譜。
