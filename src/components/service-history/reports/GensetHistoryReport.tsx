import React, { useState } from 'react';
import { ServiceRecord, Genset, Battery, CompanyConfig } from '../../../types';
import { Printer, ArrowLeft, Filter, Search } from 'lucide-react';
import { getRecordDate, getWorkDone, calculateRecordTotalCost, formatServiceType, getCostBreakup } from '../utils/serviceHistoryHelpers';
import { triggerPrint } from '../utils/printHelper';

interface GensetHistoryReportProps {
  records: ServiceRecord[];
  gensets: Genset[];
  batteries: Battery[];
  company?: CompanyConfig;
  selectedGensetId?: string;
  onBack?: () => void;
}

export default function GensetHistoryReport({
  records = [],
  gensets = [],
  batteries = [],
  company,
  selectedGensetId,
  onBack,
}: GensetHistoryReportProps) {
  const [targetGensetId, setTargetGensetId] = useState<string>(
    selectedGensetId || gensets[0]?.id || ''
  );
  const [filterType, setFilterType] = useState<string>('all');

  const selectedGenset = gensets.find(g => g.id === targetGensetId);

  const gensetRecords = records
    .filter(r => r.gensetId === targetGensetId)
    .filter(r => filterType === 'all' || r.serviceType === filterType)
    .sort((a, b) => getRecordDate(a).localeCompare(getRecordDate(b)));

  const gensetBatteries = batteries
    .filter(b => b.gensetId === targetGensetId)
    .sort((a, b) => new Date(b.installDate).getTime() - new Date(a.installDate).getTime());

  const totalSpend = gensetRecords.reduce((acc, r) => acc + calculateRecordTotalCost(r), 0);

  const handlePrint = () => {
    const title = selectedGenset ? `Genset History - ${selectedGenset.siteName}` : 'Genset History Report';
    triggerPrint('printable-service-history-card', title);
  };

  return (
    <div className="p-4 sm:p-6 space-y-4 max-w-5xl mx-auto font-sans">
      {/* Control Bar (hidden on native print) */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-slate-900 text-white p-4 rounded-xl shadow print:hidden">
        <div className="flex items-center space-x-3 w-full sm:w-auto">
          {onBack && (
            <button
              onClick={onBack}
              className="p-1.5 text-slate-300 hover:text-white rounded-lg hover:bg-slate-800"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}
          <select
            value={targetGensetId}
            onChange={e => setTargetGensetId(e.target.value)}
            className="p-2 bg-slate-800 text-white border border-slate-700 rounded-lg text-xs font-bold"
          >
            {gensets.map(g => (
              <option key={g.id} value={g.id}>
                {g.dgTag ? `${g.dgTag} - ` : ''}{g.siteName} ({g.capacity})
              </option>
            ))}
          </select>

          <select
            value={filterType}
            onChange={e => setFilterType(e.target.value)}
            className="p-2 bg-slate-800 text-white border border-slate-700 rounded-lg text-xs"
          >
            <option value="all">All Service Types</option>
            <option value="regular_service">Regular Service</option>
            <option value="oil_service">Oil Service</option>
            <option value="breakdown">Breakdown</option>
            <option value="battery_change">Battery Change</option>
          </select>
        </div>

        <button
          onClick={handlePrint}
          className="w-full sm:w-auto flex items-center justify-center space-x-2 bg-blue-600 hover:bg-blue-500 text-white font-bold px-4 py-2 rounded-lg text-xs shadow cursor-pointer"
        >
          <Printer className="w-4 h-4" />
          <span>Print Genset History Sheet</span>
        </button>
      </div>

      {/* Printable Sheet */}
      <div id="printable-service-history-card" className="bg-white text-slate-900 p-8 rounded-2xl border border-slate-200 shadow-lg print:shadow-none print:border-none print:p-0 print:m-0 font-sans space-y-6">
        {/* Company Header */}
        <div className="border-b-2 border-slate-900 pb-4 flex justify-between items-start">
          <div>
            <h1 className="text-xl font-black text-slate-900 uppercase">
              {company?.name || 'Power Solutions & Fleet Engineering Services'}
            </h1>
            <p className="text-xs text-slate-600 mt-1">{company?.address}</p>
          </div>
          <div className="text-right">
            <span className="inline-block px-3 py-1 bg-slate-900 text-white font-black text-xs uppercase tracking-wider rounded">
              Complete Genset Lifecycle History
            </span>
            <p className="text-xs font-mono font-bold text-slate-700 mt-2">Printed: {new Date().toISOString().split('T')[0]}</p>
          </div>
        </div>

        {/* Selected Genset Card */}
        {selectedGenset && (
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
            <div>
              <span className="text-slate-500 block">Site Name</span>
              <span className="font-bold text-slate-900">{selectedGenset.siteName}</span>
            </div>
            <div>
              <span className="text-slate-500 block">Tag & Capacity</span>
              <span className="font-bold text-slate-900">{selectedGenset.dgTag || 'DG-Set'} ({selectedGenset.capacity})</span>
            </div>
            <div>
              <span className="text-slate-500 block">Make & Model</span>
              <span className="font-bold text-slate-900">{selectedGenset.makeModel || selectedGenset.make || 'Kirloskar'}</span>
            </div>
            <div>
              <span className="text-slate-500 block">Running Meter</span>
              <span className="font-bold font-mono text-slate-900">{selectedGenset.currentRunningHours || 0} Hours</span>
            </div>
            <div>
              <span className="text-slate-500 block">Lifetime Service Cost</span>
              <span className="font-extrabold text-blue-900">₹{totalSpend.toLocaleString('en-IN')}</span>
            </div>
          </div>
        )}

        {/* Battery Log */}
        {gensetBatteries.length > 0 && (
          <div className="space-y-2">
            <h3 className="font-bold text-slate-800 text-xs uppercase tracking-wider">Starter Battery History</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {gensetBatteries.map(b => (
                <div key={b.id} className="p-2.5 bg-purple-50/60 border border-purple-200 rounded-lg flex justify-between items-center">
                  <div>
                    <span className="font-bold text-slate-900">{b.make} ({b.capacityAh} Ah)</span>
                    <span className="block text-[11px] text-slate-500">Installed: {b.installDate}</span>
                  </div>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${b.status === 'active' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'}`}>
                    {b.status === 'active' ? 'ACTIVE' : 'REPLACED'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Chronological Table */}
        <div className="space-y-2">
          <h3 className="font-bold text-slate-800 text-xs uppercase tracking-wider">Chronological Maintenance & Service Ledger</h3>
          <table className="w-full text-xs text-left border-collapse border border-slate-200">
            <thead>
              <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                <th className="p-2.5 border-r border-slate-200">Date</th>
                <th className="p-2.5 border-r border-slate-200">Type</th>
                <th className="p-2.5 border-r border-slate-200">Meter (Hrs)</th>
                <th className="p-2.5 border-r border-slate-200">Work Done & Spares</th>
                <th className="p-2.5 border-r border-slate-200">Vendor</th>
                <th className="p-2.5 text-right">Cost (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {gensetRecords.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-4 text-center text-slate-400">No service records on file for this generator.</td>
                </tr>
              ) : (
                gensetRecords.map((r, idx) => {
                  const cost = calculateRecordTotalCost(r);
                  return (
                    <tr key={r.id || idx}>
                      <td className="p-2.5 font-mono text-slate-800 border-r border-slate-200">{getRecordDate(r)}</td>
                      <td className="p-2.5 font-bold text-slate-900 border-r border-slate-200">{formatServiceType(r.serviceType)}</td>
                      <td className="p-2.5 font-mono font-bold text-slate-800 border-r border-slate-200">{r.meterReading}</td>
                      <td className="p-2.5 text-slate-700 border-r border-slate-200">
                        <div>{getWorkDone(r)}</div>
                        {r.spares && r.spares.length > 0 && (
                          <div className="mt-1 pt-1 border-t border-slate-150 text-[10px] text-slate-600 space-y-0.5">
                            {r.spares.map((s, sIdx) => (
                              <div key={s.id || sIdx} className="flex justify-between font-mono">
                                <span>• {s.partName} {s.quantity > 1 ? `(${s.quantity}x)` : ''}</span>
                                <span className="font-bold">₹{(s.totalAmount || (s.quantity * s.unitPrice) || 0).toLocaleString('en-IN')}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="p-2.5 text-slate-600 border-r border-slate-200">{r.technicianVendor || 'Direct'}</td>
                      <td className="p-2.5 text-right font-mono font-bold text-slate-900">₹{cost.toLocaleString('en-IN')}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
            {gensetRecords.length > 0 && (
              <tfoot>
                <tr className="bg-slate-100 font-black text-slate-900">
                  <td colSpan={5} className="p-2.5 text-right border-r border-slate-200 uppercase">Grand Total Service Expenditure:</td>
                  <td className="p-2.5 text-right font-mono text-sm">₹{totalSpend.toLocaleString('en-IN')}</td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>

        {/* Cost Breakup — Spares vs Labor */}
        {gensetRecords.length > 0 && (() => {
          const breakup = getCostBreakup(gensetRecords);
          return (
            <div className="pt-4 space-y-3 border-t border-slate-200">
              <h3 className="font-bold text-slate-900 text-xs uppercase tracking-wider">Cost Breakup — Spares vs Labor</h3>
              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-3">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <div>
                    <span className="text-slate-500 block text-[10px] uppercase font-bold">Spares Cost</span>
                    <span className="font-mono font-bold text-slate-900">₹{breakup.spares.toLocaleString('en-IN')} ({breakup.sparesPct}%)</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px] uppercase font-bold">Labor Cost</span>
                    <span className="font-mono font-bold text-slate-900">₹{breakup.labor.toLocaleString('en-IN')} ({breakup.laborPct}%)</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px] uppercase font-bold">Other Charges</span>
                    <span className="font-mono font-bold text-slate-900">₹{breakup.other.toLocaleString('en-IN')} ({breakup.otherPct}%)</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px] uppercase font-bold">Grand Total</span>
                    <span className="font-mono font-extrabold text-blue-900">₹{breakup.total.toLocaleString('en-IN')} (100%)</span>
                  </div>
                </div>
                
                {/* Horizontal Stacked Bar */}
                <div className="w-full bg-slate-200 h-3.5 rounded-full overflow-hidden flex">
                  <div style={{ width: `${breakup.sparesPct}%` }} className="bg-indigo-600 h-full" title={`Spares: ${breakup.sparesPct}%`} />
                  <div style={{ width: `${breakup.laborPct}%` }} className="bg-emerald-500 h-full" title={`Labor: ${breakup.laborPct}%`} />
                  <div style={{ width: `${breakup.otherPct}%` }} className="bg-amber-500 h-full" title={`Other: ${breakup.otherPct}%`} />
                </div>
              </div>
            </div>
          );
        })()}

        {/* Footer */}
        <div className="text-center text-[10px] text-slate-400 pt-6 border-t border-slate-100 italic">
          Confidential — for internal audit and equipment maintenance records only.
        </div>
      </div>
    </div>
  );
}
