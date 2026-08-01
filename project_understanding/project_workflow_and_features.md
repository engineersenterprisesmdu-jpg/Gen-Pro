# Project Workflow, Features, and Technical Logic Spec

This document provides a comprehensive technical breakdown of the **Genset Lease, Fuel Monitoring, & Billing Reconciliation Management System**. It specifies the application's architecture, database schema structures, relational constraints, mathematical logic, and multi-portal workflows. It is structured for optimal ingestion by LLMs and software engineers.

---

## 1. Application Architecture

The application is built on a modern, responsive, full-stack React and Node.js foundation:

```
[Client-Side React SPA (Vite + TS)] 
   |
   |-- Local State (AppDatabase) <===> Browser localStorage (Offline fallback)
   |
   +-- Firebase SDK Wrapper <=========> Google Cloud Firestore (Durable Cloud Sync)
```

### Key Technical Stack & Entry Points
1.  **Vite / React 19 / TypeScript**: Single-page app client.
2.  **Tailwind CSS**: Utility-first styling with responsive, print-optimized rules.
3.  **Express API / Vite Dev Server (`server.ts`)**: Custom hybrid Node server. In development, it integrates Vite's middleware mode; in production, it compiles via `esbuild` to a single bundled CommonJS file (`dist/server.cjs`) and serves compiled static files from `dist/` on port `3000`.
4.  **Firebase Client Web SDK (`src/firebase.ts`)**: Handles Google Authentication and connects to Cloud Firestore, including custom user-specific configuration overrides loaded from client `localStorage`.
5.  **Recharts**: Custom interactive canvas dashboards for operational trends and P&L charts.
6.  **Lucide React**: Vector visual icon engine.

---

## 2. Directory and File Catalog

*   `/package.json`: Configures scripts, production build wrappers, and dependencies.
*   `/server.ts`: Full-stack backend entry point handling API routes and production static assets.
*   `/src/main.tsx` & `/index.html`: Base DOM mounting entry points.
*   `/src/index.css`: Global CSS containing the Tailwind v4 `@import` declarations, Google font injections (`Inter` and `JetBrains Mono`), and print `@media` rule overrides.
*   `/src/types.ts`: **The single source of truth** containing all TypeScript interface declarations for database models, config schemas, and operational records.
*   `/src/firebase.ts`: Configuration loader and initialized Firebase Auth and Firestore targets.
*   `/src/utils/`:
    *   `crypto.ts`: Basic decryption / encryption utilities.
    *   `firestoreError.ts`: Handles secure rule exception logging.
    *   `pricing.ts`: Contains mathematical functions for computing diesel billed hours, overtime allowances, fuel price maps, and GST calculations.
    *   `seedData.ts`: Fully populated mock database of companies, clients, sites, logs, and contracts, used when first bootstrapping a local session.
    *   `time.ts`: Formatters for currency and clock conversions (minutes to standard `HH:MM`).
*   `/src/components/`:
    *   `Dashboard.tsx`: High-level operations cockpit, aggregated KPIs, collapsible site folders, and battery warnings.
    *   `LogBook.tsx`: Digital entry sheet for site runtimes, operator logging, and meter-reading submissions.
    *   `FuelMonitoring.tsx`: Reconciles physical fuel stock, fuel additions, variance alerts, and site-level P&L statements.
    *   `BillingSheet.tsx`: Drafts and generates invoice breakdowns, tracks pricing cycles, and manages invoice re-ordering.
    *   `InvoicePrint.tsx`: High-fidelity print-rendered corporate tax invoices.
    *   `PaymentReceipts.tsx`: Double-entry style accounts receivable ledger tracking incoming payments, pending bills, and bank destinations.
    *   `ContractManager.tsx`: Captures machine lease variables, overtime conditions, and uploaded agreement PDF blobs.
    *   `EmployeeManager.tsx`: User profile creation for admins and operators, portal credentials, and assigned site references.
    *   `MasterConfig.tsx`: Holds master configuration controls (multi-profile company cards, bank account cards, client directories, and zone pricing catalogs).
    *   `BackupHub.tsx`: Supports exporting state to absolute JSON or importing backup structures.

---

## 3. Database Schema Definitions (The `AppDatabase` Model)

The entire application state is grouped under a single parent object called `AppDatabase`.

### Relational Schema Diagram (Concept)
```
          [CompanyConfig] <------- (linked by companyId) ----------+
                                                                  |
              [Client] <---------- (linked by clientId) --------- [Genset] (Sites)
                                                                  |  |  |
    [ZonePriceConfig] <--- (monthKey + zoneName) -----------------+  |  |
                                                                     |  |
            [SiteLog] <---------- (linked by gensetId) --------------+  |
                                                                        |
           [Contract] <---------- (linked by siteId) -------------------+
```

