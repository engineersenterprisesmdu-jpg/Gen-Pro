# Genset Lease, Fuel Monitoring, & Billing Reconciliation System: Master Audit Guide

## Purpose
This document serves as the single comprehensive master audit guide and inspection checklist for the **Genset Lease, Fuel Monitoring, & Billing Reconciliation Management System**. It provides developers, auditors, and AI agents with a complete verification checklist covering all application routes, business rules, mathematical formulas, security constraints, data relationships, and print/export workflows.

Use this guide before making any code modifications or introducing new features to prevent silent regressions, security vulnerabilities, or business-logic violations.

---

## App-Wide Checklist

### 1. Data Model & Architecture Consistency
- [ ] **Single Source of Truth**: Primary database state resides in `localStorage` under the key `genset_billing_db` as a single `AppDatabase` JSON object.
- [ ] **Type Definitions**: All entities, properties, and relationships in `src/types.ts` must exactly match interface contracts across all components.
- [ ] **Shared Pricing Helper**: Pricing, GST, OT calculations, and zone price lookups must utilize `src/utils/pricing.ts` instead of duplicated inline math.
- [ ] **State Synchronization**: Any change to `db` state in UI triggers `onUpdateDb` which serializes to `localStorage` and initiates Firestore sync if authenticated.
- [ ] **Date & Period Handling**: Period selection (`monthKey`, format `YYYY-MM`) must strictly drive site log lookups, zone pricing mappings, and billing calculations.
- [ ] **Component Modularity**: Component state must cleanly separate UI parameters (filters, pagination, sort keys) from persistent database state.

### 2. Group vs. Company Semantics
- [ ] **Company Entity (`companyId`)**: Represents the legal leasing and invoicing entity (e.g., Sri Meenakshi Power Systems). Defines the letterhead, GSTIN, PAN, bank details, and signature seal on tax invoices.
- [ ] **Internal Group (`groupId`)**: Represents internal organizational tags (e.g., "District South", "Branch Hub"). **CRITICAL**: Internal groups are for filtering and reporting breakdown only; they must NEVER alter legal billing rates, client structures, or GST calculation logic.

---

## Module-by-Module Checklist

### 1. Dashboard (`src/components/Dashboard.tsx`)
- **Responsibilities**: Operational cockpit, fleet status indicators, battery/fuel alerts, aggregated period KPIs, and site folder directory.
- **Options & Controls**:
  - Month/Period selector dropdown.
  - Internal Group filter (`dashboardGroupId`).
  - Search input for site/client filtering.
  - Log status filter (`all`, `entered`, `pending`, `mismatch`, `nil`).
  - Payment filter (`all`, `received`, `pending`).
- **Data Read/Write**: Reads `db.gensets`, `db.siteLogs`, `db.zonePrices`, `db.clients`, `db.groups`, `db.contracts`. Read-only view with navigation hooks to specific tabs.
- **Verification Checks**:
  - [ ] Metrics computed for selected period match underlying module totals in `BillingSheet` and `FuelMonitoring`.
  - [ ] Battery drain warnings detect consecutive zero-run months accurately.
  - [ ] Group filter restricts metric aggregations without corrupting total site counts.

### 2. Log Book (`src/components/LogBook.tsx`)
- **Responsibilities**: Field runtime log entries, meter reading verification, fuel addition tracking, and monthly submission locking.
- **Options & Controls**:
  - Site selector & month picker.
  - Hour meter format toggle (`HH:MM` vs. `DECIMAL`).
  - Clock entry form (Date, Start Time, End Time, Duration, Purpose).
  - Fuel purchase logger (Date, Liters, Rate, Tank, Supplier, Invoice No).
  - Monthly meter verification card (Opening Meter, Closing Meter).
  - Monthly stock inventory card (Opening Stock, Closing Stock).
  - NIL submission toggle button with confirmation dialog.
  - Submit/Lock Logbook action button.
