import SwiftUI
import UniformTypeIdentifiers

public enum SettingsDestination: Hashable {
    case unlock
}

struct SettingsView: View {
    @EnvironmentObject private var fontLibrary: FontLibraryStore
    @EnvironmentObject private var accessController: LibraryAccessController
    @Environment(\.dismiss) private var dismiss
    @AppStorage("MeloScore.KeepScreenAwake") private var keepScreenAwake = true
    @AppStorage("MeloScore.BluetoothPageTurnerEnabled") private var bluetoothPageTurnerEnabled = false
    @State private var navigationPath: [SettingsDestination]

    init(initialDestination: SettingsDestination? = nil) {
        _navigationPath = State(initialValue: initialDestination.map { [$0] } ?? [])
    }

    var body: some View {
        NavigationStack(path: $navigationPath) {
            VStack(spacing: 0) {
                // Keep the title centered while placing a black close control at top-left.
                ZStack {
                    Text("Settings")
                        .font(.headline)
                        .foregroundStyle(.primary)

                    HStack {
                        Button { dismiss() } label: {
                            Image(systemName: "xmark")
                                .font(.system(size: 18, weight: .semibold))
                                .foregroundStyle(Color.black)
                                .frame(width: 48, height: 48)
                                .contentShape(Rectangle())
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel("Close Settings")
                        Spacer()
                    }
                }
                .frame(height: 76)
                .padding(.horizontal, 22)

                List {
                    Section("Font") {
                        NavigationLink {
                            DefaultFontSettingsView()
                        } label: {
                            SettingsNavigationRow(title: "Default Font", detail: fontLibrary.selectedFallbackFont.displayName)
                        }

                        NavigationLink {
                            UploadFontsSettingsView()
                        } label: {
                            SettingsNavigationRow(
                                title: "Upload Fonts",
                                detail: fontLibrary.uploadedFonts.isEmpty ? "No uploaded fonts" : "\(fontLibrary.uploadedFonts.count) fonts"
                            )
                        }
                    }

                    Section {
                        Toggle("Prevent Auto-Lock", isOn: $keepScreenAwake)
                    } header: {
                        Text("Keep Screen Awake")
                    }

                    Section {
                        Toggle("Enable Page Turner", isOn: $bluetoothPageTurnerEnabled)
                    } header: {
                        Text("Bluetooth Page Turner")
                    } footer: {
                        Text("A bluetooth device must be paired in iPad Settings.\nNext page: Right, Down, Page Down, Spacebar.\nPrevious page: Left, Up, Page Up, Return.")
                    }

                    Section("About") {
                        NavigationLink {
                            AboutSettingsView()
                        } label: {
                            SettingsNavigationRow(title: "About")
                        }
                    }

                    Section("Unlock MeloScore") {
                        NavigationLink(value: SettingsDestination.unlock) {
                            SettingsNavigationRow(
                                title: "Unlock",
                                detail: accessController.appDisplayName
                            )
                        }
                    }
                }
                .listStyle(.insetGrouped)
                .scrollContentBackground(.hidden)
                .background(Color(uiColor: .systemGroupedBackground))
            }
            .background(Color(uiColor: .systemGroupedBackground))
            .navigationDestination(for: SettingsDestination.self) { destination in
                switch destination {
                case .unlock:
                    UnlockMeloScoreView()
                }
            }
        }
        // Hide the navigation bar for the entire stack so pushed pages keep the
        // same safe-area geometry and do not jump downward during transitions.
        .toolbar(.hidden, for: .navigationBar)
        .tint(.accentColor)
        .preferredColorScheme(.light)
    }
}

private struct SettingsNavigationRow: View {
    let title: String
    var detail: String? = nil

