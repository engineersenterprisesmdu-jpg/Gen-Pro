/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect } from 'react';
import { AppDatabase, Genset, LogEntry, SiteLog } from '../types';
import { getZonePriceForGenset, calculateDieselBilledAmount } from '../utils/pricing';
import { 
  formatMinutesToTime, 
  formatMinutesToDecimal, 
  parseMeterToMinutes,
  formatCurrency 
} from '../utils/time';
import { 
  Printer, 
  FileText, 
  ArrowLeft, 
  Sparkles, 
  CheckCircle, 
  AlertCircle,
  Clock,
  Layers,
  Fuel,
  Info,
  Lock,
  Wrench,
  ShieldCheck,
  TrendingUp,
  DollarSign,
  Landmark,
  Building2,
  Calculator,
  PieChart
} from 'lucide-react';
import FleetConsolidation from './service-history/reports/FleetConsolidation';
import ConsolidatedReport from './service-history/reports/ConsolidatedReport';
import GensetHistoryReport from './service-history/reports/GensetHistoryReport';
import DgSpecHistoryReport from './service-history/reports/DgSpecHistoryReport';

export type ReportType = 
  | 'site' 
  | 'consolidated' 
  | 'site_investment' 
  | 'amc_compliance' 
  | 'service_fleet' 
  | 'aging' 
  | 'tds'
  | 'profitability' 
  | 'company_pnl' 
  | 'bank_wise' 
  | 'consolidated_banks' 
  | 'gst' 
  | 'audit';

interface ReportsProps {
  db: AppDatabase;
  selectedMonth: string;
  setSelectedMonth?: (month: string) => void;
  userRole?: 'admin' | 'operator';
  operatorGensetId?: string;
  initialTab?: string;
  onNavigate?: (tab: string) => void;
}

const parseInitialTab = (tab?: string): ReportType => {
  if (!tab) return 'consolidated';
  if (tab === 'op' || tab === 'site') return 'site';
  if (tab === 'fuel' || tab === 'consolidated') return 'consolidated';
  if (tab.includes('investment')) return 'site_investment';
  if (tab.includes('amc')) return 'amc_compliance';
  if (tab.includes('service') || tab.includes('fleet')) return 'service_fleet';
  if (tab.includes('aging')) return 'aging';
  if (tab.includes('tds')) return 'tds';
  if (tab.includes('profit')) return 'profitability';
  if (tab.includes('company')) return 'company_pnl';
  if (tab.includes('bank-wise') || tab === 'bank_wise') return 'bank_wise';
  if (tab.includes('consolidated-banks') || tab === 'consolidated_banks') return 'consolidated_banks';
  if (tab.includes('gst')) return 'gst';
  if (tab.includes('audit')) return 'audit';
  return 'consolidated';
};

const getCategoryForReportType = (rt: ReportType): 'billing_fleet' | 'finance' | 'bank' | 'compliance' => {
  if (['site', 'consolidated', 'service_fleet', 'amc_compliance'].includes(rt)) return 'billing_fleet';
  if (['profitability', 'company_pnl', 'tds'].includes(rt)) return 'finance';
  if (['bank_wise', 'consolidated_banks'].includes(rt)) return 'bank';
  if (['gst', 'audit'].includes(rt)) return 'compliance';
  return 'billing_fleet';
};