- **Data Read/Write**: Reads/Writes `db.siteLogs` (`entries`, `fuelPurchases`, `startMeter`, `endMeter`, `isSubmitted`, `isNilSubmission`).
- **Verification Checks**:
  - [ ] **Ground Truth**: Closing Meter minus Opening Meter is the absolute ground truth for billed running hours. Clock entries are supporting detail only.
  - [ ] **NIL Submission Safeguards**: Marking a log as NIL requires user confirmation if existing clock entries or fuel purchases exist.
  - [ ] **Locking**: Once `isSubmitted = true`, input controls are disabled for operator roles.
  - [ ] **Printable Log Header**: Dynamic header displays active Client, Site, Division, and Month.

### 3. Fuel Monitoring (`src/components/FuelMonitoring.tsx`)
- **Responsibilities**: Reconciling physical fuel stock, tracking purchases, auditing over-consumption/leaks, and computing Site P&L.
- **Options & Controls**:
  - Active month selector & Group filter.
  - Fuel variance alert cards (over-consumption vs. under-consumption).
  - P&L table toggle (Revenue, Consumed Fuel Cost, Net Profit, Margin %).
- **Data Read/Write**: Reads `db.gensets`, `db.siteLogs`, `db.zonePrices`, `db.contracts`. Writes back opening stock adjustments if manually edited.
- **Verification Checks**:
  - [ ] **Weighted-Average Inventory Costing**: 
    $$\text{Consumed Cost} = \text{Opening Inventory Value} + \sum (\text{Purchase Quantities} \times \text{Purchase Rates}) - \text{Closing Inventory Value}$$
  - [ ] **Carry-Forward Logic**: Prior month's closing stock volume and valuation carry forward to current month's opening stock automatically.
  - [ ] **Zero-Purchase Months**: Months with zero purchases calculate consumed cost using opening stock valuation correctly without division-by-zero errors.

### 4. Billing Sheet (`src/components/BillingSheet.tsx`)
- **Responsibilities**: Drafts monthly billing statements, calculates fuel & rental invoices, applies overtime allowances, and triggers bulk or single printing.
- **Options & Controls**:
  - Billing mode toggle (All Invoices, Fuel Only, Rental Only).
  - Active month selector & Group filter.
  - Manual override dialogs for Rent Amount, Fuel Amount, Bill No, Bill Date.
  - "Print All Invoices at One Stretch" action button.
  - Individual "View/Print Invoice" action buttons.
- **Data Read/Write**: Reads `db.gensets`, `db.siteLogs`, `db.contracts`, `db.zonePrices`, `db.companies`. Writes invoice overrides to `db.siteLogs`.
- **Verification Checks**:
  - [ ] Billed fuel hours equal total running hours multiplied by contract consumption rate ($L/hr$).
  - [ ] Billing fuel price uses Zone Price average for the site's assigned subzone.
  - [ ] Invoices reflect correct `CompanyConfig` letterhead based on `genset.companyId`.

### 5. Contract Manager (`src/components/ContractManager.tsx`)
- **Responsibilities**: Creating and updating machine lease contracts, tracking overtime terms, managing contract lifecycle statuses, and uploading agreement PDFs.
- **Options & Controls**:
  - "Add Contract" and "Edit Contract" modal forms.
  - Contract status filter (`all`, `active`, `renewal_required`, `completed`, `expired`).
  - Document attachment uploader (PDF/Image base64 storage).
- **Data Read/Write**: Reads/Writes `db.contracts`. Updates `genset.fuelType` on site master when contract terms change.
- **Verification Checks**:
  - [ ] Changes to contract terms (e.g. `monthlyRent`, `dieselLitersPerHour`, `fuelType`) update associated `Genset` master records.
  - [ ] Historical rate entries are preserved for audit tracing.

### 6. Employee Manager (`src/components/EmployeeManager.tsx`)
- **Responsibilities**: Managing operator and admin user profiles, portal credentials, role assignments, and site access rights.
- **Options & Controls**:
  - "Add Employee" and "Edit Employee" modal forms.
  - Role selector (`admin` vs. `operator`).
  - Assigned Site selector for operator scope restriction.
