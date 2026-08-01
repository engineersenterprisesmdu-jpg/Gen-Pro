import { AppDatabase, Genset, Client, ZonePriceConfig, SiteLog, Contract } from '../types';
import { parseMeterToMinutes } from './time';

export interface GstBreakdown {
  cgst: number;
  sgst: number;
  igst: number;
  taxesTotal: number;
  subtotalCost: number;
  grandTotal: number;
}

/**
 * Single shared GST calculation function called from pricing, BillingSheet, and InvoicePrint.
 * Rates can be customized via company config or default to standard 18% (9% CGST + 9% SGST / 18% IGST).
 */
export function calculateGst(
  subtotalCost: number,
  gstType: 'CGST_SGST' | 'IGST' | string = 'CGST_SGST',
  customRate?: number
): GstBreakdown {
  const totalRate = customRate ?? 18;
  const halfRate = totalRate / 2;

  let cgst = 0, sgst = 0, igst = 0;
  if (gstType === 'CGST_SGST') {
    cgst = parseFloat((subtotalCost * (halfRate / 100)).toFixed(2));
    sgst = parseFloat((subtotalCost * (halfRate / 100)).toFixed(2));
  } else {
    igst = parseFloat((subtotalCost * (totalRate / 100)).toFixed(2));
  }

  const taxesTotal = parseFloat((cgst + sgst + igst).toFixed(2));
  const grandTotal = Math.round(subtotalCost + taxesTotal);

  return { cgst, sgst, igst, taxesTotal, subtotalCost, grandTotal };
}

/**
 * Resolves the monthly rent for a contract during a specific monthKey (YYYY-MM).
 * Checks historicalRates first to apply historical rent when billing past months.
 */
export function getContractRentForMonth(
  contract: Contract | null | undefined,
  monthKey: string
): number {
  if (!contract) return 0;

  if (contract.historicalRates && contract.historicalRates.length > 0) {
    const matched = contract.historicalRates.find(hr => {
      const fromMonth = hr.fromDate.length >= 7 ? hr.fromDate.substring(0, 7) : hr.fromDate;
      const toMonth = hr.toDate.length >= 7 ? hr.toDate.substring(0, 7) : hr.toDate;
      return monthKey >= fromMonth && monthKey <= toMonth;
    });
    if (matched && typeof matched.rent === 'number') {
      return matched.rent;
    }
  }

  return contract.monthlyRent || 0;
}

export interface ZonePriceConfigExtended extends ZonePriceConfig {
  isUnconfigured?: boolean;
  unconfiguredMessage?: string;
}

/**
 * Centrally determines the zone fuel price configuration that applies to a given genset.
 * Mandatory zone lookup with clear unconfigured indicator when missing.
 */
export function getZonePriceForGenset(
  db: AppDatabase,
  genset: Genset,
  client: Client | undefined,
  monthKey: string
): ZonePriceConfigExtended {
  const zonePrices = db.zonePrices || [];
  const currentMonthPrices = zonePrices.filter(zp => zp.monthKey === monthKey);

  let matchedPrice: ZonePriceConfig | undefined = undefined;

  // 1. Match by genset.zoneName
  if (genset.zoneName) {
    matchedPrice = currentMonthPrices.find(
      zp => zp.zoneName.toLowerCase() === genset.zoneName!.toLowerCase()
    );
  }

  // 2. Match by client.zone
  if (!matchedPrice && client?.zone) {
    matchedPrice = currentMonthPrices.find(
      zp => zp.zoneName.toLowerCase() === client.zone!.toLowerCase()
    );
  }

  // 3. Match by Site -> Zone link
  if (!matchedPrice && genset.siteId) {
    const site = (db.sites || []).find(s => s.id === genset.siteId);
    if (site?.zoneId) {
      const zoneObj = (db.zones || []).find(z => z.id === site.zoneId);
      if (zoneObj) {
        matchedPrice = currentMonthPrices.find(
          zp => zp.zoneName.toLowerCase() === zoneObj.name.toLowerCase() || zp.id === zoneObj.id
        );
      }
    }
  }

  if (matchedPrice && matchedPrice.averagePrice > 0) {
    return matchedPrice;
  }

  // Unconfigured zone price
  const zoneLabel = genset.zoneName || client?.zone || genset.siteName || 'Zone';
  return {
    id: `zp-unconfigured-${monthKey}-${zoneLabel}`,
    zoneName: zoneLabel,
    monthKey,
    price1st: 0,
    priceLast: 0,
    averagePrice: 0,
    isUnconfigured: true,
    unconfiguredMessage: `Fuel price not configured for ${zoneLabel} in ${monthKey}`
  };
}

/**
 * Centrally calculates the diesel billed amount for a site location and month
 * using standard clock log duration and subzone fuel pricing.
 */
