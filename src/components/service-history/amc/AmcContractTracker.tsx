import React, { useState, useMemo } from 'react';
import { AppDatabase, AmcContract, AmcVisitSchedule, Genset, Vendor } from '../../../types';
import { 
  FileText, 
  Plus, 
  Trash2, 
  Edit2, 
  Search, 
  Calendar, 
  Building2, 
  Wrench, 
  CheckCircle2, 
  Clock, 
  AlertTriangle, 
  X, 
  ChevronDown, 
  ChevronRight, 
  ShieldCheck, 
  RefreshCw, 
  DollarSign,
  ArrowRight
} from 'lucide-react';
import { calculateAmcVisitSchedules, getDueAmcVisitsList } from './amcHelpers';

interface AmcContractTrackerProps {
  db: AppDatabase;
  onUpdateDb: (updater: (prev: AppDatabase) => AppDatabase) => void;
  userRole?: 'admin' | 'operator';
  operatorGensetId?: string;
  onOpenServiceEntry?: (gensetId?: string, amcVisitScheduleId?: string) => void;
}

export default function AmcContractTracker({
  db,
  onUpdateDb,
  userRole = 'admin',
  operatorGensetId,
  onOpenServiceEntry,
}: AmcContractTrackerProps) {
  const isOperator = userRole === 'operator' && !!operatorGensetId;

  const amcContracts = useMemo(() => db.amcContracts || [], [db.amcContracts]);
  const amcVisitSchedules = useMemo(() => db.amcVisitSchedules || [], [db.amcVisitSchedules]);
  const gensets = useMemo(() => db.gensets || [], [db.gensets]);
  const vendors = useMemo(() => db.vendors || [], [db.vendors]);
  const serviceRecords = useMemo(() => db.serviceRecords || [], [db.serviceRecords]);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [filterGensetId, setFilterGensetId] = useState('all');
  const [filterVendorId, setFilterVendorId] = useState('all');
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'renewal_due' | 'expired'>('all');

  // Modal & Edit State
  const [showModal, setShowModal] = useState(false);
  const [editingContract, setEditingContract] = useState<AmcContract | null>(null);

  // Expanded Contracts for Visit Schedule View
  const [expandedContractIds, setExpandedContractIds] = useState<Record<string, boolean>>({});

  // Quick Complete Modal State
  const [completingSchedule, setCompletingSchedule] = useState<AmcVisitSchedule | null>(null);
  const [completeDate, setCompleteDate] = useState(new Date().toISOString().split('T')[0]);

  // Form State for AMC Contract Modal
  const [formGensetId, setFormGensetId] = useState('');
  const [formVendorId, setFormVendorId] = useState('');
  const [formContractStart, setFormContractStart] = useState('');
  const [formContractEnd, setFormContractEnd] = useState('');
  const [formVisitsPerYear, setFormVisitsPerYear] = useState<number>(4);
  const [formScopeOfWork, setFormScopeOfWork] = useState('');
  const [formContractValue, setFormContractValue] = useState<string>('');
  const [formStatus, setFormStatus] = useState<'active' | 'expired' | 'renewal_due'>('active');

  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);

  // Filtered Gensets for operator
  const visibleGensets = useMemo(() => {
    if (isOperator) return gensets.filter(g => g.id === operatorGensetId);
    return gensets;
  }, [gensets, isOperator, operatorGensetId]);

  // Compute Alerts
  const dueAmcAlerts = useMemo(() => {
    return getDueAmcVisitsList(amcContracts, amcVisitSchedules, visibleGensets, vendors, 30, todayStr);
  }, [amcContracts, amcVisitSchedules, visibleGensets, vendors, todayStr]);

  const overdueCount = dueAmcAlerts.filter(a => a.isOverdue).length;
  const dueSoonCount = dueAmcAlerts.filter(a => !a.isOverdue).length;

  // Filtered Contracts List
  const filteredContracts = useMemo(() => {
    return amcContracts.filter(contract => {
      if (isOperator && contract.gensetId !== operatorGensetId) return false;
      if (filterGensetId !== 'all' && contract.gensetId !== filterGensetId) return false;
      if (filterVendorId !== 'all' && contract.vendorId !== filterVendorId) return false;
      if (filterStatus !== 'all' && contract.status !== filterStatus) return false;

      const genset = gensets.find(g => g.id === contract.gensetId);
      const vendor = vendors.find(v => v.id === contract.vendorId);

      const q = searchQuery.toLowerCase();
      if (!q) return true;

      const gensetMatch = genset?.siteName?.toLowerCase().includes(q) || genset?.dgTag?.toLowerCase().includes(q);
      const vendorMatch = vendor?.name?.toLowerCase().includes(q);
      const scopeMatch = contract.scopeOfWork?.toLowerCase().includes(q);

      return gensetMatch || vendorMatch || scopeMatch;
    });
  }, [amcContracts, filterGensetId, filterVendorId, filterStatus, searchQuery, gensets, vendors, isOperator, operatorGensetId]);

  // Metrics
  const activeContractsCount = amcContracts.filter(c => c.status === 'active').length;
  const totalValue = amcContracts.reduce((acc, c) => acc + (c.contractValue || 0), 0);
  const totalVisitsCount = amcVisitSchedules.length;
  const completedVisitsCount = amcVisitSchedules.filter(s => s.status === 'completed' || !!s.linkedServiceRecordId).length;

  // Toggle Contract Schedule Accordion
  const toggleExpandContract = (id: string) => {
    setExpandedContractIds(prev => ({ ...prev, [id]: !prev[id] }));
  };

  // Open Create Modal
  const handleOpenCreateModal = () => {
    setEditingContract(null);
    const defaultGenset = visibleGensets[0]?.id || '';
    const defaultVendor = vendors[0]?.id || '';
    
    const now = new Date();
    const startStr = now.toISOString().split('T')[0];
    const nextYear = new Date(now.getFullYear() + 1, now.getMonth(), now.getDate());
    const endStr = nextYear.toISOString().split('T')[0];

    setFormGensetId(defaultGenset);
    setFormVendorId(defaultVendor);
    setFormContractStart(startStr);
    setFormContractEnd(endStr);
    setFormVisitsPerYear(4);
    setFormScopeOfWork('Quarterly preventive servicing, filter replacements, oil inspection, and 24/7 breakdown support.');
    setFormContractValue('');
    setFormStatus('active');
    setShowModal(true);
  };

  // Open Edit Modal
  const handleOpenEditModal = (contract: AmcContract) => {
    setEditingContract(contract);
    setFormGensetId(contract.gensetId);
    setFormVendorId(contract.vendorId);
    setFormContractStart(contract.contractStart);
    setFormContractEnd(contract.contractEnd);
    setFormVisitsPerYear(contract.visitsPerYear || 4);
    setFormScopeOfWork(contract.scopeOfWork || '');
    setFormContractValue(contract.contractValue ? String(contract.contractValue) : '');
    setFormStatus(contract.status);
    setShowModal(true);
  };

  // Save Contract Handler
  const handleSaveContract = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formGensetId) {
      alert('Please select a Generator.');
      return;
    }
    if (!formVendorId) {
      alert('Please select a Vendor.');
      return;
    }
    if (!formContractStart || !formContractEnd) {
      alert('Please provide contract start and end dates.');
      return;
    }

    const contractId = editingContract ? editingContract.id : `amc-${Date.now()}`;
    const updatedContract: AmcContract = {
      id: contractId,
      gensetId: formGensetId,
      vendorId: formVendorId,
      contractStart: formContractStart,
      contractEnd: formContractEnd,
      visitsPerYear: Number(formVisitsPerYear) || 4,
      scopeOfWork: formScopeOfWork.trim(),
      contractValue: formContractValue ? parseFloat(formContractValue) : 0,
      status: formStatus,
      createdAt: editingContract?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    // Calculate/Regenerate Visit Schedules (preserving completed ones!)
    const existingForContract = amcVisitSchedules.filter(s => s.amcContractId === contractId);
    const newSchedulesForContract = calculateAmcVisitSchedules(updatedContract, existingForContract, todayStr);

    onUpdateDb(prev => {
      const updatedContracts = [...(prev.amcContracts || [])];
      const cIdx = updatedContracts.findIndex(c => c.id === contractId);
      if (cIdx >= 0) {
        updatedContracts[cIdx] = updatedContract;
      } else {
        updatedContracts.unshift(updatedContract);
      }

      // Merge new schedules while replacing existing ones for this contract
      const otherSchedules = (prev.amcVisitSchedules || []).filter(s => s.amcContractId !== contractId);
      const updatedAllSchedules = [...otherSchedules, ...newSchedulesForContract];

      return {
        ...prev,
        amcContracts: updatedContracts,
        amcVisitSchedules: updatedAllSchedules,
      };
    });

    setShowModal(false);
  };

  // Delete Contract Handler
  const handleDeleteContract = (contractId: string) => {
    if (!confirm('Are you sure you want to delete this AMC contract and all its visit schedules?')) return;

    onUpdateDb(prev => {
      const updatedContracts = (prev.amcContracts || []).filter(c => c.id !== contractId);
      const updatedSchedules = (prev.amcVisitSchedules || []).filter(s => s.amcContractId !== contractId);
      return {
        ...prev,
        amcContracts: updatedContracts,
        amcVisitSchedules: updatedSchedules,
      };
    });
  };

  // Complete Visit Handler
  const handleMarkVisitCompleted = (schedule: AmcVisitSchedule) => {
    setCompletingSchedule(schedule);
    setCompleteDate(todayStr);
  };

  const handleConfirmCompleteVisit = () => {
    if (!completingSchedule) return;

    onUpdateDb(prev => {
      const updatedSchedules = (prev.amcVisitSchedules || []).map(s => {
        if (s.id === completingSchedule.id) {
          return {
            ...s,
            status: 'completed' as const,
          };
        }
        return s;
      });
      return { ...prev, amcVisitSchedules: updatedSchedules };
    });

    setCompletingSchedule(null);
  };

  // Unlink / Re-open Visit
  const handleReopenVisit = (scheduleId: string) => {
    if (!confirm('Re-open this visit schedule to pending?')) return;

    onUpdateDb(prev => {
      const updatedSchedules = (prev.amcVisitSchedules || []).map(s => {
        if (s.id === scheduleId) {
          const isPast = s.dueDate < todayStr;
          return {
            ...s,
            status: isPast ? ('overdue' as const) : ('pending' as const),
            linkedServiceRecordId: undefined,
          };
        }
        return s;
      });
      return { ...prev, amcVisitSchedules: updatedSchedules };
    });
  };

  // Live schedule preview for Form Modal
  const previewSchedules = useMemo(() => {
    if (!formContractStart || !formContractEnd || !formVisitsPerYear) return [];
    const tempContract: AmcContract = {
      id: 'temp',
      gensetId: formGensetId,
      vendorId: formVendorId,
      contractStart: formContractStart,
      contractEnd: formContractEnd,
      visitsPerYear: formVisitsPerYear,
      status: 'active',
    };
    return calculateAmcVisitSchedules(tempContract, [], todayStr);
  }, [formContractStart, formContractEnd, formVisitsPerYear, formGensetId, formVendorId, todayStr]);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Top Header & Metrics */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-slate-800">AMC Maintenance Contracts</h2>
              <p className="text-xs text-slate-500 font-medium">Manage Annual Maintenance Contracts &amp; Visit Schedules</p>
            </div>
          </div>
        </div>

        {!isOperator && (
          <button
            onClick={handleOpenCreateModal}
            className="flex items-center justify-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold transition shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New AMC Contract</span>
          </button>
        )}
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
          <div className="text-[11px] font-bold uppercase text-slate-400">Active AMC Contracts</div>
          <div className="text-xl font-black text-slate-800 mt-1">{activeContractsCount}</div>
          <div className="text-[10.5px] font-semibold text-slate-500 mt-0.5">Value: ₹{totalValue.toLocaleString('en-IN')}</div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
          <div className="text-[11px] font-bold uppercase text-slate-400">Total Visits Scheduled</div>
          <div className="text-xl font-black text-slate-800 mt-1">{totalVisitsCount}</div>
          <div className="text-[10.5px] font-semibold text-indigo-600 mt-0.5">{completedVisitsCount} Completed</div>
        </div>

        <div className={`p-3.5 rounded-xl border shadow-xs ${overdueCount > 0 ? 'bg-rose-50/50 border-rose-200' : 'bg-white border-slate-200'}`}>
          <div className="text-[11px] font-bold uppercase text-slate-400 flex items-center gap-1">
            <span>Overdue Visits</span>
            {overdueCount > 0 && <AlertTriangle className="w-3.5 h-3.5 text-rose-500 animate-pulse" />}
          </div>
          <div className={`text-xl font-black mt-1 ${overdueCount > 0 ? 'text-rose-700' : 'text-slate-800'}`}>
            {overdueCount}
          </div>
          <div className="text-[10.5px] font-semibold text-slate-500 mt-0.5">Requires immediate service</div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
          <div className="text-[11px] font-bold uppercase text-slate-400">Visits Due Soon (30d)</div>
          <div className="text-xl font-black text-amber-600 mt-1">{dueSoonCount}</div>
          <div className="text-[10.5px] font-semibold text-slate-500 mt-0.5">Upcoming scheduled visits</div>
        </div>
      </div>

      {/* Due / Overdue Visits Alert Banner */}
      {dueAmcAlerts.length > 0 && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-md text-white space-y-3">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400 animate-pulse" />
              <span className="text-xs font-black uppercase tracking-wider text-slate-100">AMC Visit Schedule Alerts ({dueAmcAlerts.length})</span>
            </div>
            <span className="text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 px-2 py-0.5 rounded">Action Needed</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {dueAmcAlerts.slice(0, 6).map(alertItem => {
              const genset = alertItem.genset;
              const vendor = alertItem.vendor;
              return (
                <div 
                  key={alertItem.visit.id} 
                  className={`p-3 rounded-lg border flex flex-col justify-between gap-2 text-xs transition ${
                    alertItem.isOverdue 
                      ? 'bg-rose-950/40 border-rose-800/80 text-rose-100' 
                      : 'bg-slate-800/80 border-slate-700 text-slate-200'
                  }`}
                >
                  <div className="flex justify-between items-start">
                    <span className="font-extrabold text-white text-xs">{genset?.siteName || 'Genset'}</span>
                    <span className={`text-[9.5px] px-1.5 py-0.5 rounded font-black uppercase ${
                      alertItem.isOverdue ? 'bg-rose-600 text-white' : 'bg-amber-500 text-slate-950'
                    }`}>
                      {alertItem.reason}
                    </span>
                  </div>

                  <div className="text-[11px] text-slate-300 space-y-0.5">
                    <div>Contractor: <strong className="text-slate-100">{vendor?.name || 'Assigned Vendor'}</strong></div>
                    <div>Due Date: <strong className="text-slate-100">{alertItem.visit.dueDate}</strong></div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-1 border-t border-white/10 mt-1">
                    <button
                      onClick={() => handleMarkVisitCompleted(alertItem.visit)}
                      className="px-2 py-1 bg-slate-700 hover:bg-slate-600 text-slate-100 text-[10px] font-bold rounded cursor-pointer transition"
                    >
                      Quick Complete
                    </button>
                    {onOpenServiceEntry && (
                      <button
                        onClick={() => onOpenServiceEntry(alertItem.contract.gensetId, alertItem.visit.id)}
                        className="px-2 py-1 bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-bold rounded cursor-pointer transition flex items-center gap-1"
                      >
                        <Wrench className="w-3 h-3" />
                        <span>Log Service →</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative min-w-[200px] flex-1">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search generator, site, or vendor..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 border border-slate-200 rounded-lg text-xs font-medium focus:outline-none focus:border-indigo-500"
            />
          </div>

          <select
            value={filterGensetId}
            onChange={e => setFilterGensetId(e.target.value)}
            className="px-2.5 py-1.5 border border-slate-200 rounded-lg font-semibold text-slate-700 focus:outline-none"
          >
            <option value="all">All Generators</option>
            {visibleGensets.map(g => (
              <option key={g.id} value={g.id}>{g.siteName} ({g.capacity})</option>
            ))}
          </select>

          <select
            value={filterVendorId}
            onChange={e => setFilterVendorId(e.target.value)}
            className="px-2.5 py-1.5 border border-slate-200 rounded-lg font-semibold text-slate-700 focus:outline-none"
          >
            <option value="all">All Contractors</option>
            {vendors.map(v => (
              <option key={v.id} value={v.id}>{v.name}</option>
            ))}
          </select>

          <select
            value={filterStatus}
            onChange={e => setFilterStatus(e.target.value as any)}
            className="px-2.5 py-1.5 border border-slate-200 rounded-lg font-semibold text-slate-700 focus:outline-none"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="renewal_due">Renewal Due</option>
            <option value="expired">Expired</option>
          </select>
        </div>
      </div>

      {/* Contracts Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50 text-[11px] font-bold uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3"></th>
                <th className="px-4 py-3">Generator / Site</th>
                <th className="px-4 py-3">AMC Vendor</th>
                <th className="px-4 py-3">Contract Period</th>
                <th className="px-4 py-3 text-center">Visits / Yr</th>
                <th className="px-4 py-3 text-right">Value (₹)</th>
                <th className="px-4 py-3 text-center">Status</th>
                {!isOperator && <th className="px-4 py-3 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredContracts.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-400 font-medium">
                    No AMC contracts found matching filters.
                  </td>
                </tr>
              ) : (
                filteredContracts.map(contract => {
                  const genset = gensets.find(g => g.id === contract.gensetId);
                  const vendor = vendors.find(v => v.id === contract.vendorId);
                  const isExpanded = !!expandedContractIds[contract.id];

                  const contractSchedules = amcVisitSchedules.filter(s => s.amcContractId === contract.id);
                  const completedCount = contractSchedules.filter(s => s.status === 'completed' || !!s.linkedServiceRecordId).length;

                  return (
                    <React.Fragment key={contract.id}>
                      <tr className="hover:bg-slate-50/70 transition">
                        <td className="px-4 py-3.5">
                          <button
                            onClick={() => toggleExpandContract(contract.id)}
                            className="p-1 hover:bg-slate-200 rounded cursor-pointer transition text-slate-500"
                          >
                            {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                          </button>
                        </td>
                        <td className="px-4 py-3.5 font-extrabold text-slate-900">
                          <div>{genset?.siteName || 'Unknown Genset'}</div>
                          <div className="text-[10px] font-semibold text-slate-400">{genset?.capacity} {genset?.make ? `• ${genset.make}` : ''}</div>
                        </td>
                        <td className="px-4 py-3.5 font-semibold text-slate-800">
                          {vendor?.name || 'Direct Contractor'}
                        </td>
                        <td className="px-4 py-3.5 font-medium text-slate-600 whitespace-nowrap">
                          {contract.contractStart} to {contract.contractEnd}
                        </td>
                        <td className="px-4 py-3.5 text-center font-bold text-slate-700">
                          {contract.visitsPerYear} / yr
                          <div className="text-[10px] font-semibold text-indigo-600">
                            {completedCount} of {contractSchedules.length} Done
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-right font-extrabold text-slate-900">
                          ₹{(contract.contractValue || 0).toLocaleString('en-IN')}
                        </td>
                        <td className="px-4 py-3.5 text-center whitespace-nowrap">
                          {contract.status === 'active' && (
                            <span className="bg-emerald-100 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase">
                              Active
                            </span>
                          )}
                          {contract.status === 'renewal_due' && (
                            <span className="bg-amber-100 text-amber-800 border border-amber-200 px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase">
                              Renewal Due
                            </span>
                          )}
                          {contract.status === 'expired' && (
                            <span className="bg-rose-100 text-rose-800 border border-rose-200 px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase">
                              Expired
                            </span>
                          )}
                        </td>
                        {!isOperator && (
                          <td className="px-4 py-3.5 text-right whitespace-nowrap space-x-1">
                            <button
                              onClick={() => handleOpenEditModal(contract)}
                              className="p-1.5 text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 rounded transition cursor-pointer"
                              title="Edit AMC Contract"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteContract(contract.id)}
                              className="p-1.5 text-slate-600 hover:text-rose-600 hover:bg-rose-50 rounded transition cursor-pointer"
                              title="Delete Contract"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        )}
                      </tr>

                      {/* Accordion Visit Schedule Details */}
                      {isExpanded && (
                        <tr className="bg-slate-50/90 border-t border-b border-slate-200">
                          <td colSpan={8} className="px-6 py-4">
                            <div className="space-y-3">
                              <div className="flex items-center justify-between">
                                <div className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                                  <Calendar className="w-3.5 h-3.5 text-indigo-600" />
                                  <span>AMC Visit Schedule ({contractSchedules.length} Visits)</span>
                                </div>
                                {contract.scopeOfWork && (
                                  <div className="text-[11px] text-slate-500 italic max-w-xl truncate">
                                    Scope: {contract.scopeOfWork}
                                  </div>
                                )}
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                                {contractSchedules.map((schedule, idx) => {
                                  const isCompleted = schedule.status === 'completed' || !!schedule.linkedServiceRecordId;
                                  const isOverdue = !isCompleted && schedule.dueDate < todayStr;
                                  const linkedRecord = serviceRecords.find(r => r.id === schedule.linkedServiceRecordId);

                                  return (
                                    <div 
                                      key={schedule.id}
                                      className={`p-3 rounded-lg border text-xs flex flex-col justify-between gap-2 shadow-xxs ${
                                        isCompleted 
                                          ? 'bg-emerald-50/50 border-emerald-200 text-emerald-950' 
                                          : isOverdue 
                                          ? 'bg-rose-50/60 border-rose-200 text-rose-950'
                                          : 'bg-white border-slate-200 text-slate-800'
                                      }`}
                                    >
                                      <div className="flex items-center justify-between">
                                        <span className="font-extrabold text-[11px]">Visit #{idx + 1}</span>
                                        {isCompleted ? (
                                          <span className="bg-emerald-100 text-emerald-800 font-extrabold text-[9.5px] px-1.5 py-0.5 rounded flex items-center gap-1">
                                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                            Done
                                          </span>
                                        ) : isOverdue ? (
                                          <span className="bg-rose-100 text-rose-800 font-extrabold text-[9.5px] px-1.5 py-0.5 rounded flex items-center gap-1">
                                            <AlertTriangle className="w-3 h-3 text-rose-600" />
                                            Overdue
                                          </span>
                                        ) : (
                                          <span className="bg-slate-100 text-slate-600 font-extrabold text-[9.5px] px-1.5 py-0.5 rounded flex items-center gap-1">
                                            <Clock className="w-3 h-3 text-slate-400" />
                                            Pending
                                          </span>
                                        )}
                                      </div>

                                      <div>
                                        <div className="text-[10px] text-slate-500 font-semibold uppercase">Due Date</div>
                                        <div className="font-extrabold text-slate-900 text-xs">{schedule.dueDate}</div>
                                        {linkedRecord && (
                                          <div className="text-[10px] text-emerald-700 mt-1 font-semibold">
                                            Linked Service: {linkedRecord.date} ({linkedRecord.workDone?.slice(0, 20) || 'Log'})
                                          </div>
                                        )}
                                      </div>

                                      <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-slate-200/50">
                                        {isCompleted ? (
                                          <button
                                            onClick={() => handleReopenVisit(schedule.id)}
                                            className="text-[10px] font-semibold text-slate-500 hover:text-slate-800 underline cursor-pointer"
                                          >
                                            Re-open
                                          </button>
                                        ) : (
                                          <>
                                            <button
                                              onClick={() => handleMarkVisitCompleted(schedule)}
                                              className="px-2 py-1 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-[10px] font-bold rounded cursor-pointer transition shadow-xxs"
                                            >
                                              Mark Done
                                            </button>
                                            {onOpenServiceEntry && (
                                              <button
                                                onClick={() => onOpenServiceEntry(contract.gensetId, schedule.id)}
                                                className="px-2 py-1 bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-bold rounded cursor-pointer transition flex items-center gap-1"
                                              >
                                                <Wrench className="w-3 h-3" />
                                                <span>Log Service</span>
                                              </button>
                                            )}
                                          </>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* AMC Contract Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-4 border-b border-slate-200 bg-slate-50">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-indigo-600" />
                <h3 className="font-extrabold text-slate-800 text-sm">
                  {editingContract ? 'Edit AMC Contract' : 'Create New AMC Contract'}
                </h3>
              </div>
              <button
                onClick={() => setShowModal(false)}
                className="p-1 hover:bg-slate-200 rounded-lg text-slate-500 cursor-pointer transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveContract} className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Target Generator *</label>
                  <select
                    value={formGensetId}
                    onChange={e => setFormGensetId(e.target.value)}
                    required
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-semibold focus:outline-none focus:border-indigo-500"
                  >
                    <option value="">-- Select Generator --</option>
                    {visibleGensets.map(g => (
                      <option key={g.id} value={g.id}>{g.siteName} ({g.capacity})</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">AMC Contractor / Vendor *</label>
                  <select
                    value={formVendorId}
                    onChange={e => setFormVendorId(e.target.value)}
                    required
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-semibold focus:outline-none focus:border-indigo-500"
                  >
                    <option value="">-- Select Contractor --</option>
                    {vendors.map(v => (
                      <option key={v.id} value={v.id}>{v.name} ({v.type})</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Contract Start Date *</label>
                  <input
                    type="date"
                    value={formContractStart}
                    onChange={e => setFormContractStart(e.target.value)}
                    required
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-semibold focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Contract End Date *</label>
                  <input
                    type="date"
                    value={formContractEnd}
                    onChange={e => setFormContractEnd(e.target.value)}
                    required
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-semibold focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Visits / Year *</label>
                  <select
                    value={formVisitsPerYear}
                    onChange={e => setFormVisitsPerYear(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-semibold focus:outline-none focus:border-indigo-500"
                  >
                    <option value={1}>1 Visit / Year (Annual)</option>
                    <option value={2}>2 Visits / Year (Half-Yearly)</option>
                    <option value={4}>4 Visits / Year (Quarterly)</option>
                    <option value={6}>6 Visits / Year (Bi-Monthly)</option>
                    <option value={12}>12 Visits / Year (Monthly)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Contract Value (₹)</label>
                  <input
                    type="number"
                    placeholder="e.g. 24000"
                    value={formContractValue}
                    onChange={e => setFormContractValue(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-semibold focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Contract Status</label>
                  <select
                    value={formStatus}
                    onChange={e => setFormStatus(e.target.value as any)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-semibold focus:outline-none focus:border-indigo-500"
                  >
                    <option value="active">Active</option>
                    <option value="renewal_due">Renewal Due</option>
                    <option value="expired">Expired</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Scope of Work</label>
                <textarea
                  rows={2}
                  placeholder="Details on servicing intervals, included spares, oil checks, breakdown response time..."
                  value={formScopeOfWork}
                  onChange={e => setFormScopeOfWork(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg font-medium focus:outline-none focus:border-indigo-500"
                />
              </div>

              {/* Schedule Preview Box */}
              {previewSchedules.length > 0 && (
                <div className="bg-indigo-50/60 border border-indigo-100 rounded-xl p-3 space-y-2">
                  <div className="text-[11px] font-extrabold text-indigo-900 flex items-center justify-between">
                    <span>Generated Visit Schedule ({previewSchedules.length} Visits)</span>
                    <span className="text-[10px] text-indigo-600 font-semibold">Equal intervals</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[10.5px]">
                    {previewSchedules.map((s, idx) => (
                      <div key={s.id} className="bg-white p-1.5 rounded border border-indigo-200 text-center font-bold text-slate-700">
                        Visit #{idx + 1}: <div className="text-indigo-600">{s.dueDate}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 border border-slate-200 rounded-lg text-slate-600 font-bold hover:bg-slate-100 cursor-pointer transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg cursor-pointer transition shadow-xs"
                >
                  Save Contract
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Complete Visit Modal */}
      {completingSchedule && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-md p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
              <h3 className="font-extrabold text-slate-800 text-sm">Mark Visit as Completed</h3>
              <button onClick={() => setCompletingSchedule(null)} className="p-1 text-slate-400 hover:text-slate-600 rounded">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-xs text-slate-600 space-y-1">
              <div>Due Date: <strong className="text-slate-900">{completingSchedule.dueDate}</strong></div>
              <p className="text-[11px] text-slate-500">
                Marking this visit complete will update the status to Completed.
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                onClick={() => setCompletingSchedule(null)}
                className="px-3 py-1.5 border border-slate-200 rounded-lg text-slate-600 font-bold hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmCompleteVisit}
                className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg cursor-pointer shadow-xs"
              >
                Confirm Complete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
