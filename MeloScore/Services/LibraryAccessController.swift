import Foundation
import StoreKit
import Combine

/// Owns the StoreKit entitlement and the Lite/Full access state.
/// A cached, previously verified purchase remains usable while the device is
/// offline. A first launch that cannot contact StoreKit stays unrestricted
/// until StoreKit can establish the customer's entitlement state.
@MainActor
final class LibraryAccessController: ObservableObject {
    static let productID = "com.app.cch.meloscore.fullunlock"

    enum PurchaseOutcome {
        case purchased
        case cancelled
        case pending
        case failed(String)
    }

    enum RestoreOutcome {
        case restored
        case notFound
        case unavailable(String)
    }

    #if DEBUG
    enum DebugAccessOverride: Int, CaseIterable, Identifiable {
        case storeKit = 0
        case forceLite = 1
        case forceMeloScore = 2

        var id: Int { rawValue }

        var title: String {
            switch self {
            case .storeKit: return "Use StoreKit"
            case .forceLite: return "Force MeloScore Lite"
            case .forceMeloScore: return "Force MeloScore"
            }
        }
    }
    #endif

    @Published private(set) var product: Product?
    @Published private(set) var isStoreEntitled: Bool
    @Published private(set) var hasResolvedEntitlement: Bool
    @Published private(set) var isLoadingProduct = false
    @Published private(set) var isRefreshingEntitlement = false
    @Published private(set) var lastStoreError: String?
    @Published private(set) var lastStoreProductIDs: [String] = []
    @Published private(set) var didFinishProductLookup = false

    #if DEBUG
    @Published var debugAccessOverride: DebugAccessOverride {
        didSet {
            UserDefaults.standard.set(debugAccessOverride.rawValue, forKey: Self.debugOverrideKey)
        }
    }
    #endif

    private static let cachedEntitlementKey = "MeloScore.IAP.cachedEntitlement"
    private static let resolvedEntitlementKey = "MeloScore.IAP.hasResolvedEntitlement"
    #if DEBUG
    private static let debugOverrideKey = "MeloScore.IAP.debugAccessOverride"
    #endif

    private var transactionUpdatesTask: Task<Void, Never>?
    private var unfinishedTransactionsTask: Task<Void, Never>?

    init() {
        let defaults = UserDefaults.standard
        isStoreEntitled = defaults.bool(forKey: Self.cachedEntitlementKey)
        hasResolvedEntitlement = defaults.bool(forKey: Self.resolvedEntitlementKey)
        #if DEBUG
        debugAccessOverride = DebugAccessOverride(
            rawValue: defaults.integer(forKey: Self.debugOverrideKey)
        ) ?? .storeKit
        #endif

        // Listen for transactions that arrive while the app is running.
        transactionUpdatesTask = Task { [weak self] in
            for await update in Transaction.updates {
                guard let self else { break }
                await self.handleTransactionUpdate(update)
            }
        }

        // Also recover verified transactions that were delivered while the app
        // was not running and have not yet been finished. This is important for
        // external Offer Code redemptions as well as ordinary purchases.
        unfinishedTransactionsTask = Task { [weak self] in
            for await result in Transaction.unfinished {
                guard !Task.isCancelled, let self else { break }
                await self.handleTransactionUpdate(result)
            }
        }

        Task { [weak self] in
            await self?.refreshStoreStatus()
        }
    }

    deinit {
        transactionUpdatesTask?.cancel()
        unfinishedTransactionsTask?.cancel()
    }

    /// A fresh installation is temporarily fail-open until StoreKit can answer.
    /// A previously resolved Lite account stays Lite offline; a cached purchase
    /// stays unlocked offline.
    var shouldEnforceLiteLimit: Bool {
        #if DEBUG
        switch debugAccessOverride {
        case .forceLite: return true
        case .forceMeloScore: return false
        case .storeKit: break
        }
        #endif
        return hasResolvedEntitlement && !isStoreEntitled
    }

    var hasFullAccess: Bool { !shouldEnforceLiteLimit }

    var appDisplayName: String {
        #if DEBUG
        switch debugAccessOverride {
        case .forceLite: return "MeloScore Lite"
        case .forceMeloScore: return "MeloScore"
        case .storeKit: break
        }
        #endif
        if !hasResolvedEntitlement && !isStoreEntitled {
            return "Checking MeloScore…"
        }
        return shouldEnforceLiteLimit ? "MeloScore Lite" : "MeloScore"
    }