- **Data Read/Write**: Reads/Writes `db.employees`.
- **Verification Checks**:
  - [ ] **Security**: Passwords are saved ONLY as SHA-256 hashes (`passwordHash`). Plaintext passwords must NEVER be saved or rendered in UI.
  - [ ] Password input fields are empty during employee edit operations (no prefilling).

### 7. Master Config (`src/components/MasterConfig.tsx`)
- **Responsibilities**: Configuring company profiles, corporate bank accounts, clients, sites (gensets), internal reporting groups, and zone fuel price indexes.
- **Options & Controls**:
  - Tabbed interface: Companies, Bank Accounts, Clients, Sites (Gensets), Groups, Zone Pricing.
  - Modal forms for creating and editing each master entity.
- **Data Read/Write**: Reads/Writes `db.companies`, `db.bankDetails`, `db.clients`, `db.gensets`, `db.groups`, `db.zonePrices`.
- **Verification Checks**:
  - [ ] Deleting or editing a master record checks for existing dependent records (e.g. sites linked to a deleted client).
  - [ ] Zone price keys match the `"{zoneName}-{monthKey}"` convention.

### 8. Reports (`src/components/Reports.tsx`)
- **Responsibilities**: Generating consolidated financial, operational, GST filing, and site-wise analytics reports.
- **Options & Controls**:
  - Report type tabs (Consolidated Billing, GST Filing Report, Fuel Audit Report, Site P&L).
  - Date/Period range pickers and Client/Site/Group filters.
  - Print / Export CSV actions.
- **Data Read/Write**: Read-only view aggregating all database collections.
- **Verification Checks**:
  - [ ] **GST Consolidation Rule**: GST Filing Report MUST remain fully consolidated across all internal groups. Group filtering must not omit or split legal GST liabilities.
  - [ ] Printed reports contain dynamic headers showing active Client, Division, Site, and Period parameters.

### 9. Payment Receipts (`src/components/PaymentReceipts.tsx`)
- **Responsibilities**: Tracking accounts receivable, logging incoming payments for fuel and rental bills, and mapping funds to corporate bank accounts.
- **Options & Controls**:
  - Receipt type selector (Diesel Fuel Bills vs. Machine Rental Bills).
  - Status filter (`all`, `paid`, `pending`).
  - "Record Payment" modal form (Payment Date, Reference No, Amount, Bank Account).
- **Data Read/Write**: Reads `db.gensets`, `db.siteLogs`, `db.bankDetails`. Writes payment status fields to `db.siteLogs`.
- **Verification Checks**:
  - [ ] Settling a payment sets `isPaid = true` (or `rentalIsPaid = true`) and updates financial balance metrics across Dashboard and Reports.

### 10. Invoice Print (`src/components/InvoicePrint.tsx`)
- **Responsibilities**: Shared print rendering engine for GST-compliant tax invoices, printable log sheets, and formal statement summaries.
- **Options & Controls**:
  - Print preview canvas with window print trigger (`window.print()`).
- **Data Read/Write**: Read-only renderer receiving selected invoice parameters or bulk invoice arrays.
- **Verification Checks**:
  - [ ] Header dynamically displays corporate letterhead (`CompanyConfig`), GSTIN, PAN, Bank Details, and Client addresses accurately.
  - [ ] Tax calculations (CGST+SGST at 9%+9% vs. IGST at 18%) match tax rules defined on the Genset site.

### 11. Backup Hub (`src/components/BackupHub.tsx`)
- **Responsibilities**: Local database export/import (JSON), reset tools, and cloud Firestore synchronization settings.
- **Options & Controls**:
  - "Export Backup JSON" and "Import Backup JSON" buttons.
  - "Clear / Reset Database" button with confirmation safeguard.
  - Firestore Custom Config modal dialog.
- **Data Read/Write**: Reads/Writes entire `AppDatabase` object.
- **Verification Checks**:
  - [ ] JSON schema validation prevents importing malformed files into `localStorage`.
  - [ ] User authentication status and current Firestore sync state are accurately displayed.

