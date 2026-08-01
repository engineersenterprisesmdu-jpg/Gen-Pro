import { AppDatabase, Battery, Vendor, SparePart } from '../../../types';
import { getRecordDate, getMeterReadingNumber } from './serviceHistoryHelpers';

export function migrateLegacyServiceData(db: AppDatabase): AppDatabase {
  let updated = false;
  const newDb: AppDatabase = { ...db };

  // Ensure arrays exist
  if (!newDb.batteries) {
    newDb.batteries = [];
    updated = true;
  }
  if (!newDb.vendors) {
    newDb.vendors = [];
    updated = true;
  }
  if (!newDb.spareParts) {
    newDb.spareParts = [];
    updated = true;
  }
  if (!newDb.serviceRecords) {
    newDb.serviceRecords = [];
    updated = true;
  }

  // Populate default Vendors if empty
  if (newDb.vendors.length === 0) {
    const defaultVendors: Vendor[] = [
      { id: 'v-kirloskar', name: 'Kirloskar Care Authorized Dealer', type: 'authorized_dealer', contactNumber: '+91 98400 12345', specialization: 'Kirloskar Engine & Alternator' },
      { id: 'v-cumminscare', name: 'Cummins India Service Center', type: 'authorized_dealer', contactNumber: '+91 98400 67890', specialization: 'Cummins Gensets & AMF Panels' },
      { id: 'v-powertech', name: 'PowerTech Electricals & Service', type: 'individual_technician', contactNumber: '+91 94430 11223', specialization: 'General Electricals & Battery Service' }
    ];
    newDb.vendors = defaultVendors;
    updated = true;
  }

  // Populate default Spare Parts if empty
  if (newDb.spareParts.length === 0) {
    const defaultSpares: SparePart[] = [
      { id: 'sp-lube-filter', name: 'Lube Oil Filter', category: 'Filter', lastUnitPrice: 850 },
      { id: 'sp-fuel-filter', name: 'Primary Fuel Filter', category: 'Filter', lastUnitPrice: 1100 },
      { id: 'sp-air-filter', name: 'Air Filter Element', category: 'Filter', lastUnitPrice: 1800 },
      { id: 'sp-engine-oil', name: '15W40 Diesel Engine Oil (Liters)', category: 'Oil', lastUnitPrice: 320 },
      { id: 'sp-coolant', name: 'Pre-mixed Engine Coolant (Liters)', category: 'Oil', lastUnitPrice: 210 },
      { id: 'sp-battery-180', name: 'Heavy Duty 12V 180Ah Starter Battery', category: 'Battery', lastUnitPrice: 14500 },
      { id: 'sp-fan-belt', name: 'V-Belt / Fan Belt', category: 'Belt', lastUnitPrice: 650 },
      { id: 'sp-avr', name: 'Automatic Voltage Regulator (AVR)', category: 'Electrical', lastUnitPrice: 4800 }
    ];
    newDb.spareParts = defaultSpares;
    updated = true;
  }

  // Migrate battery records from battery_change service records
  const existingBatteryRecordIds = new Set(newDb.batteries.map(b => b.installedViaServiceRecordId).filter(Boolean));

  (newDb.serviceRecords || []).forEach(record => {
    const isBatteryEvent = record.serviceType === 'battery_change' || 
      (record.workDescription && record.workDescription.toLowerCase().includes('battery')) ||
      (record.workDone && record.workDone.toLowerCase().includes('battery'));

    if (isBatteryEvent && !existingBatteryRecordIds.has(record.id)) {
      const recordDate = getRecordDate(record) || new Date().toISOString().split('T')[0];
      
      // Mark any active battery for this genset as replaced
      newDb.batteries.forEach(b => {
        if (b.gensetId === record.gensetId && b.status === 'active') {
          b.status = 'replaced';
          b.replacedDate = recordDate;
          b.replacedViaServiceRecordId = record.id;
          b.replacementReason = 'Replaced during battery service';
        }
      });

      // Insert new active battery
      const newBat: Battery = {
        id: `bat-${record.id}`,
        gensetId: record.gensetId,
        make: 'Exide / Amaron',
        capacityAh: 180,
        voltage: 12,
        installDate: recordDate,
        installedViaServiceRecordId: record.id,
        warrantyType: 'none',
        warrantyMonths: 24,
        status: 'active',
        cost: record.totalCost || 14500
      };
      newDb.batteries.push(newBat);
      existingBatteryRecordIds.add(record.id);
      updated = true;
    }
  });

  // Ensure active default battery for gensets that don't have any battery recorded
  (newDb.gensets || []).forEach(genset => {
    const hasBattery = newDb.batteries.some(b => b.gensetId === genset.id);
    if (!hasBattery) {
      const commissionDate = genset.commissioningDate || '2024-01-01';
      newDb.batteries.push({
        id: `bat-init-${genset.id}`,
        gensetId: genset.id,
        make: genset.batterySpec ? genset.batterySpec.split(' ')[0] : 'Exide Heavy Duty',
        capacityAh: 180,
        voltage: 12,
        installDate: commissionDate,
        warrantyType: 'none',
        warrantyMonths: 24,
        status: 'active',
        cost: 14500
      });
      updated = true;
    }

    // Backfill currentRunningHours from service records and site logs
    let maxMeter = genset.currentRunningHours || 0;

    (newDb.serviceRecords || []).filter(r => r.gensetId === genset.id).forEach(r => {
      const m = getMeterReadingNumber(r);
      if (m > maxMeter) maxMeter = m;
    });

    (newDb.siteLogs || []).filter(l => l.gensetId === genset.id).forEach(l => {
      const endM = parseFloat(l.endMeter || '0');
      if (!isNaN(endM) && endM > maxMeter) maxMeter = endM;
    });

    if (maxMeter !== genset.currentRunningHours) {
      genset.currentRunningHours = maxMeter;
      updated = true;
    }
  });

  return newDb;
}
