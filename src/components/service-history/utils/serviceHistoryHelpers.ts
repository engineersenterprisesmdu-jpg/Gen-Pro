import { Genset, ServiceRecord, Battery, Vendor, SparePart, ServiceType, SiteLog } from '../../../types';

export function getRecordDate(record: ServiceRecord): string {
  return record.date || record.serviceDate || record.createdAt?.split('T')[0] || '';
}

export function getWorkDone(record: ServiceRecord): string {
  return record.workDone || record.workDescription || record.complaintOrReason || 'Service performed';
}

export function getMeterReadingNumber(record: ServiceRecord): number {
  if (typeof record.meterReading === 'number') return record.meterReading;
  if (typeof record.meterReading === 'string') {
    const parsed = parseFloat(record.meterReading);
    return isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

export function calculateRecordTotalCost(record: ServiceRecord): number {
  if (typeof record.totalCost === 'number' && record.totalCost > 0) {
    return record.totalCost;
  }
  const sparesCost = typeof record.sparesCost === 'number' 
    ? record.sparesCost 
    : (record.spares || []).reduce((acc, s) => acc + (s.totalAmount || (s.quantity * s.unitPrice) || 0), 0);
  const laborCost = record.laborCost || 0;
  const otherCost = record.otherCost || 0;
  return sparesCost + laborCost + otherCost;
}

export interface CostBreakup {
  spares: number;
  labor: number;
  other: number;
  total: number;
  sparesPct: number;
  laborPct: number;
  otherPct: number;
}

export function getCostBreakup(records: ServiceRecord[]): CostBreakup {
  let spares = 0;
  let labor = 0;
  let other = 0;

  (records || []).forEach(r => {
    const sCost = typeof r.sparesCost === 'number' 
      ? r.sparesCost 
      : (r.spares || []).reduce((acc, s) => acc + (s.totalAmount || (s.quantity * s.unitPrice) || 0), 0);
    spares += sCost;
    labor += (r.laborCost || 0);
    other += (r.otherCost || 0);
  });

  const total = spares + labor + other;
  const sparesPct = total > 0 ? Math.round((spares / total) * 100) : 0;
  const laborPct = total > 0 ? Math.round((labor / total) * 100) : 0;
  const otherPct = total > 0 ? Math.max(0, 100 - sparesPct - laborPct) : 0;

  return { spares, labor, other, total, sparesPct, laborPct, otherPct };
}

export function isGensetOverdue(
  genset: Genset, 
  records: ServiceRecord[], 
  todayStr: string = new Date().toISOString().split('T')[0]
): { isOverdue: boolean; reason?: string } {
  // Check date-based due
  const gensetRecords = records.filter(r => r.gensetId === genset.id);
  
  // Get latest next service due date from genset or latest record
  let nextDueDate = genset.nextServiceDueDate;
  let nextDueHours = genset.nextServiceDueHours;

  if (gensetRecords.length > 0) {
    const sorted = [...gensetRecords].sort((a, b) => getRecordDate(b).localeCompare(getRecordDate(a)));
    const latest = sorted[0];
    if (latest.nextServiceDueDate) nextDueDate = latest.nextServiceDueDate;
    if (latest.nextServiceDueHours) nextDueHours = latest.nextServiceDueHours;
    else if (typeof latest.nextServiceDueMeter === 'number') nextDueHours = latest.nextServiceDueMeter;
    else if (typeof latest.nextServiceDueMeter === 'string') {
      const p = parseFloat(latest.nextServiceDueMeter);
      if (!isNaN(p)) nextDueHours = p;
    }
  }

  if (nextDueDate && nextDueDate < todayStr) {
    return { isOverdue: true, reason: `Date overdue (Due: ${nextDueDate})` };
  }

  if (nextDueHours && genset.currentRunningHours && genset.currentRunningHours >= nextDueHours) {
    return { isOverdue: true, reason: `Meter hours reached (Current: ${genset.currentRunningHours} hrs, Due: ${nextDueHours} hrs)` };
  }

  return { isOverdue: false };
}

export function getOverdueGensets(
  gensets: Genset[], 
  records: ServiceRecord[], 
  todayStr?: string
): { genset: Genset; reason: string }[] {
  const result: { genset: Genset; reason: string }[] = [];
  (gensets || []).forEach(g => {
    const check = isGensetOverdue(g, records, todayStr);
    if (check.isOverdue && check.reason) {
      result.push({ genset: g, reason: check.reason });
    }
  });
  return result;
}

export function calculateBatteryAgeMonths(installDateStr: string, endDateStr?: string): number {
  if (!installDateStr) return 0;
  const start = new Date(installDateStr);
  const end = endDateStr ? new Date(endDateStr) : new Date();
  if (isNaN(start.getTime())) return 0;
  
  const years = end.getFullYear() - start.getFullYear();
  const months = end.getMonth() - start.getMonth();
  return Math.max(0, years * 12 + months);
}

export interface BatteryWarrantyStatus {
  monthsElapsed: number;
  phase: 'full' | 'prorata' | 'expired' | 'no_warranty';
  monthsRemainingInPhase: number;
  prorataClaimPct?: number;
}

export function getBatteryWarrantyStatus(battery: Battery, asOfDateStr?: string): BatteryWarrantyStatus {
  const monthsElapsed = calculateBatteryAgeMonths(battery.installDate, asOfDateStr || battery.replacedDate);
  
  if (!battery.warrantyType || battery.warrantyType === 'none') {
    if (battery.warrantyMonths && battery.warrantyMonths > 0) {
      if (monthsElapsed <= battery.warrantyMonths) {
        return {
          monthsElapsed,
          phase: 'full',
          monthsRemainingInPhase: battery.warrantyMonths - monthsElapsed,
        };
      } else {
        return {
          monthsElapsed,
          phase: 'expired',
          monthsRemainingInPhase: 0,
        };
      }
    }
    return {
      monthsElapsed,
      phase: 'no_warranty',
      monthsRemainingInPhase: 0,
    };
  }

  const fullMonths = battery.warrantyFullMonths || 0;
  const prorataMonths = battery.warrantyProrataMonths || 0;

  if (battery.warrantyType === 'full_only') {
    if (monthsElapsed <= fullMonths) {
      return {
        monthsElapsed,
        phase: 'full',
        monthsRemainingInPhase: fullMonths - monthsElapsed,
      };
    } else {
      return {
        monthsElapsed,
        phase: 'expired',
        monthsRemainingInPhase: 0,
      };
    }
  }

  if (battery.warrantyType === 'full_plus_prorata') {
    if (monthsElapsed <= fullMonths) {
      return {
        monthsElapsed,
        phase: 'full',
        monthsRemainingInPhase: fullMonths - monthsElapsed,
      };
    } else if (monthsElapsed <= fullMonths + prorataMonths) {
      const prorataMonthsElapsed = monthsElapsed - fullMonths;
      const monthsRemainingInPhase = Math.max(0, prorataMonths - prorataMonthsElapsed);
      const prorataClaimPct = prorataMonths > 0 
        ? Math.round((monthsRemainingInPhase / prorataMonths) * 100) 
        : 0;
      return {
        monthsElapsed,
        phase: 'prorata',
        monthsRemainingInPhase,
        prorataClaimPct,
      };
    } else {
      return {
        monthsElapsed,
        phase: 'expired',
        monthsRemainingInPhase: 0,
      };
    }
  }

  return {
    monthsElapsed,
    phase: 'no_warranty',
    monthsRemainingInPhase: 0,
  };
}

export function isBatteryDueForReplacement(
  battery: Battery, 
  thresholdMonths: number = 24
): { isDue: boolean; ageMonths: number; reason?: string } {
  if (battery.status === 'replaced') return { isDue: false, ageMonths: calculateBatteryAgeMonths(battery.installDate, battery.replacedDate) };

  const status = getBatteryWarrantyStatus(battery);
  const ageMonths = status.monthsElapsed;

  if (status.phase === 'prorata') {
    return { isDue: true, ageMonths, reason: `In prorata warranty phase (~${status.prorataClaimPct}% estimated claim value)` };
  }
  if (status.phase === 'expired') {
    return { isDue: true, ageMonths, reason: `Warranty expired (${ageMonths}m age)` };
  }
  if (ageMonths >= thresholdMonths) {
    return { isDue: true, ageMonths, reason: `Age is ${ageMonths} months (threshold: ${thresholdMonths}m)` };
  }

  return { isDue: false, ageMonths };
}

export function getDueBatteriesList(
  batteries: Battery[], 
  thresholdMonths: number = 24
): { battery: Battery; ageMonths: number; reason: string }[] {
  const result: { battery: Battery; ageMonths: number; reason: string }[] = [];
  (batteries || []).filter(b => b.status === 'active').forEach(b => {
    const check = isBatteryDueForReplacement(b, thresholdMonths);
    if (check.isDue && check.reason) {
      result.push({ battery: b, ageMonths: check.ageMonths, reason: check.reason });
    }
  });
  return result;
}

export function getMaintenanceCostThisMonth(records: ServiceRecord[], targetMonthKey?: string): number {
  const now = new Date();
  const monthKey = targetMonthKey || `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  
  return (records || []).reduce((acc, r) => {
    const date = getRecordDate(r);
    if (date.startsWith(monthKey)) {
      return acc + calculateRecordTotalCost(r);
    }
    return acc;
  }, 0);
}

export function getVendorName(vendorId?: string, vendors: Vendor[] = [], fallback: string = 'In-House / Direct'): string {
  if (!vendorId) return fallback;
  const v = vendors.find(x => x.id === vendorId);
  return v ? v.name : fallback;
}

export function formatServiceType(type: ServiceType): string {
  switch (type) {
    case 'breakdown': return 'Breakdown Repair';
    case 'regular_service': return 'Regular Service (A-Check)';
    case 'oil_service': return 'Lube Oil & Filter Change (B-Check)';
    case 'battery_change': return 'Starter Battery Replacement';
    case 'major_overhaul': return 'Major Overhaul (C/D-Check)';
    case 'amc_visit': return 'AMC Service Visit';
    case 'load_test': return 'Load & Performance Test';
    case 'spares_change': return 'Spares Replacement';
    case 'preventive_check': return 'Preventive Inspection';
    default: return 'General Maintenance';
  }
}

export function getMTBFStats(records: ServiceRecord[]): { totalBreakdowns: number; totalCost: number } {
  const breakdowns = (records || []).filter(r => r.serviceType === 'breakdown');
  const totalCost = (records || []).reduce((acc, r) => acc + calculateRecordTotalCost(r), 0);
  return {
    totalBreakdowns: breakdowns.length,
    totalCost
  };
}

export function getSparesConsumptionSummary(records: ServiceRecord[]): { partName: string; totalQty: number; totalSpend: number }[] {
  const map: Record<string, { partName: string; totalQty: number; totalSpend: number }> = {};
  
  (records || []).forEach(r => {
    (r.spares || []).forEach(s => {
      const key = (s.partName || 'Unknown Part').toLowerCase().trim();
      if (!map[key]) {
        map[key] = { partName: s.partName, totalQty: 0, totalSpend: 0 };
      }
      map[key].totalQty += s.quantity || 1;
      map[key].totalSpend += s.totalAmount || ((s.quantity || 1) * (s.unitPrice || 0));
    });
  });

  return Object.values(map).sort((a, b) => b.totalSpend - a.totalSpend);
}

export function getVendorPerformanceSummary(records: ServiceRecord[], vendors: Vendor[] = []): { vendorName: string; jobCount: number; totalCost: number; avgCost: number }[] {
  const map: Record<string, { vendorName: string; jobCount: number; totalCost: number }> = {};

  (records || []).forEach(r => {
    const vName = r.technicianVendor || getVendorName(r.vendorId, vendors);
    if (!map[vName]) {
      map[vName] = { vendorName: vName, jobCount: 0, totalCost: 0 };
    }
    map[vName].jobCount += 1;
    map[vName].totalCost += calculateRecordTotalCost(r);
  });

  return Object.values(map)
    .map(v => ({ ...v, avgCost: v.jobCount > 0 ? v.totalCost / v.jobCount : 0 }))
    .sort((a, b) => b.totalCost - a.totalCost);
}
