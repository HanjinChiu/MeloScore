import SwiftUI
import UIKit

private struct UnlockViewAlert: Identifiable {
    let id = UUID()
    let title: String
    let message: String?
}

struct UnlockMeloScoreView: View {
    @EnvironmentObject private var accessController: LibraryAccessController
    @Environment(\.dismiss) private var dismiss
    @State private var isPurchasing = false
    @State private var isRestoring = false
    @State private var alert: UnlockViewAlert?

    private var displayedPrice: String {
        accessController.product?.displayPrice ?? "Price unavailable"
    }

    private var accessStatusMessage: String {
        if accessController.isStoreEntitled {
            return "MeloScore is unlocked."
        }
        if accessController.shouldEnforceLiteLimit {
            return "You're using MeloScore Lite. Unlock all features with one purchase."
        }
        return "Apple's purchase status has not been confirmed yet. Full access is temporarily available until the store can verify your status."
    }

    var body: some View {
        VStack(spacing: 0) {
            ZStack {
                Text("Unlock MeloScore")
                    .font(.headline)
                    .foregroundStyle(.primary)
                    .lineLimit(1)

                HStack {
                    Button { dismiss() } label: {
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

            ScrollView {
                VStack(spacing: 18) {
                    Image(systemName: accessController.hasFullAccess ? "checkmark.seal.fill" : "music.note.list")
                        .font(.system(size: 54, weight: .regular))
                        .foregroundStyle(Color.accentColor)
                        .padding(.top, 34)

                    Text("Unlock MeloScore")
                        .font(.largeTitle.weight(.semibold))
                        .multilineTextAlignment(.center)

                    Text("Life-time purchase. No subscription.")
                        .font(.title3)
                        .foregroundStyle(.secondary)
                        .multilineTextAlignment(.center)

                    Text(accessStatusMessage)
                        .font(.body)
                        .foregroundStyle(.secondary)
                        .multilineTextAlignment(.center)
                        .padding(.top, 2)

                    if !accessController.hasFullAccess {
                        Text(displayedPrice)
                            .font(.title2.weight(.semibold))
                            .monospacedDigit()
                            .padding(.top, 2)
                    }

                    Button {
                        Task { await startPurchase() }
                    } label: {
                        HStack(spacing: 9) {
                            if isPurchasing {
                                ProgressView().tint(.white)
                            }
                            Text("In-app Purchases")
                                .font(.body.weight(.semibold))
                        }
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 15)
                    }
                    .buttonStyle(.borderedProminent)
                    .disabled(isPurchasing || isRestoring || accessController.hasFullAccess)
                    .padding(.top, 8)

                    Button {
                        Task { await restore() }
                    } label: {
                        HStack(spacing: 9) {
                            if isRestoring { ProgressView() }
                            Text("Restore Purchases")
                        }
                        .font(.body.weight(.medium))
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 12)
                    }
                    .buttonStyle(.bordered)
                    .disabled(isPurchasing || isRestoring)

                    Text("Purchases are processed by Apple. Family Sharing is supported for eligible purchases when enabled for this product in App Store Connect.")
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                        .multilineTextAlignment(.center)
                        .padding(.top, 4)

                    #if DEBUG
                    debugTestingSection
                    #endif
                }
                .padding(.horizontal, 30)
                .padding(.bottom, 34)
                .frame(maxWidth: 560)
                .frame(maxWidth: .infinity)
            }
        }
        .background(Color(uiColor: .systemGroupedBackground))
        .navigationBarBackButtonHidden(true)
        .toolbar(.hidden, for: .navigationBar)
        .task {
            await accessController.refreshStoreStatus()
        }
        .alert(item: $alert) { item in
            Alert(
                title: Text(item.title),
                message: item.message.map { Text($0) },
                dismissButton: .default(Text("OK"))
            )
        }
    }

    private func startPurchase() async {
        isPurchasing = true
        defer { isPurchasing = false }

        switch await accessController.purchase() {
        case .purchased:
            alert = UnlockViewAlert(title: "MeloScore Unlocked", message: "Thank you. All MeloScore features are now unlocked.")
        case .cancelled:
            break
        case .pending:
            alert = UnlockViewAlert(title: "Purchase Pending", message: "Your purchase is awaiting approval. MeloScore will unlock when Apple confirms it.")
        case .failed(let message):
            alert = UnlockViewAlert(title: "Purchase Failed", message: message)
        }
    }

    private func restore() async {
        isRestoring = true
        defer { isRestoring = false }

        switch await accessController.restorePurchases() {
        case .restored:
            alert = UnlockViewAlert(title: "MeloScore Unlocked", message: "Your previous purchase has been restored.")
        case .notFound:
            alert = UnlockViewAlert(title: "Unlock Failed.", message: "No previous purchase was found for this Apple Account.")
        case .unavailable(let message):
            alert = UnlockViewAlert(
                title: "Could Not Verify Purchases",
                message: "Apple could not verify your purchases. Please check your internet connection and try again.\n\n\(message)"
            )
        }
    }

    #if DEBUG
    private var debugTestingSection: some View {
        VStack(alignment: .leading, spacing: 10) {
            Divider().padding(.vertical, 10)
            Text("Developer Testing")
                .font(.headline)
            Picker("Access Override", selection: $accessController.debugAccessOverride) {
                ForEach(LibraryAccessController.DebugAccessOverride.allCases) { override in
                    Text(override.title).tag(override)
                }
            }
            .pickerStyle(.menu)
            Button("Refresh StoreKit Status") {
                Task { await accessController.refreshStoreStatus() }
            }
            .disabled(accessController.isRefreshingEntitlement)
            Text("Debug only. This access override is excluded from Release builds.")
                .font(.caption)
                .foregroundStyle(.secondary)

            Divider().padding(.vertical, 6)
            Text("StoreKit Diagnostics")
                .font(.subheadline.weight(.semibold))
            diagnosticRow("Bundle ID", Bundle.main.bundleIdentifier ?? "(unknown)")
            diagnosticRow("Product ID", LibraryAccessController.productID)
            diagnosticRow("Product lookup", accessController.didFinishProductLookup ? "Completed" : "Waiting")
            diagnosticRow(
                "Returned IDs",
                accessController.lastStoreProductIDs.isEmpty
                    ? "(none)"
                    : accessController.lastStoreProductIDs.joined(separator: ", ")
            )
            diagnosticRow("Matched product", accessController.product == nil ? "No" : "Yes")
            if let error = accessController.lastStoreError, !error.isEmpty {
                Text("StoreKit detail: \(error)")
                    .font(.caption.monospaced())
                    .foregroundStyle(.red)
                    .textSelection(.enabled)
                    .frame(maxWidth: .infinity, alignment: .leading)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.top, 14)
    }

    private func diagnosticRow(_ title: String, _ value: String) -> some View {
        HStack(alignment: .top, spacing: 8) {
            Text(title)
                .foregroundStyle(.secondary)
            Spacer(minLength: 8)
            Text(value)
                .multilineTextAlignment(.trailing)
                .textSelection(.enabled)
        }
        .font(.caption.monospaced())
    }
    #endif
}