    func refreshStoreStatus() async {
        isRefreshingEntitlement = true
        defer { isRefreshingEntitlement = false }
        lastStoreError = nil

        do {
            let products = try await Product.products(for: [Self.productID])
            lastStoreProductIDs = products.map(\.id).sorted()
            didFinishProductLookup = true
            product = products.first(where: { $0.id == Self.productID })

            #if DEBUG
            print("[MeloScore StoreKit] Product lookup completed. bundleID=\(Bundle.main.bundleIdentifier ?? "<nil>"), requested=\(Self.productID), returned=\(lastStoreProductIDs), matched=\(product != nil)")
            #endif

            if product == nil {
                lastStoreError = "StoreKit returned no matching product. Bundle ID: \(Bundle.main.bundleIdentifier ?? "<unknown>"). Requested Product ID: \(Self.productID). Returned Product IDs: \(lastStoreProductIDs.isEmpty ? "(none)" : lastStoreProductIDs.joined(separator: ", "))."
            }
        } catch {
            didFinishProductLookup = true
            lastStoreProductIDs = []
            lastStoreError = "\(error.localizedDescription) [Bundle ID: \(Bundle.main.bundleIdentifier ?? "<unknown>"); Product ID: \(Self.productID)]"
            #if DEBUG
            print("[MeloScore StoreKit] Product lookup failed. bundleID=\(Bundle.main.bundleIdentifier ?? "<nil>"), requested=\(Self.productID), error=\(error)")
            #endif
        }

        // Check entitlements even if product metadata lookup failed. StoreKit
        // can still report an existing lifetime purchase (including an Offer
        // Code redemption) when the product catalogue is temporarily unavailable.
        let hasEntitlement = await currentStoreEntitlementExists()
        if hasEntitlement {
            storeEntitlementChanged(to: true, resolved: true)
        } else if product != nil {
            // The product is available and there is no verified non-consumable
            // entitlement: this Apple Account is on MeloScore Lite.
            storeEntitlementChanged(to: false, resolved: true)
        }
        // If product metadata is unavailable and no entitlement is found, keep
        // the last known state rather than downgrading a legitimate customer
        // or locking a new customer out of their files while StoreKit is offline.
    }

    func purchase() async -> PurchaseOutcome {
        if product == nil {
            await refreshStoreStatus()
        }
        guard let product else {
            return .failed("The in-app purchase is currently unavailable. Please try again later.")
        }

        do {
            switch try await product.purchase() {
            case .success(let verification):
                guard case .verified(let transaction) = verification,
                      transaction.productID == Self.productID,
                      transaction.revocationDate == nil else {
                    return .failed("The purchase could not be verified.")
                }
                storeEntitlementChanged(to: true, resolved: true)
                await transaction.finish()
                return .purchased
            case .pending:
                return .pending
            case .userCancelled:
                return .cancelled
            @unknown default:
                return .failed("The purchase could not be completed.")
            }
        } catch {
            lastStoreError = error.localizedDescription
            return .failed(error.localizedDescription)
        }
    }

    /// Performs Apple's explicit sync and then checks current entitlements.
    /// A cached purchase remains unlocked if offline; an unknown account is
    /// not incorrectly reported as having no purchase when Apple cannot respond.
    func restorePurchases() async -> RestoreOutcome {
        do {
            try await AppStore.sync()
            let entitled = await currentStoreEntitlementExists()
            storeEntitlementChanged(to: entitled, resolved: true)
            return entitled ? .restored : .notFound
        } catch {
            lastStoreError = error.localizedDescription
            return isStoreEntitled ? .restored : .unavailable(error.localizedDescription)
        }
    }

    private func currentStoreEntitlementExists() async -> Bool {
        for await result in Transaction.currentEntitlements {
            guard case .verified(let transaction) = result,
                  transaction.productID == Self.productID,
                  transaction.revocationDate == nil else { continue }
            return true
        }
        return false
    }

    private func handleTransactionUpdate(_ result: VerificationResult<Transaction>) async {
        guard case .verified(let transaction) = result,
              transaction.productID == Self.productID else { return }

        if transaction.revocationDate == nil {
            storeEntitlementChanged(to: true, resolved: true)
        } else {
            let stillEntitled = await currentStoreEntitlementExists()
            storeEntitlementChanged(to: stillEntitled, resolved: true)
        }
        await transaction.finish()
    }

    private func storeEntitlementChanged(to isEntitled: Bool, resolved: Bool) {
        isStoreEntitled = isEntitled
        hasResolvedEntitlement = resolved
        UserDefaults.standard.set(isEntitled, forKey: Self.cachedEntitlementKey)
        UserDefaults.standard.set(resolved, forKey: Self.resolvedEntitlementKey)
    }
}