### Relational Schema Properties (In-Depth Reference)

#### 1. `CompanyConfig` (Profiles for the billing entity/lessor)
*   `id`: string (unique ID)
*   `name`: string (e.g. "Sri Meenakshi Power Systems")
*   `logoUrl`: string (base64 or URL asset)
*   `address`: string (Full physical corporate office address)
*   `contactNumber`: string
*   `email`: string
*   `gstin`: string (GST identification number)
*   `pan`: string (Permanent account number)
*   `bankDetails`: `BankDetails` object (default payment route)
*   `signatureUrl`: string (base64 image of signature and seal stamp)
*   `hideCompanyNameWithLogo`: boolean (toggles corporate text overlap when logo contains text)

#### 2. `BankDetails`
*   `id`: string (unique index)
*   `bankName`: string
*   `branch`: string
*   `accountNumber`: string
*   `ifscCode`: string

#### 3. `Client` (The lessee corporate headquarters)
*   `id`: string (unique client reference)
*   `name`: string (e.g. "LIC of India")
*   `address`: string (Full billing dispatch address)
*   `gstin`: string
*   `pan`: string
*   `zone`: string (Geographical Division Office, e.g. "Salem DO")

#### 4. `Group` (Internal classification heads)
*   `id`: string (unique ID)
*   `name`: string (e.g. "District South Group")

#### 5. `Genset` (The individual generator deployment site)
*   `id`: string (unique site reference)
*   `clientId`: string (foreign-key: `Client.id`)
*   `siteName`: string (e.g. "Salem Branch Office", "Namakkal Main")
*   `capacity`: string (e.g. "125 KVA", "30 KVA")
*   `dieselQuantityPerHour`: number (Allowed run-rate fuel consumption in Liters per hour)
*   `gstType`: `"CGST_SGST" | "IGST"` (Toggles tax breakdown on invoices based on geographical state lines)
*   `meterFormat`: `"HH:MM" | "DECIMAL"` (Controls hour meter logging format)
*   `companyId`: string (foreign-key: `CompanyConfig.id` identifying which billing profile owns this machine)
*   `bankAccountId`: string (foreign-key: `BankDetails.id` for default remittance details)
*   `zoneName`: string (linked geographical subzone name, references pricing indexes)
*   `fuelType`: `"with_fuel" | "without_fuel"` (Controls whether fuel bills are computed)
*   `mainTankCapacity`: number (Volume in liters)
*   `hasExternalTank`: boolean (Toggle flag)
*   `externalTankCapacity`: number (Volume in liters)
*   `siteAddress`: string (Exact site delivery/operating address)
*   `openingInventoryValue`: number (Initial diesel inventory valuation in INR)
*   `groupId`: string (foreign-key: `Group.id` for analytical report splitting)

#### 6. `ZonePriceConfig` (Fuel price ledger indexed by Zone and Month)
*   `id`: string (Unique slug combination: `"{zoneName}-{monthKey}"` e.g., `"Salem-2026-04"`)
*   `zoneName`: string (Matches the zoneName declared in site configs)
*   `monthKey`: string (Format: `"YYYY-MM"`)
*   `price1st`: number (Liters fuel cost on 1st of month)
*   `priceLast`: number (Liters fuel cost on the last day of month)
*   `averagePrice`: number (Average fuel cost calculated for that billing month)

#### 7. `SiteLog` (Comprehensive operational & billing log compiled per site, per month)
*   `id`: string (Unique slug: `"{gensetId}-{monthKey}"`)
*   `gensetId`: string (foreign-key: `Genset.id`)
*   `monthKey`: string (Format: `"YYYY-MM"`)
*   `startMeter`: string (Initial hour-meter reading of the month)
*   `endMeter`: string (Closing hour-meter reading of the month)
*   `entries`: array of `LogEntry` (detailed run cycles)
*   `billNo`: string (custom override invoice reference for fuel)
*   `billDate`: string (custom override date for fuel invoice)
*   `isSubmitted`: boolean (locking flag; blocks operator edits once filed)
*   `isNilSubmission`: boolean (flags site as non-operational during the month; allows billing bypass)
*   `isPaid`: boolean (diesel invoice settlement status)
*   `paymentDate` / `paymentRef` / `paymentAmount` / `paymentBankId`: payment parameters for fuel invoices
*   `rentalBillNo` / `rentalBillDate` / `rentAmount`: override details for rental leasing invoice
*   `otDgBeyondOffice` / `otDgSundaysHolidays` / `otOperatorBeyondOffice` / `otOperatorSundaysHolidays`: overtime hours metrics
*   `rentalIsPaid` / `rentalPaymentDate` / `rentalPaymentRef` / `rentalPaymentAmount` / `rentalPaymentBankId`: payment parameters for machine lease invoice
*   `fuelOpeningStock`: number (Litres in tank at start of month)
*   `fuelClosingStock`: number (Litres in tank at end of month)
*   `fuelClosingStockValue`: number (Valuation in INR of closing diesel stock)
*   `fuelPurchases`: array of `FuelPurchase` (detailed list of fuel additions)