    var body: some View {
        HStack(spacing: 12) {
            Text(title)
                .font(.body)
                .foregroundStyle(.primary)
            Spacer(minLength: 8)
            if let detail {
                Text(detail)
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
                    .lineLimit(1)
            }
        }
        .contentShape(Rectangle())
    }
}

private struct SettingsSubpageHeader: View {
    let title: String
    let onBack: () -> Void

    var body: some View {
        ZStack {
            Text(title)
                .font(.headline)
                .foregroundStyle(.primary)
                .lineLimit(1)

            HStack {
                Button(action: onBack) {
                    Image(systemName: "chevron.left")
                        .font(.system(size: 23, weight: .medium))
                        .foregroundStyle(.primary)
                        .frame(width: 44, height: 44)
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Back")
                Spacer()
            }
        }
        .padding(.horizontal, 22)
        .frame(height: 76)
    }
}

private struct DefaultFontSettingsView: View {
    @EnvironmentObject private var fontLibrary: FontLibraryStore
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        VStack(spacing: 0) {
            SettingsSubpageHeader(title: "Default Font") { dismiss() }

            List {
                Section {
                    ForEach(ScoreFallbackFont.allCases) { font in
                        Button {
                            fontLibrary.selectFallbackFont(font)
                        } label: {
                            HStack(spacing: 14) {
                                VStack(alignment: .leading, spacing: 6) {
                                    Text(font.displayName)
                                        .font(.body.weight(.medium))
                                        .foregroundStyle(.primary)
                                    Text("Aa Bb 123  中文樂譜")
                                        .font(Font.custom(font.previewFontName, size: 21, relativeTo: .title3))
                                        .foregroundStyle(.primary)
                                    Text(font.description)
                                        .font(.caption)
                                        .foregroundStyle(.secondary)
                                }
                                Spacer()
                                if fontLibrary.selectedFallbackFont == font {
                                    Image(systemName: "checkmark")
                                        .font(.system(size: 17, weight: .semibold))
                                        .foregroundStyle(.tint)
                                }
                            }
                            .padding(.vertical, 7)
                            .contentShape(Rectangle())
                        }
                        .buttonStyle(.plain)
                    }
                } footer: {
                    Text("This font is used when a score's title, subtitle, composer, lyricist or lyrics font is not available in your uploaded fonts.")
                }
            }
            .listStyle(.insetGrouped)
            .scrollContentBackground(.hidden)
            .background(Color(uiColor: .systemGroupedBackground))
        }
        .background(Color(uiColor: .systemGroupedBackground))
        .navigationBarBackButtonHidden(true)
        .toolbar(.hidden, for: .navigationBar)
    }
}

private struct UploadFontsSettingsView: View {
    @EnvironmentObject private var fontLibrary: FontLibraryStore
    @Environment(\.dismiss) private var dismiss
    @State private var showingImporter = false
    @State private var editMode: EditMode = .inactive

    private var fontTypes: [UTType] {
        [
            UTType(filenameExtension: "ttf", conformingTo: .data) ?? .data,
            UTType(filenameExtension: "otf", conformingTo: .data) ?? .data
        ]
    }

