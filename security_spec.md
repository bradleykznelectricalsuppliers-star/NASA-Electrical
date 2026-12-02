# Security Specification & Payload-First TDD (VoltSource SA)

## 1. Data Invariants
1. **Identity Integrity**: Every `UserProfile`, `Supplier`, `InventoryItem`, and `Order` document must bind its `uid` / `ownerUid` / `customerUid` strictly to `request.auth.uid` on creation, and `email_verified == true` is mandatory for all writes.
2. **Relational Ownership**: An `InventoryItem` cannot be created without an existing parent `Supplier` (`exists(/databases/$(database)/documents/suppliers/$(incoming().supplierId))`) whose `ownerUid` matches `request.auth.uid` (or admin).
3. **Immutable Provenance & Temporal Integrity**: `ownerUid`, `customerUid`, `supplierId`, `itemId`, and `createdAt` are immutable after creation. Both `createdAt` (create) and `updatedAt` (create/update) must equal `request.time`.
4. **PII Isolation**: Customer PII (`customerEmail`, `customerPhone`, `deliveryAddress`) in `/orders/{orderId}` and personal data in `/users/{userId}` are strictly restricted to the owning customer, the fulfilling supplier owner, or the verified admin.
5. **Terminal State Locking**: Orders with `status` in `['delivered', 'cancelled']` cannot transition to another state via client writes.
6. **Controlled Stock Reservation**: Non-owner authenticated customers can only decrement `inventory/{itemId}.stockQty` (`incoming().stockQty >= 0 && incoming().stockQty < existing().stockQty`) alongside `updatedAt`, never modify price, name, or ownership.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection on Supplier Create**: Adding `isVerifiedPartner: true` or `adminOverride: true` to `/suppliers/{id}`. Rejected by `keys().hasOnly(...)`.
2. **Self-Assigned Admin Role on User Profile**: Creating `/users/{uid}` with `role: "admin"`. Rejected by `role in ['customer', 'supplier']`.
3. **UID Spoofing on Supplier Create**: Authenticated user A creating a supplier with `ownerUid: "user_B"`. Rejected by `incoming().ownerUid == request.auth.uid`.
4. **Orphaned Inventory Item**: Creating `/inventory/{id}` pointing to non-existent `supplierId: "ghost-branch"`. Rejected by `exists(...)` parent check.
5. **Cross-Owner Inventory Hijack**: User A creating an inventory item under User B's `supplierId`. Rejected by `get(...suppliers/$(supplierId)).data.ownerUid == request.auth.uid`.
6. **Price Tampering during Stock Reservation**: Customer updating `/inventory/{id}` with `affectedKeys: ['stockQty', 'priceZAR', 'updatedAt']` to set `priceZAR: 1`. Rejected by Tier 2 `affectedKeys().hasOnly(['stockQty', 'updatedAt'])`.
7. **Negative Stock Exhaustion**: Setting `stockQty: -50` on `/inventory/{id}`. Rejected by `incoming().stockQty >= 0`.
8. **Client-Spoofed Timestamp**: Creating a supplier with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`. Rejected by `incoming().createdAt == request.time`.
9. **Path ID Poisoning**: Creating `/suppliers/bad$id..with..chars` or a 500-char ID. Rejected by `isValidId(supplierId)`.
10. **PII Order Scraping**: Authenticated Customer A listing `/orders` without filtering by `customerUid == auth.uid`. Rejected by `allow list: if isSignedIn() && (resource.data.customerUid == request.auth.uid || resource.data.supplierOwnerUid == request.auth.uid || isAdmin())`.
11. **Terminal Order Reopening**: Supplier or customer changing an order from `status: "delivered"` back to `"pending"`. Rejected by terminal state lock.
12. **Unverified Email Write**: Token with `email_verified: false` attempting any create/update/delete. Rejected by `isVerified()`.