---

## Security Checklist

- [ ] **No Hardcoded Auth Bypass**: No secret master passwords or backdoor login flags exist in `App.tsx` or `EmployeeManager.tsx`.
- [ ] **SHA-256 Hashing**: Employee passwords must always be hashed via Web Crypto SHA-256 (`src/utils/crypto.ts`) prior to storage or verification.
- [ ] **No Plaintext Passwords**: Plaintext credentials must never be stored in `AppDatabase`, logged to console, or displayed in UI tables.
- [ ] **No Password Prefill**: Editing employee records must leave password fields blank unless a explicit password reset is initiated.
- [ ] **Firestore Storage Scope**: Cloud backups MUST write exclusively to `backups/{currentUser.uid}`.
- [ ] **Firestore Security Rules**: `firestore.rules` enforces that `request.auth != null` and `request.auth.uid == userId` for the `/backups/{userId}` path.
- [ ] **Isolated Backups**: Users can never read or overwrite backup documents belonging to other authenticated users.

---

## Billing and Fuel Logic Checklist

- [ ] **Meter Reading Primary Source**: Running hours calculation = $(\text{End Meter} - \text{Start Meter})$. Clock logs are descriptive sub-entries.
- [ ] **Weighted-Average Inventory Valuation**:
  $$\text{Average Price} = \frac{\text{Opening Stock Value} + \sum \text{Purchase Amount}}{\text{Opening Stock Volume} + \sum \text{Purchase Volume}}$$
  $$\text{Closing Stock Value} = \text{Closing Stock Volume} \times \text{Average Price}$$
- [ ] **Zone Fuel Price Separation**: Billed fuel price uses `ZonePriceConfig.averagePrice` for the month; purchase fuel cost uses actual vendor invoice rates.
- [ ] **GST Calculation Rules**:
  - `CGST_SGST`: 9% CGST + 9% SGST on Taxable Amount.
  - `IGST`: 18% IGST on Taxable Amount.
- [ ] **Company Profile Mapping**: Invoices use `Genset.companyId` to select the specific legal lessor's address, GSTIN, PAN, signature, and bank details.

---

## Reports and Print Checklist

- [ ] **Dynamic Report Headers**: Every printed or exported report displays the active Client name, Division, Site, and Selected Period.
- [ ] **Consolidated GST Filing**: The GST Filing Report must include all taxable transactions regardless of internal group filters.
- [ ] **Print CSS Overrides**: `@media print` rules hide non-printable UI elements (navigation sidebars, action buttons, filter bars) and prevent mid-card page breaks.

---

## Backup and Sync Checklist

- [ ] **Local-First Storage**: App operates seamlessly without internet connection; `localStorage` holds full application state.
- [ ] **User-Scoped Cloud Mirror**: When authenticated via Firebase Google Auth, changes sync to `backups/{currentUser.uid}` in Firestore.
- [ ] **Conflict Resolution**: Local state takes precedence during active session edits; cloud snapshot restores default on new device sign-in.

---

## Final Regression Watchlist

Before finalizing any release or code change, run through this final sanity checklist:

1. **Build & Lint Verification**: Run `compile_applet` and `lint_applet` to confirm zero TypeScript compilation or lint errors.
2. **Employee Login Verification**: Test operator and admin login using SHA-256 hashed credentials. Confirm operator is restricted to assigned site.
3. **Meter Reading & Billing Test**: Change closing meter on a site log. Verify that running hours, fuel consumed, billing sheet total, and report summaries update in unison.
4. **Weighted-Average Stock Test**: Add a fuel purchase at a different rate than opening stock. Verify that closing stock value and consumed fuel cost calculate correctly.
5. **Print Preview Test**: Open Invoice Print view. Confirm header, GST breakdown, company letterhead, and bank details render cleanly.
6. **Backup Export/Import Test**: Export database to JSON, reset local database, and re-import JSON. Confirm complete data restoration.
