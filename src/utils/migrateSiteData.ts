import { AppDatabase, Site, Zone, ClientDivision, GensetMovementEvent } from '../types';

export function migrateSiteData(db: AppDatabase): AppDatabase {
  let updated = false;

  // 1. Ensure zones array exists and is populated
  let zones: Zone[] = db.zones ? [...db.zones] : [];
  if (zones.length === 0) {
    const defaultZoneNames = new Set<string>();
    
    // Collect from client.zone or zonePrices or genset.zoneName
    db.clients?.forEach(c => { if (c.zone) defaultZoneNames.add(c.zone); });
    db.zonePrices?.forEach(zp => { if (zp.zoneName) defaultZoneNames.add(zp.zoneName); });
    db.gensets?.forEach(g => { if (g.zoneName) defaultZoneNames.add(g.zoneName); });

    if (defaultZoneNames.size === 0) {
      ['Salem DO', 'Kottayam DO'].forEach(z => defaultZoneNames.add(z));
    }

    let idx = 1;
    defaultZoneNames.forEach(name => {
      zones.push({ id: `zone-${idx++}`, name });
    });
    updated = true;
  }

  // 2. Ensure clients have hasDivisions initialized
  const clients = (db.clients || []).map(c => {
    if (c.hasDivisions === undefined) {
      updated = true;
      return { ...c, hasDivisions: false };
    }
    return c;
  });

  // 3. Ensure clientDivisions array exists
  const clientDivisions: ClientDivision[] = db.clientDivisions ? [...db.clientDivisions] : [];

  // 4. Ensure sites array exists and is populated from gensets if empty
  let sites: Site[] = db.sites ? [...db.sites] : [];
  const gensetMovements: GensetMovementEvent[] = db.gensetMovements ? [...db.gensetMovements] : [];

  const updatedGensets = (db.gensets || []).map(g => {
    let gensetCopy = { ...g };

    if (g.siteName) {
      let matchingSite = sites.find(s => s.clientId === g.clientId && s.name.toLowerCase() === g.siteName.toLowerCase());
      
      if (!matchingSite) {
        const targetZoneName = g.zoneName || clients.find(c => c.id === g.clientId)?.zone || zones[0]?.name || 'Default Zone';
        let matchingZone = zones.find(z => z.name.toLowerCase() === targetZoneName.toLowerCase());
        if (!matchingZone) {
          matchingZone = { id: `zone-${zones.length + 1}`, name: targetZoneName };
          zones.push(matchingZone);
        }

        const newSiteId = `site-${g.id || Date.now()}`;
        matchingSite = {
          id: newSiteId,
          clientId: g.clientId,
          divisionId: g.divisionId,
          zoneId: matchingZone.id,
          groupId: g.groupId,
          name: g.siteName,
          billingAddress: g.siteAddress || clients.find(c => c.id === g.clientId)?.address || '',
          useClientGstPan: true,
          bankAccountId: g.bankAccountId
        };
        sites.push(matchingSite);
        updated = true;
      }

      if (gensetCopy.siteId !== matchingSite.id) {
        gensetCopy.siteId = matchingSite.id;
        updated = true;
      }

      // Delete legacy flat fields from genset
      delete (gensetCopy as any).siteName;
      delete (gensetCopy as any).siteAddress;
      delete (gensetCopy as any).clientId;
      delete (gensetCopy as any).zoneName;
      updated = true;

      // Check for matching movement event
      const existingMovement = gensetMovements.find(m => m.gensetId === g.id && m.eventType === 'deployed_to_site' && m.toSiteId === matchingSite.id);
      if (!existingMovement) {
        gensetMovements.push({
          id: `mv-${g.id}-${Date.now()}`,
          assetType: 'genset',
          assetId: g.id,
          gensetId: g.id,
          eventType: 'deployed_to_site',
          date: g.commissioningDate || new Date().toISOString().split('T')[0],
          toSiteId: matchingSite.id,
          toSiteName: matchingSite.name,
          reason: 'Initial commissioning / deployment at site',
          createdAt: new Date().toISOString()
        });
        updated = true;
      }
    }

    return gensetCopy;
  });

  // 5. Migrate contracts so siteId references Site.id instead of Genset.id
  const updatedContracts = (db.contracts || []).map(c => {
    let contractCopy = { ...c };
    const matchingGenset = (db.gensets || updatedGensets || []).find(g => g.id === c.siteId);
    if (matchingGenset && matchingGenset.siteId) {
      contractCopy.siteId = matchingGenset.siteId;
      updated = true;
    }
    return contractCopy;
  });

  // 6. Migrate employees so assignedGensetId becomes assignedSiteId
  const updatedEmployees = (db.employees || []).map(emp => {
    let empCopy = { ...emp };
    const legacyGensetId = (empCopy as any).assignedGensetId;
    if (legacyGensetId) {
      const matchingGenset = (db.gensets || updatedGensets || []).find(g => g.id === legacyGensetId);
      if (matchingGenset && matchingGenset.siteId) {
        empCopy.assignedSiteId = matchingGenset.siteId;
      } else if (!empCopy.assignedSiteId) {
        empCopy.assignedSiteId = legacyGensetId;
      }
      delete (empCopy as any).assignedGensetId;
      updated = true;
    }
    return empCopy;
  });

  if (!updated) {
    return db;
  }

  return {
    ...db,
    zones,
    clients,
    clientDivisions,
    sites,
    gensets: updatedGensets,
    contracts: updatedContracts,
    employees: updatedEmployees,
    gensetMovements
  };
}
