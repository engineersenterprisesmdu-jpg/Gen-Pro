/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface BankDetails {
  id?: string; // Unique index for identifying other accounts
  bankName: string;
  branch: string;
  accountNumber: string;
  ifscCode: string;
}

export type BusinessType =
  | 'proprietorship' | 'partnership' | 'llp' | 'pvt_ltd' | 'public_ltd' | 'huf' | 'other';

export interface Branch {
  id: string;
  name: string;
  address: string;
  contactNumber?: string;
  email?: string;
  sameGstPanAsCompany: boolean;   // default true; GST/PAN not compulsory at branch level either way
  gstin?: string;                 // only shown/editable if sameGstPanAsCompany === false
  pan?: string;
}

export interface CompanyConfig {
  id?: string; // Unique identity to swap multiple profiles
  name: string;
  logoUrl?: string;
  address: string;
  contactNumber: string;
  email?: string;
  gstin: string;
  pan: string;
  gstRate?: number; // Configurable GST rate (default 0.18 = 18%)
  bankDetails: BankDetails;
  signatureUrl?: string; // Data URL for seal or signature
  hideCompanyNameWithLogo?: boolean; // Toggle to hide text company name if logo contains name

  businessType?: BusinessType;
  proprietorshipDetails?: { proprietorName: string; registrationNo?: string };
  partnershipDetails?: { partners: { name: string; sharePercent?: number }[]; firmRegistrationNo?: string };
  llpDetails?: { partners: { name: string }[]; llpin: string };
  companyDetails?: { cin: string; incorporationDate?: string; directors: { name: string }[] };

  branches?: Branch[];
  defaultBankAccountId?: string;   // top-level fallback in the bank-resolution chain
}

export interface Client {
  id: string; // Unique ID
  name: string; // e.g. The Manager, LIC of India
  address: string; // Full billing address
  gstin: string;
  pan?: string;
  zone?: string; // e.g. "Salem DO", "Kottayam DO" (legacy)
  hasDivisions?: boolean; // false: sites attach directly; true: sites attach via divisions
  defaultBankAccountId?: string; // fallback bank account for this client's receipts
}

export interface ClientDivision {
  id: string;
  clientId: string;
  name: string;
  address?: string;
  defaultBankAccountId?: string; // divisions can bank differently from each other
}

export interface Zone {
  id: string;
  name: string;
}

export interface Site {
  id: string;
  clientId: string;
  divisionId?: string; // set only if client has hasDivisions = true
  zoneId: string; // required — drives fuel-rate lookups
  groupId?: string; // existing Group entity
  name: string;
  billingAddress: string;
  contactPerson?: string;
  contactNumber?: string;
  useClientGstPan: boolean; // default true
  gstin?: string; // only used if useClientGstPan === false
  pan?: string;
  bankAccountId?: string; // most specific override in the bank-resolution chain
}

export interface Group {
  id: string;
  name: string;
}