export function calculateDieselBilledAmount(
  db: AppDatabase,
  g: Genset,
  monthKey: string
): {
  clockMins: number;
  totalHrsDec: number;
  fuelPrice: number;
  costPerHour: number;
  subtotalCost: number;
  cgst: number;
  sgst: number;
  igst: number;
  totalWithTax: number;
  grandTotal: number;
  isUnconfiguredPrice?: boolean;
} {
  const log = db.siteLogs.find(l => (g.siteId && l.siteId === g.siteId && l.monthKey === monthKey) || (l.gensetId === g.id && l.monthKey === monthKey));
  const client = db.clients.find(c => c.id === g.clientId);
  
  const isNil = !log || !!log.isNilSubmission || !log.entries || log.entries.length === 0;
  
  const clockMins = isNil ? 0 : log.entries.reduce((sum, e) => sum + (e.durationMinutes || 0), 0);
  const totalHrsDec = clockMins / 60;
  
  const priceConfig = getZonePriceForGenset(db, g, client, monthKey);
  const fuelPrice = isNil ? 0 : priceConfig.averagePrice;
  const costPerHour = isNil ? 0 : parseFloat((g.dieselQuantityPerHour * fuelPrice).toFixed(2));
  const subtotalCost = isNil ? 0 : Math.round(costPerHour * totalHrsDec);
  
  const gstRes = calculateGst(subtotalCost, g.gstType, db.company?.gstRate);
  
  return {
    clockMins,
    totalHrsDec,
    fuelPrice,
    costPerHour,
    subtotalCost,
    cgst: isNil ? 0 : gstRes.cgst,
    sgst: isNil ? 0 : gstRes.sgst,
    igst: isNil ? 0 : gstRes.igst,
    totalWithTax: isNil ? 0 : gstRes.taxesTotal + subtotalCost,
    grandTotal: isNil ? 0 : gstRes.grandTotal,
    isUnconfiguredPrice: priceConfig.isUnconfigured
  };
}

export interface CalculatedSiteMonth {
  monthKey: string;
  openingStock: number;
  openingStockValue: number;
  fuelAdded: number;
  totalAddedCost: number;
  totalStockQty: number;
  totalStockValue: number;
  weightedAvgCost: number;
  closingStock: number;
  fuelUsed: number;
  costOfFuelUsed: number;
  fuelClosingStockValue: number;
  runningMinutes: number;
  runningHoursDec: number;
  actualConsumptionRate: number;
  agreedConsumptionRate: number;
  billedAmount: number;
  hasDiscrepancy: boolean;
}

function getPreviousMonthKey(monthKey: string): string {
  const [yearStr, monthStr] = monthKey.split('-');
  let y = parseInt(yearStr, 10);
  let m = parseInt(monthStr, 10);
  m -= 1;
  if (m < 1) {
    m = 12;
    y -= 1;
  }
  return `${y}-${m.toString().padStart(2, '0')}`;
}

function getNextMonthKey(monthKey: string): string {
  const [yearStr, monthStr] = monthKey.split('-');
  let y = parseInt(yearStr, 10);
  let m = parseInt(monthStr, 10);
  m += 1;
  if (m > 12) {
    m = 1;
    y += 1;
  }
  return `${y}-${m.toString().padStart(2, '0')}`;
}

function getMonthKeysRange(startMonthKey: string, endMonthKey: string): string[] {
  const list: string[] = [];
  let current = startMonthKey;
  while (current <= endMonthKey) {
    list.push(current);
    current = getNextMonthKey(current);
  }
  return list;
}

/**
 * Computes sequential weighted-average costing for a given generator site/genset,
 * chronologically from its earliest log up to the specified target month.
 */