#### 8. `LogEntry` (Individual operational run cycle)
*   `id`: string (UUID)
*   `date`: string (Format: `"YYYY-MM-DD"`)
*   `startTime`: string (Format: `"HH:MM"`)
*   `endTime`: string (Format: `"HH:MM"`)
*   `durationMinutes`: number (Calculated runtime duration)

#### 9. `FuelPurchase` (Specific diesel addition log)
*   `id`: string (UUID)
*   `date`: string (Format: `"YYYY-MM-DD"`)
*   `time`: string
*   `quantity`: number (liters added)
*   `rate`: number (purchase price per liter)
*   `tank`: string (`"Main" | "External"`)
*   `supplier`: string
*   `invoiceNo`: string
*   `loggedBy`: string

#### 10. `Contract` (The master lease terms agreement)
*   `id`: string
*   `siteId`: string (foreign-key: `Genset.id`)
*   `siteName`: string
*   `doName`: string
*   `gensetCapacity`: string
*   `fuelType`: `"with_fuel" | "without_fuel"`
*   `startDate` / `endDate`: string (ISO date)
*   `monthlyRent`: number
*   `contractType`: `"monthly_rental" | "yearly_rental" | "daily_rental"`
*   `otApplicable`: `"yes" | "no"`
*   `overtimeCharges`: number (Rate per hour for machine OT)
*   `dieselLitersPerHour`: number (Rate of allowed liters)
*   `operatorOtAllowance`: number (Rate per hour for operator OT)
*   `status`: `"active" | "renewal_required" | "completed" | "expired"`
*   `documents`: array of PDF/image attachment descriptors
*   `historicalRates`: array of older lease conditions for audit reference

---

## 4. Key Business Logic & Computational Mathematical Formulas

### A. Hour Meter Format Operations
 Hour meters can be reported in standard decimal metrics or hours-and-minutes (`HH:MM`). Let $R$ be the raw numeric meter difference:

1.  **DECIMAL Format**:
    $$\text{Runtimes (Hours)} = \text{End Meter} - \text{Start Meter}$$
2.  **HH:MM Format**:
    $$\text{Hour Part} = \lfloor \text{Meter} \rfloor, \quad \text{Minute Part} = (\text{Meter} - \lfloor \text{Meter} \rfloor) \times 100$$
    $$\text{Total Minutes} = (\text{Hour Part} \times 60) + \text{Minute Part}$$
    $$\text{Runtimes (Hours)} = \frac{\text{Total Minutes End} - \text{Total Minutes Start}}{60}$$

### B. Fuel Audit and Reconciliation Math
In the **Fuel Monitoring Tab**, physical stock levels are checked against mathematically predicted runtimes to identify variances (under-fills, over-usage, or leaks):

1.  **Actual Diesel Consumed ($C_a$)**:
    $$C_a = \text{Opening Stock} + \sum (\text{Purchase Quantities}) - \text{Closing Stock}$$
2.  **Allowed/Billed Diesel ($C_b$)**:
    $$C_b = \text{Total Run Hours} \times \text{Contract Consumption Rate (L/hr)}$$
3.  **Diesel Variance ($V$)**:
    $$V = C_a - C_b$$
    *   **Positive Variance ($V > 0$)**: Over-consumption / Excess fuel drained.
    *   **Negative Variance ($V < 0$)**: Highly efficient run / Unused fuel retained.

### C. Financial Auditing (P&L Site Performance)
For a specific site over a chosen billing cycle, profitability metrics are calculated:

1.  **Revenue ($R_{site}$)**:
    Only applicable for "With Fuel" sites.
    $$R_{site} = C_b \times \text{Zone Average Fuel Price}$$
2.  **Total Cost of Fuel Consumed ($Cost_{fuel}$)**:
    This calculation uses the weighted inventory costing model. Let $S_{open}$ be opening stock volume and $P_i$ be purchase logs:
    $$Cost_{fuel} = (\text{Opening Inventory Value}) + \sum (\text{Purchase Quantity}_i \times \text{Purchase Rate}_i) - \text{Closing Inventory Value}$$