export interface Genset {
  id: string;
  siteId?: string;
  dgTag?: string; // e.g. "DG-01"
  capacity: string; // e.g. "100 KVA", "30 KVA"
  ratedKva?: number;
  ratedKw?: number;
  dieselQuantityPerHour: number; // e.g. 16.9, 5.8
  gstType: "CGST_SGST" | "IGST"; // Based on state boundaries
  meterFormat?: "HH:MM" | "DECIMAL"; // e.g. "HH:MM" or "DECIMAL"
  companyId?: string; // Target Company Configured
  bankAccountId?: string; // Target bank details
  fuelType?: 'with_fuel' | 'without_fuel';
  mainTankCapacity?: number; // main tank capacity in Liters (default 500)
  hasExternalTank?: boolean; // toggle if external tank is available
  externalTankCapacity?: number; // external tank capacity in Liters (default 200)
  openingInventoryValue?: number; // initial fuel inventory value in Rs for costing base
  groupId?: string; // Simple internal reporting split group tag
  assetCost?: number; // Initial purchase/asset cost of DG set in Rs
  assetValue?: number; // Valuation of DG set in Rs
  serialNumber?: string; // Engine/Alternator serial number
  serialNo?: string; // Alias for serialNumber
  engineNo?: string;
  alternatorNo?: string;
  makeModel?: string; // Make & engine/alternator model (e.g. Kirloskar / Ashok Leyland)
  make?: string;
  model?: string;
  yearOfManufacture?: number;
  commissioningDate?: string; // Date commissioned at site (YYYY-MM-DD)
  purchaseDate?: string;
  purchaseCost?: number;
  purchaseVendorId?: string;
  divisionId?: string;
  divisionName?: string;
  clientName?: string;
  assetGroupId?: string;
  assetGroupName?: string;
  supplier?: string; // vendor the DG was purchased from
  alternatorMakeModel?: string; // Alternator Make & Model (e.g. Stamford UCI274D / Leroy Somer)
  phaseVoltage?: string; // Phase & Voltage rating (e.g. 3 Phase, 415V, 50Hz)
  installationCivilCost?: number; // Installation & Civil foundation cost in Rs
  panelAccessoriesCost?: number; // AMF Control panel, cabling & accessories cost in Rs
  warrantyPeriod?: string; // Warranty terms e.g. 24 Months / 5000 Hrs
  warrantyEndDate?: string;
  batterySpec?: string; // Starter battery spec e.g. Exide 12V 180Ah Heavy Duty
  amcVendorId?: string; // FK to Vendor
  amcContractStart?: string;
  amcContractEnd?: string;
  currentRunningHours?: number; // updated from latest service/log meter reading
  status?: 'running' | 'standby' | 'under_repair' | 'decommissioned' | 'in_inventory' | 'sold' | 'scrapped';
  photoUrl?: string;
  nextServiceDueDate?: string;
  nextServiceDueHours?: number;
}

export interface SiteAssetMovementEvent {
  id: string;
  assetType: 'genset' | 'accessory';        // battery excluded — no movement events
  assetId: string;
  gensetId?: string;                        // for backward compatibility
  eventType:
    | 'added_to_inventory'
    | 'deployed_to_site'
    | 'transferred'
    | 'returned_to_inventory'
    | 'decommissioned'
    | 'sold'
    | 'scrapped';
  date: string; // YYYY-MM-DD
  fromSiteId?: string;
  fromSiteName?: string;
  toSiteId?: string;
  toSiteName?: string;
  reason?: string;
  saleValue?: number;
  approvedBy?: string;
  documentUrl?: string;
  createdAt: string;
}

export type GensetMovementEvent = SiteAssetMovementEvent;

export interface Battery {
  id: string;
  gensetId: string;              // FK to Genset
  batteryTag?: string;           // internal asset tag, optional
  make: string;                  // e.g. Exide, Amaron
  capacityAh: number;            // e.g. 180
  voltage: number;                // e.g. 12
  installDate: string;           // YYYY-MM-DD
  installedViaServiceRecordId?: string; // FK to the ServiceRecord that installed it
  vendorId?: string;             // FK to Vendor / Supplier
  warrantyType?: 'full_only' | 'full_plus_prorata' | 'none';
  warrantyFullMonths?: number;      // free-replacement period, from installDate
  warrantyProrataMonths?: number;   // additional prorata period immediately after the full period
  warrantyMonths?: number;          // legacy/fallback total warranty months
  replacedDate?: string;         // YYYY-MM-DD, empty if currently active
  replacedViaServiceRecordId?: string;  // FK to the ServiceRecord that replaced it
  replacementReason?: string;    // e.g. "End of life", "Failed load test", "Warranty claim"
  cost?: number;
  status: 'active' | 'replaced';
}

export interface AccessoryStock {
  id: string;
  itemType: string;            // "AMF Panel", "Canopy", "Cabling Kit", "Trolley", etc.
  make?: string;
  spec?: string;
  cost: number;
  purchaseDate?: string;
  supplierId?: string;         // FK to Vendor
  status: 'in_inventory' | 'deployed' | 'scrapped' | 'sold';
  siteId?: string;             // current site ID if deployed
}

export interface GensetSparePart {
  id: string;
  gensetId: string;
  partType: string;                // "Alternator", "Radiator", "Starter Motor", "Control/AMF Card", "Injector Pump", etc.
  make?: string;
  spec?: string;
  cost: number;
  vendorId?: string;
  installDate: string;
  installedViaServiceRecordId?: string;
  warrantyType?: 'full_only' | 'full_plus_prorata' | 'none';
  warrantyMonths?: number;
  replacedDate?: string;
  replacedViaServiceRecordId?: string;
  replacementReason?: string;
  status: 'active' | 'replaced' | 'scrapped';
}

