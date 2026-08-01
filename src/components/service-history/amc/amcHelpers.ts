import { AmcContract, AmcVisitSchedule, Genset, Vendor, ServiceRecord } from '../../../types';

/**
 * Calculates equal interval due dates for an AMC contract and generates visit schedule items.
 * Preserves completed visit schedule records if re-generating schedule rows when contract dates or visitsPerYear change.
 */
export function calculateAmcVisitSchedules(
  contract: AmcContract,
  existingSchedules: AmcVisitSchedule[] = [],
  todayStr: string = new Date().toISOString().split('T')[0]
): AmcVisitSchedule[] {
  const contractSchedules = existingSchedules.filter(s => s.amcContractId === contract.id);
  const completedSchedules = contractSchedules.filter(s => s.status === 'completed' || !!s.linkedServiceRecordId);

  const startMs = new Date(contract.contractStart).getTime();
  const endMs = new Date(contract.contractEnd).getTime();
  
  // Guard against invalid dates or zero/negative duration
  const validStart = isNaN(startMs) ? new Date().getTime() : startMs;
  let validEnd = isNaN(endMs) ? validStart + 365 * 24 * 60 * 60 * 1000 : endMs;
  if (validEnd <= validStart) {
    validEnd = validStart + 365 * 24 * 60 * 60 * 1000;
  }

  const visitsCount = Math.max(1, contract.visitsPerYear || 1);
  const totalDuration = validEnd - validStart;
  const interval = totalDuration / visitsCount;

  const newSchedules: AmcVisitSchedule[] = [];

  for (let i = 1; i <= visitsCount; i++) {
    // If a completed schedule already exists for this index slot, preserve it
    if (i <= completedSchedules.length) {
      newSchedules.push(completedSchedules[i - 1]);
    } else {
      // Calculate due date at interval i
      const dueMs = validStart + interval * i;
      const dueDate = new Date(dueMs).toISOString().split('T')[0];
      const isOverdue = dueDate < todayStr;

      newSchedules.push({
        id: `amc-visit-${contract.id}-${i}-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 5)}`,
        amcContractId: contract.id,
        dueDate,
        status: isOverdue ? 'overdue' : 'pending',
      });
    }
  }

  return newSchedules;
}

export interface PendingAmcVisitAlert {
  visit: AmcVisitSchedule;
  contract: AmcContract;
  genset?: Genset;
  vendor?: Vendor;
  daysDiff: number; // positive = days past due date, negative = days remaining until due
  isOverdue: boolean;
  reason: string;
}

/**
 * Returns a list of pending/overdue AMC visit schedule alerts due within N days or past due date.
 */
export function getDueAmcVisitsList(
  amcContracts: AmcContract[] = [],
  amcVisitSchedules: AmcVisitSchedule[] = [],
  gensets: Genset[] = [],
  vendors: Vendor[] = [],
  withinDays: number = 30,
  todayStr: string = new Date().toISOString().split('T')[0]
): PendingAmcVisitAlert[] {
  const alerts: PendingAmcVisitAlert[] = [];
  const today = new Date(todayStr).getTime();

  amcVisitSchedules.forEach(visit => {
    if (visit.status === 'completed' || visit.linkedServiceRecordId) return;

    const contract = amcContracts.find(c => c.id === visit.amcContractId);
    if (!contract || contract.status === 'expired') return;

    const dueDateMs = new Date(visit.dueDate).getTime();
    if (isNaN(dueDateMs)) return;

    const diffMs = today - dueDateMs;
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24)); // >0 if past due, <0 if due in future

    // Trigger alert if overdue OR due within N days (e.g. diffDays >= -30)
    if (diffDays >= -withinDays) {
      const isOverdue = diffDays > 0;
      const genset = gensets.find(g => g.id === contract.gensetId);
      const vendor = vendors.find(v => v.id === contract.vendorId);
      
      let reason = '';
      if (isOverdue) {
        reason = `Overdue by ${diffDays} day${diffDays === 1 ? '' : 's'} (${visit.dueDate})`;
      } else if (diffDays === 0) {
        reason = `Due today (${visit.dueDate})`;
      } else {
        reason = `Due in ${Math.abs(diffDays)} day${Math.abs(diffDays) === 1 ? '' : 's'} (${visit.dueDate})`;
      }

      alerts.push({
        visit,
        contract,
        genset,
        vendor,
        daysDiff: diffDays,
        isOverdue,
        reason
      });
    }
  });

  // Sort worst-first: overdue most days first, then soonest due dates
  return alerts.sort((a, b) => b.daysDiff - a.daysDiff);
}

/**
 * Auto-suggests the next due/pending AMC visit schedule item for a given genset ID.
 */
export function getNextPendingAmcVisit(
  gensetId: string,
  amcContracts: AmcContract[] = [],
  amcVisitSchedules: AmcVisitSchedule[] = []
): { contract: AmcContract; visit: AmcVisitSchedule } | null {
  const activeContract = amcContracts.find(c => c.gensetId === gensetId && c.status === 'active');
  if (!activeContract) return null;

  const pendingVisits = amcVisitSchedules
    .filter(s => s.amcContractId === activeContract.id && s.status !== 'completed' && !s.linkedServiceRecordId)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  if (pendingVisits.length === 0) return null;

  return { contract: activeContract, visit: pendingVisits[0] };
}