3.  **Net Profit / Margin ($M_{rupees}$)**:
    $$M_{rupees} = R_{site} - Cost_{fuel}$$
4.  **Margin Percentage ($M_{\%}$)**:
    $$M_{\%} = \left( \frac{M_{rupees}}{R_{site}} \right) \times 100$$

### D. Billing Sheet & Invoice Calculations
For any given month, the billing engine aggregates active contracts and logs to generate a GST tax-invoice layout:

1.  **Monthly Base Rent ($Rent_{base}$)**:
    Retrieved from active contract terms. Overridden if custom `rentAmount` is set in log.
2.  **Overtime Hours ($OT_{hours}$)**:
    Calculated from log sheets.
3.  **Total Machine Cost ($Bill_{machine}$)**:
    $$Bill_{machine} = Rent_{base} + (OT_{hours} \times \text{Contract Overtime Rate})$$
4.  **Total Fuel Cost ($Bill_{fuel}$)**:
    Only applicable if site is **"With Fuel"**.
    $$Bill_{fuel} = C_b \times \text{Zone Average Fuel Price}$$
5.  **GST Breakdown Calculations**:
    *   If `gstType` is `"CGST_SGST"`:
        $$\text{CGST (9\%)} = \text{Subtotal} \times 0.09, \quad \text{SGST (9\%)} = \text{Subtotal} \times 0.09$$
    *   If `gstType` is `"IGST"`:
        $$\text{IGST (18\%)} = \text{Subtotal} \times 0.18$$
    *   Total Invoice Invoice:
        $$\text{Grand Total} = \text{Subtotal} + \text{Taxes}$$

---

## 5. Strategic Operational Workflows

### A. Logging Workflow (Operator Portal)
1.  Operator logs into their specific profile using credentials created by Admin.
2.  Operator navigates to the **Log Book** tab. The UI hides other sites, forcing them into their assigned generator site.
3.  Operator records running hours (Start / End times, purposes) and inputs fuel additions.
4.  Once the month concludes, they input the Closing Stock level and click **Submit Logs**.
5.  This changes `isSubmitted` to `true`, instantly locking the site logs from further modification.

### B. Verification & Billing Workflow (Admin Portal)
1.  Admin logs in and views the **Dashboard** and **Log Book** tabs.
2.  Sites with unverified or missing logs are highlighted with status indicators.
3.  Admin reviews operator submissions in detail, adjusting values if errors exist, and approves them.
4.  Admin navigates to **Billing Hub (Billing Sheet)**.
5.  Admin reviews generated invoice figures, sets custom overrides if needed, and prints individual or bulk consolidated corporate-formatted invoices.
6.  The system tracks billing status. Admin can record payments in **Receipts Hub (Payment Receipts)**, flagging accounts as paid, assigning them to designated bank registers, and noting reference codes.

### C. Splitting Views with Internal Reporting Groups
*   Admin creates reporting groups (e.g., "North Hub", "Subcontract Sites") in the configurations.
*   Sites are linked to a specific `groupId`.
*   A global group filter appears on the **Dashboard**, **Billing Sheet**, **Payment Receipts**, and **Reports** views. This allows admins to split visual lists, totals, invoice prints, and receivables ledger records by these internal classifications.

---

## 6. Firestore Database Synchronization Mechanics

The application runs a robust local-first database sync manager.

### Dynamic Firebase Configuration
In the **Firestore Sync Dialog**, users can inspect their real-time replication status or connect the application to a custom client-specific Firebase workspace.
*   If custom parameters are saved in client-side `localStorage` under `custom_firebase_config`, `src/firebase.ts` dynamically parses them.
*   Otherwise, it falls back to environment parameters or the default `firebase-applet-config.json` definitions.

### Real-Time Sync Loop
1.  Upon user login, the application sets up an active listener on the user's specific document bucket inside Cloud Firestore using the Firebase Client SDK:
    ```typescript
    onSnapshot(doc(db, "users_data", user.uid), (docSnapshot) => { ... })
    ```
2.  **Read Synchronization**: Any external modification (or cloud update) instantly flows back into the in-memory React state, keeping dashboards and logsheets in sync across active devices.
3.  **Write Synchronization**: Any local data change (logging runtimes, adding clients, modifying contracts) triggers an immediate batch commit to Firestore under the user's isolated document.
4.  **Offline Resiliency**: If network connectivity drops:
    *   The Firestore SDK caches operations.
    *   The application continues updating local `localStorage` state.
    *   Once the browser detects network restoration, the queue of changes is automatically synchronized to the cloud.
