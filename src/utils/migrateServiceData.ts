import { AppDatabase, Battery, Vendor, SparePart, ServiceRecord } from '../types';

export function migrateServiceData(db: AppDatabase): AppDatabase {
  if (!db) return db;

  let mutated = false;
  const newDb: AppDatabase = { ...db };

  const batteries: Battery[] = Array.isArray(db.batteries) ? [...db.batteries] : [];
  const vendors: Vendor[] = Array.isArray(db.vendors) ? [...db.vendors] : [];
  const spareParts: SparePart[] = Array.isArray(db.spareParts) ? [...db.spareParts] : [];
  const serviceRecords: ServiceRecord[] = Array.isArray(db.serviceRecords) 
    ? db.serviceRecords.map(s => ({ ...s, spares: Array.isArray(s.spares) ? [...s.spares] : [] })) 
    : [];

  // 1. Extract Vendors from technicianVendor strings if missing
  serviceRecords.forEach(s => {
    if (s.technicianVendor && s.technicianVendor.trim()) {
      const vName = s.technicianVendor.trim();
      let existingV = vendors.find(v => v.name.toLowerCase() === vName.toLowerCase());
      if (!existingV) {
        existingV = {
          id: `v-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          name: vName,
          type: vName.toLowerCase().includes('authorised') || vName.toLowerCase().includes('dealer') 
            ? 'authorized_dealer' 
            : vName.toLowerCase().includes('contractor') 
            ? 'amc_contractor' 
            : 'individual_technician',
        };
        vendors.push(existingV);
        mutated = true;
      }
      if (!s.vendorId) {
        s.vendorId = existingV.id;
        mutated = true;
      }
    }
  });

  // 2. Extract SparePart master list from service record spares
  serviceRecords.forEach(s => {
    s.spares.forEach(sp => {
      if (sp.partName && sp.partName.trim()) {
        const pName = sp.partName.trim();
        let existingP = spareParts.find(p => p.name.toLowerCase() === pName.toLowerCase());
        if (!existingP) {
          existingP = {
            id: `spm-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
            name: pName,
            partNumber: sp.partNumber,
            lastUnitPrice: sp.unitPrice,
            category: pName.toLowerCase().includes('oil') 
              ? 'Oil' 
              : pName.toLowerCase().includes('battery') 
              ? 'Battery' 
              : pName.toLowerCase().includes('filter') 
              ? 'Filter' 
              : 'General'
          };
          spareParts.push(existingP);
          mutated = true;
        }
        if (!sp.sparePartId) {
          sp.sparePartId = existingP.id;
          mutated = true;
        }
      }
    });
  });

  // 3. Process battery_change service records chronologically
  const batteryRecords = serviceRecords
    .filter(s => s.serviceType === 'battery_change')
    .sort((a, b) => (a.serviceDate || '').localeCompare(b.serviceDate || ''));

  batteryRecords.forEach(s => {
    // Check if battery already created for this record
    const existingBat = batteries.find(b => b.installedViaServiceRecordId === s.id);
    if (!existingBat) {
      // Deactivate any currently active battery for this genset
      batteries.forEach(b => {
        if (b.gensetId === s.gensetId && b.status === 'active') {
          b.status = 'replaced';
          b.replacedDate = s.serviceDate;
          b.replacedViaServiceRecordId = s.id;
          b.replacementReason = 'Replaced during battery service';
        }
      });

      // Parse make and capacity from spares or workDescription
      let make = 'Exide';
      let capacityAh = 180;
      const batterySpare = s.spares.find(sp => sp.partName.toLowerCase().includes('battery'));
      const text = `${s.workDescription || ''} ${batterySpare?.partName || ''}`.toLowerCase();
      
      if (text.includes('amaron')) make = 'Amaron';
      else if (text.includes('luminous')) make = 'Luminous';
      else if (text.includes('sf sonic')) make = 'SF Sonic';
      else if (text.includes('exide')) make = 'Exide';

      if (text.includes('100ah') || text.includes('100 ah')) capacityAh = 100;
      else if (text.includes('150ah') || text.includes('150 ah')) capacityAh = 150;
      else if (text.includes('200ah') || text.includes('200 ah')) capacityAh = 200;
      else if (text.includes('120ah') || text.includes('120 ah')) capacityAh = 120;
      else if (text.includes('180ah') || text.includes('180 ah')) capacityAh = 180;

      const newBat: Battery = {
        id: `bat-srv-${s.id}`,
        gensetId: s.gensetId,
        make,
        capacityAh,
        voltage: 12,
        installDate: s.serviceDate,
        installedViaServiceRecordId: s.id,
        warrantyMonths: 24,
        cost: batterySpare ? batterySpare.totalAmount : s.sparesCost || s.totalCost,
        status: 'active'
      };

      batteries.push(newBat);
      s.batteryId = newBat.id;
      mutated = true;
    }
  });

  // 4. Ensure every genset has at least an initial baseline active battery if none exists
  if (Array.isArray(newDb.gensets)) {
    newDb.gensets.forEach(g => {
      const hasBattery = batteries.some(b => b.gensetId === g.id);
      if (!hasBattery) {
        let make = 'Exide';
        let capacityAh = 180;
        const spec = (g.batterySpec || '').toLowerCase();
        if (spec.includes('amaron')) make = 'Amaron';
        if (spec.includes('100ah')) capacityAh = 100;
        else if (spec.includes('150ah')) capacityAh = 150;

        batteries.push({
          id: `bat-init-${g.id}`,
          gensetId: g.id,
          make,
          capacityAh,
          voltage: 12,
          installDate: g.commissioningDate || '2022-01-01',
          warrantyMonths: 24,
          status: 'active',
          batteryTag: `BAT-${g.siteName.substring(0, 3).toUpperCase()}-01`
        });
        mutated = true;
      }
    });
  }

  newDb.batteries = batteries;
  newDb.vendors = vendors;
  newDb.spareParts = spareParts;
  newDb.serviceRecords = serviceRecords;

  return newDb;
}