export interface SiteProject {
  id: string;
  siteId: string;
  title: string;               // "Initial Installation", "2026 Panel Upgrade"
  startDate: string;
  endDate?: string;
  status: 'ongoing' | 'completed';
  notes?: string;
}

export interface SiteExpense {
  id: string;
  siteId: string;
  projectId?: string;
  type: 'accessory' | 'labor' | 'civil_work' | 'transport' | 'genset_spare' | 'other';
  linkedAccessoryId?: string;        // auto-pulls cost when type === 'accessory'
  linkedGensetSparePartId?: string; // auto-created for genset spare part
  description: string;
  amount: number;
  date: string;
  vendorId?: string;
}

export interface Vendor {
  id: string;
  name: string;
  type: 'individual_technician' | 'authorized_dealer' | 'amc_contractor' | 'other';
  contactNumber?: string;
  specialization?: string;       // e.g. "Kirloskar authorized service"
  notes?: string;
}

export interface SparePart {
  id: string;
  name: string;                  // e.g. "Lube Oil Filter"
  partNumber?: string;
  category?: string;             // e.g. "Filter", "Battery", "Oil", "Electrical"
  lastUnitPrice?: number;        // convenience default for new entries
}

export interface SparePartUsed {
  id: string;
  sparePartId?: string;   // FK to SparePart master, if selected from list
  partName: string;       // kept for freeform/legacy entries and display
  partNumber?: string;
  quantity: number;
  unitPrice: number;
  totalAmount: number; // quantity * unitPrice
}

export type ServiceType =
  | 'breakdown'
  | 'regular_service'
  | 'oil_service'
  | 'battery_change'
  | 'spares_change'
  | 'major_overhaul'
  | 'preventive_check'
  | 'amc_visit'
  | 'load_test'
  | 'other';

export interface AmcContract {
  id: string;
  gensetId: string;
  vendorId: string;
  contractStart: string;
  contractEnd: string;
  visitsPerYear: number;          // fixed count, e.g. 4 = quarterly
  scopeOfWork?: string;
  contractValue?: number;
  status: 'active' | 'expired' | 'renewal_due';
  createdAt?: string;
  updatedAt?: string;
}

export interface AmcVisitSchedule {
  id: string;
  amcContractId: string;
  dueDate: string;                // generated by dividing the contract period into visitsPerYear equal intervals
  status: 'pending' | 'completed' | 'overdue';
  linkedServiceRecordId?: string;
}

