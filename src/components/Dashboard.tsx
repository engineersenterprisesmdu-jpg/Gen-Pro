/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect } from 'react';
import { AppDatabase, Genset, SiteLog } from '../types';
import { formatCurrency, formatMinutesToTime } from '../utils/time';
import { auth } from '../firebase';
import { onAuthStateChanged, User } from 'firebase/auth';
import { 
  Building2, 
  Settings, 
  Layers, 
  Calculator, 
  History, 
  FileText,
  BookOpen,
  AlertTriangle,
  Zap,
  TrendingUp,
  Fuel,
  CheckCircle2,
  Clock,
  ChevronRight,
  CreditCard,
  CalendarRange,
  X,
  ArrowRight,
  AlertCircle,
  Wrench,
  Battery as BatteryIcon,
  ShieldCheck,
  Package,
  DollarSign,
  Box
} from 'lucide-react';
import { getOverdueGensets, getDueBatteriesList, getMaintenanceCostThisMonth } from './service-history/utils/serviceHistoryHelpers';
import { getDueAmcVisitsList } from './service-history/amc/amcHelpers';

interface DashboardProps {
  db: AppDatabase;
  onNavigate: (tab: string) => void;
  selectedMonth: string;
  setSelectedMonth: (month: string) => void;
  onUpdateDb: (updater: (prev: AppDatabase) => AppDatabase) => void;
  onEnterLogs?: (gensetId: string, monthKey: string) => void;
  batteryDrainWarnings?: Array<{
    genset: Genset;
    daysIdle: number;
    lastRunDate: string;
    hasAlert: boolean;
    neverRun?: boolean;
  }>;
}

