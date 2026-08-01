# Project Goal and User Intentions Document

This document provides a highly structured, LLM-readable summary of the **Genset Lease, Fuel Monitoring, & Billing Reconciliation Management System**. It outlines the core problem statement, project scope, target user personas, and high-level behavioral goals.

---

## 1. Executive Summary

The **Genset Lease, Fuel Monitoring, & Billing Reconciliation Management System** is an offline-first, cloud-synchronized enterprise resource planning (ERP) micro-application. It is designed to manage fleets of leased diesel generator sets (DGs / Gensets) deployed across various branch locations (sites) for corporate clients (e.g., insurance offices, bank branches, public institutions).

The core business value of this system lies in **reconciling running hours, calculating actual vs. contract-allowed diesel fuel consumption, raising automated GST-compliant bills, tracking incoming ledger receipts (payments), and auditing profitability (P&L) down to individual sites**.

---

## 2. Core Problem Statements Solved

In traditional generator leasing operations, several operational leaks and administrative overheads exist:

1. **Fuel Theft and Discrepancies**: Ground operators or site staff can over-report diesel usage. The system implements a rigorous **Opening Stock + Fuel Purchased - Closing Stock = Actual Fuel Consumed** audit loop, comparing it against the mathematical contract run-rate (e.g., $16.9 \text{ L/hr} \times \text{Hours Run}$) to surface over-consumption or leakage variances immediately.
2. **Complex Invoicing Structures**: Sites run on different lease contracts—some are **"With Fuel"** (where the lessor provides the diesel and bills the client per running hour) and others are **"Without Fuel"** (fixed rent, with diesel supplied directly by the lessee/client). Overtime (OT) charges, Sunday/Holiday allowances, and operator costs vary by site. Manually raising these bills in Excel or standard billing tools is slow and error-prone.
3. **Decentralized Ground Logging**: Operators need a simple digital logbook to enter runtimes, start/end meter readings, and diesel receipts, without being able to modify billing rates or administrative contracts.
4. **Dispersed Subzone Fuel Pricing**: Fuel rates vary by geographic district or subzone. For billing calculations, the system must reference zone-specific fuel rate logs (prices on the 1st of the month, the last of the month, and calculated average monthly prices) to bill accurately.
5. **Ledger & Receipts Splitting**: Businesses receive lumped payments. They must trace which amounts belong to **Diesel Fuel Bills** versus **Fixed Machine Rental Bills** across multiple bank accounts.

---

## 3. Targeted User Personas

The application dynamically adjusts its layout, features, and write-privileges based on two key user roles:

### A. Admin (The Management Profile)
*   **Permissions**: Full read and write access across all tabs.
*   **Core Tasks**:
    *   Set up company profiles, multiple entity configurations, and corporate bank accounts.
    *   Register client accounts and their billing addresses.
    *   Add and configure Genset sites, linking them to clients, subzones, bank accounts, and internal reporting groups.
    *   Manage active leasing contracts, fuel consumption rates, monthly rents, and overtime/holiday allowances.
    *   Configure regional fuel price indexes (Zone Pricing) for each billing month.
    *   Review, edit, and locks/submits logs filed by operators.
    *   Generate, override, and bulk-print GST-compliant invoices.
    *   Reconcile payment ledger receipts for both fuel and rental cycles.

### B. Operator (The Field Staff Profile)
*   **Permissions**: Read-only access to administration tabs; write access restricted *only* to the assigned generator site's logbook.
*   **Core Tasks**:
    *   Input daily operational start/end times, meter readings, and runtime purposes.
    *   Log diesel stock additions (Fuel Purchases) with quantities, purchase rates, supplier invoices, and receipts.
    *   Perform monthly log closure and submit logs to Admin for audit verification and billing lock-down.

---

## 4. Key Strategic Intentions

*   **Zero-Loss Offline Persistence**: The app is built with a dual state engine. It defaults to browser `localStorage` so that field operations continue in zero-network environments.
*   **Real-time Cloud Replication**: When authenticated with Google Auth, the app connects to Google Cloud Firestore, seamlessly synchronizing local state with a secure cloud database for admin-side consolidation.
*   **Pure Logic, Minimal Mocking**: No synthetic background processes or random mock data are used. All metrics, graphs, and P&L statements are derived deterministically from the real input state.
*   **Clean Visual Ergonomics**: Uses a professional layout emphasizing data density, readable data grids, print-optimized document views, and clear color-coded warning states (e.g. tracking battery drains, missing logs, or pending collections).