export function computeGensetFuelHistory(
  db: AppDatabase,
  genset: Genset,
  upToMonthKey: string
): Map<string, CalculatedSiteMonth> {
  const history = new Map<string, CalculatedSiteMonth>();

  // Find all site logs for this genset
  const siteLogs = db.siteLogs.filter(l => (genset.siteId && l.siteId === genset.siteId) || l.gensetId === genset.id);
  const monthKeys = siteLogs.map(l => l.monthKey);
  
  if (monthKeys.length === 0) {
    monthKeys.push(upToMonthKey);
  }
  
  const minMonthKey = monthKeys.reduce((min, cur) => cur < min ? cur : min, upToMonthKey);
  const startMonthKey = minMonthKey < upToMonthKey ? minMonthKey : upToMonthKey;
  
  // Continuous range of month keys from earliest to target
  const relevantMonthKeys = getMonthKeysRange(startMonthKey, upToMonthKey);

  let prevClosingStockValue: number | null = null;
  let prevClosingStock: number | null = null;

  relevantMonthKeys.forEach((mKey, idx) => {
    const log = db.siteLogs.find(l => ((genset.siteId && l.siteId === genset.siteId) || l.gensetId === genset.id) && l.monthKey === mKey);
    
    let openingStock = 0;
    if (log && typeof log.fuelOpeningStock === 'number') {
      openingStock = log.fuelOpeningStock;
    } else if (prevClosingStock !== null) {
      openingStock = prevClosingStock;
    } else {
      openingStock = 0;
    }

    const closingStock = log?.fuelClosingStock ?? 0;
    const purchases = log?.fuelPurchases || [];
    const fuelAdded = purchases.reduce((sum, p) => sum + p.quantity, 0);
    const totalAddedCost = purchases.reduce((sum, p) => sum + (p.quantity * p.rate), 0);

    let openingStockValue = 0;
    if (prevClosingStockValue !== null && prevClosingStockValue > 0) {
      openingStockValue = prevClosingStockValue;
    } else if (openingStock > 0) {
      if (typeof genset.openingInventoryValue === 'number' && genset.openingInventoryValue > 0) {
        openingStockValue = genset.openingInventoryValue;
      } else {
        // Get first fuel purchase rate or zone price fallback
        let firstPurchaseRate = 0;
        const allPurchases = db.siteLogs
          .filter(l => (genset.siteId && l.siteId === genset.siteId) || l.gensetId === genset.id)
          .flatMap(l => l.fuelPurchases || [])
          .sort((a, b) => a.date.localeCompare(b.date));
        if (allPurchases.length > 0) {
          firstPurchaseRate = allPurchases[0].rate;
        } else {
          const client = db.clients.find(c => c.id === genset.clientId);
          const priceConfig = getZonePriceForGenset(db, genset, client, mKey);
          firstPurchaseRate = priceConfig.averagePrice || 0;
        }
        openingStockValue = openingStock * firstPurchaseRate;
      }
    }

    const totalStockQty = openingStock + fuelAdded;
    const totalStockValue = openingStockValue + totalAddedCost;
    
    const weightedAvgCost = totalStockQty > 0 ? totalStockValue / totalStockQty : 0;
    const fuelUsed = Math.max(0, totalStockQty - closingStock);
    const costOfFuelUsed = fuelUsed * weightedAvgCost;
    const fuelClosingStockValue = totalStockValue - costOfFuelUsed;

    const hasDiscrepancy = closingStock > totalStockQty;

    let runningMinutes = 0;
    if (log) {
      const sMins = parseMeterToMinutes(log.startMeter);
      const eMins = parseMeterToMinutes(log.endMeter);
      runningMinutes = Math.max(0, eMins - sMins);
    }
    const runningHoursDec = runningMinutes / 60;

    const actualConsumptionRate = runningHoursDec > 0 ? (fuelUsed / runningHoursDec) : 0;
    const agreedConsumptionRate = genset.dieselQuantityPerHour;

    const billingResult = calculateDieselBilledAmount(db, genset, mKey);
    const billedAmount = billingResult.grandTotal;

    const calculatedMonth: CalculatedSiteMonth = {
      monthKey: mKey,
      openingStock,
      openingStockValue,
      fuelAdded,
      totalAddedCost,
      totalStockQty,
      totalStockValue,
      weightedAvgCost,
      closingStock,
      fuelUsed,
      costOfFuelUsed,
      fuelClosingStockValue,
      runningMinutes,
      runningHoursDec,
      actualConsumptionRate,
      agreedConsumptionRate,
      billedAmount,
      hasDiscrepancy
    };

    history.set(mKey, calculatedMonth);

    prevClosingStock = closingStock;
    prevClosingStockValue = fuelClosingStockValue;
  });

  return history;
}

/**
 * Iterates through all generator locations, recomputes closing stock value
 * chronologically, and returns updated siteLogs list with fuelClosingStockValue populated.
 */
export function recomputeAllSiteLogStockValues(
  db: AppDatabase
): SiteLog[] {
  const valueMap = new Map<string, number>();

  db.gensets.forEach(g => {
    const siteLogs = db.siteLogs.filter(l => l.gensetId === g.id);
    if (siteLogs.length === 0) return;

    const sortedMonthKeys = siteLogs.map(l => l.monthKey).sort((a, b) => a.localeCompare(b));
    const latestMonthKey = sortedMonthKeys[sortedMonthKeys.length - 1];

    const history = computeGensetFuelHistory(db, g, latestMonthKey);

    siteLogs.forEach(log => {
      const calc = history.get(log.monthKey);
      if (calc) {
        valueMap.set(log.id, calc.fuelClosingStockValue);
      }
    });
  });

  return db.siteLogs.map(log => {
    if (valueMap.has(log.id)) {
      return {
        ...log,
        fuelClosingStockValue: valueMap.get(log.id)
      };
    }
    return log;
  });
}