export interface ServiceRecord {
  id: string;
  gensetId: string; // Target Genset
  serviceDate?: string; // YYYY-MM-DD
  date?: string; // YYYY-MM-DD (alias)
  serviceType: ServiceType;
  meterReading?: number | string; // Hour meter reading at time of service
  complaintOrReason?: string; // for breakdowns
  workDone?: string;
  workDescription?: string; // Detailed nature of issue, service action taken
  technicianVendor?: string; // Service Engineer / Authorised Service Dealer
  vendorId?: string; // FK to Vendor master, if selected
  batteryId?: string; // set automatically when serviceType === 'battery_change'
  amcVisitScheduleId?: string; // FK to AmcVisitSchedule when linked to an AMC visit
  downtimeStart?: string; // ISO datetime or time, for breakdowns
  downtimeEnd?: string; // ISO datetime or time, for breakdowns
  attachmentUrls?: string[]; // job card / invoice photo uploads
  spares: SparePartUsed[]; // List of spares & parts replaced
  sparesCost?: number; // Sum of all spares used
  laborCost: number; // Technician labor / service charges
  otherCost?: number; // Oil, transport, misc charges
  totalCost: number; // Total service expense (sparesCost + laborCost + otherCost)
  invoiceJobCardNo?: string; // Vendor invoice number or service job card ref
  nextServiceDueMeter?: string | number; // Next recommended service meter reading
  nextServiceDueHours?: number; // Next recommended service meter reading hours
  nextServiceDueDate?: string; // Next due date for time-based maintenance
  status?: 'completed' | 'scheduled' | 'pending';
  enteredBy?: string;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ZonePriceConfig {
  id: string; // Unique key, e.g. "Salem-26-04" for Salem DO April 2026
  zoneName: string; // e.g. "Salem", "Namakkal", "Pathanam", "Kottayam", "Idukki", "Alapuzha"
  monthKey: string; // YYYY-MM
  price1st: number; // Price on 1st of month
  priceLast: number; // Price on last of month
  averagePrice: number; // Average price used for calculations
}

export interface LogEntry {
  id: string;
  date?: string; // e.g. "2026-04-12"
  startTime: string; // e.g. "10:00"
  endTime: string; // e.g. "10:18"
  durationMinutes: number; // calculated minutes
}

export interface FuelPurchase {
  id: string;
  date: string; // e.g., "2026-06-24"
  time?: string; // e.g., "09:00"
  quantity: number; // liters added (B)
  rate: number; // rate per liter
  tank: string; // "Main" or "External"
  supplier?: string; // vendor
  invoiceNo?: string; // invoice number
  loggedBy?: string; // operator or admin name
}

export interface SiteLog {
  id: string; // unique site log id for a month
  gensetId: string;
  monthKey: string; // YYYY-MM
  startMeter: string; // e.g. "933.7" or "197.09"
  endMeter: string; // e.g. "934.6" or "205.59"
  entries: LogEntry[];
  billNo?: string; // Optional user override/custom entry for billing
  billDate?: string; // Optional user override/custom entry for billing
  isSubmitted?: boolean; // Submit flag for audit submission lockdown
  isNilSubmission?: boolean; // Nil submission flag when no running hours exist
  isPaid?: boolean; // Optional payment status
  paymentDate?: string; // Optional date payment was received
  paymentRef?: string; // Optional transaction ID or check number
  paymentAmount?: number; // Optional gross amount received
  paymentBankId?: string; // Opt linked bank account received into
  paidToBankAccountId?: string; // Alias for paymentBankId
  bankAccountId?: string; // Alias for paymentBankId
  paymentRefNo?: string; // Alias for paymentRef
  tdsDeducted?: boolean;
  tdsSection?: string; // e.g. '194C', '194I', '194J'
  tdsAmount?: number;
  netAmountReceived?: number;

  rentalBillNo?: string; // Optional user override for rental bill
  rentalBillDate?: string; // Optional date for rental bill
  rentAmount?: number; // Override rent amount
  otDgBeyondOffice?: number; // OT amount
  otDgSundaysHolidays?: number; // OT amount
  otOperatorBeyondOffice?: number; // OT amount
  otOperatorSundaysHolidays?: number; // OT amount
  rentalIsPaid?: boolean; // Optional payment status for rental
  rentalPaymentDate?: string; // Optional payment date for rental
  rentalPaymentRef?: string; // Optional payment ref/transaction ID for rental
  rentalPaymentRefNo?: string; // Alias for rentalPaymentRef
  rentalPaymentAmount?: number; // Optional paid amount for rental
  rentalPaymentBankId?: string; // Optional target bank ID for rental
  rentalPaidToBankAccountId?: string; // Alias for rentalPaymentBankId
  rentalBankAccountId?: string; // Alias for rentalPaymentBankId
  rentalTdsDeducted?: boolean;
  rentalTdsSection?: string;
  rentalTdsAmount?: number;
  rentalNetAmountReceived?: number;
  
