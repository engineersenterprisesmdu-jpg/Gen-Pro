/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import { AppDatabase, Genset, SiteLog, ZonePriceConfig, Client, BankDetails } from '../types';
import { getZonePriceForGenset, calculateGst, getContractRentForMonth } from '../utils/pricing';
import { resolveBankAccount, resolveBankAccountId } from '../utils/bankResolution';
import { 
  formatCurrency, 
  formatMinutesToTime, 
  formatMinutesToDecimal,
  convertNumberToWords,
  parseMeterToMinutes
} from '../utils/time';
import { 
  Calculator, 
  Fuel, 
  Receipt,
  Printer, 
  Save, 
  Calendar,
  Sparkles,
  RefreshCw,
  Plus,
  Compass,
  FileCheck2,
  ChevronDown,
  Info,
  Layers,
  Building2,
  CreditCard,
  CheckCircle2,
  Clock,
  Search,
  X,
  FileText,
  DollarSign,
  Landmark,
  ShieldCheck,
  Tag,
  ArrowRight
} from 'lucide-react';

interface BillingSheetProps {
  db: AppDatabase;
  onUpdateDb: (updater: (prev: AppDatabase) => AppDatabase) => void;
  selectedMonth: string;
  setSelectedMonth: (month: string) => void;
  onSelectInvoice: (gensetId: string, invoiceType?: 'diesel' | 'rental') => void;
  forcedBillingMode?: 'diesel' | 'rental';
  initialSubTab?: 'invoices' | 'bills_submission' | 'payment_tracking';
}

