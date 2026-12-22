# MeloScore — V1.7.3（Build 125）

MeloScore 是一款原生 iPadOS 樂譜資料庫及檢視器。你可以用資料夾和 Setlist 管理樂譜、閱讀 MuseScore 樂譜及 PDF、使用 Apple Pencil 或手指書寫註記，亦可以與其他樂手分享 Setlist。

**目前版本：** 1.7.3  
**目前 Build：** 125  
**最低系統要求：** iPadOS 17.0  
**Bundle Identifier：** `com.app.cch.meloscore`

## 主要功能

- **樂譜資料庫：** 以資料夾整理支援的樂譜及文件，並提供 List View 和 Thumbnail View。
- **樂譜檢視：** 閱讀 MSCZ、MSCX、PDF 及支援的圖片格式。
- **圖片調整：** 旋轉、光暗、對比度、縮放及平移；縮放可使用滑桿或雙指手勢，設定會按樂譜／Setlist 曲目分別保存。
- **手寫註記：** 使用 Apple Pencil 或手指書寫及繪圖。筆跡會獨立保存，不會修改原始樂譜；圖片文件使用整個 iPad 檢視範圍作為筆跡座標，因此縮放圖片不會令筆跡移位。
- **Setlist：** 建立及管理 Setlist、調整樂譜次序，並可跨曲目連續閱讀。
- **Setlist 分享：** 與其他樂手分享 Setlist；匯入的分享內容會與使用者原本的樂譜資料庫分開管理。
- **樂譜播放：** 使用內置 SoundFont 音源引擎播放支援的樂譜，並提供播放及速度控制工具。
- **匯入：** 支援匯入檔案、資料夾及 ZIP，並保留子資料夾結構。
- **閱讀版面：** 在支援的檢視器中使用單頁或雙頁模式。

## 最新更新 — V1.7.3 Build 125

- 修正圖片調整設定重新載入問題：新建立的 WKWebView 不會再於原生程式讀取及套用已保存設定前，先回報預設 1× 縮放及零平移值。重新進入調整畫面或從 File Browser 再開啟圖片時，已保存的大小及平移位置會保留。
- 現在必須先套用原生已保存設定，才會接收 WebView 的圖片位置回報，避免初始化訊息覆蓋保存資料；所有支援縮放比例亦可保留平移值。
- 保留 Build 124 的全螢幕圖片調整、90%–500% 縮放滑桿及以 iPad 顯示範圍為基準的筆跡座標。
- 保留 Build 123 的原生按鈕優先播放及條件式 `Click to play` 備用機制。

詳情請參閱 `CHANGELOG-V1.7.3-Build-125.md`，以及設定 App Store Connect 和測試環境的 `IAP-SETUP.md`。

## 支援格式

資料庫支援 MuseScore 樂譜及常見文件／圖片格式，包括：

- MuseScore：`.mscz`、`.mscx`
- 文件：`.pdf`
- 圖片：`.png`、`.jpg`、`.jpeg`、`.gif`、`.heic`、`.tif`、`.tiff`

不同檔案格式可使用的功能可能有所不同。

## 編譯及執行

1. 安裝 Xcode，並具備 iPadOS 17.0 或更新版本的 SDK。
2. 安裝 Node.js 20 或更新版本（已包含 npm）。
3. 使用 Xcode 開啟 `MeloScore.xcodeproj`。
4. 在 **Signing & Capabilities** 選擇自己的 Apple Development Team。
5. 選擇 iPad Simulator 或已連接的 iPad。
6. Build and Run。

Xcode Build Phase 會將指定版本的 SpessaSynth Browser Runtime 及 AudioWorklet Processor 打包。第一次編譯需要網絡連線，以便將指定版本的套件安裝至本機 Build Cache。套件版本記錄在 `Scripts/build-spessasynth.sh`；之後編譯可以重用 Cache。

App 完成安裝後，樂譜播放所需的音源及相關資源會由 App Bundle 本機提供，播放時不需要再從網絡下載音源。

## 音訊元件及第三方授權

MeloScore 使用以下音訊相關元件：

| 元件 | 版本 | 授權／聲明 |
|---|---:|---|
| `spessasynth_lib` | 4.4.12 | Apache-2.0 |
| `spessasynth_core` | 4.4.15 | Apache-2.0 |
| `fflate` | 0.8.3 | MIT |
| `stb-vorbis` | 0.0.8 | Apache-2.0 套件；上游原始碼另有附帶聲明 |
| MuseScore General HQ SoundFont | v0.2 | MIT |

元件清單及聲明詳情請參閱 `THIRD-PARTY-LICENSES.md`。其他第三方原始碼及授權文件保存在 `ThirdParty/` 及 App 的 vendor 資源內。

內置的 `MS Basic.sf3` 作為主要 General MIDI 音源。App 透過 WKWebView 內的 SpessaSynth 處理 SoundFont 解碼及播放。

## 專案結構

- `MeloScore.xcodeproj/` — Xcode 專案及共用 Scheme。
- `MeloScore/` — 原生 iPadOS App 原始碼及資源。
- `Scripts/` — Build 輔助腳本。
- `ThirdParty/` — 第三方原始碼套件及授權聲明。
- `Documentation/` — 專案文件。
- `CHANGELOG-*.md` — 各版本及 Build 的修改紀錄。

## In-App Purchase

免費版本 **MeloScore Lite** 只限制 Score Library 最多存放兩個實體樂譜／文件檔案；Setlist、檢視、播放、手寫註記、字型及其他 App 功能均不設額外限制。用戶可透過一次性非消耗型 In-App Purchase 解鎖 **MeloScore**，不設月費或年費。Product ID：`com.app.cch.meloscore.fullunlock`。正式發佈前，須在 App Store Connect 設定 USD 4.99 基準價格，並啟用 Family Sharing。詳細步驟請參閱 `IAP-SETUP.md`。

## 私隱

- `PRIVACY-POLICY.md` — 使用者閱讀的私隱政策。
- `PRIVACY-REPORT.md` — 以 Build 118 為基礎並增補 Build 124–125 圖片／筆跡修改檢查的原始碼私隱報告，涵蓋 StoreKit 購買流程。

## 授權

本專案採用 **GNU General Public License v3.0（GPL-3.0）** 發佈，詳情請參閱 `LICENSE`。

第三方元件及內置資源可能使用各自的授權及聲明。重新發佈 App 或其衍生版本前，請先閱讀 `THIRD-PARTY-LICENSES.md` 及各元件附帶的授權文件。

## 備註

- 目前專案使用本機 Core Data／SQLite metadata store 管理 Library 及 Setlist 身份資料。
- 目前尚未啟用 iCloud Sync。
- 不應將簽署憑證、私鑰、Provisioning Profile 或個人 Xcode 使用者資料提交至 Repository。