export default function Reports({ 
  db, 
  selectedMonth, 
  setSelectedMonth,
  userRole = 'admin',
  operatorGensetId = '',
  initialTab = 'consolidated',
  onNavigate
}: ReportsProps) {
  const [reportType, setReportType] = useState<ReportType>(() => parseInitialTab(initialTab));
  const [activeCategory, setActiveCategory] = useState<'billing_fleet' | 'finance' | 'bank' | 'compliance'>(() => 
    getCategoryForReportType(parseInitialTab(initialTab))
  );

  useEffect(() => {
    if (initialTab) {
      const parsed = parseInitialTab(initialTab);
      setReportType(parsed);
      setActiveCategory(getCategoryForReportType(parsed));
    }
  }, [initialTab]);

  const [selectedGensetId, setSelectedGensetId] = useState<string>(() => {
    if (userRole === 'operator' && operatorGensetId) {
      return operatorGensetId;
    }
    return db.gensets[0]?.id || '';
  });
  const [selectedMonthLocal, setSelectedMonthLocal] = useState<string>(selectedMonth);

  // Period mode selection state
  const [periodMode, setPeriodMode] = useState<'single' | 'range' | 'fy'>('single');
  const [startMonthKey, setStartMonthKey] = useState<string>(selectedMonth);
  const [endMonthKey, setEndMonthKey] = useState<string>(selectedMonth);
  const [activeServiceSubTab, setActiveServiceSubTab] = useState<'consolidated' | 'genset_history' | 'dg_spec' | 'fleet_analytics'>('consolidated');
  const [selectedBankId, setSelectedBankId] = useState<string>(db.bankAccounts?.[0]?.id || db.company?.bankDetails?.id || '');
  const [filterPaymentStatus, setFilterPaymentStatus] = useState<'all' | 'paid' | 'pending'>('all');
  const [amcStatusFilter, setAmcStatusFilter] = useState<'all' | 'active' | 'expiring' | 'expired'>('all');
  const [gstReturnMode, setGstReturnMode] = useState<'gstr1' | 'gstr3b'>('gstr1');
  const [selectedFY, setSelectedFY] = useState<string>(() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    if (month >= 4) {
      return `${year}-${String(year + 1).slice(-2)}`;
    } else {
      return `${year - 1}-${String(year).slice(-2)}`;
    }
  });

  // Dynamically compute the bounded year range based on actual data up to currentYear + 1
  const yearOptions = useMemo(() => {
    let minYear = new Date().getFullYear();
    db.siteLogs.forEach(log => {
      if (log.monthKey) {
        const yr = parseInt(log.monthKey.split('-')[0]);
        if (!isNaN(yr) && yr < minYear) {
          minYear = yr;
        }
      }
    });
    if (minYear > 2025) {
      minYear = 2025;
    }
    const maxYear = new Date().getFullYear() + 1;
    const years = [];
    for (let y = minYear; y <= maxYear; y++) {
      years.push(String(y));
    }
    return years;
  }, [db.siteLogs]);

  // Filter options for Consolidated report
  const [filterBillType, setFilterBillType] = useState<'both' | 'diesel' | 'rental'>('both');
  const [filterClientId, setFilterClientId] = useState<string>('all');
  const [filterGensetId, setFilterGensetId] = useState<string>('all');
  const [filterGroupId, setFilterGroupId] = useState<string>('all');

  useEffect(() => {
    setSelectedMonthLocal(selectedMonth);
    setStartMonthKey(selectedMonth);
    setEndMonthKey(selectedMonth);
  }, [selectedMonth]);

  // Sealing site selector in case user role is configured as Operator
  useEffect(() => {
    if (userRole === 'operator') {
      if (operatorGensetId) {
        setSelectedGensetId(operatorGensetId);
      }
    }
  }, [userRole, operatorGensetId]);

  // Available months list for custom selection
  const availableMonthsList = useMemo(() => {
    const list = new Set<string>();
    db.zonePrices.forEach(zp => {
      if (zp.monthKey) list.add(zp.monthKey);
    });
    db.siteLogs.forEach(l => {
      if (l.monthKey) list.add(l.monthKey);
    });
    
    // Add fallback list centering active periods
    const today = new Date();
    for (let i = -12; i <= 6; i++) {
      const d = new Date(today.getFullYear(), today.getMonth() + i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      list.add(key);
    }
    return Array.from(list).sort().reverse();
  }, [db.zonePrices, db.siteLogs]);

  // Clean formatting for Month Label
  const formatMonthLabel = (mKey: string) => {
    const [year, month] = mKey.split('-');
    const date = new Date(parseInt(year), parseInt(month) - 1, 1);
    return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  };

  const activeMonths = useMemo(() => {
    if (periodMode === 'single') {
      return [selectedMonthLocal];
    } else if (periodMode === 'range') {
      if (!startMonthKey || !endMonthKey) return [selectedMonthLocal];
      const keys = [];
      const [startYear, startMonth] = startMonthKey.split('-').map(Number);
      const [endYear, endMonth] = endMonthKey.split('-').map(Number);
      
      const startTotal = startYear * 12 + (startMonth - 1);
      const endTotal = endYear * 12 + (endMonth - 1);
      
      const minTotal = Math.min(startTotal, endTotal);
      const maxTotal = Math.max(startTotal, endTotal);
      
      for (let t = minTotal; t <= maxTotal; t++) {
        const y = Math.floor(t / 12);
        const m = (t % 12) + 1;
        keys.push(`${y}-${String(m).padStart(2, '0')}`);
      }
      return keys;
    } else {
      if (!selectedFY) return [selectedMonthLocal];
      const parts = selectedFY.split('-');
      const startYear = parseInt(parts[0]);
      if (isNaN(startYear)) return [selectedMonthLocal];
      const keys = [];
      for (let m = 4; m <= 12; m++) {
        keys.push(`${startYear}-${String(m).padStart(2, '0')}`);
      }
      for (let m = 1; m <= 3; m++) {
        keys.push(`${startYear + 1}-${String(m).padStart(2, '0')}`);
      }
      return keys;
    }
  }, [periodMode, selectedMonthLocal, startMonthKey, endMonthKey, selectedFY]);

  const fyOptions = useMemo(() => {
    const list = [];
    const yearsSorted = [...yearOptions].map(Number).sort((a, b) => a - b);
    for (const yr of yearsSorted) {
      const nextYrShort = String(yr + 1).slice(-2);
      list.push(`${yr}-${nextYrShort}`);
    }
    return list;
  }, [yearOptions]);

  const formatMonthLabelShort = (mKey: string) => {
    const [year, month] = mKey.split('-');
    const date = new Date(parseInt(year), parseInt(month) - 1, 1);
    return date.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
  };

  const periodLabel = useMemo(() => {
    if (periodMode === 'single') {
      return formatMonthLabel(selectedMonthLocal);
    } else if (periodMode === 'range') {
      if (startMonthKey === endMonthKey) {
        return formatMonthLabel(startMonthKey);
      }
      return `${formatMonthLabel(startMonthKey)} – ${formatMonthLabel(endMonthKey)}`;
    } else {
      if (!selectedFY) return '';
      const parts = selectedFY.split('-');
      const startYear = parseInt(parts[0]);
      return `FY ${selectedFY} (April ${startYear} – March ${startYear + 1})`;
    }
  }, [periodMode, selectedMonthLocal, startMonthKey, endMonthKey, selectedFY]);

  const selectedMonthFormatted = periodLabel;

  // Selected Genset details
  const genset = useMemo(() => {
    return db.gensets.find(g => g.id === selectedGensetId) || db.gensets[0];
  }, [db.gensets, selectedGensetId]);

  const client = useMemo(() => {
    if (!genset) return null;
    return db.clients.find(c => c.id === genset.clientId);
  }, [db.clients, genset]);

  const activeContract = useMemo(() => {
    if (!genset) return null;
    return db.contracts?.find(c => c.siteId === genset.id && c.status === 'active') || null;
  }, [db.contracts, genset]);

  const isWithoutFuel = useMemo(() => {
    if (!genset) return false;
    return genset.fuelType === 'without_fuel' || (activeContract && activeContract.fuelType === 'without_fuel');
  }, [genset, activeContract]);

  const siteLog = useMemo(() => {
    if (!genset) return null;
    return db.siteLogs.find(l => (genset.siteId && l.siteId === genset.siteId && l.monthKey === selectedMonthLocal) || (l.gensetId === genset.id && l.monthKey === selectedMonthLocal)) || {
      id: `temp-${genset.id}-${selectedMonthLocal}`,
      gensetId: genset.id,
      monthKey: selectedMonthLocal,
      startMeter: '0.0',
      endMeter: '0.0',
      entries: []
    } as SiteLog;
  }, [db.siteLogs, genset, selectedMonthLocal]);

  // Calculations for current selected site
  const clockMins = useMemo(() => {
    if (!siteLog) return 0;
    return siteLog.entries.reduce((sum, e) => sum + e.durationMinutes, 0);
  }, [siteLog]);

  const meterDiffMins = useMemo(() => {
    if (!siteLog) return 0;
    const sMins = parseMeterToMinutes(siteLog.startMeter);
    const eMins = parseMeterToMinutes(siteLog.endMeter);
    return Math.max(0, eMins - sMins);
  }, [siteLog]);

  const averagePrice = useMemo(() => {
    if (!genset || !client) return 93.35;
    return getZonePriceForGenset(db, genset, client, selectedMonthLocal).averagePrice;
  }, [db.zonePrices, genset, client, selectedMonthLocal]);

  const fuelLitres = useMemo(() => {
    if (!genset) return 0;
    const hours = clockMins / 60;
    return hours * genset.dieselQuantityPerHour;
  }, [genset, clockMins]);

  const dieselCost = useMemo(() => {
    return Math.round(fuelLitres * averagePrice);
  }, [fuelLitres, averagePrice]);

  const gstRate = 0.18;
  const csgstRate = 0.09;

  const cgstAmount = genset?.gstType === 'CGST_SGST' ? Math.round(dieselCost * csgstRate) : 0;
  const sgstAmount = genset?.gstType === 'CGST_SGST' ? Math.round(dieselCost * csgstRate) : 0;
  const igstAmount = genset?.gstType === 'IGST' ? Math.round(dieselCost * gstRate) : 0;
  const totalTax = cgstAmount + sgstAmount + igstAmount;
  const grandTally = dieselCost + totalTax;

  const triggersPrint = () => {
    window.print();
  };

  // Consolidated Math Summary of all active Gensets under the active Months
  const consolidatedRows = useMemo(() => {
    const rows: Array<{
      id: string;
      serial: number;
      siteName: string;
      capacity: string;
      clientName: string;
      price: number;
      totalMinutes: number;
      runHoursDec: string;
      consumedLitres: number;
      subtotal: number;
      taxes: number;
      grand: number;
      doesTally: boolean;
      startMeter: string;
      endMeter: string;
      meterDiff: string;
      billNo: string;
      isPaid: boolean;
      paymentDate: string;
      billType: 'diesel' | 'rental';
      gensetId: string;
      clientId: string;
      basicRent?: number;
      otDgOff?: number;
      otDgSun?: number;
      otOpOff?: number;
      otOpSun?: number;
      monthKey: string;
    }> = [];

    let serialIdx = 1;

    activeMonths.forEach((mKey) => {
      db.gensets.forEach((g) => {
        const log = db.siteLogs.find(l => (g.siteId && l.siteId === g.siteId && l.monthKey === mKey) || (l.gensetId === g.id && l.monthKey === mKey)) || {
          startMeter: '0.0',
          endMeter: '0.0',
          entries: []
        };
        
        const cl = db.clients.find(c => c.id === g.clientId);
        
        const activeContractLocal = db.contracts?.find(c => c.siteId === g.id && c.status === 'active') || null;
        const isWithoutFuelSetting = g.fuelType === 'without_fuel' || (activeContractLocal && activeContractLocal.fuelType === 'without_fuel');

        const monthShort = formatMonthLabelShort(mKey);

        if (!isWithoutFuelSetting) {
          // Calculate Diesel Row (using shared pricing utility)
          const billingResult = calculateDieselBilledAmount(db, g, mKey);
          const price = billingResult.fuelPrice;
          const totalMinutes = billingResult.clockMins;
          const hoursDec = billingResult.totalHrsDec;
          const consumedLitres = hoursDec * g.dieselQuantityPerHour;
          const subtotal = billingResult.subtotalCost;
          const taxes = billingResult.cgst + billingResult.sgst + billingResult.igst;
          const grand = billingResult.grandTotal;

          const sMins = parseMeterToMinutes(log.startMeter);
          const eMins = parseMeterToMinutes(log.endMeter);
          const diffMins = eMins - sMins;
          const doesTally = Math.abs(diffMins - totalMinutes) < 1.0;

          rows.push({
            id: `${g.id}-diesel-${mKey}`,
            serial: serialIdx++,
            siteName: `${g.siteName} (Diesel Run) - ${monthShort}`,
            capacity: g.capacity,
            clientName: cl?.name || '',
            price,
            totalMinutes,
            runHoursDec: hoursDec.toFixed(2),
            consumedLitres,
            subtotal,
            taxes,
            grand,
            doesTally,
            startMeter: log.startMeter || '0.0',
            endMeter: log.endMeter || '0.0',
            meterDiff: formatMinutesToTime(diffMins),
            billNo: (log as any).billNo || '',
            isPaid: (log as any).isPaid || false,
            paymentDate: (log as any).paymentDate || '',
            billType: 'diesel',
            gensetId: g.id,
            clientId: g.clientId,
            monthKey: mKey
          });
        }

        // Calculate Rental Row
        const isNil = !!(log as any).isNilSubmission;
        const contract = db.contracts?.find(c => c.siteId === g.id && c.status === 'active') || null;
        const basicRent = typeof (log as any).rentAmount === 'number' 
          ? (log as any).rentAmount 
          : (contract ? contract.monthlyRent : 0);

        const otDgOff = (log as any).otDgBeyondOffice || 0;
        const otDgSun = (log as any).otDgSundaysHolidays || 0;
        const otOpOff = (log as any).otOperatorBeyondOffice || 0;
        const otOpSun = (log as any).otOperatorSundaysHolidays || 0;

        const rentSubtotal = isNil ? 0 : (basicRent + otDgOff + otDgSun + otOpOff + otOpSun);

        let rentcgst = 0, rentsgst = 0, rentigst = 0;
        if (!isNil) {
          if (g.gstType === 'CGST_SGST') {
            rentcgst = parseFloat((rentSubtotal * 0.09).toFixed(2));
            rentsgst = parseFloat((rentSubtotal * 0.09).toFixed(2));
          } else {
            rentigst = parseFloat((rentSubtotal * 0.18).toFixed(2));
          }
        }
        const rentTax = Math.round(rentcgst + rentsgst + rentigst);
        const rentGrand = Math.round(rentSubtotal + rentTax);

        rows.push({
          id: `${g.id}-rental-${mKey}`,
          serial: serialIdx++,
          siteName: `${g.siteName} (Rent & OT) - ${monthShort}`,
          capacity: g.capacity,
          clientName: cl?.name || '',
          price: basicRent,
          totalMinutes: 0,
          runHoursDec: '0.00',
          consumedLitres: 0,
          subtotal: rentSubtotal,
          taxes: rentTax,
          grand: rentGrand,
          doesTally: true,
          startMeter: '0.0',
          endMeter: '0.0',
          meterDiff: '00:00',
          billNo: (log as any).rentalBillNo || '',
          isPaid: !!(log as any).rentalIsPaid,
          paymentDate: (log as any).rentalPaymentDate || '',
          billType: 'rental',
          gensetId: g.id,
          clientId: g.clientId,
          basicRent: isNil ? 0 : basicRent,
          otDgOff: isNil ? 0 : otDgOff,
          otDgSun: isNil ? 0 : otDgSun,
          otOpOff: isNil ? 0 : otOpOff,
          otOpSun: isNil ? 0 : otOpSun,
          monthKey: mKey
        });
      });
    });

    return rows;
  }, [db, activeMonths]);

  // Apply filters on the Consolidated rows list
  const filteredConsolidatedRows = useMemo(() => {
    let result = consolidatedRows;

    if (userRole === 'operator' && operatorGensetId) {
      result = result.filter(row => row.gensetId === operatorGensetId);
    }

    if (filterBillType !== 'both') {
      result = result.filter(row => row.billType === filterBillType);
    }

    if (filterClientId !== 'all') {
      result = result.filter(row => row.clientId === filterClientId);
    }

    if (filterGensetId !== 'all') {
      result = result.filter(row => row.gensetId === filterGensetId);
    }

    if (filterGroupId !== 'all') {
      result = result.filter(row => {
        const genset = db.gensets.find(g => g.id === row.gensetId);
        const gensetGroupId = genset?.groupId;
        if (filterGroupId === 'ungrouped') {
          return !gensetGroupId;
        }
        return gensetGroupId === filterGroupId;
      });
    }

    if (filterPaymentStatus === 'paid') {
      result = result.filter(row => row.isPaid);
    } else if (filterPaymentStatus === 'pending') {
      result = result.filter(row => !row.isPaid);
    }

    // Remap sequential Sl index starting from 1 for clean layout listing
    return result.map((row, index) => ({
      ...row,
      serial: index + 1
    }));
  }, [consolidatedRows, filterBillType, filterClientId, filterGensetId, filterGroupId, userRole, operatorGensetId, db.gensets]);

  // Split and re-index list for specific tables
  const dieselRows = useMemo(() => {
    return filteredConsolidatedRows
      .filter(row => row.billType === 'diesel')
      .map((row, index) => ({
        ...row,
        serial: index + 1
      }));
  }, [filteredConsolidatedRows]);

  const rentalRows = useMemo(() => {
    return filteredConsolidatedRows
      .filter(row => row.billType === 'rental')
      .map((row, index) => ({
        ...row,
        serial: index + 1
      }));
  }, [filteredConsolidatedRows]);

  const dieselTotals = useMemo(() => {
    return dieselRows.reduce((sum, row) => {
      sum.subtotal += row.subtotal;
      sum.taxes += row.taxes;
      sum.grand += row.grand;
      sum.litres += row.consumedLitres;
      sum.minutes += row.totalMinutes;
      return sum;
    }, { subtotal: 0, taxes: 0, grand: 0, litres: 0, minutes: 0 });
  }, [dieselRows]);

  const rentalTotals = useMemo(() => {
    return rentalRows.reduce((sum, row) => {
      sum.basicRent += row.basicRent || 0;
      sum.otDgOff += row.otDgOff || 0;
      sum.otDgSun += row.otDgSun || 0;
      sum.otOpOff += row.otOpOff || 0;
      sum.otOpSun += row.otOpSun || 0;
      sum.subtotal += row.subtotal;
      sum.taxes += row.taxes;
      sum.grand += row.grand;
      return sum;
    }, { basicRent: 0, otDgOff: 0, otDgSun: 0, otOpOff: 0, otOpSun: 0, subtotal: 0, taxes: 0, grand: 0 });
  }, [rentalRows]);

  const consolidatedTotal = useMemo(() => {
    return filteredConsolidatedRows.reduce((sum, row) => {
      sum.subtotal += row.subtotal;
      sum.taxes += row.taxes;
      sum.grand += row.grand;
      sum.litres += row.consumedLitres;
      sum.minutes += row.totalMinutes;
      return sum;
    }, { subtotal: 0, taxes: 0, grand: 0, litres: 0, minutes: 0 });
  }, [filteredConsolidatedRows]);

  const financialSummary = useMemo(() => {
    let billedSubtotal = 0;
    let billedTaxes = 0;
    let billedGrand = 0;

    let receivedSubtotal = 0;
    let receivedTaxes = 0;
    let receivedGrand = 0;

    let pendingSubtotal = 0;
    let pendingTaxes = 0;
    let pendingGrand = 0;

    filteredConsolidatedRows.forEach(r => {
      billedSubtotal += r.subtotal;
      billedTaxes += r.taxes;
      billedGrand += r.grand;

      if (r.isPaid) {
        receivedSubtotal += r.subtotal;
        receivedTaxes += r.taxes;
        receivedGrand += r.grand;
      } else {
        pendingSubtotal += r.subtotal;
        pendingTaxes += r.taxes;
        pendingGrand += r.grand;
      }
    });

    return {
      billedSubtotal,
      billedTaxes,
      billedGrand,
      receivedSubtotal,
      receivedTaxes,
      receivedGrand,
      pendingSubtotal,
      pendingTaxes,
      pendingGrand,
    };
  }, [filteredConsolidatedRows]);

  // GST Filing Report Data Calculations
  const gstReportData = useMemo(() => {
    // Filter for the selected month YYYY-MM
    const logsForMonth = db.siteLogs.filter(log => log.monthKey === selectedMonthLocal);
    
    const items: Array<{
      id: string;
      siteName: string;
      billNo: string;
      billDate: string;
      billMonth: string;
      taxableValue: number;
      cgst: number;
      sgst: number;
      igst: number;
      roundedOff: number;
      total: number;
      hsnCode: string;
      gstin: string;
      doName: string;
      billType: 'Rental' | 'Fuel Run';
    }> = [];

    logsForMonth.forEach(log => {
      const g = db.gensets.find(gen => (log.siteId && gen.siteId === log.siteId) || gen.id === log.gensetId);
      if (!g) return;
      const cl = db.clients.find(c => c.id === g.clientId);
      const contract = db.contracts?.find(c => c.siteId === g.id && c.status === 'active') || null;
      const doName = contract?.doName || cl?.zone || 'General';
      const monthLabel = formatMonthLabel(log.monthKey);

      // 1. Fuel Run Bill
      const hasFuelBill = log.billNo && log.billDate;
      if (hasFuelBill) {
        const billingResult = calculateDieselBilledAmount(db, g, log.monthKey);
        const taxableValue = billingResult.subtotalCost;
        const cgst = billingResult.cgst;
        const sgst = billingResult.sgst;
        const igst = billingResult.igst;
        const total = billingResult.grandTotal;
        const roundedOff = total - (taxableValue + cgst + sgst + igst);
        const hsnCode = contract?.hsnCode || '997319';

        items.push({
          id: `${log.id}-fuel`,
          siteName: g.siteName,
          billNo: log.billNo!,
          billDate: log.billDate!,
          billMonth: monthLabel,
          taxableValue,
          cgst,
          sgst,
          igst,
          roundedOff,
          total,
          hsnCode,
          gstin: cl?.gstin || 'N/A',
          doName,
          billType: 'Fuel Run'
        });
      }

      // 2. Rental Bill
      const hasRentalBill = log.rentalBillNo && log.rentalBillDate;
      if (hasRentalBill) {
        const isNil = !!log.isNilSubmission;
        const basicRent = typeof log.rentAmount === 'number' 
          ? log.rentAmount 
          : (contract ? contract.monthlyRent : 0);

        const otDgOff = log.otDgBeyondOffice || 0;
        const otDgSun = log.otDgSundaysHolidays || 0;
        const otOpOff = log.otOperatorBeyondOffice || 0;
        const otOpSun = log.otOperatorSundaysHolidays || 0;

        const rentSubtotal = isNil ? 0 : (basicRent + otDgOff + otDgSun + otOpOff + otOpSun);

        let rentcgst = 0, rentsgst = 0, rentigst = 0;
        if (!isNil) {
          if (g.gstType === 'CGST_SGST') {
            rentcgst = parseFloat((rentSubtotal * 0.09).toFixed(2));
            rentsgst = parseFloat((rentSubtotal * 0.09).toFixed(2));
          } else {
            rentigst = parseFloat((rentSubtotal * 0.18).toFixed(2));
          }
        }
        const rentTax = Math.round(rentcgst + rentsgst + rentigst);
        const rentGrand = Math.round(rentSubtotal + rentTax);
        const roundedOff = rentGrand - (rentSubtotal + rentcgst + rentsgst + rentigst);
        const hsnCode = contract?.hsnCode || '997319';

        items.push({
          id: `${log.id}-rental`,
          siteName: g.siteName,
          billNo: log.rentalBillNo!,
          billDate: log.rentalBillDate!,
          billMonth: monthLabel,
          taxableValue: rentSubtotal,
          cgst: rentcgst,
          sgst: rentsgst,
          igst: rentigst,
          roundedOff,
          total: rentGrand,
          hsnCode,
          gstin: cl?.gstin || 'N/A',
          doName,
          billType: 'Rental'
        });
      }
    });

    // Grouping by Division Office (doName)
    const groupedByDo: {
      [doName: string]: {
        rentalBills: typeof items;
        fuelBills: typeof items;
        rentalSubtotals: { taxableValue: number; cgst: number; sgst: number; igst: number; roundedOff: number; total: number };
        fuelSubtotals: { taxableValue: number; cgst: number; sgst: number; igst: number; roundedOff: number; total: number };
        doTotal: { taxableValue: number; cgst: number; sgst: number; igst: number; roundedOff: number; total: number };
      }
    } = {};

    items.forEach(item => {
      if (!groupedByDo[item.doName]) {
        groupedByDo[item.doName] = {
          rentalBills: [],
          fuelBills: [],
          rentalSubtotals: { taxableValue: 0, cgst: 0, sgst: 0, igst: 0, roundedOff: 0, total: 0 },
          fuelSubtotals: { taxableValue: 0, cgst: 0, sgst: 0, igst: 0, roundedOff: 0, total: 0 },
          doTotal: { taxableValue: 0, cgst: 0, sgst: 0, igst: 0, roundedOff: 0, total: 0 }
        };
      }

      const group = groupedByDo[item.doName];
      if (item.billType === 'Rental') {
        group.rentalBills.push(item);
        group.rentalSubtotals.taxableValue += item.taxableValue;
        group.rentalSubtotals.cgst += item.cgst;
        group.rentalSubtotals.sgst += item.sgst;
        group.rentalSubtotals.igst += item.igst;
        group.rentalSubtotals.roundedOff += item.roundedOff;
        group.rentalSubtotals.total += item.total;
      } else {
        group.fuelBills.push(item);
        group.fuelSubtotals.taxableValue += item.taxableValue;
        group.fuelSubtotals.cgst += item.cgst;
        group.fuelSubtotals.sgst += item.sgst;
        group.fuelSubtotals.igst += item.igst;
        group.fuelSubtotals.roundedOff += item.roundedOff;
        group.fuelSubtotals.total += item.total;
      }

      group.doTotal.taxableValue += item.taxableValue;
      group.doTotal.cgst += item.cgst;
      group.doTotal.sgst += item.sgst;
      group.doTotal.igst += item.igst;
      group.doTotal.roundedOff += item.roundedOff;
      group.doTotal.total += item.total;
    });

    // Grand Totals
    const grandTotals = {
      taxableValue: 0,
      cgst: 0,
      sgst: 0,
      igst: 0,
      roundedOff: 0,
      total: 0
    };

    items.forEach(item => {
      grandTotals.taxableValue += item.taxableValue;
      grandTotals.cgst += item.cgst;
      grandTotals.sgst += item.sgst;
      grandTotals.igst += item.igst;
      grandTotals.roundedOff += item.roundedOff;
      grandTotals.total += item.total;
    });

    // GST Breakup Summary: Grouped by GSTIN, then by HSN Code
    const summaryMap: {
      [key: string]: {
        gstin: string;
        hsnCode: string;
        taxableValue: number;
        cgst: number;
        sgst: number;
        igst: number;
        totalGst: number;
        grandTotal: number;
      }
    } = {};

    items.forEach(item => {
      const key = `${item.gstin}_${item.hsnCode}`;
      if (!summaryMap[key]) {
        summaryMap[key] = {
          gstin: item.gstin,
          hsnCode: item.hsnCode,
          taxableValue: 0,
          cgst: 0,
          sgst: 0,
          igst: 0,
          totalGst: 0,
          grandTotal: 0
        };
      }

      const summaryItem = summaryMap[key];
      summaryItem.taxableValue += item.taxableValue;
      summaryItem.cgst += item.cgst;
      summaryItem.sgst += item.sgst;
      summaryItem.igst += item.igst;
      summaryItem.totalGst += (item.cgst + item.sgst + item.igst);
      summaryItem.grandTotal += item.total;
    });

    const summaryList = Object.values(summaryMap);

    return {
      items,
      groupedByDo,
      grandTotals,
      summaryList
    };
  }, [db, selectedMonthLocal]);

  return (
    <div className="space-y-4 font-sans" id="reports-tab">
      
      {/* Configuration Header Area (Hidden on Native Print Layouts via Tailwind print:hidden) */}
      <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3 print:hidden">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-1.5 matches-tab-[reports]">
            <FileText className="h-5.5 w-5.5 text-blue-600" />
            Financial Reports
          </h1>
          <p className="text-slate-500 text-xs mt-0.5">
            Download and print consolidated auditor lists, fuel run bills, and automatic GST filing summaries.
          </p>
        </div>
      </div>

      {/* 4 Category Pills & Choice Chips (Hidden on Print) */}
      <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-xs space-y-3 print:hidden">
        <div className="flex flex-wrap gap-2 text-xs font-extrabold border-b border-slate-100 pb-2.5">
          <button
            type="button"
            onClick={() => {
              setActiveCategory('billing_fleet');
              setReportType('consolidated');
            }}
            className={`px-4 py-2 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
              activeCategory === 'billing_fleet'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Billing &amp; Fleet
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveCategory('finance');
              setReportType('profitability');
            }}
            className={`px-4 py-2 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
              activeCategory === 'finance'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Finance
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveCategory('bank');
              setReportType('bank_wise');
            }}
            className={`px-4 py-2 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
              activeCategory === 'bank'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Bank
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveCategory('compliance');
              setReportType('gst');
              setPeriodMode('single');
            }}
            className={`px-4 py-2 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
              activeCategory === 'compliance'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Compliance
          </button>
        </div>

        {/* Choice Chips for Selected Category */}
        <div className="flex flex-wrap gap-2 text-xs font-semibold pt-1">
          {activeCategory === 'billing_fleet' && (
            <>
              <button
                type="button"
                onClick={() => setReportType('consolidated')}
                className={`px-3 py-1.5 rounded-md border transition-all cursor-pointer ${
                  reportType === 'consolidated'
                    ? 'bg-blue-50 border-blue-500 text-blue-900 font-bold'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                Fuel &amp; P&amp;L Billing
              </button>
              <button
                type="button"
                onClick={() => setReportType('site')}
                className={`px-3 py-1.5 rounded-md border transition-all cursor-pointer ${
                  reportType === 'site'
                    ? 'bg-blue-50 border-blue-500 text-blue-900 font-bold'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                Operational Reports
              </button>
              <button
                type="button"
                onClick={() => setReportType('service_fleet')}
                className={`px-3 py-1.5 rounded-md border transition-all cursor-pointer ${
                  reportType === 'service_fleet'
                    ? 'bg-blue-50 border-blue-500 text-blue-900 font-bold'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                Service &amp; Fleet Analytics
              </button>
              <button
                type="button"
                onClick={() => setReportType('amc_compliance')}
                className={`px-3 py-1.5 rounded-md border transition-all cursor-pointer ${
                  reportType === 'amc_compliance'
                    ? 'bg-blue-50 border-blue-500 text-blue-900 font-bold'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                AMC Compliance
              </button>
            </>
          )}

          {activeCategory === 'finance' && (
            <>
              <button
                type="button"
                onClick={() => setReportType('profitability')}
                className={`px-3 py-1.5 rounded-md border transition-all cursor-pointer ${
                  reportType === 'profitability'
                    ? 'bg-blue-50 border-blue-500 text-blue-900 font-bold'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                Site Profitability
              </button>
              <button
                type="button"
                onClick={() => setReportType('company_pnl')}
                className={`px-3 py-1.5 rounded-md border transition-all cursor-pointer ${
                  reportType === 'company_pnl'
                    ? 'bg-blue-50 border-blue-500 text-blue-900 font-bold'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                Company P&amp;L
              </button>
              <button
                type="button"
                onClick={() => setReportType('tds')}
                className={`px-3 py-1.5 rounded-md border transition-all cursor-pointer ${
                  reportType === 'tds'
                    ? 'bg-blue-50 border-blue-500 text-blue-900 font-bold'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                TDS Reconciliation
              </button>
            </>
          )}

          {activeCategory === 'bank' && (
            <>
              <button
                type="button"
                onClick={() => setReportType('bank_wise')}
                className={`px-3 py-1.5 rounded-md border transition-all cursor-pointer ${
                  reportType === 'bank_wise'
                    ? 'bg-blue-50 border-blue-500 text-blue-900 font-bold'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                Bank Ledger
              </button>
              <button
                type="button"
                onClick={() => setReportType('consolidated_banks')}
                className={`px-3 py-1.5 rounded-md border transition-all cursor-pointer ${
                  reportType === 'consolidated_banks'
                    ? 'bg-blue-50 border-blue-500 text-blue-900 font-bold'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                All-Banks Summary
              </button>
            </>
          )}

          {activeCategory === 'compliance' && (
            <>
              <button
                type="button"
                onClick={() => {
                  setReportType('gst');
                  setPeriodMode('single');
                }}
                className={`px-3 py-1.5 rounded-md border transition-all cursor-pointer ${
                  reportType === 'gst'
                    ? 'bg-blue-50 border-blue-500 text-blue-900 font-bold'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                GST Filing
              </button>
              <button
                type="button"
                onClick={() => setReportType('audit')}
                className={`px-3 py-1.5 rounded-md border transition-all cursor-pointer ${
                  reportType === 'audit'
                    ? 'bg-blue-50 border-blue-500 text-blue-900 font-bold'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                Audit &amp; Reconciliation
              </button>
            </>
          )}
        </div>
      </div>

      {/* Control bar for report parameters (Hidden on native Print) */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col gap-4 print:hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          {reportType !== 'amc_compliance' ? (
            <div className="flex flex-col gap-1">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wide">Report Period Selection:</span>
              <div className="flex bg-slate-100 p-1 rounded-lg gap-1 w-fit text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setPeriodMode('single')}
                  className={`px-3 py-1.5 rounded-md transition-all cursor-pointer ${periodMode === 'single' ? 'bg-white text-blue-600 shadow-xs' : 'text-slate-600 hover:text-slate-800'}`}
                >
                  Single Month
                </button>
                {reportType !== 'gst' && (
                  <>
                    <button
                      type="button"
                      onClick={() => setPeriodMode('range')}
                      className={`px-3 py-1.5 rounded-md transition-all cursor-pointer ${periodMode === 'range' ? 'bg-white text-blue-600 shadow-xs' : 'text-slate-600 hover:text-slate-800'}`}
                    >
                      From - To Range
                    </button>
                    <button
                      type="button"
                      onClick={() => setPeriodMode('fy')}
                      className={`px-3 py-1.5 rounded-md transition-all cursor-pointer ${periodMode === 'fy' ? 'bg-white text-blue-600 shadow-xs' : 'text-slate-600 hover:text-slate-800'}`}
                    >
                      Financial Year
                    </button>
                  </>
                )}
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-1">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wide">AMC Filters:</span>
              <span className="text-xs text-slate-500 font-medium">Compliance status for all active Genset AMC contracts</span>
            </div>
          )}

          <button
            onClick={triggersPrint}
            className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs px-4 py-2.5 rounded flex items-center justify-center gap-1.5 transition shadow-xs cursor-pointer uppercase tracking-wider h-fit"
          >
            <Printer className="h-4 w-4" />
            Print / Save PDF Report
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          {reportType !== 'amc_compliance' && periodMode === 'single' && (
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wide">Select Month / Cycle:</span>
              {(() => {
                const [yr, mo] = (selectedMonthLocal || '2026-04').split('-');
                const months = [
                  { value: '01', name: 'January' },
                  { value: '02', name: 'February' },
                  { value: '03', name: 'March' },
                  { value: '04', name: 'April' },
                  { value: '05', name: 'May' },
                  { value: '06', name: 'June' },
                  { value: '07', name: 'July' },
                  { value: '08', name: 'August' },
                  { value: '09', name: 'September' },
                  { value: '10', name: 'October' },
                  { value: '11', name: 'November' },
                  { value: '12', name: 'December' },
                ];
                return (
                  <div className="flex gap-1.5 items-center">
                    <select
                      value={yr}
                      onChange={(e) => {
                        const nextVal = `${e.target.value}-${mo}`;
                        setSelectedMonthLocal(nextVal);
                        if (setSelectedMonth) {
                          setSelectedMonth(nextVal);
                        }
                      }}
                      className="rounded border border-slate-200 text-xs bg-slate-50 text-slate-800 font-bold px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
                    >
                      {yearOptions.map(y => <option key={y} value={y}>{y}</option>)}
                    </select>
                    <select
                      value={mo}
                      onChange={(e) => {
                        const nextVal = `${yr}-${e.target.value}`;
                        setSelectedMonthLocal(nextVal);
                        if (setSelectedMonth) {
                          setSelectedMonth(nextVal);
                        }
                      }}
                      className="rounded border border-slate-200 text-xs bg-slate-50 text-slate-800 font-bold px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
                    >
                      {months.map(m => <option key={m.value} value={m.value}>{m.name}</option>)}
                    </select>
                  </div>
                );
              })()}
            </div>
          )}

          {reportType !== 'amc_compliance' && periodMode === 'range' && (
            <div className="flex flex-wrap items-center gap-4">
              {(() => {
                const [startYr, startMo] = (startMonthKey || '2026-04').split('-');
                const [endYr, endMo] = (endMonthKey || '2026-04').split('-');
                const months = [
                  { value: '01', name: 'January' },
                  { value: '02', name: 'February' },
                  { value: '03', name: 'March' },
                  { value: '04', name: 'April' },
                  { value: '05', name: 'May' },
                  { value: '06', name: 'June' },
                  { value: '07', name: 'July' },
                  { value: '08', name: 'August' },
                  { value: '09', name: 'September' },
                  { value: '10', name: 'October' },
                  { value: '11', name: 'November' },
                  { value: '12', name: 'December' },
                ];
                return (
                  <>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-500 uppercase tracking-wide">From Month:</span>
                      <div className="flex gap-1.5 items-center">
                        <select
                          value={startYr}
                          onChange={(e) => setStartMonthKey(`${e.target.value}-${startMo}`)}
                          className="rounded border border-slate-200 text-xs bg-slate-50 text-slate-800 font-bold px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
                        >
                          {yearOptions.map(y => <option key={`start-y-${y}`} value={y}>{y}</option>)}
                        </select>
                        <select
                          value={startMo}
                          onChange={(e) => setStartMonthKey(`${startYr}-${e.target.value}`)}
                          className="rounded border border-slate-200 text-xs bg-slate-50 text-slate-800 font-bold px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
                        >
                          {months.map(m => <option key={`start-m-${m.value}`} value={m.value}>{m.name}</option>)}
                        </select>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-500 uppercase tracking-wide">To Month:</span>
                      <div className="flex gap-1.5 items-center">
                        <select
                          value={endYr}
                          onChange={(e) => setEndMonthKey(`${e.target.value}-${endMo}`)}
                          className="rounded border border-slate-200 text-xs bg-slate-50 text-slate-800 font-bold px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
                        >
                          {yearOptions.map(y => <option key={`end-y-${y}`} value={y}>{y}</option>)}
                        </select>
                        <select
                          value={endMo}
                          onChange={(e) => setEndMonthKey(`${endYr}-${e.target.value}`)}
                          className="rounded border border-slate-200 text-xs bg-slate-50 text-slate-800 font-bold px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
                        >
                          {months.map(m => <option key={`end-m-${m.value}`} value={m.value}>{m.name}</option>)}
                        </select>
                      </div>
                    </div>
                  </>
                );
              })()}
            </div>
          )}

          {reportType !== 'amc_compliance' && periodMode === 'fy' && (
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wide">Financial Year:</span>
              <select
                value={selectedFY}
                onChange={(e) => setSelectedFY(e.target.value)}
                className="rounded border border-slate-200 text-xs bg-slate-50 text-slate-800 font-bold px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
              >
                {fyOptions.length > 0 ? (
                  fyOptions.map(fy => (
                    <option key={fy} value={fy}>FY {fy} (April - March)</option>
                  ))
                ) : (
                  <option value="2026-27">FY 2026-27 (April - March)</option>
                )}
              </select>
            </div>
          )}

          {/* AMC Status Filter for amc_compliance */}
          {reportType === 'amc_compliance' && (
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wide">AMC Status:</span>
              <select
                value={amcStatusFilter}
                onChange={(e) => setAmcStatusFilter(e.target.value as any)}
                className="rounded border border-slate-200 text-xs bg-slate-50 text-slate-800 font-bold px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
              >
                <option value="all">All AMCs</option>
                <option value="active">Active Only</option>
                <option value="expiring">Expiring Soon (&le;30 Days)</option>
                <option value="expired">Expired Only</option>
              </select>
            </div>
          )}

          {/* Bank Account Filter for bank_wise */}
          {reportType === 'bank_wise' && db.bankAccounts && db.bankAccounts.length > 0 && (
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wide">Bank Account:</span>
              <select
                value={selectedBankId}
                onChange={(e) => setSelectedBankId(e.target.value)}
                className="rounded border border-slate-200 text-xs bg-slate-50 text-slate-800 font-bold px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
              >
                {db.bankAccounts.map(b => (
                  <option key={b.id} value={b.id}>{b.bankName} - {b.accountNumber}</option>
                ))}
              </select>
            </div>
          )}

          {/* Payment Status filter for billing & P&L reports */}
          {['consolidated', 'profitability'].includes(reportType) && (
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wide">Payment Status:</span>
              <select
                value={filterPaymentStatus}
                onChange={(e) => setFilterPaymentStatus(e.target.value as any)}
                className="rounded border border-slate-200 text-xs bg-slate-50 text-slate-800 font-bold px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
              >
                <option value="all">All Invoices</option>
                <option value="paid">Paid / Settled Only</option>
                <option value="pending">Pending / Unpaid Only</option>
              </select>
            </div>
          )}

          {/* GST Return Mode toggle for GST Filing */}
          {reportType === 'gst' && (
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wide">GST Return Mode:</span>
              <div className="flex bg-slate-100 p-1 rounded-lg gap-1 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setGstReturnMode('gstr1')}
                  className={`px-3 py-1 rounded cursor-pointer ${
                    gstReturnMode === 'gstr1' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  GSTR-1 (B2B Sales)
                </button>
                <button
                  type="button"
                  onClick={() => setGstReturnMode('gstr3b')}
                  className={`px-3 py-1 rounded cursor-pointer ${
                    gstReturnMode === 'gstr3b' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  GSTR-3B (Tax Summary)
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {reportType === 'service_fleet' && (
        <div className="space-y-4">
          <div className="bg-white p-2 rounded-xl border border-slate-200 shadow-xs flex flex-wrap gap-2 text-xs font-bold print:hidden">
            <button
              onClick={() => setActiveServiceSubTab('consolidated')}
              className={`px-3 py-1.5 rounded-md transition cursor-pointer ${activeServiceSubTab === 'consolidated' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
            >
              Consolidated Service Report
            </button>
            <button
              onClick={() => setActiveServiceSubTab('genset_history')}
              className={`px-3 py-1.5 rounded-md transition cursor-pointer ${activeServiceSubTab === 'genset_history' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
            >
              Genset History Sheet
            </button>
            <button
              onClick={() => setActiveServiceSubTab('dg_spec')}
              className={`px-3 py-1.5 rounded-md transition cursor-pointer ${activeServiceSubTab === 'dg_spec' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
            >
              DG Spec &amp; Lifecycle
            </button>
            <button
              onClick={() => setActiveServiceSubTab('fleet_analytics')}
              className={`px-3 py-1.5 rounded-md transition cursor-pointer ${activeServiceSubTab === 'fleet_analytics' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
            >
              Fleet Cost Analytics
            </button>
          </div>

          {activeServiceSubTab === 'consolidated' && (
            <ConsolidatedReport
              gensets={db.gensets}
              serviceRecords={db.serviceRecords || []}
              batteries={db.batteries || []}
              company={db.company}
              vendors={db.vendors || []}
            />
          )}
          {activeServiceSubTab === 'genset_history' && (
            <GensetHistoryReport
              records={db.serviceRecords || []}
              gensets={db.gensets}
              batteries={db.batteries || []}
              company={db.company}
            />
          )}
          {activeServiceSubTab === 'dg_spec' && (
            <DgSpecHistoryReport
              gensets={db.gensets}
              movements={db.siteAssetMovements || db.gensetMovements || []}
              vendors={db.vendors || []}
              company={db.company}
            />
          )}
          {activeServiceSubTab === 'fleet_analytics' && (
            <FleetConsolidation
              gensets={db.gensets}
              serviceRecords={db.serviceRecords || []}
              vendors={db.vendors || []}
              spareParts={db.spareParts || []}
            />
          )}
        </div>
      )}

      {reportType === 'site_investment' && (
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs space-y-6">
          <div className="flex justify-between items-center border-b border-slate-200 pb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Site Investment &amp; Asset Valuation Report</h2>
              <p className="text-xs text-slate-500">Asset capital cost, cumulative maintenance, generated revenue, and net return on investment per site.</p>
            </div>
            <button onClick={() => window.print()} className="bg-blue-600 text-white text-xs font-bold px-3 py-1.5 rounded flex items-center gap-1">
              <Printer className="w-3.5 h-3.5" /> Print
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
              <span className="text-xs text-slate-500 font-medium">Total Asset Capital Investment</span>
              <p className="text-lg font-black text-slate-900 mt-1">
                {formatCurrency(db.gensets.reduce((sum, g) => sum + (g.assetCost || g.assetValue || g.purchaseCost || 0), 0))}
              </p>
            </div>
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
              <span className="text-xs text-slate-500 font-medium">Total Fleet Maintenance Expense</span>
              <p className="text-lg font-black text-amber-700 mt-1">
                {formatCurrency((db.serviceRecords || []).reduce((sum, r) => sum + (r.totalCost || 0), 0))}
              </p>
            </div>
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
              <span className="text-xs text-slate-500 font-medium">Active Fleet Size</span>
              <p className="text-lg font-black text-blue-700 mt-1">{db.gensets.length} Units</p>
            </div>
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
              <span className="text-xs text-slate-500 font-medium">Avg Fleet Asset Age</span>
              <p className="text-lg font-black text-emerald-700 mt-1">
                {Math.round(db.gensets.reduce((acc, g) => acc + (g.commissioningDate || g.purchaseDate ? (new Date().getFullYear() - new Date(g.commissioningDate || g.purchaseDate || '').getFullYear()) : 1), 0) / (db.gensets.length || 1))} Yrs
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100 text-slate-700 font-bold uppercase text-[11px] border-b border-slate-200">
                  <th className="p-3">Genset / Serial No</th>
                  <th className="p-3">Site / Client</th>
                  <th className="p-3">Capacity</th>
                  <th className="p-3">Commissioning Date</th>
                  <th className="p-3 text-right">Asset Purchase Price</th>
                  <th className="p-3 text-right">Initial Site Installation Cost</th>
                  <th className="p-3 text-right">Total Capital Investment</th>
                  <th className="p-3 text-right">Cumulative Maintenance (Ongoing)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-slate-800">
                {db.gensets.map(g => {
                  const price = g.assetCost || g.assetValue || g.purchaseCost || 0;
                  const siteProjCost = (db.siteExpenses || [])
                    .filter(e => (e.siteId === g.id || e.gensetId === g.id) && (e.category === 'installation' || e.category === 'setup' || e.type === 'project'))
                    .reduce((sum, e) => sum + (e.amount || 0), 0);
                  const capitalInvestment = price + siteProjCost;
                  const maintCost = (db.serviceRecords || [])
                    .filter(sr => sr.gensetId === g.id)
                    .reduce((sum, sr) => sum + (sr.totalCost || 0), 0);

                  return (
                    <tr key={g.id} className="hover:bg-slate-50 font-medium">
                      <td className="p-3 font-bold text-slate-900">{g.dgTag || g.siteName} <span className="text-slate-400 font-normal">({g.serialNumber || g.serialNo || 'N/A'})</span></td>
                      <td className="p-3">{g.siteName} <span className="text-slate-400">({g.clientName || 'Client'})</span></td>
                      <td className="p-3 font-semibold">{g.capacity}</td>
                      <td className="p-3">{g.commissioningDate || g.purchaseDate || 'N/A'}</td>
                      <td className="p-3 text-right font-semibold">{formatCurrency(price)}</td>
                      <td className="p-3 text-right text-blue-700 font-semibold">{formatCurrency(siteProjCost)}</td>
                      <td className="p-3 text-right font-black text-slate-900">{formatCurrency(capitalInvestment)}</td>
                      <td className="p-3 text-right font-bold text-amber-700">{formatCurrency(maintCost)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {reportType === 'amc_compliance' && (
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs space-y-6">
          <div className="flex justify-between items-center border-b border-slate-200 pb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">AMC Compliance &amp; Vendor Service Schedule</h2>
              <p className="text-xs text-slate-500">Contractual visit SLAs, vendor compliance, and upcoming/overdue AMC visit milestones.</p>
            </div>
            <button onClick={() => window.print()} className="bg-blue-600 text-white text-xs font-bold px-3 py-1.5 rounded flex items-center gap-1">
              <Printer className="w-3.5 h-3.5" /> Print
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
              <span className="text-xs text-slate-500 font-medium">Active Contracts</span>
              <p className="text-lg font-black text-slate-900 mt-1">{(db.amcContracts || []).filter(c => c.status === 'active').length}</p>
            </div>
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
              <span className="text-xs text-slate-500 font-medium">Total Contract Value</span>
              <p className="text-lg font-black text-blue-700 mt-1">
                {formatCurrency((db.amcContracts || []).reduce((sum, c) => sum + (c.contractValue || 0), 0))}
              </p>
            </div>
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
              <span className="text-xs text-slate-500 font-medium">Completed Visits</span>
              <p className="text-lg font-black text-emerald-700 mt-1">
                {(db.amcVisitSchedules || []).filter(s => s.status === 'completed').length}
              </p>
            </div>
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
              <span className="text-xs text-slate-500 font-medium">Overdue / Pending Visits</span>
              <p className="text-lg font-black text-amber-700 mt-1">
                {(db.amcVisitSchedules || []).filter(s => s.status !== 'completed').length}
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100 text-slate-700 font-bold uppercase text-[11px] border-b border-slate-200">
                  <th className="p-3">Genset</th>
                  <th className="p-3">Vendor</th>
                  <th className="p-3">Contract Period</th>
                  <th className="p-3">Scope / Frequency</th>
                  <th className="p-3 text-right">Value</th>
                  <th className="p-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-slate-800">
                {(() => {
                  const filteredContracts = (db.amcContracts || []).filter(contract => {
                    if (amcStatusFilter === 'all') return true;
                    const endDate = new Date(contract.contractEnd);
                    const now = new Date();
                    const diffDays = Math.ceil((endDate.getTime() - now.getTime()) / (1000 * 3600 * 24));
                    if (amcStatusFilter === 'active') return contract.status === 'active' && diffDays > 30;
                    if (amcStatusFilter === 'expiring') return diffDays <= 30 && diffDays >= 0;
                    if (amcStatusFilter === 'expired') return contract.status === 'expired' || diffDays < 0;
                    return true;
                  });

                  if (filteredContracts.length === 0) {
                    return (
                      <tr>
                        <td colSpan={6} className="p-6 text-center text-slate-400 italic">No AMC contracts matching selected status filter.</td>
                      </tr>
                    );
                  }

                  return filteredContracts.map(contract => {
                    const g = db.gensets.find(x => x.id === contract.gensetId);
                    const v = (db.vendors || []).find(x => x.id === contract.vendorId);
                    return (
                      <tr key={contract.id} className="hover:bg-slate-50 font-medium">
                        <td className="p-3 font-bold text-slate-900">{g?.dgTag || 'Unassigned'}</td>
                        <td className="p-3 font-semibold">{v?.name || 'Unknown Vendor'}</td>
                        <td className="p-3">{contract.contractStart} to {contract.contractEnd}</td>
                        <td className="p-3">{contract.visitsPerYear} visits/yr — {contract.scopeOfWork || 'Standard AMC'}</td>
                        <td className="p-3 text-right font-bold text-slate-900">{formatCurrency(contract.contractValue || 0)}</td>
                        <td className="p-3 text-center">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase ${
                            contract.status === 'active' ? 'bg-emerald-100 text-emerald-800' :
                            contract.status === 'renewal_due' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-700'
                          }`}>
                            {contract.status}
                          </span>
                        </td>
                      </tr>
                    );
                  });
                })()}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {reportType === 'aging' && (
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs space-y-6">
          <div className="flex justify-between items-center border-b border-slate-200 pb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Accounts Receivable Aging Schedule</h2>
              <p className="text-xs text-slate-500">Outstanding invoice balance breakdown across 0-30, 31-60, 61-90, and 90+ day overdue buckets.</p>
            </div>
            <button onClick={() => window.print()} className="bg-blue-600 text-white text-xs font-bold px-3 py-1.5 rounded flex items-center gap-1">
              <Printer className="w-3.5 h-3.5" /> Print
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100 text-slate-700 font-bold uppercase text-[11px] border-b border-slate-200">
                  <th className="p-3">Client Name</th>
                  <th className="p-3 text-right">0 - 30 Days</th>
                  <th className="p-3 text-right">31 - 60 Days</th>
                  <th className="p-3 text-right">61 - 90 Days</th>
                  <th className="p-3 text-right">90+ Days Overdue</th>
                  <th className="p-3 text-right">Total Outstanding</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-slate-800 font-medium">
                {(() => {
                  const clientAgingMap: Record<string, {
                    clientName: string;
                    b0_30: number;
                    b31_60: number;
                    b61_90: number;
                    b90_plus: number;
                    total: number;
                  }> = {};

                  const today = new Date();

                  db.clients.forEach(c => {
                    clientAgingMap[c.id] = {
                      clientName: c.name,
                      b0_30: 0,
                      b31_60: 0,
                      b61_90: 0,
                      b90_plus: 0,
                      total: 0
                    };
                  });

                  consolidatedRows.forEach(item => {
                    if (!item.isPaid && item.grand > 0) {
                      const clientId = item.clientId || '';
                      if (!clientAgingMap[clientId]) {
                        const cl = db.clients.find(c => c.id === clientId);
                        clientAgingMap[clientId] = {
                          clientName: cl ? cl.name : (item.clientName || 'Direct Client'),
                          b0_30: 0,
                          b31_60: 0,
                          b61_90: 0,
                          b90_plus: 0,
                          total: 0
                        };
                      }

                      const gGen = db.gensets.find(g => g.id === item.gensetId);
                      const log = db.siteLogs.find(l => (gGen?.siteId && l.siteId === gGen.siteId && l.monthKey === item.monthKey) || (l.gensetId === item.gensetId && l.monthKey === item.monthKey));
                      const billDateStr = item.billType === 'diesel' ? log?.billDate : log?.rentalBillDate;
                      const billDate = billDateStr ? new Date(billDateStr) : new Date(item.monthKey + '-01');
                      const diffDays = Math.max(0, Math.floor((today.getTime() - billDate.getTime()) / (1000 * 3600 * 24)));

                      const target = clientAgingMap[clientId];
                      if (diffDays <= 30) target.b0_30 += item.grand;
                      else if (diffDays <= 60) target.b31_60 += item.grand;
                      else if (diffDays <= 90) target.b61_90 += item.grand;
                      else target.b90_plus += item.grand;

                      target.total += item.grand;
                    }
                  });

                  const agingList = Object.values(clientAgingMap).filter(a => a.total > 0);

                  if (agingList.length === 0) {
                    return (
                      <tr>
                        <td colSpan={6} className="p-8 text-center text-slate-400 italic">No outstanding receivables pending. All generated invoices are settled!</td>
                      </tr>
                    );
                  }

                  const grandTotalAging = agingList.reduce((sum, a) => sum + a.total, 0);

                  return (
                    <>
                      {agingList.map((a, idx) => (
                        <tr key={idx} className="hover:bg-slate-50">
                          <td className="p-3 font-bold text-slate-900">{a.clientName}</td>
                          <td className="p-3 text-right text-slate-700 font-mono">₹{a.b0_30.toLocaleString('en-IN')}</td>
                          <td className="p-3 text-right text-slate-700 font-mono">₹{a.b31_60.toLocaleString('en-IN')}</td>
                          <td className="p-3 text-right text-amber-700 font-mono font-bold">₹{a.b61_90.toLocaleString('en-IN')}</td>
                          <td className="p-3 text-right text-red-700 font-mono font-black">₹{a.b90_plus.toLocaleString('en-IN')}</td>
                          <td className="p-3 text-right font-black text-slate-900 font-mono">₹{a.total.toLocaleString('en-IN')}</td>
                        </tr>
                      ))}
                      <tr className="bg-slate-100 font-black text-slate-900 text-xs uppercase border-t-2 border-slate-300">
                        <td className="p-3">Grand Total Receivables</td>
                        <td className="p-3 text-right font-mono">₹{agingList.reduce((s, a) => s + a.b0_30, 0).toLocaleString('en-IN')}</td>
                        <td className="p-3 text-right font-mono">₹{agingList.reduce((s, a) => s + a.b31_60, 0).toLocaleString('en-IN')}</td>
                        <td className="p-3 text-right font-mono text-amber-800">₹{agingList.reduce((s, a) => s + a.b61_90, 0).toLocaleString('en-IN')}</td>
                        <td className="p-3 text-right font-mono text-red-800">₹{agingList.reduce((s, a) => s + a.b90_plus, 0).toLocaleString('en-IN')}</td>
                        <td className="p-3 text-right font-mono text-blue-900">₹{grandTotalAging.toLocaleString('en-IN')}</td>
                      </tr>
                    </>
                  );
                })()}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {reportType === 'tds' && (
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs space-y-6">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-200 pb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">TDS Deduction &amp; Reconciliation Report</h2>
              <p className="text-xs text-slate-500">Client-wise total Tax Deducted at Source (TDS) under Section 194C / 194I for Financial Year {selectedFY}.</p>
            </div>
            <div className="flex items-center gap-2">
              <label className="text-xs font-bold text-slate-600">Financial Year:</label>
              <select
                value={selectedFY}
                onChange={e => setSelectedFY(e.target.value)}
                className="border rounded px-3 py-1.5 text-xs font-bold bg-white"
              >
                {fyOptions.map(fy => (
                  <option key={fy} value={fy}>FY {fy}</option>
                ))}
              </select>
              <button onClick={() => window.print()} className="bg-blue-600 text-white text-xs font-bold px-3 py-1.5 rounded flex items-center gap-1">
                <Printer className="w-3.5 h-3.5" /> Print
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100 text-slate-700 font-bold uppercase text-[11px] border-b border-slate-200">
                  <th className="p-3">Client Name</th>
                  <th className="p-3 text-right">Gross Billing (₹)</th>
                  <th className="p-3 text-right">TDS Section</th>
                  <th className="p-3 text-right">TDS Deducted (₹)</th>
                  <th className="p-3 text-right">Net Amount Received (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-slate-800 font-medium">
                {(() => {
                  const tdsMap: Record<string, {
                    clientName: string;
                    grossBilling: number;
                    tdsSection: string;
                    tdsAmount: number;
                    netReceived: number;
                  }> = {};

                  db.clients.forEach(c => {
                    tdsMap[c.id] = {
                      clientName: c.name,
                      grossBilling: 0,
                      tdsSection: '194C',
                      tdsAmount: 0,
                      netReceived: 0
                    };
                  });

                  consolidatedRows.forEach(item => {
                    const clientId = item.clientId || '';
                    if (!tdsMap[clientId]) {
                      const cl = db.clients.find(c => c.id === clientId);
                      tdsMap[clientId] = {
                        clientName: cl ? cl.name : (item.clientName || 'Direct Client'),
                        grossBilling: 0,
                        tdsSection: '194C',
                        tdsAmount: 0,
                        netReceived: 0
                      };
                    }

                    const target = tdsMap[clientId];
                    target.grossBilling += item.grand;

                    const gGen = db.gensets.find(g => g.id === item.gensetId);
                    const log = db.siteLogs.find(l => (gGen?.siteId && l.siteId === gGen.siteId && l.monthKey === item.monthKey) || (l.gensetId === item.gensetId && l.monthKey === item.monthKey));
                    if (log) {
                      if (item.billType === 'diesel') {
                        if (log.isPaid) {
                          const tds = log.tdsAmount || (log.tdsDeducted ? Math.round(item.grand * 0.02) : 0);
                          target.tdsAmount += tds;
                          target.netReceived += (log.netAmountReceived || (item.grand - tds));
                          if (log.tdsSection) target.tdsSection = log.tdsSection;
                        }
                      } else {
                        if (log.rentalIsPaid) {
                          const tds = log.rentalTdsAmount || (log.rentalTdsDeducted ? Math.round(item.grand * 0.02) : 0);
                          target.tdsAmount += tds;
                          target.netReceived += (log.rentalNetAmountReceived || (item.grand - tds));
                          if (log.rentalTdsSection) target.tdsSection = log.rentalTdsSection;
                        }
                      }
                    }
                  });

                  const list = Object.values(tdsMap).filter(t => t.grossBilling > 0 || t.tdsAmount > 0);

                  if (list.length === 0) {
                    return (
                      <tr>
                        <td colSpan={5} className="p-8 text-center text-slate-400 italic">No TDS data recorded for FY {selectedFY}.</td>
                      </tr>
                    );
                  }

                  return (
                    <>
                      {list.map((t, idx) => (
                        <tr key={idx} className="hover:bg-slate-50">
                          <td className="p-3 font-bold text-slate-900">{t.clientName}</td>
                          <td className="p-3 text-right font-mono font-bold text-slate-800">₹{t.grossBilling.toLocaleString('en-IN')}</td>
                          <td className="p-3 text-right font-mono text-slate-600">Sec {t.tdsSection || '194C'}</td>
                          <td className="p-3 text-right font-mono font-bold text-amber-800">₹{t.tdsAmount.toLocaleString('en-IN')}</td>
                          <td className="p-3 text-right font-mono font-black text-emerald-800">₹{t.netReceived.toLocaleString('en-IN')}</td>
                        </tr>
                      ))}
                      <tr className="bg-slate-100 font-black text-slate-900 text-xs uppercase border-t-2 border-slate-300">
                        <td className="p-3">FY {selectedFY} Total TDS Reconciliation</td>
                        <td className="p-3 text-right font-mono">₹{list.reduce((s, x) => s + x.grossBilling, 0).toLocaleString('en-IN')}</td>
                        <td className="p-3 text-right">—</td>
                        <td className="p-3 text-right font-mono text-amber-800">₹{list.reduce((s, x) => s + x.tdsAmount, 0).toLocaleString('en-IN')}</td>
                        <td className="p-3 text-right font-mono text-emerald-800">₹{list.reduce((s, x) => s + x.netReceived, 0).toLocaleString('en-IN')}</td>
                      </tr>
                    </>
                  );
                })()}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {reportType === 'profitability' && (
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs space-y-6">
          <div className="flex justify-between items-center border-b border-slate-200 pb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Site &amp; Client Net Profitability Margin Sheet</h2>
              <p className="text-xs text-slate-500">Gross billed revenue vs direct operational and maintenance expenses per site.</p>
            </div>
            <button onClick={() => window.print()} className="bg-blue-600 text-white text-xs font-bold px-3 py-1.5 rounded flex items-center gap-1">
              <Printer className="w-3.5 h-3.5" /> Print
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100 text-slate-700 font-bold uppercase text-[11px] border-b border-slate-200">
                  <th className="p-3">Site / Client</th>
                  <th className="p-3 text-right">Fuel Billed</th>
                  <th className="p-3 text-right">Rental Billed</th>
                  <th className="p-3 text-right">Total Revenue</th>
                  <th className="p-3 text-right">Fuel Cost</th>
                  <th className="p-3 text-right">Maintenance Cost</th>
                  <th className="p-3 text-right">Net Operating Profit</th>
                  <th className="p-3 text-right">Margin %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-slate-800 font-medium">
                {db.gensets.map(g => {
                  const siteFuelRev = consolidatedRows.filter(l => l.gensetId === g.id && l.billType === 'diesel').reduce((s, l) => s + l.grand, 0);
                  const siteRentalRev = consolidatedRows.filter(l => l.gensetId === g.id && l.billType === 'rental').reduce((s, l) => s + l.grand, 0);
                  const totalRev = siteFuelRev + siteRentalRev;

                  const fuelCost = consolidatedRows.filter(l => l.gensetId === g.id && l.billType === 'diesel').reduce((s, l) => s + l.subtotal, 0);
                  const maintCost = (db.serviceRecords || []).filter(s => s.gensetId === g.id).reduce((sum, s) => sum + (s.totalCost || 0), 0);
                  const netProfit = totalRev - fuelCost - maintCost;
                  const marginPct = totalRev > 0 ? ((netProfit / totalRev) * 100).toFixed(1) : '0.0';

                  return (
                    <tr key={g.id} className="hover:bg-slate-50">
                      <td className="p-3 font-bold text-slate-900">{g.siteName} <span className="text-slate-400 font-normal">({g.clientName || 'Client'})</span></td>
                      <td className="p-3 text-right font-mono text-blue-700">₹{siteFuelRev.toLocaleString('en-IN')}</td>
                      <td className="p-3 text-right font-mono text-emerald-700">₹{siteRentalRev.toLocaleString('en-IN')}</td>
                      <td className="p-3 text-right font-mono font-bold text-slate-900">₹{totalRev.toLocaleString('en-IN')}</td>
                      <td className="p-3 text-right font-mono text-amber-700">₹{fuelCost.toLocaleString('en-IN')}</td>
                      <td className="p-3 text-right font-mono text-amber-700">₹{maintCost.toLocaleString('en-IN')}</td>
                      <td className={`p-3 text-right font-mono font-black ${netProfit >= 0 ? 'text-emerald-800' : 'text-red-700'}`}>₹{netProfit.toLocaleString('en-IN')}</td>
                      <td className={`p-3 text-right font-mono font-black ${parseFloat(marginPct) >= 0 ? 'text-emerald-800' : 'text-red-700'}`}>{marginPct}%</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {reportType === 'company_pnl' && (
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs space-y-6">
          <div className="flex justify-between items-center border-b border-slate-200 pb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Legal Company Profit &amp; Loss Statement</h2>
              <p className="text-xs text-slate-500">Legal entity level consolidated financial performance for {db.company.name}.</p>
            </div>
            <button onClick={() => window.print()} className="bg-blue-600 text-white text-xs font-bold px-3 py-1.5 rounded flex items-center gap-1">
              <Printer className="w-3.5 h-3.5" /> Print
            </button>
          </div>

          {(() => {
            const fuelBilled = consolidatedRows.filter(l => l.billType === 'diesel').reduce((s, l) => s + l.grand, 0);
            const rentalBilled = consolidatedRows.filter(l => l.billType === 'rental').reduce((s, l) => s + l.grand, 0);
            const totalRevenue = fuelBilled + rentalBilled;

            const fuelExpenses = consolidatedRows.filter(l => l.billType === 'diesel').reduce((s, l) => s + l.subtotal, 0);
            const maintenanceExpenses = (db.serviceRecords || []).reduce((sum, s) => sum + (s.totalCost || 0), 0);
            const totalDirectExpenses = fuelExpenses + maintenanceExpenses;

            const grossOperatingMargin = totalRevenue - totalDirectExpenses;

            const companyOverheads = (db.companyExpenses || []).reduce((s, e) => s + (e.amount || 0), 0);

            const netProfitBeforeTax = grossOperatingMargin - companyOverheads;

            return (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-slate-50 p-6 rounded-xl border border-slate-200 space-y-4">
                  <h3 className="text-sm font-black text-slate-900 uppercase border-b border-slate-300 pb-2">{db.company.name} — P&amp;L Summary</h3>
                  <div className="flex justify-between text-xs py-1">
                    <span className="text-slate-600">Company GSTIN:</span>
                    <span className="font-bold text-slate-900">{db.company.gstin || 'N/A'}</span>
                  </div>
                  <div className="flex justify-between text-xs py-1">
                    <span className="text-slate-600">PAN:</span>
                    <span className="font-bold text-slate-900">{db.company.pan || 'N/A'}</span>
                  </div>

                  <div className="border-t border-slate-200 pt-3 space-y-2">
                    <span className="text-xs font-black uppercase text-slate-500">I. Revenue</span>
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-600">Fuel Run Billing:</span>
                      <span className="font-mono font-bold text-blue-700">₹{fuelBilled.toLocaleString('en-IN')}</span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-600">Fixed Rental Billing:</span>
                      <span className="font-mono font-bold text-emerald-700">₹{rentalBilled.toLocaleString('en-IN')}</span>
                    </div>
                    <div className="flex justify-between text-xs font-bold pt-1 border-t">
                      <span>Total Revenue:</span>
                      <span className="font-mono text-slate-900">₹{totalRevenue.toLocaleString('en-IN')}</span>
                    </div>
                  </div>

                  <div className="border-t border-slate-200 pt-3 space-y-2">
                    <span className="text-xs font-black uppercase text-slate-500">II. Direct Operational Expenses</span>
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-600">Diesel Fuel Expenses:</span>
                      <span className="font-mono font-bold text-amber-700">₹{fuelExpenses.toLocaleString('en-IN')}</span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-600">Fleet Service &amp; Spares:</span>
                      <span className="font-mono font-bold text-amber-700">₹{maintenanceExpenses.toLocaleString('en-IN')}</span>
                    </div>
                    <div className="flex justify-between text-xs font-bold pt-1 border-t">
                      <span>Total Direct Expenses:</span>
                      <span className="font-mono text-amber-800">₹{totalDirectExpenses.toLocaleString('en-IN')}</span>
                    </div>
                  </div>

                  <div className="border-t border-slate-300 pt-3 flex justify-between text-xs py-1 bg-amber-50/50 p-2 rounded">
                    <span className="text-slate-900 font-extrabold uppercase">Gross Operating Margin:</span>
                    <span className="font-mono font-black text-amber-900">₹{grossOperatingMargin.toLocaleString('en-IN')}</span>
                  </div>

                  <div className="border-t border-slate-200 pt-3 space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-xs font-black uppercase text-slate-500">III. Company Overheads</span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-600">Total Company Overhead Expenses:</span>
                      <span className="font-mono font-bold text-red-700">₹{companyOverheads.toLocaleString('en-IN')}</span>
                    </div>
                  </div>

                  <div className={`border-t-2 border-slate-900 pt-3 flex justify-between text-sm p-3 rounded font-black ${netProfitBeforeTax >= 0 ? 'bg-emerald-100 text-emerald-900' : 'bg-red-100 text-red-900'}`}>
                    <span>NET PROFIT BEFORE TAX:</span>
                    <span className="font-mono">₹{netProfitBeforeTax.toLocaleString('en-IN')}</span>
                  </div>
                </div>

                {/* Company Overhead Expenses List / Entry */}
                <div className="bg-slate-50 p-6 rounded-xl border border-slate-200 space-y-4">
                  <div className="flex justify-between items-center border-b pb-2">
                    <h3 className="text-sm font-black text-slate-900 uppercase">Company Overhead Expenses</h3>
                  </div>

                  <div className="overflow-y-auto max-h-[350px]">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-200 text-slate-700 font-bold uppercase text-[10px]">
                          <th className="p-2">Category</th>
                          <th className="p-2">Description</th>
                          <th className="p-2 text-right">Amount (₹)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {(db.companyExpenses || []).length === 0 ? (
                          <tr>
                            <td colSpan={3} className="p-4 text-center text-slate-400 italic">No overhead expenses recorded.</td>
                          </tr>
                        ) : (
                          (db.companyExpenses || []).map(e => (
                            <tr key={e.id} className="hover:bg-slate-100">
                              <td className="p-2 font-bold uppercase text-slate-800 text-[10px]">{e.category}</td>
                              <td className="p-2 text-slate-600">{e.description} <span className="text-slate-400 text-[10px]">({e.expenseDate})</span></td>
                              <td className="p-2 text-right font-mono font-bold text-red-700">₹{e.amount.toLocaleString('en-IN')}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {reportType === 'bank_wise' && (
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs space-y-6">
          <div className="flex justify-between items-center border-b border-slate-200 pb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Bank-wise Transaction Ledger</h2>
              <p className="text-xs text-slate-500">Bank account specific collection deposits and payment trace ledger.</p>
            </div>
            <select
              value={selectedBankId}
              onChange={(e) => setSelectedBankId(e.target.value)}
              className="border border-slate-300 rounded px-3 py-1.5 text-xs font-bold bg-white"
            >
              {(db.bankAccounts || [db.company.bankDetails]).map(b => (
                <option key={b.id || b.accountNumber} value={b.id || b.accountNumber}>{b.bankName} - {b.accountNumber}</option>
              ))}
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100 text-slate-700 font-bold uppercase text-[11px] border-b border-slate-200">
                  <th className="p-3">Date</th>
                  <th className="p-3">Transaction Type</th>
                  <th className="p-3">Particulars / Ref</th>
                  <th className="p-3 text-right">Credit (Deposit)</th>
                  <th className="p-3 text-right">Debit (Expense)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-slate-800 font-medium">
                {(() => {
                  const currentBank = (db.bankAccounts || [db.company.bankDetails]).find(b => (b.id || b.accountNumber) === selectedBankId);
                  const bankId = currentBank?.id || currentBank?.accountNumber || '';

                  const txns: Array<{
                    date: string;
                    type: 'Credit' | 'Debit';
                    particulars: string;
                    refNo: string;
                    credit: number;
                    debit: number;
                  }> = [];

                  db.siteLogs.forEach(log => {
                    if (log.isPaid && (log.paidToBankAccountId === bankId || log.bankAccountId === bankId || (!log.paidToBankAccountId && bankId === 'bank-canara'))) {
                      txns.push({
                        date: log.paymentDate || log.billDate || '2026-05-01',
                        type: 'Credit',
                        particulars: `Fuel Bill Receipt — ${log.billNo}`,
                        refNo: log.paymentRefNo || 'EFT',
                        credit: log.paymentAmount || 0,
                        debit: 0
                      });
                    }
                    if (log.rentalIsPaid && (log.rentalPaidToBankAccountId === bankId || log.rentalBankAccountId === bankId || (!log.rentalPaidToBankAccountId && bankId === 'bank-canara'))) {
                      txns.push({
                        date: log.rentalPaymentDate || log.rentalBillDate || '2026-05-01',
                        type: 'Credit',
                        particulars: `Rental Bill Receipt — ${log.rentalBillNo}`,
                        refNo: log.rentalPaymentRefNo || 'EFT',
                        credit: log.rentalPaymentAmount || 0,
                        debit: 0
                      });
                    }
                  });

                  (db.companyExpenses || []).forEach(exp => {
                    if (exp.paidFromBankAccountId === bankId) {
                      txns.push({
                        date: exp.expenseDate,
                        type: 'Debit',
                        particulars: `Company Expense — ${exp.description} (${exp.category})`,
                        refNo: exp.id,
                        credit: 0,
                        debit: exp.amount
                      });
                    }
                  });

                  txns.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

                  if (txns.length === 0) {
                    return (
                      <tr>
                        <td colSpan={5} className="p-8 text-center text-slate-400 italic">No transactions recorded for selected bank account.</td>
                      </tr>
                    );
                  }

                  return txns.map((t, idx) => (
                    <tr key={idx} className="hover:bg-slate-50">
                      <td className="p-3 font-mono">{t.date}</td>
                      <td className="p-3">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${t.type === 'Credit' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}`}>
                          {t.type}
                        </span>
                      </td>
                      <td className="p-3 font-bold text-slate-900">{t.particulars} <span className="text-slate-400 font-normal font-mono">({t.refNo})</span></td>
                      <td className="p-3 text-right font-mono font-bold text-emerald-700">{t.credit > 0 ? `₹${t.credit.toLocaleString('en-IN')}` : '—'}</td>
                      <td className="p-3 text-right font-mono font-bold text-red-700">{t.debit > 0 ? `₹${t.debit.toLocaleString('en-IN')}` : '—'}</td>
                    </tr>
                  ));
                })()}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {reportType === 'consolidated_banks' && (
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs space-y-6">
          <div className="flex justify-between items-center border-b border-slate-200 pb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Consolidated All-Banks Collections Summary</h2>
              <p className="text-xs text-slate-500">Cross-bank collection distribution and account balance summary.</p>
            </div>
            <button onClick={() => window.print()} className="bg-blue-600 text-white text-xs font-bold px-3 py-1.5 rounded flex items-center gap-1">
              <Printer className="w-3.5 h-3.5" /> Print
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {(db.bankAccounts || [db.company.bankDetails]).map(b => {
              const bankId = b.id || b.accountNumber;
              let totalCredit = 0;
              let totalDebit = 0;

              db.siteLogs.forEach(l => {
                if (l.isPaid && (l.paidToBankAccountId === bankId || l.bankAccountId === bankId || (!l.paidToBankAccountId && bankId === 'bank-canara'))) {
                  totalCredit += (l.paymentAmount || 0);
                }
                if (l.rentalIsPaid && (l.rentalPaidToBankAccountId === bankId || l.rentalBankAccountId === bankId || (!l.rentalPaidToBankAccountId && bankId === 'bank-canara'))) {
                  totalCredit += (l.rentalPaymentAmount || 0);
                }
              });

              (db.companyExpenses || []).forEach(e => {
                if (e.paidFromBankAccountId === bankId) {
                  totalDebit += (e.amount || 0);
                }
              });

              const netBalance = totalCredit - totalDebit;

              return (
                <div key={bankId} className="bg-slate-50 p-5 rounded-xl border border-slate-200 space-y-2">
                  <div className="flex items-center gap-2 text-blue-800 font-black text-sm border-b pb-2">
                    <Landmark className="w-4 h-4 text-blue-600" />
                    <span>{b.bankName}</span>
                  </div>
                  <div className="text-xs text-slate-600 space-y-1 pt-1">
                    <div className="flex justify-between"><span>Branch:</span><span className="font-semibold text-slate-800">{b.branch}</span></div>
                    <div className="flex justify-between"><span>A/C No:</span><span className="font-mono font-bold text-slate-800">{b.accountNumber}</span></div>
                    <div className="flex justify-between"><span>IFSC:</span><span className="font-mono text-slate-600">{b.ifscCode}</span></div>
                    <div className="flex justify-between pt-2 border-t"><span>Total Collections Credited:</span><span className="font-mono font-bold text-emerald-700">₹{totalCredit.toLocaleString('en-IN')}</span></div>
                    <div className="flex justify-between"><span>Total Expenses Debited:</span><span className="font-mono font-bold text-red-700">₹{totalDebit.toLocaleString('en-IN')}</span></div>
                    <div className="flex justify-between pt-2 border-t font-extrabold text-slate-900 text-xs"><span>Net Account Balance:</span><span className="font-mono text-blue-900 font-black">₹{netBalance.toLocaleString('en-IN')}</span></div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {reportType === 'audit' && (
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs space-y-6">
          <div className="flex justify-between items-center border-b border-slate-200 pb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Audit &amp; Reconciliation Hub</h2>
              <p className="text-xs text-slate-500">System audit, diesel stock variance reconciliation, and bank receipt matching engines.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-5 border border-slate-200 rounded-xl bg-slate-50 flex flex-col justify-between space-y-4">
              <div>
                <div className="flex items-center gap-2 text-slate-900 font-bold text-sm mb-1">
                  <Fuel className="w-4 h-4 text-amber-600" />
                  <span>Fuel Reconciliation Engine</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Reconcile opening stock, diesel fill receipts, and site run hours against consumption formulas to catch diesel leakage or unrecorded stock.
                </p>
              </div>
              <button
                onClick={() => onNavigate?.('fuel-monitoring')}
                className="bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs px-4 py-2 rounded shadow-xs w-fit cursor-pointer"
              >
                Open Fuel Reconciliation Engine
              </button>
            </div>

            <div className="p-5 border border-slate-200 rounded-xl bg-slate-50 flex flex-col justify-between space-y-4">
              <div>
                <div className="flex items-center gap-2 text-slate-900 font-bold text-sm mb-1">
                  <Calculator className="w-4 h-4 text-emerald-600" />
                  <span>Payment Receipts &amp; Bank Matching</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Match incoming bank settlements against generated diesel and rental invoices to verify accounts receivable clearance.
                </p>
              </div>
              <button
                onClick={() => onNavigate?.('payments-diesel')}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-4 py-2 rounded shadow-xs w-fit cursor-pointer"
              >
                Open Payment Receipts
              </button>
            </div>
          </div>
        </div>
      )}

      {reportType === 'site' && genset && (
        <div className="flex justify-center bg-slate-150 p-2 sm:p-4 rounded-xl print:bg-white print:p-0">
          
          {/* Printable Site Log Sheet A4 container */}
          <div 
            id="printable-report-card" 
            className="bg-white text-black p-6 md:p-8 border border-slate-350 shadow-md font-sans w-full max-w-[800px] leading-relaxed print:shadow-none print:border-none"
            style={{ letterSpacing: '0.01em', minHeight: '297mm' }}
          >
            
            {/* Header / Letterhead Title */}
            <div className="border-b-2 border-slate-300 pb-4 flex justify-between items-start">
              <div>
                {db.company.logoUrl ? (
                  <img 
                    referrerPolicy="no-referrer" 
                    src={db.company.logoUrl} 
                    alt="Company Logo" 
                    className="h-14 object-contain mb-2 max-w-[300px]" 
                  />
                ) : null}
                
                {(!db.company.logoUrl || !db.company.hideCompanyNameWithLogo) && (
                  <h1 className="text-lg font-black uppercase tracking-wider text-slate-900 leading-tight">
                    {db.company.name}
                  </h1>
                )}
                <p className="text-[10px] text-slate-500 font-medium max-w-[450px] leading-relaxed mt-1 whitespace-pre-line">
                  {db.company.address} | Tel: {db.company.contactNumber}
                </p>
                <div className="text-[9px] font-bold text-slate-600 mt-0.5 uppercase">
                  GSTIN: {db.company.gstin} | PAN: {db.company.pan}
                </div>
              </div>

              <div className="text-right flex flex-col justify-between h-full">
                <div>
                  <span className="bg-slate-100 text-slate-800 text-[10px] font-black uppercase px-2.5 py-1 rounded inline-block">
                    Genset Log Sheet
                  </span>
                  <span className="block text-[8px] font-bold text-slate-400 mt-1 uppercase tracking-wider">
                    Operational Running Record — Not a Tax Invoice
                  </span>
                </div>
                <div className="text-[10px] leading-tight text-slate-500 mt-2">
                  <div><strong>Month:</strong> {selectedMonthFormatted}</div>
                  {siteLog?.billNo && <div><strong>Ref InvoiceNo:</strong> {siteLog.billNo}</div>}
                  {siteLog?.billDate && <div><strong>Date:</strong> {new Date(siteLog.billDate).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })}</div>}
                </div>
              </div>
            </div>

            {/* Site particulars Grid matching Image 1 constraints */}
            <div className="grid grid-cols-2 border-b border-slate-200 py-3 text-[11px] gap-6 text-left">
              <div>
                <h4 className="text-[9px] uppercase font-bold text-slate-400 tracking-wider">To:</h4>
                <div className="font-extrabold text-slate-900 mt-0.5">{client?.name || 'M/s LIC of India'}</div>
                <div className="text-slate-800 font-bold leading-normal mt-0.5">{genset.siteName}</div>
                <div className="text-slate-600 leading-normal whitespace-pre-line">{genset.siteAddress || client?.address}</div>
                {client?.gstin && <div className="font-mono text-[10px] mt-1"><strong>Client GSTIN:</strong> {client.gstin}</div>}
              </div>

              <div className="bg-slate-50/50 p-2.5 rounded border border-slate-150">
                <h4 className="text-[9px] uppercase font-bold text-slate-450 tracking-wider">Generator & Meter Spec:</h4>
                <div className="font-bold text-slate-800 mt-0.5">Location: <span className="font-extrabold text-blue-900">{genset.siteName}</span></div>
                <div>Genset Capacity: <strong>{genset.capacity}</strong></div>
                <div>Standard Fuel Consumption: <strong>{genset.dieselQuantityPerHour} Ltrs / Hour</strong></div>
              </div>
            </div>

            {/* Meter reading and tally verification card */}
            <div className="my-4 p-3 bg-blue-50/40 rounded border border-blue-100 grid grid-cols-3 gap-2.5 text-[11px] font-mono leading-normal">
              <div>
                <span className="text-[9px] text-slate-400 uppercase font-sans font-bold block">Start Meter Reading</span>
                <span className="text-xs font-bold text-slate-800">{siteLog?.startMeter || '0.0'} Hours</span>
              </div>
              <div>
                <span className="text-[9px] text-slate-400 uppercase font-sans font-bold block">End Meter Reading</span>
                <span className="text-xs font-bold text-slate-800">{siteLog?.endMeter || '0.0'} Hours</span>
              </div>
              <div>
                <span className="text-[9px] text-slate-400 uppercase font-sans font-bold block">Meter Run Hours</span>
                <span className="text-xs font-extrabold text-blue-800">
                  {formatMinutesToTime(meterDiffMins)} Hrs ({formatMinutesToDecimal(meterDiffMins, 2)} decimals)
                </span>
              </div>
            </div>

            {/* Table of Recorded Clock Entries */}
            <div className="mt-6 space-y-3 text-left">
              <h3 className="text-sm font-black text-slate-900 uppercase tracking-widest font-sans border-l-4 border-indigo-600 pl-2">
                Accumulated Log Timings Tally Breakdown
              </h3>
              
              <table className="w-full text-left text-xs border-collapse border border-slate-300 shadow-xs">
                <thead>
                  <tr className="border-b border-slate-300 bg-slate-100/80 text-slate-800 font-extrabold uppercase text-[10px] tracking-widest leading-none">
                    <th className="py-3 px-4 text-center border-r border-slate-300 w-16">SL.NO</th>
                    <th className="py-3 px-4 border-r border-slate-300">RUNNING DATE</th>
                    <th className="py-3 px-4 border-r border-slate-300">START CLOCK</th>
                    <th className="py-3 px-4 border-r border-slate-300">END CLOCK</th>
                    <th className="py-3 px-4 text-right">TOTAL RUN DURATION</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-250 font-mono text-slate-900 bg-white">
                  {!(siteLog?.entries) || siteLog.entries.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-14 font-sans text-center bg-white">
                        <div className="flex flex-col items-center justify-center max-w-md mx-auto space-y-2.5 p-4">
                          <div className="p-3 bg-slate-50 text-slate-450 rounded-full border border-slate-150">
                            <Clock className="h-7 w-7 text-slate-450" />
                          </div>
                          <h4 className="text-slate-900 font-extrabold text-xs">No clock running entries recorded</h4>
                          <p className="text-slate-500 text-[10.5px] leading-relaxed">
                            No generator run periods or timing details have been entered yet for this month.
                          </p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    siteLog.entries.map((e, idx) => {
                      // Pretty date helper
                      const displayDate = e.date ? new Date(e.date).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' }) : '---';
                      return (
                        <tr key={e.id} className="hover:bg-slate-50/50 text-slate-900 leading-normal">
                          <td className="py-3 px-4 text-center font-bold text-slate-450 border-r border-slate-200 font-sans">{idx + 1}</td>
                          <td className="py-3 px-4 border-r border-slate-200 font-sans font-extrabold text-slate-850">{displayDate}</td>
                          <td className="py-3 px-4 border-r border-slate-200 font-bold">{e.startTime} Hrs</td>
                          <td className="py-3 px-4 border-r border-slate-200 font-bold">{e.endTime} Hrs</td>
                          <td className="py-3 px-4 text-right font-black text-blue-800">{formatMinutesToTime(e.durationMinutes)} Hrs</td>
                        </tr>
                      );
                    })
                  )}
                  {siteLog && siteLog.entries.length > 0 && (
                    <tr className="bg-slate-50 font-bold text-slate-900 border-t-2 border-slate-300 text-sm">
                      <td colSpan={4} className="py-3 px-4 uppercase text-right font-sans font-extrabold pr-4 text-xs tracking-wider">
                        Sum Total Running Hours Logged:
                      </td>
                      <td className="py-3 px-4 text-right font-black text-xl text-blue-900">
                        {formatMinutesToTime(clockMins)} Hrs
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Audit Status Card: compares Clock log to Generator Meter */}
            <div className="border border-slate-250 rounded-lg p-3 bg-slate-50/50 flex items-start gap-2.5 text-[10.5px] leading-relaxed my-5">
              <Info className="h-4.5 w-4.5 text-blue-600 shrink-0 mt-0.5" />
              <div className="w-full">
                <p className="font-extrabold text-slate-800 uppercase tracking-wider text-[10px]">
                  Audit & Compliance Verification Indicator:
                </p>
                <p className="text-slate-600 mt-0.5">
                  {Math.abs(clockMins - meterDiffMins) < 1.0 ? (
                    <span>The accumulated clock sheet duration matches the physical start/ending meter difference.</span>
                  ) : (
                    <span>The accumulated clock sheet duration does not match the physical start/ending meter difference.</span>
                  )}{" "}
                  Comparing <strong>Clock Total: {formatMinutesToTime(clockMins)} Hrs</strong> against <strong>Generator Meter Total: {formatMinutesToTime(meterDiffMins)} Hrs</strong>.
                </p>

                {/* Specific metrics grid matching user's exact specification */}
                <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-3 gap-2.5 font-mono text-[10px] bg-white p-2 rounded border border-slate-200">
                  <div className="p-1">
                    <span className="text-slate-400 uppercase font-sans text-[8px] font-bold block">Clock Log:</span>
                    <strong className="text-slate-800 font-extrabold">{formatMinutesToTime(clockMins)} Hrs</strong>
                  </div>
                  <div className="p-1">
                    <span className="text-slate-400 uppercase font-sans text-[8px] font-bold block">Meter Run:</span>
                    <strong className="text-slate-800 font-extrabold">{formatMinutesToTime(meterDiffMins)} Hrs</strong>
                  </div>
                  <div className="p-1">
                    <span className="text-slate-400 uppercase font-sans text-[8px] font-bold block">Difference:</span>
                    <strong className={Math.abs(clockMins - meterDiffMins) < 1.0 ? "text-emerald-700" : "text-amber-700"}>
                      {Math.abs(clockMins - meterDiffMins) < 1.0 ? (
                        "0 Hrs (Perfect Match)"
                      ) : (
                        `${formatMinutesToTime(Math.abs(clockMins - meterDiffMins))} Hrs (${clockMins > meterDiffMins ? 'Over-logged' : 'Under-logged'})`
                      )}
                    </strong>
                  </div>
                </div>

                <div className="mt-2 flex items-center gap-1.5">
                  {Math.abs(clockMins - meterDiffMins) < 1.0 ? (
                    <span className="px-1.5 py-0.5 bg-emerald-100 text-emerald-800 font-bold rounded text-[9px] uppercase">
                      ● Status: 100% Fully Tallied & Accurate
                    </span>
                  ) : (
                    <span className="px-1.5 py-0.5 bg-amber-100 text-amber-800 font-bold rounded text-[9px] uppercase">
                      ● Status: Unbalanced / Discrepancy warning
                    </span>
                  )}
                </div>
              </div>
                       {/* Verified signatures area */}
            <div className="grid grid-cols-2 gap-8 mt-8 border-t border-slate-200 pt-6 text-[11px] text-left">
              <div>
                {/* Left signature column: Client Site */}
                <div className="flex flex-col justify-end items-start h-full min-h-[90px]">
                  <div className="border-t border-slate-350 w-44 pt-1 font-bold text-[10px] uppercase text-slate-800 text-center font-sans">
                    Verified & Received By (Client Site)
                  </div>
                  <div className="text-[9px] text-slate-400 mt-0.5 text-center w-44">Name, Designation & Signature</div>
                </div>
              </div>

              <div className="flex flex-col justify-end items-end h-full text-right min-h-[90px]">
                {/* Right signature column: Vendor */}
                {db.company.signatureUrl && (
                  <div className="mb-2">
                    <img 
                      referrerPolicy="no-referrer" 
                      src={db.company.signatureUrl} 
                      alt="Authorized seal/sign" 
                      className="h-16 object-contain" 
                    />
                  </div>
                )}
                <div className="border-t border-slate-350 w-44 pt-1 font-bold text-[10px] uppercase text-slate-800 text-center font-sans">
                  Authorized Sign & Seal
                </div>
                <div className="text-[9px] text-slate-400 mt-0.5 text-center w-44">{db.company.name}</div>
              </div>
            </div>

            {/* Document Footer */}
            <div className="mt-8 pt-2 border-t border-slate-200 flex justify-between items-center text-[9px] text-slate-400 font-sans">
              <span>* This is a system-generated operational running record.</span>
              <span>Generated: {new Date().toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}</span>
            </div>         </div>

          </div>
        </div>
      )}

      {reportType === 'consolidated' && (
        <div 
          id="consolidated-auditor-card"
          className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm print:shadow-none print:border-none"
        >
          
          <div className="border-b-2 border-slate-200 pb-3 mb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-indigo-950 uppercase tracking-wider">
                Consolidated Billing audit report
              </h2>
              <p className="text-xs text-slate-400">
                Active Monthly diesel rates and generator run values for <strong className="text-slate-600">{selectedMonthFormatted}</strong>
              </p>
            </div>
            <div className="text-right text-xs text-slate-500">
              Generated: {new Date().toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })}
            </div>
          </div>

          {/* Interactive Report Filters */}
          <div className="bg-slate-50 border border-slate-200 p-3.5 rounded-xl mb-6 flex flex-wrap gap-4 items-end print:hidden">
            <div className="w-full sm:w-auto flex items-center gap-2">
              <span className="text-xs font-black text-slate-600 uppercase tracking-wider flex items-center gap-1">
                <Layers className="h-4 w-4 text-blue-600" />
                Filter Report:
              </span>
            </div>

            {/* Bill Wise Filter */}
            <div className="flex flex-col gap-1 min-w-[140px]">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Bill Wise</span>
              <select
                value={filterBillType}
                onChange={(e) => setFilterBillType(e.target.value as 'both' | 'diesel' | 'rental')}
                className="rounded border border-slate-200 text-xs bg-white text-slate-800 font-bold px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
              >
                <option value="both">Both (Diesel & Rent)</option>
                <option value="diesel">Diesel Run Bill Only</option>
                <option value="rental">Rent & OT Bill Only</option>
              </select>
            </div>

            {/* Client Wise Filter */}
            {userRole !== 'operator' && (
              <div className="flex flex-col gap-1 min-w-[160px]">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Client Wise</span>
                <select
                  value={filterClientId}
                  onChange={(e) => setFilterClientId(e.target.value)}
                  className="rounded border border-slate-200 text-xs bg-white text-slate-800 font-bold px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
                >
                  <option value="all">All Clients</option>
                  {db.clients.map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
            )}

            {/* Location Wise Filter */}
            {userRole !== 'operator' && (
              <div className="flex flex-col gap-1 min-w-[180px]">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Location Wise</span>
                <select
                  value={filterGensetId}
                  onChange={(e) => setFilterGensetId(e.target.value)}
                  className="rounded border border-slate-200 text-xs bg-white text-slate-800 font-bold px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
                >
                  <option value="all">All Locations / Sites</option>
                  {db.gensets.map(g => (
                    <option key={g.id} value={g.id}>{g.siteName}</option>
                  ))}
                </select>
              </div>
            )}

            {/* Group Wise Filter */}
            {userRole !== 'operator' && (
              <div className="flex flex-col gap-1 min-w-[150px]">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Internal Group</span>
                <select
                  value={filterGroupId}
                  onChange={(e) => setFilterGroupId(e.target.value)}
                  className="rounded border border-slate-200 text-xs bg-white text-slate-800 font-bold px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
                >
                  <option value="all">All Groups</option>
                  <option value="ungrouped">Ungrouped</option>
                  {(db.groups || []).map(group => (
                    <option key={group.id} value={group.id}>{group.name}</option>
                  ))}
                </select>
              </div>
            )}

            {/* Clear Button */}
            {(filterBillType !== 'both' || filterClientId !== 'all' || filterGensetId !== 'all' || filterGroupId !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setFilterBillType('both');
                  setFilterClientId('all');
                  setFilterGensetId('all');
                  setFilterGroupId('all');
                }}
                className="px-2.5 py-1.5 text-[10px] bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold rounded transiton cursor-pointer uppercase"
              >
                Reset
              </button>
            )}

            {/* Found matches summary */}
            <div className="ml-auto text-[10px] text-slate-400 font-bold self-center">
              Filtered matches: <strong className="text-slate-700">{filteredConsolidatedRows.length}</strong> of {consolidatedRows.length} total
            </div>
          </div>

          {/* Financial Splits snapshot showcasing GST and Base Splits */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            
            {/* Total Billed */}
            <div className="bg-slate-50 border border-slate-220 rounded-xl p-4 flex flex-col justify-between">
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Total Billed Amt</span>
                <span className="text-xl font-black text-slate-900 mt-1 block">
                  {formatCurrency(financialSummary.billedGrand)}
                </span>
              </div>
              <div className="mt-3 border-t border-slate-200/60 pt-2.5 space-y-1 text-[11px]">
                <div className="flex justify-between text-slate-500 font-medium">
                  <span>Running Cost (Base):</span>
                  <span className="font-mono text-slate-800 font-bold">{formatCurrency(financialSummary.billedSubtotal)}</span>
                </div>
                <div className="flex justify-between text-slate-500 font-medium">
                  <span>GST Taxes amount:</span>
                  <span className="font-mono text-slate-800 font-bold">{formatCurrency(financialSummary.billedTaxes)}</span>
                </div>
              </div>
            </div>

            {/* Total Received */}
            <div className="bg-emerald-50/50 border border-emerald-100 rounded-xl p-4 flex flex-col justify-between font-sans">
              <div>
                <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider block">Total Received</span>
                <span className="text-xl font-black text-emerald-850 mt-1 block">
                  {formatCurrency(financialSummary.receivedGrand)}
                </span>
              </div>
              <div className="mt-3 border-t border-emerald-200/50 pt-2.5 space-y-1 text-[11px]">
                <div className="flex justify-between text-emerald-700 font-medium">
                  <span>Running Cost (Base):</span>
                  <span className="font-mono text-emerald-950 font-bold">{formatCurrency(financialSummary.receivedSubtotal)}</span>
                </div>
                <div className="flex justify-between text-emerald-700 font-medium">
                  <span>GST Taxes amount:</span>
                  <span className="font-mono text-emerald-950 font-bold">{formatCurrency(financialSummary.receivedTaxes)}</span>
                </div>
              </div>
            </div>

            {/* Total Pending */}
            <div className="bg-rose-50/65 border border-rose-100 rounded-xl p-4 flex flex-col justify-between font-sans animate-pulse-slow">
              <div>
                <span className="text-[10px] font-bold text-rose-500 uppercase tracking-wider block">Outstanding / Pending</span>
                <span className="text-xl font-black text-rose-800 mt-1 block">
                  {formatCurrency(financialSummary.pendingGrand)}
                </span>
              </div>
              <div className="mt-3 border-t border-rose-200/50 pt-2.5 space-y-1 text-[11px]">
                <div className="flex justify-between text-rose-700 font-medium">
                  <span>Running Cost (Base):</span>
                  <span className="font-mono text-rose-950 font-bold">{formatCurrency(financialSummary.pendingSubtotal)}</span>
                </div>
                <div className="flex justify-between text-rose-700 font-medium">
                  <span>GST Taxes amount:</span>
                  <span className="font-mono text-rose-950 font-bold">{formatCurrency(financialSummary.pendingTaxes)}</span>
                </div>
              </div>
            </div>

          </div>

          {/* A) DIESEL RUNNING BILLS SECTION */}
          {(filterBillType === 'both' || filterBillType === 'diesel') && (
            <div className="mb-10">
              <div className="flex items-center gap-2 mb-3">
                <Fuel className="h-5 w-5 text-amber-600 print:text-slate-800" />
                <h3 className="text-sm font-black text-slate-800 uppercase tracking-wide">
                  Diesel Run-Time Billing Details ({dieselRows.length} {dieselRows.length === 1 ? 'Site' : 'Sites'})
                </h3>
              </div>
              
              <div className="overflow-x-auto border border-slate-200/80 rounded-xl bg-white shadow-sm print:shadow-none">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-[10px] font-bold text-slate-400 uppercase bg-slate-50/75 select-none text-slate-500">
                      <th className="py-2.5 px-3 text-center w-10">Sl</th>
                      <th className="py-2.5 px-3">Location Site</th>
                      <th className="py-2.5 px-3">Bill No</th>
                      <th className="py-2.5 px-3">Client (Zone)</th>
                      <th className="py-2.5 px-3 text-center">Gen Size</th>
                      <th className="py-2.5 px-3 text-right">Fuel Rate</th>
                      <th className="py-2.5 px-3 text-center">Run (HH:MM)</th>
                      <th className="py-2.5 px-3 text-right">Ltrs Charged</th>
                      <th className="py-2.5 px-3 text-right">Subtotal Base</th>
                      <th className="py-2.5 px-3 text-right">GST Taxes</th>
                      <th className="py-2.5 px-3 text-right font-extrabold text-amber-850 bg-slate-50/30">Grand Total</th>
                      <th className="py-2.5 px-3 text-center">Receipt Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono text-slate-700">
                    {dieselRows.length === 0 ? (
                      <tr>
                        <td colSpan={12} className="py-8 text-center font-sans text-slate-400 italic">
                          No Diesel Run Bills matching current filters.
                        </td>
                      </tr>
                    ) : (
                      dieselRows.map((r) => (
                        <tr key={r.id} className="hover:bg-slate-50/50 transition">
                          <td className="py-2.5 px-3 text-center font-sans text-slate-400">{r.serial}</td>
                          <td className="py-2.5 px-3 font-sans font-bold text-slate-800">{r.siteName.replace(' (Diesel Run)', '')}</td>
                          <td className="py-2.5 px-3 font-sans font-bold text-slate-600 bg-slate-50/55">{r.billNo || <span className="text-slate-350 italic font-normal font-sans">Not Issued</span>}</td>
                          <td className="py-2.5 px-3 font-sans text-slate-500">{r.clientName}</td>
                          <td className="py-2.5 px-3 text-center font-sans">{r.capacity}</td>
                          <td className="py-2.5 px-3 text-right">₹{r.price.toFixed(2)}</td>
                          <td className="py-2.5 px-3 text-center font-bold text-indigo-750">{formatMinutesToTime(r.totalMinutes)}</td>
                          <td className="py-2.5 px-3 text-right">{r.consumedLitres.toFixed(1)} L</td>
                          <td className="py-2.5 px-3 text-right font-sans font-bold text-slate-800">{formatCurrency(r.subtotal)}</td>
                          <td className="py-2.5 px-3 text-right font-sans text-slate-500">{formatCurrency(r.taxes)}</td>
                          <td className="py-2.5 px-3 text-right font-sans font-extrabold text-emerald-800 bg-emerald-50/15">{formatCurrency(r.grand)}</td>
                          <td className="py-2.5 px-3 text-center font-sans">
                            {r.isPaid && r.paymentDate ? (
                              <span className="text-emerald-800 font-extrabold bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded text-[10px]">
                                {r.paymentDate}
                              </span>
                            ) : (
                              <span className="text-rose-700 font-bold bg-rose-50 border border-rose-100 px-2 py-0.5 rounded text-[10px] uppercase">
                                Outstanding
                              </span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                    
                    {dieselRows.length > 0 && (
                      <tr className="bg-slate-100/80 font-extrabold text-xs text-slate-900 font-sans border-t border-slate-200 print:bg-slate-50">
                        <td colSpan={6} className="py-3 px-3 uppercase text-right text-slate-600">Diesel Running Total:</td>
                        <td className="py-3 px-3 text-center font-mono text-indigo-850">{formatMinutesToTime(dieselTotals.minutes)} Hrs</td>
                        <td className="py-3 px-3 text-right font-mono text-slate-800">{dieselTotals.litres.toFixed(1)} L</td>
                        <td className="py-3 px-3 text-right">{formatCurrency(dieselTotals.subtotal)}</td>
                        <td className="py-3 px-3 text-right">{formatCurrency(dieselTotals.taxes)}</td>
                        <td className="py-3 px-3 text-right text-sm text-emerald-800 font-black bg-emerald-50/20">{formatCurrency(dieselTotals.grand)}</td>
                        <td></td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* B) RENTAL & OT BILLS SECTION */}
          {(filterBillType === 'both' || filterBillType === 'rental') && (
            <div className="mb-10">
              <div className="flex items-center gap-2 mb-3">
                <Layers className="h-5 w-5 text-indigo-600 print:text-slate-800" />
                <h3 className="text-sm font-black text-slate-800 uppercase tracking-wide">
                  Rent & Overtime (OT) Billing Details ({rentalRows.length} {rentalRows.length === 1 ? 'Site' : 'Sites'})
                </h3>
              </div>
              
              <div className="overflow-x-auto border border-slate-200/80 rounded-xl bg-white shadow-sm print:shadow-none">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-[10px] font-bold text-slate-400 uppercase bg-slate-50/75 select-none text-slate-500">
                      <th className="py-2.5 px-3 text-center w-10">Sl</th>
                      <th className="py-2.5 px-3">Location Site</th>
                      <th className="py-2.5 px-3">Bill No</th>
                      <th className="py-2.5 px-3">Client (Zone)</th>
                      <th className="py-2.5 px-3 text-center">Gen Size</th>
                      <th className="py-2.5 px-3 text-right">Basic Rent</th>
                      <th className="py-2.5 px-3 text-right">DG OT (Off)</th>
                      <th className="py-2.5 px-3 text-right">DG OT (Sun)</th>
                      <th className="py-2.5 px-3 text-right">Op OT (Off)</th>
                      <th className="py-2.5 px-3 text-right">Op OT (Sun)</th>
                      <th className="py-2.5 px-3 text-right">Subtotal Base</th>
                      <th className="py-2.5 px-3 text-right">GST Taxes</th>
                      <th className="py-2.5 px-3 text-right font-extrabold text-indigo-900 bg-slate-50/30">Grand Total</th>
                      <th className="py-2.5 px-3 text-center">Receipt Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono text-slate-700">
                    {rentalRows.length === 0 ? (
                      <tr>
                        <td colSpan={14} className="py-8 text-center font-sans text-slate-400 italic">
                          No Rent & OT Bills matching current filters.
                        </td>
                      </tr>
                    ) : (
                      rentalRows.map((r) => (
                        <tr key={r.id} className="hover:bg-slate-50/50 transition">
                          <td className="py-2.5 px-3 text-center font-sans text-slate-400">{r.serial}</td>
                          <td className="py-2.5 px-3 font-sans font-bold text-slate-800">{r.siteName.replace(' (Rent & OT)', '')}</td>
                          <td className="py-2.5 px-3 font-sans font-bold text-slate-600 bg-slate-50/55">{r.billNo || <span className="text-slate-350 italic font-normal font-sans">Not Issued</span>}</td>
                          <td className="py-2.5 px-3 font-sans text-slate-500">{r.clientName}</td>
                          <td className="py-2.5 px-3 text-center font-sans">{r.capacity}</td>
                          <td className="py-2.5 px-3 text-right font-medium">₹{(r.basicRent || 0).toLocaleString('en-IN')}</td>
                          <td className="py-2.5 px-3 text-right text-slate-500">₹{(r.otDgOff || 0).toLocaleString('en-IN')}</td>
                          <td className="py-2.5 px-3 text-right text-slate-500">₹{(r.otDgSun || 0).toLocaleString('en-IN')}</td>
                          <td className="py-2.5 px-3 text-right text-slate-500">₹{(r.otOpOff || 0).toLocaleString('en-IN')}</td>
                          <td className="py-2.5 px-3 text-right text-slate-500">₹{(r.otOpSun || 0).toLocaleString('en-IN')}</td>
                          <td className="py-2.5 px-3 text-right font-sans font-bold text-slate-800">{formatCurrency(r.subtotal)}</td>
                          <td className="py-2.5 px-3 text-right font-sans text-slate-500">{formatCurrency(r.taxes)}</td>
                          <td className="py-2.5 px-3 text-right font-sans font-extrabold text-indigo-800 bg-indigo-50/15">{formatCurrency(r.grand)}</td>
                          <td className="py-2.5 px-3 text-center font-sans">
                            {r.isPaid && r.paymentDate ? (
                              <span className="text-emerald-800 font-extrabold bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded text-[10px]">
                                {r.paymentDate}
                              </span>
                            ) : (
                              <span className="text-rose-700 font-bold bg-rose-50 border border-rose-100 px-2 py-0.5 rounded text-[10px] uppercase">
                                Outstanding
                              </span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                    
                    {rentalRows.length > 0 && (
                      <tr className="bg-slate-100/80 font-extrabold text-xs text-slate-900 font-sans border-t border-slate-200 print:bg-slate-50">
                        <td colSpan={5} className="py-3 px-3 uppercase text-right text-slate-600">Rent & OT Totals:</td>
                        <td className="py-3 px-3 text-right font-mono">₹{rentalTotals.basicRent.toLocaleString('en-IN')}</td>
                        <td className="py-3 px-3 text-right font-mono text-slate-600">₹{rentalTotals.otDgOff.toLocaleString('en-IN')}</td>
                        <td className="py-3 px-3 text-right font-mono text-slate-600">₹{rentalTotals.otDgSun.toLocaleString('en-IN')}</td>
                        <td className="py-3 px-3 text-right font-mono text-slate-600">₹{rentalTotals.otOpOff.toLocaleString('en-IN')}</td>
                        <td className="py-3 px-3 text-right font-mono text-slate-600">₹{rentalTotals.otOpSun.toLocaleString('en-IN')}</td>
                        <td className="py-3 px-3 text-right">{formatCurrency(rentalTotals.subtotal)}</td>
                        <td className="py-3 px-3 text-right">{formatCurrency(rentalTotals.taxes)}</td>
                        <td className="py-3 px-3 text-right text-sm text-indigo-900 font-black bg-indigo-50/20">{formatCurrency(rentalTotals.grand)}</td>
                        <td></td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="mt-8 border-t border-slate-200 pt-6 flex flex-col md:flex-row justify-between items-start gap-4">
            <div className="text-xs text-slate-400 max-w-sm leading-relaxed font-sans">
              * Note: The consolidated billing lists comprise calculated totals compiled separately for clarity (Fuel rate runtime versus static rent/overtime agreements).
            </div>

            <div className="text-right text-[11px] uppercase tracking-wide text-slate-600 font-sans">
              <span className="block font-bold">Compiled for Auditor submittal</span>
              <span className="block italic text-[10px] text-slate-400 mt-0.5">By {db.company.name}</span>
            </div>
          </div>

        </div>
      )}

      {reportType === 'gst' && (
        <div 
          id="gst-filing-report-card"
          className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm print:shadow-none print:border-none"
        >
          {/* GST Header / Letterhead */}
          <div className="border-b-2 border-slate-200 pb-3 mb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="text-base font-black text-indigo-950 uppercase tracking-wider">
                {gstReturnMode === 'gstr1' ? 'GSTR-1 OUTWARD SALES RETURN REPORT' : 'GSTR-3B TAX LIABILITY SUMMARY STATEMENT'}
              </h2>
              <p className="text-xs text-slate-400">
                Issued Bills &amp; Taxable value summary for month <strong className="text-slate-600">{selectedMonthFormatted}</strong>
              </p>
            </div>
            <div className="text-right text-xs text-slate-500">
              Generated: {new Date().toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })}
            </div>
          </div>

          {/* Letterhead company details */}
          <div className="mb-6 grid grid-cols-1 md:grid-cols-2 gap-4 pb-4 border-b border-slate-100 text-xs text-left">
            <div>
              <h3 className="font-extrabold text-slate-800 uppercase">{db.company.name}</h3>
              <p className="text-slate-500 mt-0.5">{db.company.address}</p>
              <p className="text-slate-500">Contact: {db.company.contactNumber}</p>
            </div>
            <div className="md:text-right font-mono text-[11px]">
              <div><strong>GSTIN:</strong> {db.company.gstin}</div>
              <div><strong>PAN:</strong> {db.company.pan}</div>
            </div>
          </div>

          {gstReportData.items.length === 0 ? (
            <div className="p-12 text-center text-slate-400 italic text-xs font-semibold">
              No issued bills (bills with Bill No and Bill Date) found for {selectedMonthFormatted}.
              <p className="text-[10px] text-slate-350 mt-1.5 not-italic">
                Ensure that Bill Numbers and Bill Dates are entered in the log books for this month.
              </p>
            </div>
          ) : gstReturnMode === 'gstr3b' ? (
            /* GSTR-3B Summary Table 3.1 Mode */
            <div className="space-y-6">
              <div className="border border-slate-200 rounded-xl p-5 bg-slate-50/50 space-y-4 text-left">
                <div className="border-b border-slate-200 pb-2">
                  <h3 className="text-xs font-black text-slate-900 uppercase tracking-wider">
                    GSTR-3B Table 3.1: Details of Outward Supplies &amp; Inward Supplies Liable to Reverse Charge
                  </h3>
                  <p className="text-[10px] text-slate-500">
                    Monthly consolidated tax liability breakdown for statutory portal entry.
                  </p>
                </div>

                <div className="overflow-x-auto bg-white rounded-lg border border-slate-200">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-100 text-slate-700 font-bold uppercase text-[10px] border-b border-slate-200">
                        <th className="p-3">Nature of Supplies</th>
                        <th className="p-3 text-right">Total Taxable Value (₹)</th>
                        <th className="p-3 text-right">Integrated Tax IGST (₹)</th>
                        <th className="p-3 text-right">Central Tax CGST (₹)</th>
                        <th className="p-3 text-right">State/UT Tax SGST (₹)</th>
                        <th className="p-3 text-right font-black">Total Tax Payable (₹)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-mono text-slate-800">
                      <tr>
                        <td className="p-3 font-sans font-bold text-slate-900">
                          (a) Outward taxable supplies (other than zero rated, nil rated and exempted)
                        </td>
                        <td className="p-3 text-right font-bold text-slate-900">
                          ₹{gstReportData.grandTotals.taxableValue.toLocaleString('en-IN')}
                        </td>
                        <td className="p-3 text-right">
                          ₹{gstReportData.grandTotals.igst.toLocaleString('en-IN')}
                        </td>
                        <td className="p-3 text-right">
                          ₹{gstReportData.grandTotals.cgst.toLocaleString('en-IN')}
                        </td>
                        <td className="p-3 text-right">
                          ₹{gstReportData.grandTotals.cgst.toLocaleString('en-IN')}
                        </td>
                        <td className="p-3 text-right font-black text-blue-900 bg-blue-50/30">
                          ₹{(gstReportData.grandTotals.cgst * 2 + gstReportData.grandTotals.igst).toLocaleString('en-IN')}
                        </td>
                      </tr>
                      <tr className="text-slate-400">
                        <td className="p-3 font-sans">(b) Outward taxable supplies (zero rated)</td>
                        <td className="p-3 text-right">₹0.00</td>
                        <td className="p-3 text-right">₹0.00</td>
                        <td className="p-3 text-right">₹0.00</td>
                        <td className="p-3 text-right">₹0.00</td>
                        <td className="p-3 text-right">₹0.00</td>
                      </tr>
                      <tr className="text-slate-400">
                        <td className="p-3 font-sans">(c) Other outward supplies (Nil rated, exempted)</td>
                        <td className="p-3 text-right">₹0.00</td>
                        <td className="p-3 text-right">₹0.00</td>
                        <td className="p-3 text-right">₹0.00</td>
                        <td className="p-3 text-right">₹0.00</td>
                        <td className="p-3 text-right">₹0.00</td>
                      </tr>
                      <tr className="text-slate-400">
                        <td className="p-3 font-sans">(d) Inward supplies (liable to reverse charge)</td>
                        <td className="p-3 text-right">₹0.00</td>
                        <td className="p-3 text-right">₹0.00</td>
                        <td className="p-3 text-right">₹0.00</td>
                        <td className="p-3 text-right">₹0.00</td>
                        <td className="p-3 text-right">₹0.00</td>
                      </tr>
                      <tr className="bg-slate-50 font-black text-slate-900 text-xs uppercase border-t-2 border-slate-300">
                        <td className="p-3 font-sans">Total Output Tax Liability</td>
                        <td className="p-3 text-right">₹{gstReportData.grandTotals.taxableValue.toLocaleString('en-IN')}</td>
                        <td className="p-3 text-right">₹{gstReportData.grandTotals.igst.toLocaleString('en-IN')}</td>
                        <td className="p-3 text-right">₹{gstReportData.grandTotals.cgst.toLocaleString('en-IN')}</td>
                        <td className="p-3 text-right">₹{gstReportData.grandTotals.cgst.toLocaleString('en-IN')}</td>
                        <td className="p-3 text-right font-black text-emerald-800 bg-emerald-50">
                          ₹{(gstReportData.grandTotals.cgst * 2 + gstReportData.grandTotals.igst).toLocaleString('en-IN')}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Rate-wise tax breakdown */}
              <div className="border border-slate-200 rounded-xl p-5 bg-white space-y-3 text-left">
                <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider">
                  GSTR-3B Rate-wise Tax Summary Breakdown
                </h3>
                <div className="overflow-x-auto rounded-lg border border-slate-200">
                  <table className="w-full text-left text-xs border-collapse font-mono">
                    <thead>
                      <tr className="bg-slate-100 text-slate-700 font-bold uppercase text-[10px] border-b border-slate-200">
                        <th className="p-3 font-sans">Applicable GST Rate</th>
                        <th className="p-3 text-right font-sans">Taxable Value</th>
                        <th className="p-3 text-right font-sans">CGST @ 9%</th>
                        <th className="p-3 text-right font-sans">SGST @ 9%</th>
                        <th className="p-3 text-right font-sans">IGST @ 18%</th>
                        <th className="p-3 text-right font-sans">Gross Invoice Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-800">
                      <tr>
                        <td className="p-3 font-sans font-bold text-slate-900">18.00% (Genset Rental &amp; Running Services)</td>
                        <td className="p-3 text-right">₹{gstReportData.grandTotals.taxableValue.toLocaleString('en-IN')}</td>
                        <td className="p-3 text-right">₹{gstReportData.grandTotals.cgst.toLocaleString('en-IN')}</td>
                        <td className="p-3 text-right">₹{gstReportData.grandTotals.cgst.toLocaleString('en-IN')}</td>
                        <td className="p-3 text-right">₹{gstReportData.grandTotals.igst.toLocaleString('en-IN')}</td>
                        <td className="p-3 text-right font-black text-emerald-800">₹{gstReportData.grandTotals.total.toLocaleString('en-IN')}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-8">
              {Object.entries(gstReportData.groupedByDo).map(([doName, groupData]) => {
                const group = groupData as any;
                return (
                  <div key={doName} className="border border-slate-200 rounded-xl p-4 bg-white space-y-4">
                  <div className="bg-slate-50 -m-4 mb-0 px-4 py-2.5 rounded-t-xl border-b border-slate-200 flex justify-between items-center">
                    <span className="text-xs font-black text-slate-800 uppercase tracking-wider">
                      Division Office: {doName}
                    </span>
                    <span className="text-[10px] font-bold text-slate-500">
                      Total Bills: {group.rentalBills.length + group.fuelBills.length}
                    </span>
                  </div>

                  {/* 1. Rental & OT Bills */}
                  {group.rentalBills.length > 0 && (
                    <div className="space-y-2">
                      <span className="text-[10px] font-extrabold text-indigo-900 uppercase tracking-wider block text-left">
                        • Rental & Overtime (OT) Bills
                      </span>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-[11px] border-collapse">
                          <thead>
                            <tr className="border-b border-slate-200 text-[9px] font-bold text-slate-400 uppercase bg-slate-50/50">
                              <th className="py-2 px-2">Site Name</th>
                              <th className="py-2 px-2">Bill No</th>
                              <th className="py-2 px-2">Bill Date</th>
                              <th className="py-2 px-2">Bill Month</th>
                              <th className="py-2 px-2 text-right">Value (excl. GST)</th>
                              <th className="py-2 px-2 text-right">CGST</th>
                              <th className="py-2 px-2 text-right">SGST</th>
                              <th className="py-2 px-2 text-right">IGST</th>
                              <th className="py-2 px-2 text-right">Rounded Off</th>
                              <th className="py-2 px-2 text-right font-extrabold">Total</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 font-mono text-slate-700">
                            {group.rentalBills.map(b => (
                              <tr key={b.id} className="hover:bg-slate-50/40 transition-colors">
                                <td className="py-2 px-2 font-sans font-bold text-slate-850 text-left">{b.siteName}</td>
                                <td className="py-2 px-2 font-sans font-semibold text-slate-600 text-left">{b.billNo}</td>
                                <td className="py-2 px-2 font-sans text-left">{b.billDate}</td>
                                <td className="py-2 px-2 font-sans text-left">{b.billMonth}</td>
                                <td className="py-2 px-2 text-right">₹{b.taxableValue.toLocaleString('en-IN')}</td>
                                <td className="py-2 px-2 text-right">₹{b.cgst.toLocaleString('en-IN')}</td>
                                <td className="py-2 px-2 text-right">₹{b.sgst.toLocaleString('en-IN')}</td>
                                <td className="py-2 px-2 text-right">₹{b.igst.toLocaleString('en-IN')}</td>
                                <td className="py-2 px-2 text-right">{b.roundedOff > 0 ? `+₹${b.roundedOff.toFixed(2)}` : b.roundedOff < 0 ? `-₹${Math.abs(b.roundedOff).toFixed(2)}` : '₹0.00'}</td>
                                <td className="py-2 px-2 text-right font-sans font-extrabold text-indigo-900">₹{b.total.toLocaleString('en-IN')}</td>
                              </tr>
                            ))}
                            <tr className="bg-slate-50/50 font-bold border-t border-slate-200">
                              <td colSpan={4} className="py-2 px-2 text-right font-sans text-[10px] uppercase text-slate-550">Rental Subtotal:</td>
                              <td className="py-2 px-2 text-right">₹{group.rentalSubtotals.taxableValue.toLocaleString('en-IN')}</td>
                              <td className="py-2 px-2 text-right">₹{group.rentalSubtotals.cgst.toLocaleString('en-IN')}</td>
                              <td className="py-2 px-2 text-right">₹{group.rentalSubtotals.sgst.toLocaleString('en-IN')}</td>
                              <td className="py-2 px-2 text-right">₹{group.rentalSubtotals.igst.toLocaleString('en-IN')}</td>
                              <td className="py-2 px-2 text-right">₹{group.rentalSubtotals.roundedOff.toFixed(2)}</td>
                              <td className="py-2 px-2 text-right text-indigo-900 font-extrabold">₹{group.rentalSubtotals.total.toLocaleString('en-IN')}</td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* 2. Fuel Run Bills */}
                  {group.fuelBills.length > 0 && (
                    <div className="space-y-2 pt-2">
                      <span className="text-[10px] font-extrabold text-amber-900 uppercase tracking-wider block text-left">
                        • Fuel Run Bills
                      </span>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-[11px] border-collapse">
                          <thead>
                            <tr className="border-b border-slate-200 text-[9px] font-bold text-slate-400 uppercase bg-slate-50/50">
                              <th className="py-2 px-2">Site Name</th>
                              <th className="py-2 px-2">Bill No</th>
                              <th className="py-2 px-2">Bill Date</th>
                              <th className="py-2 px-2">Bill Month</th>
                              <th className="py-2 px-2 text-right">Value (excl. GST)</th>
                              <th className="py-2 px-2 text-right">CGST</th>
                              <th className="py-2 px-2 text-right">SGST</th>
                              <th className="py-2 px-2 text-right">IGST</th>
                              <th className="py-2 px-2 text-right">Rounded Off</th>
                              <th className="py-2 px-2 text-right font-extrabold">Total</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 font-mono text-slate-700">
                            {group.fuelBills.map(b => (
                              <tr key={b.id} className="hover:bg-slate-50/40 transition-colors">
                                <td className="py-2 px-2 font-sans font-bold text-slate-850 text-left">{b.siteName}</td>
                                <td className="py-2 px-2 font-sans font-semibold text-slate-600 text-left">{b.billNo}</td>
                                <td className="py-2 px-2 font-sans text-left">{b.billDate}</td>
                                <td className="py-2 px-2 font-sans text-left">{b.billMonth}</td>
                                <td className="py-2 px-2 text-right">₹{b.taxableValue.toLocaleString('en-IN')}</td>
                                <td className="py-2 px-2 text-right">₹{b.cgst.toLocaleString('en-IN')}</td>
                                <td className="py-2 px-2 text-right">₹{b.sgst.toLocaleString('en-IN')}</td>
                                <td className="py-2 px-2 text-right">₹{b.igst.toLocaleString('en-IN')}</td>
                                <td className="py-2 px-2 text-right">{b.roundedOff > 0 ? `+₹${b.roundedOff.toFixed(2)}` : b.roundedOff < 0 ? `-₹${Math.abs(b.roundedOff).toFixed(2)}` : '₹0.00'}</td>
                                <td className="py-2 px-2 text-right font-sans font-extrabold text-amber-900">₹{b.total.toLocaleString('en-IN')}</td>
                              </tr>
                            ))}
                            <tr className="bg-slate-50/50 font-bold border-t border-slate-200">
                              <td colSpan={4} className="py-2 px-2 text-right font-sans text-[10px] uppercase text-slate-550">Fuel Subtotal:</td>
                              <td className="py-2 px-2 text-right">₹{group.fuelSubtotals.taxableValue.toLocaleString('en-IN')}</td>
                              <td className="py-2 px-2 text-right">₹{group.fuelSubtotals.cgst.toLocaleString('en-IN')}</td>
                              <td className="py-2 px-2 text-right">₹{group.fuelSubtotals.sgst.toLocaleString('en-IN')}</td>
                              <td className="py-2 px-2 text-right">₹{group.fuelSubtotals.igst.toLocaleString('en-IN')}</td>
                              <td className="py-2 px-2 text-right">₹{group.fuelSubtotals.roundedOff.toFixed(2)}</td>
                              <td className="py-2 px-2 text-right text-amber-900 font-extrabold">₹{group.fuelSubtotals.total.toLocaleString('en-IN')}</td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* Division Total Row */}
                  <div className="bg-slate-50 p-2.5 rounded-lg flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 text-xs font-black text-slate-800 border border-slate-200/80">
                    <span className="uppercase tracking-wider">Total for {doName} DO:</span>
                    <div className="flex flex-wrap gap-4 font-mono text-slate-900">
                      <span>Value: ₹{group.doTotal.taxableValue.toLocaleString('en-IN')}</span>
                      <span className="text-blue-700">Total GST: ₹{(group.doTotal.cgst + group.doTotal.sgst + group.doTotal.igst).toLocaleString('en-IN')}</span>
                      <span className="text-emerald-800">Grand Total: ₹{group.doTotal.total.toLocaleString('en-IN')}</span>
                    </div>
                  </div>
                </div>
                );
              })}

              {/* Grand Total */}
              <div className="bg-blue-50/70 border-2 border-blue-200 rounded-xl p-5 flex flex-col md:flex-row justify-between items-center font-sans text-left">
                <span className="text-sm font-black text-blue-900 uppercase tracking-widest">
                  Grand Total (All Division Offices)
                </span>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-xs text-right mt-3 md:mt-0 font-mono">
                  <div>
                    <span className="text-[10px] text-slate-400 block uppercase font-sans">Taxable Value</span>
                    <strong className="text-slate-800 text-sm">₹{gstReportData.grandTotals.taxableValue.toLocaleString('en-IN')}</strong>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block uppercase font-sans">CGST / SGST</span>
                    <strong className="text-slate-850 text-sm">₹{gstReportData.grandTotals.cgst.toLocaleString('en-IN')}</strong>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block uppercase font-sans">IGST</span>
                    <strong className="text-slate-850 text-sm">₹{gstReportData.grandTotals.igst.toLocaleString('en-IN')}</strong>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block uppercase font-sans">Grand Total</span>
                    <strong className="text-emerald-800 text-base font-black">₹{gstReportData.grandTotals.total.toLocaleString('en-IN')}</strong>
                  </div>
                </div>
              </div>

              {/* GST Breakup Summary Table */}
              <div className="border border-slate-200 rounded-xl p-5 bg-slate-50/50 space-y-3 text-left">
                <div className="flex justify-between items-center border-b border-slate-200 pb-2">
                  <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                    <Layers className="h-4 w-4 text-blue-600" />
                    GST Breakup Summary (Grouped by GSTIN & HSN Code)
                  </h3>
                  <span className="text-[9px] text-slate-450 uppercase font-bold">
                    For Offline filing utility input
                  </span>
                </div>

                <div className="overflow-x-auto bg-white rounded-lg border border-slate-200">
                  <table className="w-full text-left text-[11px] border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-[9.5px] font-bold text-slate-400 uppercase bg-slate-50/70">
                        <th className="py-2.5 px-3">GSTIN</th>
                        <th className="py-2.5 px-3 text-center">HSN Code</th>
                        <th className="py-2.5 px-3 text-right">Taxable Value</th>
                        <th className="py-2.5 px-3 text-right">CGST</th>
                        <th className="py-2.5 px-3 text-right">SGST</th>
                        <th className="py-2.5 px-3 text-right">IGST</th>
                        <th className="py-2.5 px-3 text-right">Total GST</th>
                        <th className="py-2.5 px-3 text-right font-extrabold text-blue-900 bg-slate-50/40">Grand Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-mono text-slate-700">
                      {gstReportData.summaryList.map((item, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/40 transition-colors">
                          <td className="py-2.5 px-3 font-sans font-extrabold text-slate-800">{item.gstin}</td>
                          <td className="py-2.5 px-3 text-center font-bold text-blue-800">{item.hsnCode}</td>
                          <td className="py-2.5 px-3 text-right">₹{item.taxableValue.toLocaleString('en-IN')}</td>
                          <td className="py-2.5 px-3 text-right">₹{item.cgst.toLocaleString('en-IN')}</td>
                          <td className="py-2.5 px-3 text-right">₹{item.sgst.toLocaleString('en-IN')}</td>
                          <td className="py-2.5 px-3 text-right">₹{item.igst.toLocaleString('en-IN')}</td>
                          <td className="py-2.5 px-3 text-right font-semibold text-blue-700">₹{item.totalGst.toLocaleString('en-IN')}</td>
                          <td className="py-2.5 px-3 text-right font-black text-emerald-800 bg-emerald-50/10">₹{item.grandTotal.toLocaleString('en-IN')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          <div className="mt-8 border-t border-slate-200 pt-6 flex flex-col md:flex-row justify-between items-start gap-4 text-left">
            <div className="text-xs text-slate-400 max-w-sm leading-relaxed font-sans">
              * Note: The GST Filing Report compiled dynamically from actual issued bills inside database records.
            </div>

            <div className="text-right text-[11px] uppercase tracking-wide text-slate-600 font-sans">
              <span className="block font-bold">Compiled for GSTIN Auditor submittal</span>
              <span className="block italic text-[10px] text-slate-400 mt-0.5">By {db.company.name}</span>
            </div>
          </div>

        </div>
      )}

    </div>
  );
}