  // Fuel Stock / Consumption metrics
  fuelOpeningStock?: number; // Opening Stock (A)
  fuelClosingStock?: number; // Closing Stock (D)
  fuelClosingStockValue?: number; // Closing stock value in Rs
  fuelPurchases?: FuelPurchase[]; // Fuel added / purchased (B) list
}

export interface Employee {
  id: string;
  firstName: string;
  lastName: string;
  contactNumber: string;
  email: string;
  permanentAddress: string;
  communicationAddress: string;
  aadharNumber: string;
  panNumber: string;
  aadharAttachment?: string; // base64 DataURL or text description
  aadharFileName?: string;
  panAttachment?: string; // base64 DataURL or text description
  panFileName?: string;
  emergencyContactNumber: string;
  designationId: string; // references Designation
  departmentId: string; // references Department
  joiningDate?: string; // e.g. "2026-01-10"
  status: 'active' | 'inactive';
  role?: 'admin' | 'operator';
  assignedSiteId?: string; // FK to Site assigned to this operator
  username?: string;
  password?: string;
  portalAccess?: boolean;
  bankName?: string;
  bankAccountNumber?: string;
  bankIfscCode?: string;
  bankBranch?: string;
}

export interface Department {
  id: string;
  name: string;
  description?: string;
}

export interface Designation {
  id: string;
  name: string;
  description?: string;
}

export interface ContractDocument {
  id: string;
  name: string;
  type: 'agreement' | 'workorder' | 'contract_doc' | 'other';
  fileData?: string; // base64 payload
  fileSize?: string;
  uploadedAt: string;
}

export interface HistoricalRate {
  id: string;
  fromDate: string;
  toDate: string;
  rent: number;
}

export interface Contract {
  id: string;
  siteId?: string; // Links to existing Genset
  siteName: string; // fallback or place name
  doName: string; // e.g. Salem DO, Kottayam DO
  gensetCapacity: string; // e.g. 30 KVA
  fuelType: 'with_fuel' | 'without_fuel';
  startDate: string;
  endDate: string;
  monthlyRent: number;
  contractType?: 'monthly_rental' | 'yearly_rental' | 'daily_rental';
  otApplicable?: 'yes' | 'no';
  overtimeCharges?: number;
  dieselLitersPerHour?: number;
  operatorOtAllowance?: number;
  status: 'active' | 'renewal_required' | 'completed' | 'expired';
  documents?: ContractDocument[];
  historicalRates?: HistoricalRate[];
  notes?: string;
  hsnCode?: string;
  createdAt?: string;
}

export interface ContractSecurityDeposit {
  id: string;
  contractId: string;
  amountPaid: number;
  datePaid: string;
  mode: 'dd' | 'cheque' | 'online' | 'other';
  refNo?: string;
  status: 'held' | 'refund_initiated' | 'refunded' | 'forfeited';
  refundInitiatedDate?: string;
  refundReceivedDate?: string;
  refundAmount?: number;
  notes?: string;
}

export interface CreditDebitNote {
  id: string;
  type: 'credit' | 'debit';
  linkedInvoiceId: string;
  clientId: string;
  amount: number;
  reason: string;
  date: string;
  gstAdjustment?: number;
}

export interface CompanyExpense {
  id: string;
  category: 'salary' | 'office_rent' | 'utilities' | 'transport' | 'admin' | 'other';
  description: string;
  amount: number;
  date: string;
  expenseDate: string;
  paidFromBankId?: string;
  paidFromBankAccountId?: string;
}

export interface AppDatabase {
  company: CompanyConfig;
  companies?: CompanyConfig[]; // Dynamic array supporting multiple companies
  bankAccounts?: BankDetails[]; // Dynamic array supporting multiple bank accounts
  clients: Client[];
  clientDivisions?: ClientDivision[];
  zones?: Zone[];
  sites?: Site[];
  gensets: Genset[];
  zonePrices: ZonePriceConfig[];
  siteLogs: SiteLog[];
  employees?: Employee[]; // List of employees
  departments?: Department[]; // Configurable departments
  designations?: Designation[]; // Configurable designations
  contracts?: Contract[]; // Track lease/rental contract agreements
  groups?: Group[]; // Simple internal reporting split group tag
  serviceRecords?: ServiceRecord[]; // History of DG maintenance, breakdowns, oil, battery & spares changes
  batteries?: Battery[];
  vendors?: Vendor[];
  spareParts?: SparePart[];
  gensetMovements?: GensetMovementEvent[];
  siteAssetMovements?: SiteAssetMovementEvent[];
  accessories?: AccessoryStock[];
  gensetSpareParts?: GensetSparePart[];
  siteProjects?: SiteProject[];
  siteExpenses?: SiteExpense[];
  amcContracts?: AmcContract[];
  amcVisitSchedules?: AmcVisitSchedule[];
  contractSecurityDeposits?: ContractSecurityDeposit[];
  creditDebitNotes?: CreditDebitNote[];
  companyExpenses?: CompanyExpense[];
}