export default function BillingSheet({ 
  db, 
  onUpdateDb, 
  selectedMonth, 
  setSelectedMonth, 
  onSelectInvoice, 
  forcedBillingMode,
  initialSubTab
}: BillingSheetProps) {
  // Navigation & Sub-tab State
  const [activeSubTab, setActiveSubTab] = useState<'invoices' | 'bills_submission' | 'payment_tracking'>(initialSubTab || 'invoices');
  
  // Helper for safe site name resolution
  const getGensetSiteName = useCallback((g: Genset | null | undefined): string => {
    if (!g) return 'Site Location';
    const site = (db.sites || []).find(s => s.id === g.siteId);
    return site?.name || (g as any).siteName || g.name || 'Site Location';
  }, [db.sites]);
  
  // Dual Mode Switcher: Fuel Run Billing vs Monthly Rental Billing
  const [billingModeState, setBillingModeState] = useState<'diesel' | 'rental'>('diesel');
  const billingMode = forcedBillingMode || billingModeState;
  const setBillingMode = setBillingModeState;

  // Filter States
  const [billingGroupId, setBillingGroupId] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'paid' | 'pending'>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [selectedBankFilter, setSelectedBankFilter] = useState<string>('all');

  // Bulk Generator Sequence States
  const [generalBillDate, setGeneralBillDate] = useState('2026-05-01');
  const [generalBillPrefix, setGeneralBillPrefix] = useState('Eng/26-27/');
  const [startBillNo, setStartBillNo] = useState('0027');

  const [rentalBillDate, setRentalBillDate] = useState('2026-05-01');
  const [rentalBillPrefix, setRentalBillPrefix] = useState('Eng/Rent/26-27/');
  const [rentalStartBillNo, setRentalStartBillNo] = useState('0001');

  // Zone Fuel Rate editing state
  const [editingZoneId, setEditingZoneId] = useState<string | null>(null);
  const [zPrice1st, setZPrice1st] = useState('');
  const [zPriceLast, setZPriceLast] = useState('');
  const [zPriceAvg, setZPriceAvg] = useState('');

  // Record Receipt Modal State
  const [recordingTarget, setRecordingTarget] = useState<{ genset: Genset; log: SiteLog; client: Client } | null>(null);
  const [voucherDate, setVoucherDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [paymentAmount, setPaymentAmount] = useState<number>(0);
  const [paymentRef, setPaymentRef] = useState<string>('');
  const [paymentBankId, setPaymentBankId] = useState<string>('');
  const [tdsDeducted, setTdsDeducted] = useState<boolean>(false);
  const [tdsSection, setTdsSection] = useState<string>('194C_1'); // '194C_1', '194C_2', '194I', '194J', 'custom'
  const [tdsAmount, setTdsAmount] = useState<number>(0);

  // Voucher Printing Modal State
  const [voucherPrintData, setVoucherPrintData] = useState<{
    genset: Genset;
    client: Client;
    log: SiteLog;
    mode: 'diesel' | 'rental';
    billNo: string;
    billDate: string;
    grossAmount: number;
    paymentDate: string;
    paymentRef: string;
    bankAccount: BankDetails;
    tdsDeducted: boolean;
    tdsSection: string;
    tdsAmount: number;
    netAmountReceived: number;
  } | null>(null);

  // Master Bank Accounts List
  const bankAccountsList = useMemo(() => {
    return db.bankAccounts && db.bankAccounts.length > 0
      ? db.bankAccounts
      : [{ ...db.company.bankDetails, id: 'bank-canara' }];
  }, [db.bankAccounts, db.company]);

  // Year Range options
  const yearOptions = useMemo(() => {
    let minYear = new Date().getFullYear();
    (db.siteLogs || []).forEach(log => {
      if (log.monthKey) {
        const yr = parseInt(log.monthKey.split('-')[0]);
        if (!isNaN(yr) && yr < minYear) minYear = yr;
      }
    });
    if (minYear > 2025) minYear = 2025;
    const maxYear = new Date().getFullYear() + 1;
    const years = [];
    for (let y = minYear; y <= maxYear; y++) {
      years.push(String(y));
    }
    return years;
  }, [db.siteLogs]);

  // Month selection options
  const monthsSelectOptions = useMemo(() => {
    const months = new Set<string>();
    (db.siteLogs || []).forEach(log => {
      if (log.monthKey) months.add(log.monthKey);
    });
    (db.zonePrices || []).forEach(zp => {
      if (zp.monthKey) months.add(zp.monthKey);
    });
    const today = new Date();
    for (let i = -12; i <= 6; i++) {
      const d = new Date(today.getFullYear(), today.getMonth() + i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      months.add(key);
    }
    return Array.from(months).sort().reverse();
  }, [db.siteLogs, db.zonePrices]);

  // Load fuel prices for selected month
  const currentMonthPrices = useMemo(() => {
    let prices = (db.zonePrices || []).filter(zp => zp.monthKey === selectedMonth);
    if (prices.length === 0) {
      const isDemoMonth = selectedMonth === '2026-04';
      const initialSeedZones = [
        { name: 'Salem Area', p1: isDemoMonth ? 93.44 : 0, pL: isDemoMonth ? 93.26 : 0, pA: isDemoMonth ? 93.35 : 0 },
        { name: 'Namakkal Area', p1: isDemoMonth ? 93.06 : 0, pL: isDemoMonth ? 93.06 : 0, pA: isDemoMonth ? 93.06 : 0 },
        { name: 'Pathanam Area', p1: isDemoMonth ? 95.29 : 0, pL: isDemoMonth ? 95.71 : 0, pA: isDemoMonth ? 95.50 : 0 },
        { name: 'Kottayam Area', p1: isDemoMonth ? 95.44 : 0, pL: isDemoMonth ? 95.14 : 0, pA: isDemoMonth ? 95.29 : 0 },
        { name: 'Idukki Area', p1: isDemoMonth ? 94.87 : 0, pL: isDemoMonth ? 95.61 : 0, pA: isDemoMonth ? 95.24 : 0 },
        { name: 'Alapuzha Area', p1: isDemoMonth ? 94.96 : 0, pL: isDemoMonth ? 94.96 : 0, pA: isDemoMonth ? 94.96 : 0 },
      ];

      const newConfigs = initialSeedZones.map((z, idx) => ({
        id: `zp-${selectedMonth}-${idx}`,
        zoneName: z.name,
        monthKey: selectedMonth,
        price1st: z.p1,
        priceLast: z.pL,
        averagePrice: z.pA
      }));

      setTimeout(() => {
        onUpdateDb(prev => {
          const exist = (prev.zonePrices || []).some(zp => zp.monthKey === selectedMonth);
          if (exist) return prev;
          return { ...prev, zonePrices: [...(prev.zonePrices || []), ...newConfigs] };
        });
      }, 50);

      return newConfigs;
    }
    return prices;
  }, [db.zonePrices, selectedMonth]);

  // Handle Editing monthly subzone fuel prices
  const startEditPrice = (zp: ZonePriceConfig) => {
    setEditingZoneId(zp.id);
    setZPrice1st(zp.price1st.toString());
    setZPriceLast(zp.priceLast.toString());
    setZPriceAvg(zp.averagePrice.toString());
  };

  const handleSavePrice = (id: string) => {
    const p1 = parseFloat(zPrice1st) || 0;
    const pL = parseFloat(zPriceLast) || 0;
    let pA = parseFloat(zPriceAvg) || 0;
    if (!zPriceAvg || pA === 0) {
      pA = parseFloat(((p1 + pL) / 2).toFixed(2));
    }

    onUpdateDb(prev => ({
      ...prev,
      zonePrices: (prev.zonePrices || []).map(zp => 
        zp.id === id ? { ...zp, price1st: p1, priceLast: pL, averagePrice: pA } : zp
      )
    }));

    setEditingZoneId(null);
  };

  // Bulk set Invoice Numbers chronology sequentially
  const handleBulkGenerateBillDetails = () => {
    const isRental = billingMode === 'rental';
    const prefix = isRental ? rentalBillPrefix : generalBillPrefix;
    const date = isRental ? rentalBillDate : generalBillDate;
    const startStr = isRental ? rentalStartBillNo : startBillNo;

    const baseNo = parseInt(startStr, 10);
    if (isNaN(baseNo)) {
      alert(`Please enter a valid starting numeric bill suffix (e.g. ${isRental ? '0001' : '0027'})`);
      return;
    }

    onUpdateDb(prev => {
      let runIndex = 0;
      const updatedLogs = [...(prev.siteLogs || [])];

      (prev.gensets || []).forEach(g => {
        const contract = (prev.contracts || []).find(c => c.siteId === g.id && c.status === 'active') || null;
        const isWithoutFuelSetting = g.fuelType === 'without_fuel' || (contract && contract.fuelType === 'without_fuel');
        
        if (!isRental && isWithoutFuelSetting) return;

        const logIndex = updatedLogs.findIndex(l => (g.siteId && l.siteId === g.siteId && l.monthKey === selectedMonth) || (l.gensetId === g.id && l.monthKey === selectedMonth));
        const existingLogObj = logIndex >= 0 ? updatedLogs[logIndex] : null;

        if (existingLogObj && existingLogObj.isNilSubmission) return;

        const billStr = `${prefix}${(baseNo + runIndex).toString().padStart(4, '0')}`;
        
        const existingLog = existingLogObj || {
          id: `log-${g.id}-${selectedMonth}`,
          gensetId: g.id,
          monthKey: selectedMonth,
          startMeter: '0.0',
          endMeter: '0.0',
          entries: []
        };

        const updatedLog = isRental ? {
          ...existingLog,
          rentalBillNo: billStr,
          rentalBillDate: date
        } : {
          ...existingLog,
          billNo: billStr,
          billDate: date
        };

        if (logIndex >= 0) {
          updatedLogs[logIndex] = updatedLog;
        } else {
          updatedLogs.push(updatedLog as SiteLog);
        }

        runIndex++;
      });

      return { ...prev, siteLogs: updatedLogs };
    });
  };

  // Safe helper to get subzone price for a site location
  const getSubzonePriceForSite = (genset: Genset, clientZone: string) => {
    const client = (db.clients || []).find(c => c.id === genset.clientId);
    return getZonePriceForGenset(db, genset, client, selectedMonth);
  };

  // Helper to calculate Diesel Bill for a site log
  const getCalculatedDieselBill = (g: Genset, log: SiteLog | null, client: Client) => {
    const minutes = log ? (log.entries || []).reduce((sum, e) => sum + e.durationMinutes, 0) : 0;
    const hrsDec = minutes / 60;
    const priceConfig = getSubzonePriceForSite(g, client.zone || '');
    const fuelPrice = priceConfig.averagePrice;
    
    const costPerHour = parseFloat(((g.dieselQuantityPerHour || 0) * fuelPrice).toFixed(2));
    const subtotalCost = Math.round(costPerHour * hrsDec);
    
    const gstRes = calculateGst(subtotalCost, g.gstType, db.company?.gstRate);

    return {
      minutes,
      hrsDec,
      fuelPrice,
      isUnconfiguredPrice: priceConfig.isUnconfigured,
      costPerHour,
      subtotalCost,
      cgst: gstRes.cgst,
      sgst: gstRes.sgst,
      igst: gstRes.igst,
      taxesTotal: gstRes.taxesTotal,
      grandTotal: gstRes.grandTotal
    };
  };

  // Helper to calculate Rental Bill for a site log
  const getCalculatedRentalBill = (g: Genset, log: SiteLog | null, client: Client) => {
    const isNil = log ? !!log.isNilSubmission : false;
    const contract = (db.contracts || []).find(c => c.siteId === g.id && c.status === 'active') || null;
    const rentFromContract = getContractRentForMonth(contract, selectedMonth);
    const basicRent = log && typeof log.rentAmount === 'number' 
      ? log.rentAmount 
      : rentFromContract;

    const otDgOff = log ? (log.otDgBeyondOffice || 0) : 0;
    const otDgSun = log ? (log.otDgSundaysHolidays || 0) : 0;
    const otOpOff = log ? (log.otOperatorBeyondOffice || 0) : 0;
    const otOpSun = log ? (log.otOperatorSundaysHolidays || 0) : 0;

    const subtotalCost = isNil ? 0 : (basicRent + otDgOff + otDgSun + otOpOff + otOpSun);

    const gstRes = isNil ? { cgst: 0, sgst: 0, igst: 0, taxesTotal: 0, grandTotal: 0 } : calculateGst(subtotalCost, g.gstType, db.company?.gstRate);

    return {
      basicRent,
      otTotal: otDgOff + otDgSun + otOpOff + otOpSun,
      subtotalCost,
      cgst: gstRes.cgst,
      sgst: gstRes.sgst,
      igst: gstRes.igst,
      taxesTotal: gstRes.taxesTotal,
      grandTotal: gstRes.grandTotal
    };
  };

  // Combined ledger list of items for selected month & mode
  const ledgerItems = useMemo(() => {
    const isRental = billingMode === 'rental';
    
    return (db.gensets || [])
      .filter(g => {
        const matchesGroup = billingGroupId === 'all' || 
                             (billingGroupId === 'ungrouped' && !g.groupId) || 
                             g.groupId === billingGroupId;
        if (!matchesGroup) return false;

        const contract = (db.contracts || []).find(c => c.siteId === g.id && c.status === 'active') || null;
        const isWithoutFuelSetting = g.fuelType === 'without_fuel' || (contract && contract.fuelType === 'without_fuel');
        if (!isRental && isWithoutFuelSetting) return false;

        return true;
      })
      .map(g => {
        const client: Client = (db.clients || []).find(c => c.id === g.clientId) || { 
          id: 'unregistered', 
          name: 'M/s Direct Client', 
          zone: 'Zone Office', 
          address: '', 
          gstin: '' 
        };

        const log = (db.siteLogs || []).find(l => (g.siteId && l.siteId === g.siteId && l.monthKey === selectedMonth) || (l.gensetId === g.id && l.monthKey === selectedMonth)) || null;

        const calc = isRental 
          ? getCalculatedRentalBill(g, log, client) 
          : getCalculatedDieselBill(g, log, client);

        const billNo = isRental ? (log?.rentalBillNo || '') : (log?.billNo || '');
        const billDate = isRental ? (log?.rentalBillDate || '') : (log?.billDate || '');
        const isPaid = isRental ? !!log?.rentalIsPaid : !!log?.isPaid;
        const paymentDate = isRental ? (log?.rentalPaymentDate || '') : (log?.paymentDate || '');
        const paymentRef = isRental ? (log?.rentalPaymentRef || '') : (log?.paymentRef || '');
        const paymentAmountVal = isRental ? (log?.rentalPaymentAmount || calc.grandTotal) : (log?.paymentAmount || calc.grandTotal);
        const paymentBankId = isRental ? log?.rentalPaymentBankId : log?.paymentBankId;
        
        const tdsDeductedVal = isRental ? !!log?.rentalTdsDeducted : !!log?.tdsDeducted;
        const tdsSectionVal = isRental ? (log?.rentalTdsSection || '194C_1') : (log?.tdsSection || '194C_1');
        const tdsAmountVal = isRental ? (log?.rentalTdsAmount || 0) : (log?.tdsAmount || 0);
        const netAmountReceivedVal = isRental 
          ? (log?.rentalNetAmountReceived || (paymentAmountVal - tdsAmountVal)) 
          : (log?.netAmountReceived || (paymentAmountVal - tdsAmountVal));

        const resolvedBank = resolveBankAccount(db, g.siteId || g.id, paymentBankId);

        return {
          genset: g,
          client,
          log,
          calc,
          billNo,
          billDate,
          isPaid,
          paymentDate,
          paymentRef,
          paymentAmount: paymentAmountVal,
          paymentBankId,
          resolvedBank,
          tdsDeducted: tdsDeductedVal,
          tdsSection: tdsSectionVal,
          tdsAmount: tdsAmountVal,
          netAmountReceived: netAmountReceivedVal
        };
      });
  }, [db.gensets, db.siteLogs, db.clients, db.contracts, selectedMonth, billingMode, billingGroupId]);

  // Filtered Ledger Items
  const filteredLedgerItems = useMemo(() => {
    return ledgerItems.filter(item => {
      const query = searchTerm.toLowerCase();
      const siteNameStr = getGensetSiteName(item.genset);
      const matchesSearch = siteNameStr.toLowerCase().includes(query) ||
                            (item.client?.name || '').toLowerCase().includes(query) ||
                            (item.billNo || '').toLowerCase().includes(query) ||
                            (item.paymentRef || '').toLowerCase().includes(query);

      if (statusFilter === 'paid') return matchesSearch && item.isPaid;
      if (statusFilter === 'pending') return matchesSearch && !item.isPaid;
      return matchesSearch;
    });
  }, [ledgerItems, searchTerm, statusFilter, getGensetSiteName]);

  // Summary Metrics for Active Month
  const ledgerTotals = useMemo(() => {
    let totalBilled = 0;
    let totalReceived = 0;
    let totalPending = 0;
    let totalTds = 0;
    let paidCount = 0;
    let pendingCount = 0;

    ledgerItems.forEach(item => {
      totalBilled += item.calc.grandTotal;
      if (item.isPaid) {
        paidCount++;
        totalReceived += (item.netAmountReceived || item.paymentAmount);
        totalTds += item.tdsAmount;
      } else {
        pendingCount++;
        totalPending += item.calc.grandTotal;
      }
    });

    return {
      totalBilled,
      totalReceived,
      totalPending,
      totalTds,
      paidCount,
      pendingCount,
      totalCount: ledgerItems.length
    };
  }, [ledgerItems]);

  // Bank Credits Reconciliation Items (Across both Fuel & Rental for selected month)
  const bankReconciliationData = useMemo(() => {
    const list: Array<{
      id: string;
      mode: 'diesel' | 'rental';
      genset: Genset;
      client: Client;
      log: SiteLog;
      billNo: string;
      billDate: string;
      paymentDate: string;
      paymentRef: string;
      grossAmount: number;
      bankAccount: BankDetails;
      tdsDeducted: boolean;
      tdsSection: string;
      tdsAmount: number;
      netAmountReceived: number;
    }> = [];

    (db.gensets || []).forEach(g => {
      const client: Client = (db.clients || []).find(c => c.id === g.clientId) || { 
        id: 'unregistered', 
        name: 'M/s Direct Client', 
        zone: 'Zone Office', 
        address: '', 
        gstin: '' 
      };

      const log = (db.siteLogs || []).find(l => l.gensetId === g.id && l.monthKey === selectedMonth);
      if (!log) return;

      // Check Fuel Payment
      if (log.isPaid) {
        const calc = getCalculatedDieselBill(g, log, client);
        const gross = log.paymentAmount || calc.grandTotal;
        const bank = resolveBankAccount(db, g.siteId || g.id, log.paymentBankId);
        const tdsAmt = log.tdsAmount || 0;
        const netAmt = log.netAmountReceived || (gross - tdsAmt);

        list.push({
          id: `${g.id}-${selectedMonth}-diesel`,
          mode: 'diesel',
          genset: g,
          client,
          log,
          billNo: log.billNo || 'Unbilled',
          billDate: log.billDate || selectedMonth,
          paymentDate: log.paymentDate || selectedMonth,
          paymentRef: log.paymentRef || 'N/A',
          grossAmount: gross,
          bankAccount: bank || bankAccountsList[0],
          tdsDeducted: !!log.tdsDeducted,
          tdsSection: log.tdsSection || '',
          tdsAmount: tdsAmt,
          netAmountReceived: netAmt
        });
      }

      // Check Rental Payment
      if (log.rentalIsPaid) {
        const calc = getCalculatedRentalBill(g, log, client);
        const gross = log.rentalPaymentAmount || calc.grandTotal;
        const bank = resolveBankAccount(db, g.siteId || g.id, log.rentalPaymentBankId);
        const tdsAmt = log.rentalTdsAmount || 0;
        const netAmt = log.rentalNetAmountReceived || (gross - tdsAmt);

        list.push({
          id: `${g.id}-${selectedMonth}-rental`,
          mode: 'rental',
          genset: g,
          client,
          log,
          billNo: log.rentalBillNo || 'Unbilled',
          billDate: log.rentalBillDate || selectedMonth,
          paymentDate: log.rentalPaymentDate || selectedMonth,
          paymentRef: log.rentalPaymentRef || 'N/A',
          grossAmount: gross,
          bankAccount: bank || bankAccountsList[0],
          tdsDeducted: !!log.rentalTdsDeducted,
          tdsSection: log.rentalTdsSection || '',
          tdsAmount: tdsAmt,
          netAmountReceived: netAmt
        });
      }
    });

    return list;
  }, [db, selectedMonth, bankAccountsList]);

  // Filtered Bank Reconciliation Items
  const filteredBankReconData = useMemo(() => {
    return bankReconciliationData.filter(item => {
      const matchesBank = selectedBankFilter === 'all' || item.bankAccount.id === selectedBankFilter || (selectedBankFilter === 'bank-canara' && !item.bankAccount.id);
      const query = searchTerm.toLowerCase();
      const siteNameStr = getGensetSiteName(item.genset);
      const matchesSearch = siteNameStr.toLowerCase().includes(query) ||
                            (item.client?.name || '').toLowerCase().includes(query) ||
                            (item.billNo || '').toLowerCase().includes(query) ||
                            (item.paymentRef || '').toLowerCase().includes(query);
      return matchesBank && matchesSearch;
    });
  }, [bankReconciliationData, selectedBankFilter, searchTerm, getGensetSiteName]);

  // Open Record Receipt Modal
  const handleOpenRecordReceipt = (genset: Genset, log: SiteLog | null, client: Client) => {
    const isRental = billingMode === 'rental';
    const activeLog = log || {
      id: `log-${genset.id}-${selectedMonth}`,
      gensetId: genset.id,
      monthKey: selectedMonth,
      startMeter: '0.0',
      endMeter: '0.0',
      entries: []
    } as SiteLog;

    const calc = isRental 
      ? getCalculatedRentalBill(genset, activeLog, client) 
      : getCalculatedDieselBill(genset, activeLog, client);

    const existingAmount = isRental ? activeLog.rentalPaymentAmount : activeLog.paymentAmount;
    const existingDate = isRental ? activeLog.rentalPaymentDate : activeLog.paymentDate;
    const existingRef = isRental ? activeLog.rentalPaymentRef : activeLog.paymentRef;
    const existingBankId = isRental ? activeLog.rentalPaymentBankId : activeLog.paymentBankId;
    const existingTdsDeducted = isRental ? !!activeLog.rentalTdsDeducted : !!activeLog.tdsDeducted;
    const existingTdsSection = isRental ? (activeLog.rentalTdsSection || '194C_1') : (activeLog.tdsSection || '194C_1');
    const existingTdsAmt = isRental ? (activeLog.rentalTdsAmount || 0) : (activeLog.tdsAmount || 0);

    const resolvedBankId = resolveBankAccountId(db, genset.siteId || genset.id, existingBankId);

    setRecordingTarget({ genset, log: activeLog, client });
    setVoucherDate(existingDate || new Date().toISOString().split('T')[0]);
    setPaymentAmount(existingAmount && existingAmount > 0 ? existingAmount : calc.grandTotal);
    setPaymentRef(existingRef || '');
    setPaymentBankId(resolvedBankId || bankAccountsList[0]?.id || 'bank-canara');
    setTdsDeducted(existingTdsDeducted);
    setTdsSection(existingTdsSection);
    setTdsAmount(existingTdsAmt);
  };

  // Auto calculate recommended TDS amount when TDS section or payment amount changes
  const computedTdsRate = useMemo(() => {
    switch (tdsSection) {
      case '194C_1': return 0.01; // 1%
      case '194C_2': return 0.02; // 2%
      case '194I': return 0.10;   // 10%
      case '194J': return 0.10;   // 10%
      default: return 0;
    }
  }, [tdsSection]);

  const handleTdsSectionChange = (sec: string) => {
    setTdsSection(sec);
    let rate = 0;
    if (sec === '194C_1') rate = 0.01;
    else if (sec === '194C_2') rate = 0.02;
    else if (sec === '194I') rate = 0.10;
    else if (sec === '194J') rate = 0.10;

    if (rate > 0 && paymentAmount > 0) {
      setTdsAmount(Math.round(paymentAmount * rate));
    }
  };

  const calculatedNetAmount = useMemo(() => {
    if (!tdsDeducted) return paymentAmount;
    return Math.max(0, paymentAmount - (tdsAmount || 0));
  }, [paymentAmount, tdsDeducted, tdsAmount]);

  // Save Payment Receipt
  const handleSaveReceipt = () => {
    if (!recordingTarget) return;
    const isRental = billingMode === 'rental';
    const { genset, log } = recordingTarget;

    onUpdateDb(prev => {
      const updatedLogs = [...(prev.siteLogs || [])];
      const logIdx = updatedLogs.findIndex(l => l.gensetId === genset.id && l.monthKey === selectedMonth);

      const existingLog = logIdx >= 0 ? updatedLogs[logIdx] : {
        id: `log-${genset.id}-${selectedMonth}`,
        gensetId: genset.id,
        monthKey: selectedMonth,
        startMeter: '0.0',
        endMeter: '0.0',
        entries: []
      } as SiteLog;

      const finalNet = calculatedNetAmount;

      const updatedLog: SiteLog = isRental ? {
        ...existingLog,
        rentalIsPaid: true,
        rentalPaymentDate: voucherDate,
        rentalPaymentRef: paymentRef,
        rentalPaymentAmount: paymentAmount,
        rentalPaymentBankId: paymentBankId,
        rentalTdsDeducted: tdsDeducted,
        rentalTdsSection: tdsSection,
        rentalTdsAmount: tdsDeducted ? tdsAmount : 0,
        rentalNetAmountReceived: finalNet
      } : {
        ...existingLog,
        isPaid: true,
        paymentDate: voucherDate,
        paymentRef: paymentRef,
        paymentAmount: paymentAmount,
        paymentBankId: paymentBankId,
        tdsDeducted: tdsDeducted,
        tdsSection: tdsSection,
        tdsAmount: tdsDeducted ? tdsAmount : 0,
        netAmountReceived: finalNet
      };

      if (logIdx >= 0) updatedLogs[logIdx] = updatedLog;
      else updatedLogs.push(updatedLog);

      return { ...prev, siteLogs: updatedLogs };
    });

    setRecordingTarget(null);
  };

  // Revert Payment to Pending
  const handleClearReceipt = () => {
    if (!recordingTarget) return;
    const isRental = billingMode === 'rental';
    const { genset } = recordingTarget;

    if (!window.confirm('Are you sure you want to clear this payment receipt and mark the bill as PENDING?')) return;

    onUpdateDb(prev => {
      const updatedLogs = [...(prev.siteLogs || [])];
      const logIdx = updatedLogs.findIndex(l => l.gensetId === genset.id && l.monthKey === selectedMonth);
      if (logIdx >= 0) {
        const existingLog = updatedLogs[logIdx];
        const updatedLog: SiteLog = isRental ? {
          ...existingLog,
          rentalIsPaid: false,
          rentalPaymentDate: undefined,
          rentalPaymentRef: undefined,
          rentalPaymentAmount: undefined,
          rentalPaymentBankId: undefined,
          rentalTdsDeducted: false,
          rentalTdsSection: undefined,
          rentalTdsAmount: 0,
          rentalNetAmountReceived: undefined
        } : {
          ...existingLog,
          isPaid: false,
          paymentDate: undefined,
          paymentRef: undefined,
          paymentAmount: undefined,
          paymentBankId: undefined,
          tdsDeducted: false,
          tdsSection: undefined,
          tdsAmount: 0,
          netAmountReceived: undefined
        };
        updatedLogs[logIdx] = updatedLog;
      }
      return { ...prev, siteLogs: updatedLogs };
    });

    setRecordingTarget(null);
  };

  // Trigger Printable Receipt Voucher
  const handleOpenVoucherPrint = (item: typeof bankReconciliationData[0]) => {
    setVoucherPrintData(item);
  };

  return (
    <div className="space-y-5" id="unified-billing-container">
      
      {/* Top Header & Workspace Context */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
              <Calculator className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">Unified Billing & Receivables Management</h1>
              <p className="text-slate-500 text-xs mt-0.5">
                Integrated workflow for Fuel Run Bills, Rental Invoices, Payment Receipts, and Bank Reconciliation.
              </p>
            </div>
          </div>
        </div>

        {/* Dual Mode Switcher (Fuel vs Rental) */}
        <div className="flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200">
          <button
            type="button"
            onClick={() => setBillingMode('diesel')}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-md font-extrabold text-xs transition cursor-pointer ${
              billingMode === 'diesel'
                ? 'bg-amber-500 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Fuel className="h-3.5 w-3.5" />
            <span>Fuel Run Billing</span>
          </button>

          <button
            type="button"
            onClick={() => setBillingMode('rental')}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-md font-extrabold text-xs transition cursor-pointer ${
              billingMode === 'rental'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Building2 className="h-3.5 w-3.5" />
            <span>Monthly Rental Billing</span>
          </button>
        </div>
      </div>

      {/* Primary Sub-Tab Navigator & Global Filters Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-3 shadow-xs flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        
        {/* Sub-Tab Buttons */}
        <div className="flex items-center gap-2 border-b xl:border-b-0 border-slate-200 pb-2 xl:pb-0 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveSubTab('invoices')}
            className={`flex items-center gap-2 px-3 py-2 rounded-lg font-bold text-xs transition cursor-pointer whitespace-nowrap ${
              activeSubTab === 'invoices'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
            }`}
          >
            <FileText className="h-4 w-4 text-blue-400" />
            <span>Invoices</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('bills_submission')}
            className={`flex items-center gap-2 px-3 py-2 rounded-lg font-bold text-xs transition cursor-pointer whitespace-nowrap ${
              activeSubTab === 'bills_submission'
                ? 'bg-blue-600 text-white'
                : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
            }`}
          >
            <FileCheck2 className="h-4 w-4 text-amber-300" />
            <span>Bills Submission</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('payment_tracking')}
            className={`flex items-center gap-2 px-3 py-2 rounded-lg font-bold text-xs transition cursor-pointer whitespace-nowrap ${
              activeSubTab === 'payment_tracking'
                ? 'bg-emerald-700 text-white'
                : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Landmark className="h-4 w-4 text-emerald-300" />
            <span>Payment Tracking</span>
            <span className="bg-emerald-100 text-emerald-800 text-[10px] font-black px-1.5 py-0.5 rounded-full">
              {bankReconciliationData.length}
            </span>
          </button>
        </div>

        {/* Filters Panel */}
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          
          {/* Period Month Dropdowns */}
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 px-2.5 py-1.5 rounded-lg">
            <Calendar className="h-3.5 w-3.5 text-slate-500" />
            <span className="text-slate-500 font-bold uppercase text-[9.5px]">Period:</span>
            {(() => {
              const [yr, mo] = selectedMonth.split('-');
              const months = [
                { value: '01', name: 'Jan' }, { value: '02', name: 'Feb' }, { value: '03', name: 'Mar' },
                { value: '04', name: 'Apr' }, { value: '05', name: 'May' }, { value: '06', name: 'Jun' },
                { value: '07', name: 'Jul' }, { value: '08', name: 'Aug' }, { value: '09', name: 'Sep' },
                { value: '10', name: 'Oct' }, { value: '11', name: 'Nov' }, { value: '12', name: 'Dec' },
              ];
              return (
                <div className="flex gap-1 items-center font-bold text-slate-800">
                  <select
                    value={yr}
                    onChange={(e) => setSelectedMonth(`${e.target.value}-${mo}`)}
                    className="bg-transparent focus:outline-none cursor-pointer"
                  >
                    {yearOptions.map(y => <option key={y} value={y}>{y}</option>)}
                  </select>
                  <span>/</span>
                  <select
                    value={mo}
                    onChange={(e) => setSelectedMonth(`${yr}-${e.target.value}`)}
                    className="bg-transparent focus:outline-none cursor-pointer"
                  >
                    {months.map(m => <option key={m.value} value={m.value}>{m.name}</option>)}
                  </select>
                </div>
              );
            })()}
          </div>

          {/* Group Filter */}
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 px-2.5 py-1.5 rounded-lg">
            <Layers className="h-3.5 w-3.5 text-indigo-500" />
            <select
              value={billingGroupId}
              onChange={(e) => setBillingGroupId(e.target.value)}
              className="bg-transparent font-bold text-slate-800 focus:outline-none cursor-pointer"
            >
              <option value="all">All Groups</option>
              <option value="ungrouped">Ungrouped</option>
              {(db.groups || []).map(g => (
                <option key={g.id} value={g.id}>{g.name}</option>
              ))}
            </select>
          </div>

          {/* Search Input */}
          <div className="relative flex-1 min-w-[180px]">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-2.5" />
            <input
              type="text"
              placeholder="Search site, client, bill #..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-8 pr-2.5 py-1.5 text-xs font-medium focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          {/* Payment Status Toggle Filter (Only on Invoices or Payment Tracking) */}
          {(activeSubTab === 'invoices' || activeSubTab === 'payment_tracking') && (
            <div className="flex bg-slate-100 p-0.5 rounded-lg border border-slate-200 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className={`px-2 py-1 rounded ${statusFilter === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'}`}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('pending')}
                className={`px-2 py-1 rounded ${statusFilter === 'pending' ? 'bg-amber-500 text-white shadow-xs' : 'text-slate-500'}`}
              >
                Pending
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('paid')}
                className={`px-2 py-1 rounded ${statusFilter === 'paid' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-500'}`}
              >
                Paid
              </button>
            </div>
          )}

          {/* Bank Account Filter (Only on Payment Tracking sub-tab) */}
          {activeSubTab === 'payment_tracking' && (
            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 px-2.5 py-1.5 rounded-lg">
              <Landmark className="h-3.5 w-3.5 text-emerald-600" />
              <select
                value={selectedBankFilter}
                onChange={(e) => setSelectedBankFilter(e.target.value)}
                className="bg-transparent font-bold text-slate-800 focus:outline-none cursor-pointer"
              >
                <option value="all">All Bank Accounts</option>
                {bankAccountsList.map((b, idx) => (
                  <option key={b.id || idx} value={b.id || 'bank-canara'}>
                    {b.bankName} - {b.accountNumber}
                  </option>
                ))}
              </select>
            </div>
          )}

        </div>
      </div>

      {/* SUMMARY KPI METRICS STRIP */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs flex justify-between items-center">
          <div>
            <span className="text-[10px] font-bold uppercase text-slate-400 block">Total Billed ({billingMode.toUpperCase()})</span>
            <span className="text-lg font-black text-slate-900 mt-0.5 block">{formatCurrency(ledgerTotals.totalBilled)}</span>
            <span className="text-[10px] text-slate-500 font-medium">{ledgerTotals.totalCount} Sites Billed</span>
          </div>
          <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
            <FileText className="h-5 w-5" />
          </div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs flex justify-between items-center">
          <div>
            <span className="text-[10px] font-bold uppercase text-slate-400 block">Net Collected</span>
            <span className="text-lg font-black text-emerald-700 mt-0.5 block">{formatCurrency(ledgerTotals.totalReceived)}</span>
            <span className="text-[10px] text-emerald-600 font-bold">{ledgerTotals.paidCount} Bills Paid</span>
          </div>
          <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
            <CheckCircle2 className="h-5 w-5" />
          </div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs flex justify-between items-center">
          <div>
            <span className="text-[10px] font-bold uppercase text-slate-400 block">Pending Receivables</span>
            <span className="text-lg font-black text-amber-700 mt-0.5 block">{formatCurrency(ledgerTotals.totalPending)}</span>
            <span className="text-[10px] text-amber-600 font-bold">{ledgerTotals.pendingCount} Bills Uncollected</span>
          </div>
          <div className="p-2 bg-amber-50 text-amber-600 rounded-lg">
            <Clock className="h-5 w-5" />
          </div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs flex justify-between items-center">
          <div>
            <span className="text-[10px] font-bold uppercase text-slate-400 block">Total TDS Deducted</span>
            <span className="text-lg font-black text-indigo-700 mt-0.5 block">{formatCurrency(ledgerTotals.totalTds)}</span>
            <span className="text-[10px] text-indigo-600 font-bold">Tax Deductions Withheld</span>
          </div>
          <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg">
            <Tag className="h-5 w-5" />
          </div>
        </div>
      </div>

      {/* SUB-TAB 1: INVOICES & RECEIPTS LEDGER GRID */}
      {activeSubTab === 'invoices' && (
        <div className="space-y-4">
          
          {/* Subzone Fuel Prices Bar (Only in Fuel Mode) */}
          {billingMode === 'diesel' && (
            <div className="bg-amber-50/70 border border-amber-200 p-3.5 rounded-xl">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-1.5">
                  <Fuel className="h-4 w-4 text-amber-600" />
                  <span className="font-extrabold text-xs text-amber-950 uppercase tracking-wide">
                    Subzone Fuel Rates — {selectedMonth}
                  </span>
                </div>
                <span className="text-[10px] text-amber-800 font-medium italic">
                  Note: Diesel cost is calculated based on subzone average prices.
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-xs">
                {currentMonthPrices.map(zp => {
                  const isEditing = editingZoneId === zp.id;
                  return (
                    <div key={zp.id} className="bg-white p-2 rounded-lg border border-amber-200 shadow-2xs">
                      <span className="font-bold text-[10.5px] text-slate-800 block truncate">{zp.zoneName}</span>
                      {isEditing ? (
                        <div className="mt-1 space-y-1">
                          <input
                            type="number"
                            step="0.01"
                            value={zPriceAvg}
                            onChange={(e) => setZPriceAvg(e.target.value)}
                            className="w-full border border-amber-400 px-1 py-0.5 text-xs font-bold rounded"
                            placeholder="Avg Price"
                          />
                          <button
                            type="button"
                            onClick={() => handleSavePrice(zp.id)}
                            className="w-full bg-amber-600 text-white font-bold text-[10px] py-0.5 rounded cursor-pointer"
                          >
                            Save
                          </button>
                        </div>
                      ) : (
                        <div className="flex justify-between items-baseline mt-1">
                          <span className="font-black text-amber-900 text-xs">₹{zp.averagePrice.toFixed(2)}</span>
                          <button
                            type="button"
                            onClick={() => startEditPrice(zp)}
                            className="text-[9.5px] font-bold text-amber-700 hover:underline cursor-pointer"
                          >
                            Edit
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Bulk Bill Generator Sequence Bar */}
          <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-blue-600 shrink-0" />
              <div>
                <span className="font-extrabold text-slate-900 block">Bulk Sequence Bill Generator</span>
                <span className="text-[10.5px] text-slate-500">Auto-assign sequential Bill Numbers and dates for active month</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 px-2 py-1 rounded">
                <span className="text-[10px] text-slate-500 font-bold">Prefix:</span>
                <input
                  type="text"
                  value={billingMode === 'rental' ? rentalBillPrefix : generalBillPrefix}
                  onChange={(e) => billingMode === 'rental' ? setRentalBillPrefix(e.target.value) : setGeneralBillPrefix(e.target.value)}
                  className="w-24 font-mono font-bold text-slate-800 bg-transparent focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 px-2 py-1 rounded">
                <span className="text-[10px] text-slate-500 font-bold">Start #:</span>
                <input
                  type="text"
                  value={billingMode === 'rental' ? rentalStartBillNo : startBillNo}
                  onChange={(e) => billingMode === 'rental' ? setRentalStartBillNo(e.target.value) : setStartBillNo(e.target.value)}
                  className="w-16 font-mono font-bold text-slate-800 bg-transparent focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 px-2 py-1 rounded">
                <span className="text-[10px] text-slate-500 font-bold">Date:</span>
                <input
                  type="date"
                  value={billingMode === 'rental' ? rentalBillDate : generalBillDate}
                  onChange={(e) => billingMode === 'rental' ? setRentalBillDate(e.target.value) : setGeneralBillDate(e.target.value)}
                  className="font-bold text-slate-800 bg-transparent focus:outline-none"
                />
              </div>

              <button
                type="button"
                onClick={handleBulkGenerateBillDetails}
                className="bg-blue-600 hover:bg-blue-700 text-white font-extrabold px-3 py-1.5 rounded-lg transition cursor-pointer flex items-center gap-1"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Apply Sequence</span>
              </button>
            </div>
          </div>

          {/* Unified Ledger Table */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px]">
                    <th className="py-3 px-3.5 w-10 text-center">#</th>
                    <th className="py-3 px-3.5">Genset / Client Site</th>
                    <th className="py-3 px-3.5">Month</th>
                    <th className="py-3 px-3.5">Bill No & Date</th>
                    <th className="py-3 px-3.5 text-center">Days Pending</th>
                    <th className="py-3 px-3.5 text-right">Bill Amount</th>
                    <th className="py-3 px-3.5 text-center">Invoice</th>
                    <th className="py-3 px-3.5 text-center">Payment Status & Receipt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredLedgerItems.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-400 italic">
                        No billing records found matching current selection and filters.
                      </td>
                    </tr>
                  ) : (
                    filteredLedgerItems.map((item, idx) => {
                      const { genset, client, log, calc, billNo, billDate, isPaid, paymentDate, paymentRef, resolvedBank, tdsDeducted, tdsAmount, netAmountReceived } = item;

                      return (
                        <tr key={genset.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-3.5 font-mono text-slate-400 text-center">{idx + 1}</td>
                          
                          {/* Genset / Client */}
                          <td className="py-3 px-3.5">
                            <span className="font-bold text-slate-900 block text-xs">{getGensetSiteName(genset)}</span>
                            <span className="text-[11px] text-slate-500 block truncate max-w-[200px]">{client.name}</span>
                            <span className="text-[9.5px] font-mono text-slate-400 uppercase">{client.zone || 'Zone Office'} • {genset.assetCapacity || '30 kVA'}</span>
                          </td>

                          {/* Month */}
                          <td className="py-3 px-3.5 font-bold text-slate-700">
                            {selectedMonth}
                          </td>

                          {/* Bill No & Date */}
                          <td className="py-3 px-3.5">
                            <span className="font-mono font-bold text-slate-900 block">{billNo || '—'}</span>
                            <span className="text-[10px] text-slate-500 block">{billDate || 'Not Dated'}</span>
                          </td>

                          {/* Days Pending */}
                          <td className="py-3 px-3.5 text-center">
                            {(() => {
                              const bDateStr = billDate || '';
                              const bDate = bDateStr ? new Date(bDateStr) : new Date(selectedMonth + '-01');
                              const diffDays = isPaid ? 0 : Math.max(0, Math.floor((new Date().getTime() - bDate.getTime()) / (1000 * 3600 * 24)));
                              
                              if (isPaid) {
                                return (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                                    Paid
                                  </span>
                                );
                              }
                              if (diffDays <= 30) {
                                return (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                                    {diffDays}d (0-30d)
                                  </span>
                                );
                              }
                              if (diffDays <= 60) {
                                return (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
                                    {diffDays}d (31-60d)
                                  </span>
                                );
                              }
                              if (diffDays <= 90) {
                                return (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-orange-100 text-orange-800 border border-orange-300">
                                    {diffDays}d (61-90d)
                                  </span>
                                );
                              }
                              return (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-300">
                                  {diffDays}d (&gt;90d)
                                </span>
                              );
                            })()}
                          </td>

                          {/* Calculated Bill Amount */}
                          <td className="py-3 px-3.5 text-right">
                            <span className="font-black text-slate-900 block text-sm">{formatCurrency(calc.grandTotal)}</span>
                            <span className="text-[9.5px] text-slate-400 block font-mono">
                              Sub: {formatCurrency(calc.subtotalCost)} + Tax: {formatCurrency(calc.taxesTotal)}
                            </span>
                          </td>

                          {/* Invoice View/Print */}
                          <td className="py-3 px-3.5 text-center">
                            <button
                              type="button"
                              onClick={() => onSelectInvoice(genset.id, billingMode)}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-lg text-xs transition cursor-pointer"
                            >
                              <Printer className="h-3.5 w-3.5 text-blue-600" />
                              <span>View/Print</span>
                            </button>
                          </td>

                          {/* Payment Status & Record Receipt Button */}
                          <td className="py-3 px-3.5 text-center">
                            <div className="flex flex-col items-center gap-1">
                              {isPaid ? (
                                <div className="space-y-1">
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800 border border-emerald-200">
                                    <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                                    <span>PAID</span>
                                  </span>
                                  <div className="text-[10px] text-slate-500 font-mono leading-tight">
                                    <span>Recd: {formatCurrency(netAmountReceived || item.paymentAmount)}</span>
                                    {tdsDeducted && <span className="text-indigo-600 block">TDS: {formatCurrency(tdsAmount)}</span>}
                                    <span className="text-slate-400 block truncate max-w-[140px]">Ref: {paymentRef || 'N/A'}</span>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => handleOpenRecordReceipt(genset, log, client)}
                                    className="text-[10px] text-blue-600 hover:underline font-bold cursor-pointer"
                                  >
                                    Edit Receipt
                                  </button>
                                </div>
                              ) : (
                                <div className="space-y-1">
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                    <Clock className="h-3 w-3 text-amber-600" />
                                    <span>PENDING</span>
                                  </span>
                                  {(() => {
                                    const bDate = billDate ? new Date(billDate) : new Date(selectedMonth + '-01');
                                    const diffDays = Math.max(0, Math.floor((new Date().getTime() - bDate.getTime()) / (1000 * 3600 * 24)));
                                    return (
                                      <span className="block text-[10px] font-bold text-rose-600 font-mono">
                                        ⏳ {diffDays} Days Pending
                                      </span>
                                    );
                                  })()}
                                  <button
                                    type="button"
                                    onClick={() => handleOpenRecordReceipt(genset, log, client)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold rounded-lg text-xs shadow-xs transition cursor-pointer mt-1"
                                  >
                                    <Receipt className="h-3.5 w-3.5" />
                                    <span>Record Receipt</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

        </div>
      )}

      {/* SUB-TAB 2: BILLS SUBMISSION */}
      {activeSubTab === 'bills_submission' && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden p-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <h3 className="font-extrabold text-sm text-slate-900">Bills Submission Register ({selectedMonth})</h3>
                <p className="text-[10.5px] text-slate-500">Track invoice submission to clients and dispatch acknowledgement details</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-blue-800 bg-blue-50 px-2.5 py-1 rounded-lg border border-blue-200">
                  Total: {filteredLedgerItems.length} Bills
                </span>
                <span className="text-xs font-bold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                  Submitted: {filteredLedgerItems.filter(i => i.log?.isSubmitted).length}
                </span>
                <span className="text-xs font-bold text-amber-800 bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-200">
                  Pending: {filteredLedgerItems.filter(i => !i.log?.isSubmitted).length}
                </span>
              </div>
            </div>

            <div className="overflow-x-auto mt-3">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px]">
                    <th className="py-3 px-3.5 w-10 text-center">#</th>
                    <th className="py-3 px-3.5">Genset / Client Site</th>
                    <th className="py-3 px-3.5">Bill No & Date</th>
                    <th className="py-3 px-3.5 text-right">Bill Amount</th>
                    <th className="py-3 px-3.5 text-center">Submission Status</th>
                    <th className="py-3 px-3.5 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredLedgerItems.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-400 italic">
                        No bills found for the selected period.
                      </td>
                    </tr>
                  ) : (
                    filteredLedgerItems.map((item, idx) => {
                      const { genset, client, log, calc, billNo, billDate } = item;
                      const isSubmitted = !!log?.isSubmitted;

                      return (
                        <tr key={genset.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-3.5 font-mono text-slate-400 text-center">{idx + 1}</td>
                          <td className="py-3 px-3.5">
                            <span className="font-bold text-slate-900 block text-xs">{getGensetSiteName(genset)}</span>
                            <span className="text-[11px] text-slate-500 block truncate max-w-[200px]">{client.name}</span>
                          </td>
                          <td className="py-3 px-3.5">
                            <span className="font-mono font-bold text-slate-900 block">{billNo || 'Unbilled'}</span>
                            <span className="text-[10px] text-slate-500 block">{billDate || 'Not Dated'}</span>
                          </td>
                          <td className="py-3 px-3.5 text-right font-black text-slate-900">
                            {formatCurrency(calc.grandTotal)}
                          </td>
                          <td className="py-3 px-3.5 text-center">
                            {isSubmitted ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800 border border-emerald-200">
                                <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                                <span>SUBMITTED</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                                <Clock className="h-3 w-3 text-amber-600" />
                                <span>PENDING SUBMISSION</span>
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3.5 text-center">
                            <button
                              type="button"
                              onClick={() => {
                                onUpdateDb(prev => {
                                  const updatedLogs = [...(prev.siteLogs || [])];
                                  const logIdx = updatedLogs.findIndex(l => l.gensetId === genset.id && l.monthKey === selectedMonth);
                                  const existingLog = logIdx >= 0 ? updatedLogs[logIdx] : {
                                    id: `log-${genset.id}-${selectedMonth}`,
                                    gensetId: genset.id,
                                    monthKey: selectedMonth,
                                    startMeter: '0.0',
                                    endMeter: '0.0',
                                    entries: []
                                  } as SiteLog;

                                  const updated = { ...existingLog, isSubmitted: !isSubmitted };
                                  if (logIdx >= 0) updatedLogs[logIdx] = updated;
                                  else updatedLogs.push(updated);

                                  return { ...prev, siteLogs: updatedLogs };
                                });
                              }}
                              className={`px-3 py-1 rounded-lg font-bold text-xs transition cursor-pointer ${
                                isSubmitted 
                                  ? 'bg-slate-100 text-slate-700 hover:bg-slate-200' 
                                  : 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-xs'
                              }`}
                            >
                              {isSubmitted ? 'Mark as Pending' : 'Mark as Submitted'}
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 3: PAYMENT TRACKING & BANK RECONCILIATION */}
      {activeSubTab === 'payment_tracking' && (
        <div className="space-y-4">
          
          {/* Bank Accounts Overview Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {bankAccountsList.map((bank, idx) => {
              const bankId = bank.id || 'bank-canara';
              const bankItems = bankReconciliationData.filter(i => (i.bankAccount.id || 'bank-canara') === bankId);
              const bankTotalNet = bankItems.reduce((sum, i) => sum + i.netAmountReceived, 0);

              return (
                <div key={bankId} className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col justify-between space-y-3">
                  <div className="flex items-start justify-between border-b border-slate-100 pb-2.5">
                    <div className="flex items-center gap-2">
                      <div className="p-2 bg-emerald-50 text-emerald-700 rounded-lg">
                        <Landmark className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="font-extrabold text-sm text-slate-900">{bank.bankName}</h3>
                        <p className="text-[10px] font-mono text-slate-500">A/C: {bank.accountNumber}</p>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <span className="text-[10px] text-slate-400 font-bold uppercase">Total Collections Received</span>
                    <p className="text-xl font-black text-emerald-700">{formatCurrency(bankTotalNet)}</p>
                    <p className="text-[10.5px] text-slate-500">{bankItems.length} Payment Transactions</p>
                  </div>

                  <div className="pt-2 text-[10px] font-mono text-slate-400 border-t border-slate-50 flex justify-between">
                    <span>IFSC: {bank.ifscCode}</span>
                    <span>{bank.branch}</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Bank Reconciliation Table */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="font-extrabold text-sm text-slate-900">Bank Receipts Ledger ({selectedMonth})</h3>
                <p className="text-[10.5px] text-slate-500">Verified bank credit entries and TDS deductions across accounts</p>
              </div>
              <span className="text-xs font-bold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                Total Net Credits: {formatCurrency(filteredBankReconData.reduce((sum, i) => sum + i.netAmountReceived, 0))}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100/60 border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px]">
                    <th className="py-3 px-3.5">Payment Date</th>
                    <th className="py-3 px-3.5">Genset Site & Client</th>
                    <th className="py-3 px-3.5">Bill Type</th>
                    <th className="py-3 px-3.5">Bill No</th>
                    <th className="py-3 px-3.5">Txn / UTR Ref</th>
                    <th className="py-3 px-3.5">Credited Bank Account</th>
                    <th className="py-3 px-3.5 text-right">Gross Paid</th>
                    <th className="py-3 px-3.5 text-right">TDS Withheld</th>
                    <th className="py-3 px-3.5 text-right">Net Received</th>
                    <th className="py-3 px-3.5 text-center">Voucher</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredBankReconData.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-8 text-center text-slate-400 italic">
                        No bank payment receipts recorded for the selected period and filter.
                      </td>
                    </tr>
                  ) : (
                    filteredBankReconData.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-3.5 font-bold text-slate-800">{item.paymentDate}</td>
                        
                        <td className="py-3 px-3.5">
                          <span className="font-bold text-slate-900 block">{getGensetSiteName(item.genset)}</span>
                          <span className="text-[10.5px] text-slate-500 block truncate max-w-[180px]">{item.client.name}</span>
                        </td>

                        <td className="py-3 px-3.5">
                          <span className={`inline-block px-2 py-0.5 rounded text-[9.5px] font-black uppercase ${
                            item.mode === 'diesel' ? 'bg-amber-100 text-amber-800' : 'bg-blue-100 text-blue-800'
                          }`}>
                            {item.mode === 'diesel' ? 'Fuel Bill' : 'Rental Bill'}
                          </span>
                        </td>

                        <td className="py-3 px-3.5 font-mono font-bold text-slate-800">{item.billNo}</td>
                        <td className="py-3 px-3.5 font-mono text-slate-700">{item.paymentRef}</td>

                        <td className="py-3 px-3.5">
                          <span className="font-bold text-slate-800 block">{item.bankAccount.bankName}</span>
                          <span className="text-[9.5px] font-mono text-slate-400">A/C: {item.bankAccount.accountNumber}</span>
                        </td>

                        <td className="py-3 px-3.5 text-right font-medium text-slate-700">{formatCurrency(item.grossAmount)}</td>
                        
                        <td className="py-3 px-3.5 text-right font-medium text-indigo-700">
                          {item.tdsDeducted ? (
                            <div>
                              <span>{formatCurrency(item.tdsAmount)}</span>
                              <span className="text-[9px] block text-indigo-500 font-mono">Sec {item.tdsSection}</span>
                            </div>
                          ) : '₹0.00'}
                        </td>

                        <td className="py-3 px-3.5 text-right font-black text-emerald-800 text-sm">
                          {formatCurrency(item.netAmountReceived)}
                        </td>

                        <td className="py-3 px-3.5 text-center">
                          <button
                            type="button"
                            onClick={() => handleOpenVoucherPrint(item)}
                            className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-bold text-xs transition cursor-pointer inline-flex items-center gap-1"
                          >
                            <Printer className="h-3.5 w-3.5 text-emerald-700" />
                            <span>Voucher</span>
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

        </div>
      )}

      {/* RECORD PAYMENT RECEIPT DETAIL MODAL */}
      {recordingTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-xl w-full border border-slate-200 shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 my-8">
            
            {/* Modal Header */}
            <div className="p-4 bg-slate-900 text-white flex justify-between items-center">
              <div className="flex items-center gap-2">
                <Receipt className="h-5 w-5 text-emerald-400" />
                <div>
                  <h3 className="font-extrabold text-base leading-tight">Record Payment Receipt</h3>
                  <p className="text-slate-400 text-[11px]">Official money receipt entry & bank resolution</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRecordingTarget(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg transition cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Context Header Card */}
            <div className="bg-slate-50 p-4 border-b border-slate-200 flex justify-between items-center text-xs">
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Site & Client</span>
                <span className="font-black text-slate-900 text-sm">{getGensetSiteName(recordingTarget.genset)}</span>
                <span className="text-slate-500 block">{recordingTarget.client.name}</span>
              </div>
              <div className="text-right">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Gross Bill Amount</span>
                <span className="font-black text-blue-700 text-base">{formatCurrency(paymentAmount)}</span>
                <span className="text-[10px] text-slate-500 font-mono block">Mode: {billingMode.toUpperCase()}</span>
              </div>
            </div>

            {/* Modal Form */}
            <div className="p-5 space-y-4 text-xs">
              
              {/* Date & Payment Ref */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Receipt / Voucher Date</label>
                  <input
                    type="date"
                    value={voucherDate}
                    onChange={(e) => setVoucherDate(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Transaction Ref / Cheque / UTR #</label>
                  <input
                    type="text"
                    placeholder="e.g. UTR129384750 / Cheque 401"
                    value={paymentRef}
                    onChange={(e) => setPaymentRef(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              {/* Bank Account Selection (Pre-filled via Resolution Chain) */}
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="block text-[11px] font-bold text-slate-700">Bank Account Credited</label>
                  <span className="text-[9.5px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                    Pre-filled via Site/Client Resolution
                  </span>
                </div>
                <select
                  value={paymentBankId}
                  onChange={(e) => setPaymentBankId(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
                >
                  {bankAccountsList.map((b, idx) => (
                    <option key={b.id || idx} value={b.id || 'bank-canara'}>
                      {b.bankName} - A/C: {b.accountNumber} ({b.branch})
                    </option>
                  ))}
                </select>
              </div>

              {/* Amount Paid & TDS Deduction Settings */}
              <div className="border-t border-slate-200 pt-3 space-y-3">
                <div className="flex justify-between items-center">
                  <label className="block text-[11px] font-extrabold text-slate-900">Gross Bill Amount Received</label>
                  <input
                    type="number"
                    value={paymentAmount}
                    onChange={(e) => setPaymentAmount(parseFloat(e.target.value) || 0)}
                    className="w-36 bg-slate-50 border border-slate-300 rounded-lg p-1.5 text-right font-black text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                {/* TDS Toggle */}
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={tdsDeducted}
                        onChange={(e) => setTdsDeducted(e.target.checked)}
                        className="h-4 w-4 text-emerald-600 rounded border-slate-300 cursor-pointer"
                      />
                      <span>TDS Withheld / Deducted by Client?</span>
                    </label>
                    <span className="text-[10px] text-slate-400">Income Tax Section 194C / 194I</span>
                  </div>

                  {tdsDeducted && (
                    <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200 animate-in fade-in duration-150">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-600 mb-1">TDS Section</label>
                        <select
                          value={tdsSection}
                          onChange={(e) => handleTdsSectionChange(e.target.value)}
                          className="w-full bg-white border border-slate-300 rounded-lg p-1.5 font-bold text-slate-800 cursor-pointer"
                        >
                          <option value="194C_1">Section 194C (1% - Individual/HUF)</option>
                          <option value="194C_2">Section 194C (2% - Company/Firm)</option>
                          <option value="194I">Section 194I (10% - Plant/Rent)</option>
                          <option value="194J">Section 194J (10% - Professional)</option>
                          <option value="custom">Custom Amount</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold text-slate-600 mb-1">TDS Amount (₹)</label>
                        <input
                          type="number"
                          value={tdsAmount}
                          onChange={(e) => setTdsAmount(parseFloat(e.target.value) || 0)}
                          className="w-full bg-white border border-slate-300 rounded-lg p-1.5 font-bold text-indigo-700 focus:outline-none"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Computed Net Amount Received Box */}
                <div className="bg-emerald-50 p-3 rounded-xl border border-emerald-200 flex justify-between items-center">
                  <div>
                    <span className="text-[10px] font-black uppercase text-emerald-800 block">Computed Net Credit to Bank</span>
                    <span className="text-[10.5px] text-slate-600">Gross ({formatCurrency(paymentAmount)}) - TDS ({formatCurrency(tdsDeducted ? tdsAmount : 0)})</span>
                  </div>
                  <span className="text-xl font-black text-emerald-800">{formatCurrency(calculatedNetAmount)}</span>
                </div>

              </div>

            </div>

            {/* Modal Actions */}
            <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-wrap justify-between items-center gap-2">
              <div>
                {recordingTarget.log.isPaid || recordingTarget.log.rentalIsPaid ? (
                  <button
                    type="button"
                    onClick={handleClearReceipt}
                    className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 font-extrabold rounded-lg text-xs transition cursor-pointer"
                  >
                    Revert to Pending
                  </button>
                ) : null}
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setRecordingTarget(null)}
                  className="px-4 py-2 border border-slate-300 text-slate-700 font-bold rounded-lg hover:bg-slate-100 text-xs transition cursor-pointer"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={handleSaveReceipt}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold rounded-lg text-xs shadow-xs transition cursor-pointer flex items-center gap-1.5"
                >
                  <Save className="h-4 w-4" />
                  <span>Save Receipt Entry</span>
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* PRINTABLE MONEY RECEIPT VOUCHER MODAL */}
      {voucherPrintData && (
        <div className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-xl max-w-2xl w-full border border-slate-300 shadow-2xl my-8 overflow-hidden">
            
            {/* Modal Controls Bar */}
            <div className="p-3 bg-slate-900 text-white flex justify-between items-center print:hidden">
              <span className="font-bold text-xs">Money Receipt Voucher Preview</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold rounded text-xs transition cursor-pointer flex items-center gap-1"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Print Voucher</span>
                </button>
                <button
                  type="button"
                  onClick={() => setVoucherPrintData(null)}
                  className="p-1 text-slate-400 hover:text-white rounded cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Printable Voucher Paper */}
            <div className="p-8 text-slate-900 space-y-6 print:p-0" id="money-receipt-voucher-printable">
              
              {/* Header */}
              <div className="border-b-2 border-slate-900 pb-4 flex justify-between items-start">
                <div>
                  <h2 className="text-xl font-black uppercase tracking-wider text-slate-900">{db.company.name}</h2>
                  <p className="text-xs text-slate-600 mt-1 max-w-sm">{db.company.address}</p>
                  <p className="text-xs text-slate-600 font-mono mt-0.5">GSTIN: {db.company.gstin} | PAN: {db.company.pan}</p>
                </div>
                <div className="text-right border-l-2 border-slate-200 pl-4">
                  <span className="text-xs font-black uppercase tracking-wider text-slate-500 block">OFFICIAL MONEY RECEIPT</span>
                  <span className="text-sm font-mono font-black text-slate-900 block mt-1">REC/{selectedMonth}/{voucherPrintData.billNo.split('/').pop() || '001'}</span>
                  <span className="text-xs text-slate-600 block mt-0.5">Date: {voucherPrintData.paymentDate}</span>
                </div>
              </div>

              {/* Client & Bill Reference */}
              <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-lg border border-slate-200 text-xs">
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">Received From:</span>
                  <p className="font-extrabold text-slate-900 text-sm mt-0.5">{voucherPrintData.client.name}</p>
                  <p className="text-slate-600 mt-0.5">{voucherPrintData.client.address || 'Client Address'}</p>
                  {voucherPrintData.client.gstin && <p className="font-mono text-slate-500 mt-0.5">GSTIN: {voucherPrintData.client.gstin}</p>}
                </div>

                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">Site Location & Bill Ref:</span>
                  <p className="font-extrabold text-slate-900 text-sm mt-0.5">{getGensetSiteName(voucherPrintData.genset)}</p>
                  <p className="text-slate-600 font-mono mt-0.5">Bill No: {voucherPrintData.billNo} ({voucherPrintData.mode.toUpperCase()})</p>
                  <p className="text-slate-600 font-mono mt-0.5">Bill Date: {voucherPrintData.billDate}</p>
                </div>
              </div>

              {/* Transaction & Bank Details Table */}
              <div className="border border-slate-200 rounded-lg overflow-hidden text-xs">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 font-bold uppercase text-[10px]">
                      <th className="p-2.5">Description</th>
                      <th className="p-2.5">Credited Bank Account</th>
                      <th className="p-2.5">Txn / UTR Ref</th>
                      <th className="p-2.5 text-right">Amount (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    <tr>
                      <td className="p-2.5 font-bold">Gross Bill Amount Received</td>
                      <td className="p-2.5">{voucherPrintData.bankAccount.bankName} (A/C: {voucherPrintData.bankAccount.accountNumber})</td>
                      <td className="p-2.5 font-mono">{voucherPrintData.paymentRef}</td>
                      <td className="p-2.5 text-right font-bold">{formatCurrency(voucherPrintData.grossAmount)}</td>
                    </tr>
                    {voucherPrintData.tdsDeducted && (
                      <tr className="text-indigo-900 bg-indigo-50/50">
                        <td className="p-2.5 font-medium">Less: TDS Deduction (Section {voucherPrintData.tdsSection})</td>
                        <td className="p-2.5 italic">Income Tax Withheld</td>
                        <td className="p-2.5 font-mono">—</td>
                        <td className="p-2.5 text-right font-bold">- {formatCurrency(voucherPrintData.tdsAmount)}</td>
                      </tr>
                    )}
                    <tr className="bg-slate-50 font-black text-sm text-slate-900 border-t-2 border-slate-300">
                      <td colSpan={3} className="p-3 text-right uppercase">Net Amount Received:</td>
                      <td className="p-3 text-right text-emerald-800">{formatCurrency(voucherPrintData.netAmountReceived)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Amount in Words */}
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs">
                <span className="font-bold text-slate-500 uppercase text-[10px] block">Amount Received in Words:</span>
                <span className="font-extrabold text-slate-900 italic capitalize mt-0.5 block">
                  Rupees {convertNumberToWords(voucherPrintData.netAmountReceived)} Only
                </span>
              </div>

              {/* Footer Signatures */}
              <div className="pt-8 flex justify-between items-end text-xs">
                <div>
                  <p className="text-[10px] text-slate-400 uppercase font-mono">Computer Generated Voucher</p>
                  <p className="text-[10px] text-slate-400">Printed on: {new Date().toLocaleDateString()}</p>
                </div>
                <div className="text-center">
                  <div className="h-12 border-b border-slate-400 w-48 mb-1"></div>
                  <span className="font-bold text-slate-800 block">Authorized Signatory</span>
                  <span className="text-[10px] text-slate-500 block">{db.company.name}</span>
                </div>
              </div>

            </div>

          </div>
        </div>
      )}

    </div>
  );
}
