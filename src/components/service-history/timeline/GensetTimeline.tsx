import React, { useState } from 'react';
import { Genset, ServiceRecord, Battery, Vendor } from '../../../types';
import { Plus, Search, Filter, Wrench, AlertTriangle, Battery as BatteryIcon, IndianRupee, Calendar, Clock, Printer, Edit2, Trash2, Eye, ChevronRight } from 'lucide-react';
import { getRecordDate, getWorkDone, calculateRecordTotalCost, formatServiceType, getOverdueGensets, getDueBatteriesList, getMaintenanceCostThisMonth, getVendorName } from '../utils/serviceHistoryHelpers';

interface GensetTimelineProps {
  records: ServiceRecord[];
  gensets: Genset[];
  batteries: Battery[];
  vendors: Vendor[];
  userRole?: 'admin' | 'operator';
  operatorGensetId?: string;
  onOpenAddModal: () => void;
  onEditRecord: (record: ServiceRecord) => void;
  onDeleteRecord: (recordId: string) => void;
  onSelectPrintRecord: (record: ServiceRecord) => void;
  onPrintLedger?: () => void;
}

export default function GensetTimeline({
  records = [],
  gensets = [],
  batteries = [],
  vendors = [],
  userRole,
  operatorGensetId,
  onOpenAddModal,
  onEditRecord,
  onDeleteRecord,
  onSelectPrintRecord,
  onPrintLedger,
}: GensetTimelineProps) {
  const isOperator = userRole === 'operator' && !!operatorGensetId;

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedGensetId, setSelectedGensetId] = useState<string>(operatorGensetId || 'all');
  const [selectedServiceType, setSelectedServiceType] = useState<string>('all');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');

  // Top KPI metrics
  const overdueList = getOverdueGensets(gensets, records);
  const batteryDueList = getDueBatteriesList(batteries);
  const costThisMonth = getMaintenanceCostThisMonth(records);

  // Filtering records
  const filteredRecords = records.filter(r => {
    // Role filter
    if (isOperator && r.gensetId !== operatorGensetId) return false;

    // Genset select filter
    if (selectedGensetId !== 'all' && r.gensetId !== selectedGensetId) return false;

    // Service type filter
    if (selectedServiceType !== 'all' && r.serviceType !== selectedServiceType) return false;

    // Date range filter
    const rDate = getRecordDate(r);
    if (startDate && rDate < startDate) return false;
    if (endDate && rDate > endDate) return false;

    // Search filter
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      const genset = gensets.find(g => g.id === r.gensetId);
      const matchGenset = genset?.siteName.toLowerCase().includes(term) || genset?.dgTag?.toLowerCase().includes(term);
      const matchWork = getWorkDone(r).toLowerCase().includes(term);
      const matchVendor = (r.technicianVendor || '').toLowerCase().includes(term);
      const matchType = formatServiceType(r.serviceType).toLowerCase().includes(term);

      return matchGenset || matchWork || matchVendor || matchType;
    }

    return true;
  }).sort((a, b) => getRecordDate(b).localeCompare(getRecordDate(a)));

  const getServiceTypeBadgeClass = (type: string) => {
    switch (type) {
      case 'breakdown': return 'bg-red-100 text-red-800 border-red-200';
      case 'regular_service': return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'oil_service': return 'bg-amber-100 text-amber-800 border-amber-200';
      case 'battery_change': return 'bg-purple-100 text-purple-800 border-purple-200';
      case 'major_overhaul': return 'bg-slate-900 text-white border-slate-900';
      default: return 'bg-slate-100 text-slate-800 border-slate-200';
    }
  };

  return (
    <div className="space-y-4 font-sans">
      {/* Top Metric Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-3.5 bg-white border border-slate-200 rounded-xl shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">Overdue Services</span>
            <div className="text-lg font-black text-slate-900 mt-0.5">
              {overdueList.length} <span className="text-xs font-normal text-slate-500">generators</span>
            </div>
          </div>
          <div className={`p-2.5 rounded-lg ${overdueList.length > 0 ? 'bg-red-100 text-red-600' : 'bg-emerald-100 text-emerald-600'}`}>
            <AlertTriangle className="w-5 h-5" />
          </div>
        </div>

        <div className="p-3.5 bg-white border border-slate-200 rounded-xl shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">Battery Due Replacement</span>
            <div className="text-lg font-black text-slate-900 mt-0.5">
              {batteryDueList.length} <span className="text-xs font-normal text-slate-500">units</span>
            </div>
          </div>
          <div className={`p-2.5 rounded-lg ${batteryDueList.length > 0 ? 'bg-purple-100 text-purple-600' : 'bg-emerald-100 text-emerald-600'}`}>
            <BatteryIcon className="w-5 h-5" />
          </div>
        </div>

        <div className="p-3.5 bg-white border border-slate-200 rounded-xl shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">Maintenance Cost This Month</span>
            <div className="text-lg font-black text-blue-600 mt-0.5">
              ₹{costThisMonth.toLocaleString('en-IN')}
            </div>
          </div>
          <div className="p-2.5 bg-blue-100 text-blue-600 rounded-lg">
            <IndianRupee className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search work done, vendor, spares..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="flex items-center space-x-2 w-full sm:w-auto shrink-0">
            {onPrintLedger && (
              <button
                onClick={onPrintLedger}
                className="flex-1 sm:flex-initial flex items-center justify-center space-x-1.5 bg-slate-800 hover:bg-slate-700 text-white font-bold px-3.5 py-2 rounded-lg text-xs shadow-xs transition-all cursor-pointer"
                title="Print Chronological Service History Sheet"
              >
                <Printer className="w-4 h-4" />
                <span>Print Ledger</span>
              </button>
            )}

            <button
              onClick={onOpenAddModal}
              className="flex-1 sm:flex-initial flex items-center justify-center space-x-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold px-4 py-2 rounded-lg text-xs shadow-xs transition-all cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Log Service Entry</span>
            </button>
          </div>
        </div>

        {/* Dropdown Filters */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-100 text-xs">
          <div>
            <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Generator</label>
            <select
              disabled={isOperator}
              value={selectedGensetId}
              onChange={e => setSelectedGensetId(e.target.value)}
              className="w-full p-1.5 bg-slate-50 border border-slate-200 rounded font-medium text-slate-800"
            >
              <option value="all">All Generators</option>
              {gensets.map(g => (
                <option key={g.id} value={g.id}>
                  {g.dgTag ? `${g.dgTag} - ` : ''}{g.siteName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Service Type</label>
            <select
              value={selectedServiceType}
              onChange={e => setSelectedServiceType(e.target.value)}
              className="w-full p-1.5 bg-slate-50 border border-slate-200 rounded font-medium text-slate-800"
            >
              <option value="all">All Event Types</option>
              <option value="regular_service">Regular Service</option>
              <option value="oil_service">Oil Service</option>
              <option value="breakdown">Breakdown</option>
              <option value="battery_change">Battery Change</option>
              <option value="major_overhaul">Major Overhaul</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-500 mb-0.5">From Date</label>
            <input
              type="date"
              value={startDate}
              onChange={e => setStartDate(e.target.value)}
              className="w-full p-1.5 bg-slate-50 border border-slate-200 rounded text-slate-800"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-500 mb-0.5">To Date</label>
            <input
              type="date"
              value={endDate}
              onChange={e => setEndDate(e.target.value)}
              className="w-full p-1.5 bg-slate-50 border border-slate-200 rounded text-slate-800"
            />
          </div>
        </div>
      </div>

      {/* Service Record Timeline List */}
      <div className="space-y-3">
        {filteredRecords.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-slate-400 font-medium text-xs">
            No service records match the selected filters. Click "Log Service Entry" to create one.
          </div>
        ) : (
          filteredRecords.map(r => {
            const genset = gensets.find(g => g.id === r.gensetId);
            const totalCost = calculateRecordTotalCost(r);
            const dateStr = getRecordDate(r);
            const workText = getWorkDone(r);
            const vendorName = r.technicianVendor || getVendorName(r.vendorId, vendors);

            return (
              <div
                key={r.id}
                className="bg-white rounded-xl border border-slate-200 shadow-xs p-4 hover:border-slate-300 transition-all space-y-3"
              >
                {/* Header Row */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                  <div className="flex items-center space-x-2.5">
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border ${getServiceTypeBadgeClass(r.serviceType)}`}>
                      {formatServiceType(r.serviceType)}
                    </span>
                    <span className="font-bold text-slate-900 text-xs">
                      {genset?.dgTag ? `${genset.dgTag} - ` : ''}{genset?.siteName || 'Generator'} ({genset?.capacity})
                    </span>
                  </div>

                  <div className="flex items-center space-x-3 text-xs">
                    <span className="font-mono text-slate-500 flex items-center space-x-1">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      <span>{dateStr}</span>
                    </span>
                    <span className="font-mono font-bold text-slate-800 flex items-center space-x-1">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span>{r.meterReading} Hrs</span>
                    </span>
                  </div>
                </div>

                {/* Body Content */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                  <div className="md:col-span-2 space-y-1.5">
                    <p className="text-slate-800 leading-relaxed line-clamp-3">
                      {workText}
                    </p>

                    {/* Spares Pill List */}
                    {(r.spares || []).length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {r.spares.map((s, i) => (
                          <span key={i} className="inline-flex items-center px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-medium border border-slate-200">
                            <Wrench className="w-2.5 h-2.5 text-slate-500 mr-1" />
                            <span>{s.partName} ({s.quantity}x)</span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Right Cost & Vendor Block */}
                  <div className="bg-slate-50 p-3 rounded-lg border border-slate-100 flex flex-col justify-between space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-[11px] text-slate-500 font-medium">Vendor:</span>
                      <span className="font-bold text-slate-900 truncate max-w-[140px]">{vendorName}</span>
                    </div>

                    <div className="flex justify-between items-center border-t border-slate-200 pt-1.5">
                      <span className="text-[11px] text-slate-500 font-medium">Total Cost:</span>
                      <span className="font-black text-sm text-blue-600">₹{totalCost.toLocaleString('en-IN')}</span>
                    </div>
                  </div>
                </div>

                {/* Footer Action Buttons */}
                <div className="flex items-center justify-between border-t border-slate-100 pt-2 text-xs">
                  <span className="text-[10px] text-slate-400">
                    Entered by {r.enteredBy || 'Admin'}
                  </span>

                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => onSelectPrintRecord(r)}
                      className="flex items-center space-x-1 px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-md transition-colors cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Print Job Card</span>
                    </button>

                    <button
                      onClick={() => onEditRecord(r)}
                      className="p-1 text-slate-500 hover:text-blue-600 rounded transition-colors"
                      title="Edit Record"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>

                    {!isOperator && (
                      <button
                        onClick={() => {
                          if (confirm('Are you sure you want to delete this service record?')) {
                            onDeleteRecord(r.id);
                          }
                        }}
                        className="p-1 text-slate-500 hover:text-red-600 rounded transition-colors"
                        title="Delete Record"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