export default function Dashboard({ db, onNavigate, selectedMonth, setSelectedMonth, onUpdateDb, onEnterLogs, batteryDrainWarnings }: DashboardProps) {
  const [currentUser, setCurrentUser] = useState<User | null>(auth.currentUser);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
    });
    return () => unsubscribe();
  }, []);

  // State for Invoice Aging Bucket filter
  const [selectedAgingBucket, setSelectedAgingBucket] = useState<'all' | '0-30' | '31-60' | '61-90' | '90+'>('all');

  // Period Control
  const [periodType, setPeriodType] = useState<'single' | 'range'>('single');
  const [startMonth, setStartMonth] = useState<string>(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
  const [endMonth, setEndMonth] = useState<string>(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });

  // Chronological months options
  const chronologicalMonths = useMemo(() => {
    const months = new Set<string>();
    (db.siteLogs || []).forEach(log => {
      if (log.monthKey) months.add(log.monthKey);
    });
    const today = new Date();
    for (let i = -12; i <= 6; i++) {
      const d = new Date(today.getFullYear(), today.getMonth() + i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      months.add(key);
    }
    return Array.from(months).sort();
  }, [db.siteLogs]);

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

  // Active months based on period selection
  const activePeriodMonths = useMemo(() => {
    if (periodType === 'single') {
      return [selectedMonth];
    } else {
      return chronologicalMonths.filter(m => m >= startMonth && m <= endMonth);
    }
  }, [periodType, selectedMonth, startMonth, endMonth, chronologicalMonths]);

  // Safe meter diff parser
  function parseMeterDiff(startStr: string, endStr: string): number {
    const parse = (s: string) => {
      const v = (s || '').trim();
      if (v.includes(':')) {
        const parts = v.split(':');
        return (parseInt(parts[0], 10) || 0) * 60 + (parseInt(parts[1], 10) || 0);
      } else {
        return Math.round((parseFloat(v) || 0) * 60);
      }
    };
    return Math.abs(parse(endStr) - parse(startStr));
  }

  // Calculate billing and logs data across active period months
  const computedLogs = useMemo(() => {
    const list: Array<{
      id: string;
      genset: Genset;
      monthKey: string;
      monthLabel: string;
      log: SiteLog | null;
      isEntered: boolean;
      clockHrsStr: string;
      clockMins: number;
      meterMins: number;
      isMismatch: boolean;
      fuelPrice: number;
      subtotalCost: number;
      taxesTotal: number;
      grandTotal: number;
      isPaid: boolean;
      billNo: string;
      billType: 'diesel' | 'rental';
    }> = [];

    activePeriodMonths.forEach(mKey => {
      const [year, month] = mKey.split('-');
      const date = new Date(parseInt(year), parseInt(month) - 1, 1);
      const monthLabel = date.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
      const currentMonthPrices = (db.zonePrices || []).filter(zp => zp.monthKey === mKey);

      (db.gensets || []).forEach(g => {
        const log = (db.siteLogs || []).find(l => l.gensetId === g.id && l.monthKey === mKey) || null;
        const client = (db.clients || []).find(c => c.id === g.clientId) || null;
        const site = (db.sites || []).find(s => s.id === g.siteId) || null;
        const siteNameResolved = site?.name || g.siteName || g.name || 'Direct Site';
        const zoneName = client?.zone || '';
        const nameLower = siteNameResolved.toLowerCase();

        const matchedName = 
          nameLower.includes('salem') ? 'Salem Area' :
          nameLower.includes('namakkal') ? 'Namakkal Area' :
          nameLower.includes('pathanam') ? 'Pathanam Area' :
          nameLower.includes('kottayam') ? 'Kottayam Area' :
          nameLower.includes('idukki') ? 'Idukki Area' :
          nameLower.includes('alapuzha') ? 'Alapuzha Area' :
          zoneName.toLowerCase().includes('salem') ? 'Salem Area' :
          zoneName.toLowerCase().includes('kottayam') ? 'Kottayam Area' :
          'Salem Area';

        const priceConfig = currentMonthPrices.find(zp => zp.zoneName.toLowerCase() === matchedName.toLowerCase());
        const fuelPrice = priceConfig ? priceConfig.averagePrice : (mKey === '2026-04' ? 93.35 : 0);

        // Diesel calculations
        const clockMins = log ? log.entries.reduce((sum, e) => sum + e.durationMinutes, 0) : 0;
        const totalHrsDec = clockMins / 60;
        const costPerHour = parseFloat(((g.dieselQuantityPerHour || 0) * fuelPrice).toFixed(2));
        const subtotalCost = Math.round(costPerHour * totalHrsDec);

        let cgst = 0, sgst = 0, igst = 0;
        if (g.gstType === 'CGST_SGST') {
          cgst = parseFloat((subtotalCost * 0.09).toFixed(2));
          sgst = parseFloat((subtotalCost * 0.09).toFixed(2));
        } else {
          igst = parseFloat((subtotalCost * 0.18).toFixed(2));
        }
        const taxesTotal = cgst + sgst + igst;
        const grandTotal = Math.round(subtotalCost + taxesTotal);

        const meterMins = log ? parseMeterDiff(log.startMeter, log.endMeter) : 0;
        const isMismatch = log ? Math.abs(meterMins - clockMins) > 1 : false;

        const activeContractLoc = (db.contracts || []).find(c => c.siteId === g.id && c.status === 'active') || null;
        const isWithoutFuelSetting = g.fuelType === 'without_fuel' || (activeContractLoc && activeContractLoc.fuelType === 'without_fuel');

        if (!isWithoutFuelSetting) {
          list.push({
            id: `${g.id}-${mKey}-diesel`,
            genset: g,
            monthKey: mKey,
            monthLabel,
            log,
            isEntered: !!log,
            clockHrsStr: formatMinutesToTime(clockMins),
            clockMins,
            meterMins,
            isMismatch,
            fuelPrice,
            subtotalCost,
            taxesTotal,
            grandTotal,
            isPaid: log ? !!log.isPaid : false,
            billNo: log?.billNo || '',
            billType: 'diesel',
          });
        }

        // Rental calculations
        const isNil = log ? !!log.isNilSubmission : false;
        const contract = (db.contracts || []).find(c => c.siteId === g.id && c.status === 'active') || null;
        const basicRent = log && typeof log.rentAmount === 'number' 
          ? log.rentAmount 
          : (contract ? contract.monthlyRent : 0);

        const otDgOff = log ? (log.otDgBeyondOffice || 0) : 0;
        const otDgSun = log ? (log.otDgSundaysHolidays || 0) : 0;
        const otOpOff = log ? (log.otOperatorBeyondOffice || 0) : 0;
        const otOpSun = log ? (log.otOperatorSundaysHolidays || 0) : 0;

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
        const rentTaxTotal = rentcgst + rentsgst + rentigst;
        const rentGrandTotal = Math.round(rentSubtotal + rentTaxTotal);

        list.push({
          id: `${g.id}-${mKey}-rental`,
          genset: g,
          monthKey: mKey,
          monthLabel,
          log,
          isEntered: !!log,
          clockHrsStr: '00:00',
          clockMins: 0,
          meterMins: 0,
          isMismatch: false,
          fuelPrice: 0,
          subtotalCost: rentSubtotal,
          taxesTotal: rentTaxTotal,
          grandTotal: rentGrandTotal,
          isPaid: log ? !!log.rentalIsPaid : false,
          billNo: log?.rentalBillNo || '',
          billType: 'rental',
        });
      });
    });

    return list;
  }, [db, activePeriodMonths]);

  // 1 & 2. BILLS SUMMARY (Submitted / Outstanding & Received)
  const billsSummary = useMemo(() => {
    let fuelSubmittedCount = 0;
    let fuelExpectedCount = 0;
    let rentalSubmittedCount = 0;
    let rentalExpectedCount = 0;

    let fuelSubmittedAmt = 0;
    let fuelReceivedAmt = 0;
    let fuelReceivedCount = 0;
    let fuelPendingAmt = 0;
    let fuelPendingCount = 0;

    let rentalSubmittedAmt = 0;
    let rentalReceivedAmt = 0;
    let rentalReceivedCount = 0;
    let rentalPendingAmt = 0;
    let rentalPendingCount = 0;

    const clientOutstandingMap: Record<string, { clientName: string; zone: string; amount: number; billCount: number }> = {};

    computedLogs.forEach(item => {
      const clientId = item.genset.clientId || 'unassigned';
      const client = (db.clients || []).find(c => c.id === clientId);
      const site = (db.sites || []).find(s => s.id === item.genset.siteId);
      const resolvedSiteName = site?.name || item.genset.siteName || item.genset.name || 'Direct Site';
      const clientName = client ? client.name : resolvedSiteName;
      const zone = client ? client.zone : (site?.zone || 'Zone Office');

      if (item.billType === 'diesel') {
        fuelExpectedCount++;
        if (item.isEntered) {
          fuelSubmittedCount++;
          fuelSubmittedAmt += item.grandTotal;
          if (item.isPaid) {
            fuelReceivedAmt += item.grandTotal;
            fuelReceivedCount++;
          } else {
            fuelPendingAmt += item.grandTotal;
            fuelPendingCount++;
            if (!clientOutstandingMap[clientId]) {
              clientOutstandingMap[clientId] = { clientName, zone, amount: 0, billCount: 0 };
            }
            clientOutstandingMap[clientId].amount += item.grandTotal;
            clientOutstandingMap[clientId].billCount += 1;
          }
        }
      } else {
        rentalExpectedCount++;
        if (item.isEntered) {
          rentalSubmittedCount++;
          rentalSubmittedAmt += item.grandTotal;
          if (item.isPaid) {
            rentalReceivedAmt += item.grandTotal;
            rentalReceivedCount++;
          } else {
            rentalPendingAmt += item.grandTotal;
            rentalPendingCount++;
            if (!clientOutstandingMap[clientId]) {
              clientOutstandingMap[clientId] = { clientName, zone, amount: 0, billCount: 0 };
            }
            clientOutstandingMap[clientId].amount += item.grandTotal;
            clientOutstandingMap[clientId].billCount += 1;
          }
        }
      }
    });

    const topOutstandingClients = Object.values(clientOutstandingMap)
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 4);

    return {
      fuelSubmittedCount,
      fuelExpectedCount,
      rentalSubmittedCount,
      rentalExpectedCount,

      fuelSubmittedAmt,
      fuelReceivedAmt,
      fuelReceivedCount,
      fuelPendingAmt,
      fuelPendingCount,

      rentalSubmittedAmt,
      rentalReceivedAmt,
      rentalReceivedCount,
      rentalPendingAmt,
      rentalPendingCount,

      totalSubmittedAmt: fuelSubmittedAmt + rentalSubmittedAmt,
      totalPendingAmt: fuelPendingAmt + rentalPendingAmt,
      totalPendingCount: fuelPendingCount + rentalPendingCount,
      totalReceivedAmt: fuelReceivedAmt + rentalReceivedAmt,
      totalReceivedCount: fuelReceivedCount + rentalReceivedCount,

      topOutstandingClients
    };
  }, [computedLogs, db.clients, db.sites]);

  // Pending Bills with Aging Calculation & Client/Site resolution
  const pendingBillsWithAging = useMemo(() => {
    const now = new Date().getTime();
    return computedLogs
      .filter(item => !item.isPaid && item.isEntered)
      .map(item => {
        const site = (db.sites || []).find(s => s.id === item.genset.siteId);
        const client = (db.clients || []).find(c => c.id === item.genset.clientId);
        const resolvedSiteName = site?.name || item.genset.siteName || item.genset.name || 'Direct Site';
        const resolvedClientName = client?.name || resolvedSiteName;

        const bDateStr = item.billNo && item.log?.billDate ? item.log.billDate : (item.monthKey + '-01');
        const bDate = new Date(bDateStr);
        const diffDays = Math.max(0, Math.floor((now - bDate.getTime()) / (1000 * 3600 * 24)));

        let bucket: '0-30' | '31-60' | '61-90' | '90+' = '0-30';
        if (diffDays <= 30) bucket = '0-30';
        else if (diffDays <= 60) bucket = '31-60';
        else if (diffDays <= 90) bucket = '61-90';
        else bucket = '90+';

        return {
          ...item,
          resolvedSiteName,
          resolvedClientName,
          diffDays,
          bucket
        };
      });
  }, [computedLogs, db.sites, db.clients]);

  const agingSummary = useMemo(() => {
    let b0_30 = { count: 0, amount: 0 };
    let b31_60 = { count: 0, amount: 0 };
    let b61_90 = { count: 0, amount: 0 };
    let b90_plus = { count: 0, amount: 0 };

    pendingBillsWithAging.forEach(item => {
      if (item.bucket === '0-30') { b0_30.count++; b0_30.amount += item.grandTotal; }
      else if (item.bucket === '31-60') { b31_60.count++; b31_60.amount += item.grandTotal; }
      else if (item.bucket === '61-90') { b61_90.count++; b61_90.amount += item.grandTotal; }
      else { b90_plus.count++; b90_plus.amount += item.grandTotal; }
    });

    return {
      '0-30': b0_30,
      '31-60': b31_60,
      '61-90': b61_90,
      '90+': b90_plus,
    };
  }, [pendingBillsWithAging]);

  const filteredOutstandingBills = useMemo(() => {
    if (selectedAgingBucket === 'all') return pendingBillsWithAging;
    return pendingBillsWithAging.filter(item => item.bucket === selectedAgingBucket);
  }, [pendingBillsWithAging, selectedAgingBucket]);

  // 3. LOG ENTRY STATUS
  const logEntryStatus = useMemo(() => {
    const today = new Date();
    const sevenDaysAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);

    const flaggedSites: Array<{ id: string; siteName: string; clientName: string; lastLogDate: string; daysIdle: number }> = [];

    (db.gensets || []).forEach(g => {
      const logs = (db.siteLogs || []).filter(l => l.gensetId === g.id);
      let latestDate: Date | null = null;
      let latestDateStr = 'Never';

      logs.forEach(l => {
        if (l.entries && l.entries.length > 0) {
          l.entries.forEach(e => {
            if (e.date) {
              const d = new Date(e.date);
              if (!isNaN(d.getTime())) {
                if (!latestDate || d > latestDate) {
                  latestDate = d;
                  latestDateStr = e.date;
                }
              }
            }
          });
        }
      });

      if (!latestDate || latestDate < sevenDaysAgo) {
        const daysIdle = latestDate ? Math.floor((today.getTime() - latestDate.getTime()) / (1000 * 60 * 60 * 24)) : 30;
        flaggedSites.push({
          id: g.id,
          siteName: g.siteName,
          clientName: g.clientName || 'Client',
          lastLogDate: latestDateStr,
          daysIdle
        });
      }
    });

    return {
      fuelSubmitted: billsSummary.fuelSubmittedCount,
      fuelExpected: billsSummary.fuelExpectedCount,
      rentalSubmitted: billsSummary.rentalSubmittedCount,
      rentalExpected: billsSummary.rentalExpectedCount,
      flaggedSites: flaggedSites.sort((a, b) => b.daysIdle - a.daysIdle)
    };
  }, [db.gensets, db.siteLogs, billsSummary]);

  // 4. AMC SUMMARY
  const amcSummary = useMemo(() => {
    const dueVisits = getDueAmcVisitsList(
      db.amcContracts || [],
      db.amcVisitSchedules || [],
      db.gensets || [],
      db.vendors || [],
      30
    );

    const overdueCount = dueVisits.filter(v => v.isOverdue).length;
    const totalDueCount = dueVisits.length;

    const today = new Date();
    const in30Days = new Date(today.getTime() + 30 * 24 * 60 * 60 * 1000);

    const renewingContracts = (db.amcContracts || []).filter(c => {
      const endStr = c.contractEnd || (c as any).endDate;
      if (!endStr) return false;
      const end = new Date(endStr);
      return end >= today && end <= in30Days;
    });

    return {
      dueVisits,
      overdueCount,
      totalDueCount,
      renewingContracts
    };
  }, [db.amcContracts, db.amcVisitSchedules, db.gensets, db.vendors]);

  // 5. FUEL RECONCILIATION ALERTS
  const fuelAlertsSummary = useMemo(() => {
    const varianceSites: Array<{ siteName: string; monthLabel: string; type: string; details: string }> = [];

    computedLogs.forEach(item => {
      if (item.billType === 'diesel' && item.isEntered) {
        if (item.isMismatch) {
          const site = (db.sites || []).find(s => s.id === item.genset?.siteId);
          varianceSites.push({
            siteName: site?.name || item.genset?.siteName || item.genset?.name || 'Site',
            monthLabel: item.monthLabel,
            type: 'Meter Mismatch',
            details: `Clock: ${item.clockHrsStr} vs Meter: ${formatMinutesToTime(item.meterMins)}`
          });
        }
      }
    });

    return {
      varianceSites,
      count: varianceSites.length
    };
  }, [computedLogs]);

  // 6. INVENTORY AWAITING DEPLOYMENT
  const inventorySummary = useMemo(() => {
    const inventoryGensets = (db.gensets || []).filter(g => {
      const s = (g.status || '').toLowerCase();
      const site = (db.sites || []).find(st => st.id === g.siteId);
      const name = (site?.name || (g as any).siteName || g.name || '').toLowerCase();
      return s === 'inventory' || s === 'idle' || s === 'available' || s === 'yard' || name.includes('yard') || name.includes('inventory') || name.includes('warehouse') || !g.clientId;
    });

    const sparePartsCount = (db.spareParts || []).length;
    const inStockBatteries = (db.batteries || []).filter(b => (b.status || '').toLowerCase() === 'in_stock' || !b.gensetId).length;

    return {
      gensetsInYard: inventoryGensets.length,
      inventoryGensets,
      sparePartsCount,
      inStockBatteries
    };
  }, [db.gensets, db.spareParts, db.batteries]);

  return (
    <div className="space-y-5" id="dashboard-tab">
      
      {/* Header and Period Selector */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
              <TrendingUp className="h-5.5 w-5.5 text-blue-600" />
              Genset Operations Dashboard
            </h1>
            <p className="text-slate-500 text-xs mt-0.5">
              High-level operational overview, log entry statuses, billing summaries, and asset alerts.
            </p>
          </div>

          {currentUser && (
            <div className="flex items-center gap-2 px-3 py-1.5 bg-emerald-50 border border-emerald-150 text-emerald-800 rounded-lg text-xs leading-none self-start sm:self-center" id="dashboard-active-operator-badge">
              {currentUser.photoURL ? (
                <img src={currentUser.photoURL} alt="Avatar" className="h-5.5 w-5.5 rounded-full border border-emerald-250 shrink-0" referrerPolicy="no-referrer" />
              ) : (
                <span className="p-1 px-1.5 bg-emerald-600 text-white font-extrabold text-[8px] uppercase tracking-wider rounded font-mono">OP</span>
              )}
              <div>
                <span className="block text-[8px] font-black uppercase tracking-wider text-emerald-600 font-mono">Active Operator</span>
                <span className="block text-[11.5px] font-extrabold text-slate-800 mt-0.5">{currentUser.displayName || currentUser.email}</span>
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Period Selector Panel */}
          <div className="flex flex-wrap items-center gap-3 bg-slate-50 border border-slate-200 p-2.5 rounded-lg text-xs font-semibold">
            <div className="flex items-center gap-1.5 border-r border-slate-200 pr-2.5">
              <CalendarRange className="h-4 w-4 text-blue-600 shrink-0" />
              <span className="text-slate-600 tracking-wide font-bold uppercase text-[10px]">Period Selection:</span>
            </div>

            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => setPeriodType('single')}
                className={`px-2.5 py-1 rounded transition-all cursor-pointer font-bold uppercase text-[9px] ${
                  periodType === 'single'
                    ? 'bg-blue-600 text-white'
                    : 'bg-white text-slate-650 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                Single Month
              </button>
              <button
                type="button"
                onClick={() => setPeriodType('range')}
                className={`px-2.5 py-1 rounded transition-all cursor-pointer font-bold uppercase text-[9px] ${
                  periodType === 'range'
                    ? 'bg-blue-600 text-white'
                    : 'bg-white text-slate-650 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                Custom Range
              </button>
            </div>

            {periodType === 'single' ? (
              <div className="flex items-center gap-1.5">
                {(() => {
                  const currentDefault = (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; })();
                  const [yr, mo] = (selectedMonth || currentDefault).split('-');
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
                        onChange={(e) => setSelectedMonth(`${e.target.value}-${mo}`)}
                        className="rounded border border-slate-200 bg-white text-slate-805 font-bold px-2 py-0.5 text-xs focus:outline-none"
                      >
                        {yearOptions.map(y => <option key={y} value={y}>{y}</option>)}
                      </select>
                      <select
                        value={mo}
                        onChange={(e) => setSelectedMonth(`${yr}-${e.target.value}`)}
                        className="rounded border border-slate-200 bg-white text-slate-805 font-bold px-2 py-0.5 text-xs focus:outline-none"
                      >
                        {months.map(m => <option key={m.value} value={m.value}>{m.name}</option>)}
                      </select>
                    </div>
                  );
                })()}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-400 font-normal">From:</span>
                  {(() => {
                    const currentDefault = (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; })();
                    const [yr, mo] = (startMonth || currentDefault).split('-');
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
                          onChange={(e) => setStartMonth(`${e.target.value}-${mo}`)}
                          className="rounded border border-slate-200 bg-white text-slate-805 font-bold px-2 py-0.5 text-xs focus:outline-none"
                        >
                          {yearOptions.map(y => <option key={y} value={y}>{y}</option>)}
                        </select>
                        <select
                          value={mo}
                          onChange={(e) => setStartMonth(`${yr}-${e.target.value}`)}
                          className="rounded border border-slate-200 bg-white text-slate-805 font-bold px-2 py-0.5 text-xs focus:outline-none"
                        >
                          {months.map(m => <option key={m.value} value={m.value}>{m.name}</option>)}
                        </select>
                      </div>
                    );
                  })()}
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-slate-400 font-normal">To:</span>
                  {(() => {
                    const currentDefault = (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; })();
                    const [yr, mo] = (endMonth || currentDefault).split('-');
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
                          onChange={(e) => setEndMonth(`${e.target.value}-${mo}`)}
                          className="rounded border border-slate-200 bg-white text-slate-805 font-bold px-2 py-0.5 text-xs focus:outline-none"
                        >
                          {yearOptions.map(y => <option key={y} value={y}>{y}</option>)}
                        </select>
                        <select
                          value={mo}
                          onChange={(e) => setEndMonth(`${yr}-${e.target.value}`)}
                          className="rounded border border-slate-200 bg-white text-slate-805 font-bold px-2 py-0.5 text-xs focus:outline-none"
                        >
                          {months.map(m => <option key={m.value} value={m.value}>{m.name}</option>)}
                        </select>
                      </div>
                    );
                  })()}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* SECTION 1: FINANCIAL BILLING SUMMARY CARDS (Bills to be Submitted & Bills Received) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        
        {/* Card 1: Outstanding Bills */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between border-b border-slate-150 pb-2.5">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-amber-50 text-amber-600 rounded-lg">
                  <Calculator className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm text-slate-900">Outstanding Bills</h3>
                  <p className="text-[10px] text-slate-500">Unbilled logs &amp; outstanding receivables aging</p>
                </div>
              </div>
              <div className="text-right">
                <span className="text-xs text-slate-400 font-bold uppercase block text-[9px]">Total Outstanding</span>
                <span className="text-lg font-black text-amber-700">{formatCurrency(billsSummary.totalPendingAmt)}</span>
              </div>
            </div>

            {/* Bill Type Breakup */}
            <div className="grid grid-cols-2 gap-3 mt-3">
              <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                <span className="text-[10px] font-bold text-slate-500 uppercase flex items-center gap-1">
                  <Fuel className="h-3 w-3 text-amber-500" /> Fuel Bills
                </span>
                <p className="text-sm font-black text-slate-900 mt-0.5">{formatCurrency(billsSummary.fuelPendingAmt)}</p>
                <p className="text-[9.5px] text-slate-500 font-medium">{billsSummary.fuelPendingCount} pending bills</p>
              </div>

              <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                <span className="text-[10px] font-bold text-slate-500 uppercase flex items-center gap-1">
                  <Building2 className="h-3 w-3 text-blue-500" /> Rental Bills
                </span>
                <p className="text-sm font-black text-slate-900 mt-0.5">{formatCurrency(billsSummary.rentalPendingAmt)}</p>
                <p className="text-[9.5px] text-slate-500 font-medium">{billsSummary.rentalPendingCount} pending bills</p>
              </div>
            </div>

            {/* Invoice Aging Breakdown Buckets */}
            <div className="mt-3.5 space-y-2">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block">
                Invoice Aging Breakdown (Click Bucket to Filter List)
              </span>
              <div className="grid grid-cols-5 gap-1.5 text-center">
                <button
                  type="button"
                  onClick={() => setSelectedAgingBucket('all')}
                  className={`p-1.5 rounded-lg border text-[10px] font-extrabold transition cursor-pointer ${
                    selectedAgingBucket === 'all'
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <span className="block text-[8px] uppercase font-bold text-slate-400">All</span>
                  <span>{pendingBillsWithAging.length}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedAgingBucket('0-30')}
                  className={`p-1.5 rounded-lg border text-[10px] font-extrabold transition cursor-pointer ${
                    selectedAgingBucket === '0-30'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                  }`}
                >
                  <span className="block text-[8px] uppercase font-bold text-emerald-600">0–30d</span>
                  <span>{agingSummary['0-30'].count}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedAgingBucket('31-60')}
                  className={`p-1.5 rounded-lg border text-[10px] font-extrabold transition cursor-pointer ${
                    selectedAgingBucket === '31-60'
                      ? 'bg-amber-600 text-white border-amber-600'
                      : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                  }`}
                >
                  <span className="block text-[8px] uppercase font-bold text-amber-600">31–60d</span>
                  <span>{agingSummary['31-60'].count}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedAgingBucket('61-90')}
                  className={`p-1.5 rounded-lg border text-[10px] font-extrabold transition cursor-pointer ${
                    selectedAgingBucket === '61-90'
                      ? 'bg-orange-600 text-white border-orange-600'
                      : 'bg-orange-50 text-orange-800 border-orange-200 hover:bg-orange-100'
                  }`}
                >
                  <span className="block text-[8px] uppercase font-bold text-orange-600">61–90d</span>
                  <span>{agingSummary['61-90'].count}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedAgingBucket('90+')}
                  className={`p-1.5 rounded-lg border text-[10px] font-extrabold transition cursor-pointer ${
                    selectedAgingBucket === '90+'
                      ? 'bg-rose-600 text-white border-rose-600'
                      : 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100'
                  }`}
                >
                  <span className="block text-[8px] uppercase font-bold text-rose-600">90+d</span>
                  <span>{agingSummary['90+'].count}</span>
                </button>
              </div>
            </div>

            {/* Filtered Outstanding Bills List */}
            <div className="mt-3 space-y-1.5">
              <div className="flex justify-between items-center">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block">
                  Outstanding Bills List ({selectedAgingBucket === 'all' ? 'All Buckets' : `${selectedAgingBucket} Days`})
                </span>
                <span className="text-[9.5px] font-mono text-slate-400 font-bold">
                  {filteredOutstandingBills.length} Bills
                </span>
              </div>

              {filteredOutstandingBills.length === 0 ? (
                <div className="text-xs text-slate-400 italic py-2 text-center bg-slate-50 rounded-lg border border-slate-100">
                  No outstanding bills matching selected aging bucket.
                </div>
              ) : (
                <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                  {filteredOutstandingBills.map((item) => (
                    <div
                      key={item.id}
                      onClick={() => onEnterLogs ? onEnterLogs(item.genset.id, item.monthKey) : onNavigate('billing-diesel')}
                      className="flex items-center justify-between text-xs p-2 bg-amber-50/40 hover:bg-amber-100/60 transition-colors rounded-lg border border-amber-100 cursor-pointer"
                    >
                      <div>
                        <span className="font-bold text-slate-800 block truncate max-w-[180px]">
                          {item.resolvedSiteName}
                        </span>
                        <span className="text-[10px] text-slate-500 block font-mono">
                          {item.resolvedClientName} • {item.billType === 'diesel' ? 'Fuel' : 'Rent'}
                        </span>
                      </div>
                      <div className="text-right flex flex-col items-end gap-0.5">
                        <span className="font-black text-amber-800">{formatCurrency(item.grandTotal)}</span>
                        <span className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded-full ${
                          item.bucket === '0-30' ? 'bg-emerald-100 text-emerald-800' :
                          item.bucket === '31-60' ? 'bg-amber-100 text-amber-800' :
                          item.bucket === '61-90' ? 'bg-orange-100 text-orange-800' :
                          'bg-rose-100 text-rose-800'
                        }`}>
                          {item.diffDays}d ({item.bucket})
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="border-t border-slate-100 pt-3 flex justify-end">
            <button
              onClick={() => onNavigate('billing-diesel')}
              className="text-xs text-blue-600 hover:text-blue-800 font-bold flex items-center gap-1 cursor-pointer transition"
            >
              <span>Go to Billing Screen →</span>
            </button>
          </div>
        </div>

        {/* Card 2: Bills Received */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between border-b border-slate-150 pb-2.5">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
                  <CreditCard className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm text-slate-900">Bills Received</h3>
                  <p className="text-[10px] text-slate-500">Collected payments ledger overview</p>
                </div>
              </div>
              <div className="text-right">
                <span className="text-xs text-slate-400 font-bold uppercase block text-[9px]">Total Received</span>
                <span className="text-lg font-black text-emerald-700">{formatCurrency(billsSummary.totalReceivedAmt)}</span>
              </div>
            </div>

            {/* Bill Type Breakup */}
            <div className="grid grid-cols-2 gap-3 mt-3">
              <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                <span className="text-[10px] font-bold text-slate-500 uppercase flex items-center gap-1">
                  <Fuel className="h-3 w-3 text-amber-500" /> Fuel Payments
                </span>
                <p className="text-sm font-black text-emerald-700 mt-0.5">{formatCurrency(billsSummary.fuelReceivedAmt)}</p>
                <p className="text-[9.5px] text-slate-500 font-medium">{billsSummary.fuelReceivedCount} paid bills</p>
              </div>

              <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                <span className="text-[10px] font-bold text-slate-500 uppercase flex items-center gap-1">
                  <Building2 className="h-3 w-3 text-blue-500" /> Rental Payments
                </span>
                <p className="text-sm font-black text-emerald-700 mt-0.5">{formatCurrency(billsSummary.rentalReceivedAmt)}</p>
                <p className="text-[9.5px] text-slate-500 font-medium">{billsSummary.rentalReceivedCount} paid bills</p>
              </div>
            </div>

            <div className="mt-4 p-3 bg-emerald-50/50 rounded-lg border border-emerald-100 text-xs text-slate-600 space-y-1">
              <div className="flex justify-between font-medium">
                <span>Total Bills Issued:</span>
                <span className="font-bold text-slate-900">{billsSummary.totalReceivedCount + billsSummary.totalPendingCount}</span>
              </div>
              <div className="flex justify-between font-medium">
                <span>Collection Completion Rate:</span>
                <span className="font-extrabold text-emerald-700">
                  {billsSummary.totalReceivedCount + billsSummary.totalPendingCount > 0
                    ? `${Math.round((billsSummary.totalReceivedCount / (billsSummary.totalReceivedCount + billsSummary.totalPendingCount)) * 100)}%`
                    : '100%'}
                </span>
              </div>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-3 flex justify-end">
            <button
              onClick={() => onNavigate('payments-diesel')}
              className="text-xs text-emerald-700 hover:text-emerald-900 font-bold flex items-center gap-1 cursor-pointer transition"
            >
              <span>Go to Money Receipts →</span>
            </button>
          </div>
        </div>

      </div>

      {/* SECTION 2: OPERATIONAL & COMPLIANCE CARDS (Log Entry Status, AMC, Fuel Reconciliation Alerts) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        
        {/* Card 3: Log Entry Status */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex flex-col justify-between space-y-3">
          <div>
            <div className="flex items-center gap-2 border-b border-slate-150 pb-2.5">
              <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
                <BookOpen className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-extrabold text-sm text-slate-900">Log Entry Status</h3>
                <p className="text-[10px] text-slate-500">Log submission progress & site activity</p>
              </div>
            </div>

            <div className="space-y-2 mt-3 text-xs">
              <div className="flex items-center justify-between p-2 bg-slate-50 rounded-lg border border-slate-200">
                <span className="font-bold text-slate-700 flex items-center gap-1.5">
                  <Fuel className="h-3.5 w-3.5 text-amber-500" /> Fuel Logs
                </span>
                <span className="font-black text-slate-900">
                  {logEntryStatus.fuelSubmitted}/{logEntryStatus.fuelExpected} submitted
                </span>
              </div>

              <div className="flex items-center justify-between p-2 bg-slate-50 rounded-lg border border-slate-200">
                <span className="font-bold text-slate-700 flex items-center gap-1.5">
                  <Building2 className="h-3.5 w-3.5 text-blue-500" /> Rental/OT Logs
                </span>
                <span className="font-black text-slate-900">
                  {logEntryStatus.rentalSubmitted}/{logEntryStatus.rentalExpected} submitted
                </span>
              </div>
            </div>

            {/* Flagged Sites (No log submitted in 7+ days) */}
            <div className="mt-3 space-y-1.5">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-rose-600 flex items-center gap-1">
                <AlertCircle className="h-3 w-3" /> Flagged Sites (No logs in 7+ days)
              </span>
              {logEntryStatus.flaggedSites.length === 0 ? (
                <div className="text-xs text-emerald-700 bg-emerald-50 p-2 rounded-lg font-medium border border-emerald-100 flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  <span>All sites actively submitting logs!</span>
                </div>
              ) : (
                <div className="space-y-1 max-h-36 overflow-y-auto pr-1">
                  {logEntryStatus.flaggedSites.slice(0, 3).map(site => (
                    <div key={site.id} className="flex items-center justify-between text-xs p-1.5 bg-rose-50/60 rounded border border-rose-100 text-rose-950">
                      <span className="font-bold truncate max-w-[150px]">{site.siteName}</span>
                      <span className="text-[9.5px] font-bold bg-rose-100 text-rose-800 px-1.5 py-0.5 rounded">
                        {site.daysIdle} days idle
                      </span>
                    </div>
                  ))}
                  {logEntryStatus.flaggedSites.length > 3 && (
                    <span className="text-[10px] text-slate-400 italic block">
                      +{logEntryStatus.flaggedSites.length - 3} more sites pending entry
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="border-t border-slate-100 pt-3 flex justify-end">
            <button
              onClick={() => onNavigate('logs')}
              className="text-xs text-blue-600 hover:text-blue-800 font-bold flex items-center gap-1 cursor-pointer transition"
            >
              <span>Go to Log Book →</span>
            </button>
          </div>
        </div>

        {/* Card 4: AMC */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex flex-col justify-between space-y-3">
          <div>
            <div className="flex items-center gap-2 border-b border-slate-150 pb-2.5">
              <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-extrabold text-sm text-slate-900">AMC & Servicing</h3>
                <p className="text-[10px] text-slate-500">Contractor visit schedules & renewal dates</p>
              </div>
            </div>

            <div className="space-y-2 mt-3 text-xs">
              <div className="flex items-center justify-between p-2 bg-slate-50 rounded-lg border border-slate-200">
                <span className="font-bold text-slate-700">Visits Due (Next 30 Days)</span>
                <span className="font-black text-slate-900">
                  {amcSummary.totalDueCount} due {amcSummary.overdueCount > 0 && <span className="text-rose-600">({amcSummary.overdueCount} overdue)</span>}
                </span>
              </div>

              <div className="flex items-center justify-between p-2 bg-slate-50 rounded-lg border border-slate-200">
                <span className="font-bold text-slate-700">Contracts Renewing (30 Days)</span>
                <span className="font-black text-indigo-700">{amcSummary.renewingContracts.length} renewing</span>
              </div>
            </div>

            {/* Top upcoming visits */}
            <div className="mt-3 space-y-1.5">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block">
                Upcoming AMC Visits
              </span>
              {amcSummary.dueVisits.length === 0 ? (
                <div className="text-xs text-slate-400 italic py-2">No visits scheduled in next 30 days.</div>
              ) : (
                <div className="space-y-1 max-h-36 overflow-y-auto pr-1">
                  {amcSummary.dueVisits.slice(0, 3).map(item => (
                    <div key={item.visit.id} className="flex items-center justify-between text-xs p-1.5 bg-indigo-50/40 rounded border border-indigo-100">
                      <div>
                        <span className="font-bold text-slate-800 block truncate max-w-[140px]">{item.genset?.siteName || 'Genset'}</span>
                        <span className="text-[9px] text-slate-500">{item.vendor?.name || 'Contractor'}</span>
                      </div>
                      <span className={`text-[9.5px] font-bold px-1.5 py-0.5 rounded ${
                        item.isOverdue ? 'bg-rose-100 text-rose-800' : 'bg-indigo-100 text-indigo-800'
                      }`}>
                        {item.visit.dueDate}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="border-t border-slate-100 pt-3 flex justify-end">
            <button
              onClick={() => onNavigate('service-records')}
              className="text-xs text-indigo-600 hover:text-indigo-800 font-bold flex items-center gap-1 cursor-pointer transition"
            >
              <span>Manage AMC →</span>
            </button>
          </div>
        </div>

        {/* Card 5: Fuel Reconciliation Alerts */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex flex-col justify-between space-y-3">
          <div>
            <div className="flex items-center gap-2 border-b border-slate-150 pb-2.5">
              <div className="p-2 bg-amber-50 text-amber-600 rounded-lg">
                <AlertTriangle className="h-5 w-5 text-amber-600" />
              </div>
              <div>
                <h3 className="font-extrabold text-sm text-slate-900">Fuel Reconciliation Alerts</h3>
                <p className="text-[10px] text-slate-500">Meter mismatches & consumption variances</p>
              </div>
            </div>

            <div className="mt-3 text-xs">
              {fuelAlertsSummary.varianceSites.length === 0 ? (
                <div className="p-3 bg-emerald-50 rounded-lg border border-emerald-100 text-emerald-800 space-y-1">
                  <div className="font-bold flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" /> All Fuel Entries Reconciled
                  </div>
                  <p className="text-[10.5px] text-slate-600">No meter or fuel consumption mismatches detected for active period.</p>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex justify-between items-center p-2 bg-amber-50 rounded-lg border border-amber-200 font-bold">
                    <span className="text-amber-900">Variance Flags Flagged</span>
                    <span className="text-amber-800 font-black">{fuelAlertsSummary.count} sites</span>
                  </div>

                  <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                    {fuelAlertsSummary.varianceSites.slice(0, 3).map((alert, idx) => (
                      <div key={idx} className="p-1.5 bg-amber-50/50 rounded border border-amber-100 text-xs">
                        <div className="flex justify-between font-bold text-slate-800">
                          <span>{alert.siteName}</span>
                          <span className="text-[9.5px] text-amber-700 bg-amber-100 px-1 rounded">{alert.type}</span>
                        </div>
                        <p className="text-[10px] text-slate-500 mt-0.5">{alert.details}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="border-t border-slate-100 pt-3 flex justify-end">
            <button
              onClick={() => onNavigate('reports-fuel')}
              className="text-xs text-amber-700 hover:text-amber-900 font-bold flex items-center gap-1 cursor-pointer transition"
            >
              <span>Open Fuel Monitoring →</span>
            </button>
          </div>
        </div>

      </div>

      {/* SECTION 3: MAINTENANCE & SERVICE KPI STRIP (Existing, unchanged) */}
      {(() => {
        const overdueCount = getOverdueGensets(db.gensets || [], db.serviceRecords || []).length;
        const batDueCount = getDueBatteriesList(db.batteries || []).length;
        const monthCost = getMaintenanceCostThisMonth(db.serviceRecords || []);
        return (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
            <div 
              onClick={() => onNavigate('service-records')} 
              className="flex items-center justify-between p-2.5 bg-slate-50 hover:bg-slate-100/80 rounded-lg border border-slate-150 cursor-pointer transition-all"
            >
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-500">Overdue Maintenance</span>
                <div className="text-base font-black text-slate-900 mt-0.5">
                  {overdueCount} {overdueCount === 1 ? 'Generator' : 'Generators'}
                </div>
              </div>
              <div className={`p-2 rounded-lg ${overdueCount > 0 ? 'bg-rose-100 text-rose-600' : 'bg-emerald-100 text-emerald-600'}`}>
                <AlertTriangle className="w-4 h-4" />
              </div>
            </div>

            <div 
              onClick={() => onNavigate('service-records')} 
              className="flex items-center justify-between p-2.5 bg-slate-50 hover:bg-slate-100/80 rounded-lg border border-slate-150 cursor-pointer transition-all"
            >
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-500">Batteries Due Replacement</span>
                <div className="text-base font-black text-slate-900 mt-0.5">
                  {batDueCount} {batDueCount === 1 ? 'Battery' : 'Batteries'}
                </div>
              </div>
              <div className={`p-2 rounded-lg ${batDueCount > 0 ? 'bg-purple-100 text-purple-600' : 'bg-emerald-100 text-emerald-600'}`}>
                <BatteryIcon className="w-4 h-4" />
              </div>
            </div>

            <div 
              onClick={() => onNavigate('service-records')} 
              className="flex items-center justify-between p-2.5 bg-slate-50 hover:bg-slate-100/80 rounded-lg border border-slate-150 cursor-pointer transition-all"
            >
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-500">Maintenance Cost This Month</span>
                <div className="text-base font-black text-blue-600 mt-0.5">
                  ₹{monthCost.toLocaleString('en-IN')}
                </div>
              </div>
              <div className="p-2 bg-blue-100 text-blue-600 rounded-lg">
                <Wrench className="w-4 h-4" />
              </div>
            </div>
          </div>
        );
      })()}

      {/* SECTION 4: INVENTORY AWAITING DEPLOYMENT CARD */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-violet-50 text-violet-700 rounded-xl shrink-0">
            <Box className="h-6 w-6" />
          </div>
          <div>
            <h3 className="font-extrabold text-sm text-slate-900">Inventory Awaiting Deployment</h3>
            <p className="text-xs text-slate-500">Unassigned fleet assets, spare parts, & battery stock</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="bg-slate-50 px-3.5 py-2 rounded-lg border border-slate-200">
            <span className="text-[10px] text-slate-400 uppercase font-bold block">Gensets in Yard</span>
            <span className="text-base font-black text-slate-900">{inventorySummary.gensetsInYard} Units</span>
          </div>

          <div className="bg-slate-50 px-3.5 py-2 rounded-lg border border-slate-200">
            <span className="text-[10px] text-slate-400 uppercase font-bold block">Batteries in Stock</span>
            <span className="text-base font-black text-purple-700">{inventorySummary.inStockBatteries} Units</span>
          </div>

          <div className="bg-slate-50 px-3.5 py-2 rounded-lg border border-slate-200">
            <span className="text-[10px] text-slate-400 uppercase font-bold block">Spare Parts Stock</span>
            <span className="text-base font-black text-blue-700">{inventorySummary.sparePartsCount} Items</span>
          </div>

          <button
            onClick={() => onNavigate('gensets')}
            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-lg transition-all cursor-pointer shadow-xs"
          >
            Manage Inventory →
          </button>
        </div>
      </div>

      {/* SECTION 5: ACTIVE OPERATIONS QUICK LAUNCHER (Existing, unchanged) */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
        <h2 className="text-xs font-bold text-slate-800 uppercase tracking-widest flex items-center gap-1.5">
          <Building2 className="h-4.5 w-4.5 text-slate-600" />
          Active Operations Quick Launcher
        </h2>
        
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          
          <button
            id="goto-log-book-btn"
            onClick={() => onNavigate('logs')}
            className="group p-3 bg-gradient-to-br from-slate-50 to-slate-100/30 hover:to-blue-50 border border-slate-200 hover:border-blue-300 rounded-lg text-left transition-all duration-150"
          >
            <div className="flex items-center justify-between mb-1">
              <span className="p-1 bg-blue-100 text-blue-700 rounded-lg group-hover:scale-105 transition-transform">
                <History className="h-3.5 w-3.5" />
              </span>
              <span className="text-[8px] font-bold px-1 py-0.5 bg-blue-100/60 text-blue-800 rounded uppercase">Entry Logs</span>
            </div>
            <h3 className="font-bold text-xs text-slate-800">Fuel Run Logs</h3>
            <p className="text-[10px] text-slate-500 mt-0.5 leading-relaxed truncate">
              Enter clock timings & generator meter readings.
            </p>
          </button>

          <button
            id="goto-billing-sheet-btn"
            onClick={() => onNavigate('billing-diesel')}
            className="group p-3 bg-gradient-to-br from-slate-50 to-slate-100/30 hover:to-emerald-50 border border-slate-200 hover:border-emerald-300 rounded-lg text-left transition-all duration-150"
          >
            <div className="flex items-center justify-between mb-1">
              <span className="p-1 bg-emerald-100 text-emerald-700 rounded-lg group-hover:scale-105 transition-transform">
                <Calculator className="h-3.5 w-3.5" />
              </span>
              <span className="text-[8px] font-bold px-1 py-0.5 bg-emerald-100/60 text-emerald-800 rounded uppercase">Reconciliation</span>
            </div>
            <h3 className="font-bold text-xs text-slate-800">Calculation Sheet</h3>
            <p className="text-[10px] text-slate-500 mt-0.5 leading-relaxed truncate">
              Map subzone fuel prices and draft Tax Invoices.
            </p>
          </button>

          <button
            id="goto-receipts-register-btn"
            onClick={() => onNavigate('payments-diesel')}
            className="group p-3 bg-gradient-to-br from-slate-50 to-slate-100/30 hover:to-teal-50 border border-slate-200 hover:border-teal-300 rounded-lg text-left transition-all duration-150"
          >
            <div className="flex items-center justify-between mb-1">
              <span className="p-1 bg-teal-100 text-teal-700 rounded-lg group-hover:scale-105 transition-transform">
                <CreditCard className="h-3.5 w-3.5" />
              </span>
              <span className="text-[8px] font-bold px-1 py-0.5 bg-teal-100 text-teal-800 rounded uppercase">Ledger</span>
            </div>
            <h3 className="font-bold text-xs text-slate-800">Money Receipts</h3>
            <p className="text-[10px] text-slate-500 mt-0.5 leading-relaxed truncate">
              Record bank voucher receipts & print formal slips.
            </p>
          </button>

          <button
            id="goto-master-config-btn"
            onClick={() => onNavigate('config')}
            className="group p-3 bg-gradient-to-br from-slate-50 to-slate-100/30 hover:to-purple-50 border border-slate-200 hover:border-purple-300 rounded-lg text-left transition-all duration-150"
          >
            <div className="flex items-center justify-between mb-1">
              <span className="p-1 bg-purple-100 text-purple-700 rounded-lg group-hover:scale-105 transition-transform">
                <Settings className="h-3.5 w-3.5" />
              </span>
              <span className="text-[8px] font-bold px-1 py-0.5 bg-purple-100/60 text-purple-800 rounded uppercase">Masters</span>
            </div>
            <h3 className="font-bold text-xs text-slate-800">Master Configs</h3>
            <p className="text-[10px] text-slate-500 mt-0.5 leading-relaxed truncate">
              Add Clients, Site locations, capacities and company profile.
            </p>
          </button>

          <button
            id="goto-backup-hub-btn"
            onClick={() => onNavigate('backup')}
            className="group p-3 bg-gradient-to-br from-slate-50 to-slate-100/30 hover:to-amber-50 border border-slate-200 hover:border-amber-300 rounded-lg text-left transition-all duration-150"
          >
            <div className="flex items-center justify-between mb-1">
              <span className="p-1 bg-amber-100 text-amber-700 rounded-lg group-hover:scale-105 transition-transform">
                <FileText className="h-3.5 w-3.5" />
              </span>
              <span className="text-[8px] font-bold px-1 py-0.5 bg-amber-100/60 text-amber-800 rounded uppercase">JSON Transfer</span>
            </div>
            <h3 className="font-bold text-xs text-slate-800">Pen Drive Backups</h3>
            <p className="text-[10px] text-slate-500 mt-0.5 leading-relaxed truncate">
              Export and restore database files for standalone portability.
            </p>
          </button>

        </div>
      </div>

    </div>
  );
}