    private var uploadFontsHeader: some View {
        ZStack {
            Text("Upload Fonts")
                .font(.headline)
                .foregroundStyle(.primary)
                .lineLimit(1)

            HStack(spacing: 0) {
                Button { dismiss() } label: {
                    Image(systemName: "chevron.left")
                        .font(.system(size: 21, weight: .medium))
                        .foregroundStyle(.primary)
                        .frame(width: 44, height: 44)
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Back")

                Spacer(minLength: 12)

                HStack(spacing: 18) {
                    Button { showingImporter = true } label: {
                        Image(systemName: "plus")
                            .font(.system(size: 20, weight: .medium))
                            .foregroundStyle(Color.accentColor)
                            .frame(width: 44, height: 44)
                            .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel("Upload Fonts")

                    if !fontLibrary.uploadedFonts.isEmpty {
                        Button(editMode.isEditing ? "Done" : "Edit") {
                            withAnimation { editMode = editMode.isEditing ? .inactive : .active }
                        }
                        .font(.body)
                        .foregroundStyle(Color.accentColor)
                        .buttonStyle(.plain)
                        .fixedSize()
                    }
                }
            }
        }
        .padding(.horizontal, 22)
        .frame(height: 76)
    }

    var body: some View {
        VStack(spacing: 0) {
            uploadFontsHeader

            Group {
                if fontLibrary.uploadedFonts.isEmpty {
                    ContentUnavailableView {
                        Label("No Uploaded Fonts", systemImage: "textformat")
                    } description: {
                        Text("Upload TTF or OTF fonts to use the font specified in a score. If a font is not uploaded, the selected default font will be used.")
                    } actions: {
                        Button("Add Font") { showingImporter = true }
                            .buttonStyle(.borderedProminent)
                    }
                } else {
                    List {
                        Section {
                            ForEach(fontLibrary.uploadedFonts) { font in
                                VStack(alignment: .leading, spacing: 4) {
                                    Text(font.familyName)
                                        .font(.body.weight(.medium))
                                        .foregroundStyle(.primary)
                                    HStack(spacing: 8) {
                                        Text(font.styleDescription)
                                        Text("·")
                                        Text(font.fileExtension)
                                        Text("·")
                                        Text(font.postScriptName)
                                            .lineLimit(1)
                                    }
                                    .font(.caption)
                                    .foregroundStyle(.secondary)
                                }
                                .padding(.vertical, 4)
                            }
                            .onDelete(perform: fontLibrary.deleteFonts)
                        } footer: {
                            Text("Default fonts (Edwin and 粉圓體) are built into the app and are not listed here.")
                        }
                    }
                    .listStyle(.insetGrouped)
                    .scrollContentBackground(.hidden)
                    .background(Color(uiColor: .systemGroupedBackground))
                    .environment(\.editMode, $editMode)
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
        .background(Color(uiColor: .systemGroupedBackground))
        // Do not use navigation-bar toolbar items on this screen. On iPadOS,
        // adjacent toolbar controls are automatically grouped into a glass capsule.
        .navigationBarBackButtonHidden(true)
        .toolbar(.hidden, for: .navigationBar)
        .fileImporter(
            isPresented: $showingImporter,
            allowedContentTypes: fontTypes,
            allowsMultipleSelection: true
        ) { result in
            switch result {
            case .success(let urls):
                fontLibrary.importFonts(from: urls)
            case .failure(let error):
                let nsError = error as NSError
                if nsError.code != NSUserCancelledError {
                    fontLibrary.lastError = error.localizedDescription
                }
            }
        }
        .alert("Could Not Import Font", isPresented: Binding(
            get: { fontLibrary.lastError != nil },
            set: { if !$0 { fontLibrary.clearError() } }
        )) {
            Button("OK", role: .cancel) { fontLibrary.clearError() }
        } message: {
            Text(fontLibrary.lastError ?? "Please try another TTF or OTF file.")
        }
    }
}

private struct AboutSettingsView: View {
    @Environment(\.dismiss) private var dismiss

    private var versionText: String {
        let info = Bundle.main.infoDictionary ?? [:]
        let version = info["CFBundleShortVersionString"] as? String ?? "—"
        let build = info["CFBundleVersion"] as? String ?? "—"
        return "Version \(version) (Build \(build))"
    }

    private let repositoryURL = URL(string: "https://github.com/HanjinChiu/MeloScore")!
    private let privacyPolicyURL = URL(string: "https://github.com/HanjinChiu/MeloScore/blob/main/PRIVACY-POLICY.md")!
    private let thirdPartyURL = URL(string: "https://github.com/HanjinChiu/MeloScore/blob/main/THIRD-PARTY-LICENSES.md")!
    private let gplURL = URL(string: "https://github.com/HanjinChiu/MeloScore/blob/main/LICENSE")!
    private let museEncoreURL = URL(string: "https://github.com/pstaender/muse-encore")!

    var body: some View {
        VStack(spacing: 0) {
            SettingsSubpageHeader(title: "About") { dismiss() }

            ScrollView {
                VStack(alignment: .leading, spacing: 24) {
                    VStack(spacing: 8) {
                        Image(systemName: "music.note.list")
                            .font(.system(size: 42, weight: .regular))
                            .foregroundStyle(Color.accentColor)
                            .padding(.bottom, 4)

                        Text("MeloScore")
                            .font(.largeTitle.weight(.semibold))
                            .foregroundStyle(.primary)

                        Text(versionText)
                            .font(.subheadline.monospacedDigit())
                            .foregroundStyle(.secondary)

                        Text("Music Score Library & Viewer")
                            .font(.body)
                            .foregroundStyle(.secondary)
                    }
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 12)

                    Divider()

                    VStack(alignment: .leading, spacing: 10) {
                        Text("About MeloScore")
                            .font(.headline)

                        Text("MeloScore is a native iPad app for organizing, viewing, annotating and playing music scores. It supports MuseScore files, PDFs and supported image formats, with local score management, Setlists and handwriting tools.")
                            .font(.body)
                            .foregroundStyle(.primary)

                        Text("MeloScore is distributed under the GNU General Public License version 3.0 (GPL-3.0). Copyright and license notices for the project and included third-party components are retained in the source and accompanying notices.")
                            .font(.subheadline)
                            .foregroundStyle(.secondary)
                    }

                    Divider()

                    VStack(alignment: .leading, spacing: 12) {
                        Text("Open-Source Acknowledgements")
                            .font(.headline)

                        Text("The engraving engine is adapted from MuseEncore, an independent TypeScript port of the MuseScore Studio engraving engine, created by Philipp Staender and contributors. MuseEncore is based on MuseScore Studio by MuseScore Limited and contributors.")
                            .font(.body)
                            .foregroundStyle(.primary)

                        Text("MuseEncore is an independent project and is not affiliated with or endorsed by MuseScore Limited or the MuseScore project.")
                            .font(.footnote)
                            .foregroundStyle(.secondary)

                        Link(destination: museEncoreURL) {
                            Label("MuseEncore project", systemImage: "arrow.up.right")
                        }

                        Text("MeloScore also uses SpessaSynth for SoundFont-based playback and includes separately licensed fonts, sound assets and JavaScript dependencies. Each component retains its own license and copyright notices.")
                            .font(.body)
                            .foregroundStyle(.primary)

                        Link(destination: thirdPartyURL) {
                            Label("Third-party software, fonts and assets", systemImage: "doc.text")
                        }

                        Link(destination: gplURL) {
                            Label("GNU General Public License v3.0", systemImage: "doc.text")
                        }
                    }

                    Divider()

                    VStack(alignment: .leading, spacing: 12) {
                        Text("Privacy")
                            .font(.headline)

                        Text("MeloScore is designed to keep your scores, Setlists, handwriting and uploaded fonts on your iPad. See the Privacy Policy for details about local storage, sharing and network behavior.")
                            .font(.body)
                            .foregroundStyle(.primary)

                        NavigationLink {
                            PrivacyPolicySettingsView()
                        } label: {
                            SettingsNavigationRow(title: "Privacy Policy", detail: "Read in this app")
                        }

                        Link(destination: privacyPolicyURL) {
                            Label("Open Privacy Policy online", systemImage: "arrow.up.right")
                        }
                    }

                    Divider()

                    VStack(alignment: .leading, spacing: 12) {
                        Text("Support")
                            .font(.headline)

                        Text("For project information, support questions or to report an issue, visit the MeloScore GitHub repository.")
                            .font(.body)
                            .foregroundStyle(.primary)

                        Link(destination: repositoryURL) {
                            Label("MeloScore source and support", systemImage: "chevron.left.forwardslash.chevron.right")
                        }
                    }
                }
                .padding(24)
                .frame(maxWidth: 760, alignment: .leading)
                .frame(maxWidth: .infinity)
            }
            .scrollIndicators(.visible)
        }
        .background(Color(uiColor: .systemGroupedBackground))
        .navigationBarBackButtonHidden(true)
        .toolbar(.hidden, for: .navigationBar)
    }
}

private struct PrivacyPolicySettingsView: View {
    @Environment(\.dismiss) private var dismiss

    private let onlinePolicyURL = URL(string: "https://github.com/HanjinChiu/MeloScore/blob/main/PRIVACY-POLICY.md")!

    var body: some View {
        VStack(spacing: 0) {
            SettingsSubpageHeader(title: "Privacy Policy") { dismiss() }

            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    Text("Effective date: 20 December 2026")
                        .font(.caption)
                        .foregroundStyle(.secondary)

                    Text("MeloScore is an iPad app for organizing, viewing, annotating and playing music scores. This policy describes the current V1.7.3 (Build 118) app.")
                        .font(.body)

                    policySection(
                        "Information stored on your iPad",
                        body: "MeloScore stores and processes the scores, PDFs, images, Setlists, handwriting annotations and fonts that you import or create in the app's local storage. App preferences, such as your selected fallback font and viewer settings, are stored in the app's own preferences. The current app does not require an account."
                    )

                    policySection(
                        "Network and score rendering",
                        body: "The score viewer uses a local-only connection at 127.0.0.1 to provide bundled viewer resources to the app's own web view on the same iPad. The current Build 118 app does not send your score library, Setlists, handwriting or uploaded fonts to a MeloScore-operated server. StoreKit communicates with Apple to retrieve the one-time in-app purchase product and verify purchase entitlements. MeloScore does not receive payment card details. The current implementation does not include advertising or analytics services."
                    )

                    policySection(
                        "Sharing",
                        body: "You can export a Setlist bundle using the iPadOS share interface. Sharing only happens after you choose to export or share and select a destination or recipient. Once a file is shared with another app or service, that provider's privacy policy applies to its handling of the file."
                    )

                    policySection(
                        "File access",
                        body: "When you import a score, document, ZIP archive, Setlist bundle or font, iPadOS lets you select the file or grant access to it. MeloScore uses the selected content for the function you requested and stores imported content in its app-managed storage as needed."
                    )

                    policySection(
                        "Retention and deletion",
                        body: "Your files, Setlists, annotations, uploaded fonts and preferences remain in the app's local storage until you remove them using the app's available controls or remove the app and its app-managed data. Device backups and destinations you choose for sharing are governed by Apple's and the relevant provider's settings and policies."
                    )

                    policySection(
                        "Children's privacy",
                        body: "The current app does not require account registration and does not knowingly collect personal information from children or other users through a MeloScore-operated service."
                    )

                    policySection(
                        "Changes and contact",
                        body: "This policy may be updated when app functionality or data practices change. For privacy questions or support, visit the MeloScore project repository."
                    )

                    Link(destination: onlinePolicyURL) {
                        Label("Read the full Privacy Policy online", systemImage: "arrow.up.right")
                    }
                    .padding(.top, 4)
                }
                .padding(24)
                .frame(maxWidth: 760, alignment: .leading)
                .frame(maxWidth: .infinity)
            }
            .scrollIndicators(.visible)
        }
        .background(Color(uiColor: .systemGroupedBackground))
        .navigationBarBackButtonHidden(true)
        .toolbar(.hidden, for: .navigationBar)
    }

    private func policySection(_ title: String, body: String) -> some View {
        VStack(alignment: .leading, spacing: 7) {
            Text(title)
                .font(.headline)
            Text(body)
                .font(.body)
                .foregroundStyle(.primary)
        }
    }
}
