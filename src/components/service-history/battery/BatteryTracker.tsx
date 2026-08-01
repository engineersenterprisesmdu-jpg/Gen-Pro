import React, { useState } from 'react';
import { Battery, Genset, ServiceRecord, CompanyConfig } from '../../../types';
import { Battery as BatteryIcon, Search, AlertCircle, CheckCircle2, History, SlidersHorizontal, ShieldAlert, ShieldCheck, Printer, Download } from 'lucide-react';
import { isBatteryDueForReplacement, calculateBatteryAgeMonths, getBatteryWarrantyStatus } from '../utils/serviceHistoryHelpers';
import { triggerPrint } from '../utils/printHelper';
import BatteryHistoryDrawer from './BatteryHistoryDrawer';

interface BatteryTrackerProps {
  batteries: Battery[];
  gensets: Genset[];
  serviceRecords: ServiceRecord[];
  company?: CompanyConfig;
}

export default function BatteryTracker({
  batteries = [],
  gensets = [],
  serviceRecords = [],
  company,
}: BatteryTrackerProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [thresholdMonths, setThresholdMonths] = useState<number>(24);
  const [statusFilter, setStatusFilter] = useState<'all' | 'due' | 'active'>('all');
  const [selectedGensetForDrawer, setSelectedGensetForDrawer] = useState<Genset | null>(null);

  const handlePrint = () => {
    triggerPrint('printable-service-history-card', 'Battery Replacement & Warranty Audit');
  };

  const handleExportCSV = () => {
    let csv = `Fleet Battery Status & Replacement Audit\n`;
    csv += `Generator Site,DG Tag,Battery Make,Capacity,Install Date,Age (Months),Status,Warranty Phase\n`;

    filtered.forEach(r => {
      csv += `"${r.genset.siteName}","${r.genset.dgTag || ''}","${r.make}","${r.capacityAh} Ah","${r.installDate}",${r.ageMonths},"${r.isDue ? 'DUE REPLACEMENT' : 'ACTIVE'}","${r.wStatus.phase.toUpperCase()}"\n`;
    });

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Battery_Audit_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
  };

  // Group active batteries per genset
  const activeBatteries = batteries.filter(b => b.status === 'active');

  const fleetRows = gensets.map(g => {
    const activeBat = activeBatteries.find(b => b.gensetId === g.id);
    const installDate = activeBat?.installDate || g.commissioningDate || '2024-01-01';
    
    // Default fallback battery if none recorded yet
    const dummyBat: Battery = activeBat || {
      id: `temp-${g.id}`,
      gensetId: g.id,
      make: g.batterySpec || 'Exide Heavy Duty',
      capacityAh: 180,
      voltage: 12,
      installDate,
      status: 'active',
      warrantyType: 'none',
    };

    const wStatus = getBatteryWarrantyStatus(dummyBat);
    const dueCheck = isBatteryDueForReplacement(dummyBat, thresholdMonths);

    return {
      genset: g,
      battery: activeBat,
      make: dummyBat.make,
      capacityAh: dummyBat.capacityAh,
      voltage: dummyBat.voltage,
      installDate,
      ageMonths: wStatus.monthsElapsed,
      isDue: dueCheck.isDue,
      dueReason: dueCheck.reason,
      wStatus,
      hasUnrecordedWarranty: !activeBat || !activeBat.warrantyType || activeBat.warrantyType === 'none',
    };
  });

  const dueCount = fleetRows.filter(r => r.isDue).length;

  const filtered = fleetRows.filter(r => {
    const matchesSearch = 
      r.genset.siteName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (r.genset.dgTag && r.genset.dgTag.toLowerCase().includes(searchTerm.toLowerCase())) ||
      r.make.toLowerCase().includes(searchTerm.toLowerCase());

    if (statusFilter === 'due') return matchesSearch && r.isDue;
    if (statusFilter === 'active') return matchesSearch && !r.isDue;
    return matchesSearch;
  });

  return (
    <div className="space-y-4">
      {/* Alert Header Banner if any battery is due */}
      {dueCount > 0 && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl flex items-center justify-between text-amber-900">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-amber-500 text-white rounded-lg">
              <AlertCircle className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-bold text-xs sm:text-sm">
                {dueCount} Starter Battery Replacement{dueCount > 1 ? 's' : ''} Due / Over Threshold
              </h4>
              <p className="text-[11px] text-amber-700">
                Batteries exceeding {thresholdMonths} months in service or past warranty.
              </p>
            </div>
          </div>
          <button
            onClick={() => setStatusFilter('due')}
            className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-lg text-xs shadow-xs transition-colors cursor-pointer shrink-0"
          >
            Filter Due Batteries
          </button>
        </div>
      )}

      {/* Control Bar (hidden on print) */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-xs print:hidden">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search site, DG tag, battery make..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto justify-end">
          <div className="flex items-center space-x-2 text-xs font-medium text-slate-600">
            <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400" />
            <span>Replacement Threshold:</span>
            <select
              value={thresholdMonths}
              onChange={e => setThresholdMonths(Number(e.target.value))}
              className="p-1.5 bg-slate-50 border border-slate-200 rounded text-xs font-bold text-slate-800"
            >
              <option value={18}>18 Months</option>
              <option value={24}>24 Months (Default)</option>
              <option value={30}>30 Months</option>
              <option value={36}>36 Months</option>
            </select>
          </div>

          <div className="flex items-center space-x-1 bg-slate-100 p-1 rounded-lg text-xs font-bold">
            <button
              onClick={() => setStatusFilter('all')}
              className={`px-3 py-1 rounded-md transition-all ${statusFilter === 'all' ? 'bg-white shadow-xs text-slate-900' : 'text-slate-500'}`}
            >
              All ({fleetRows.length})
            </button>
            <button
              onClick={() => setStatusFilter('due')}
              className={`px-3 py-1 rounded-md transition-all ${statusFilter === 'due' ? 'bg-amber-500 text-white shadow-xs' : 'text-slate-500'}`}
            >
              Due ({dueCount})
            </button>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={handleExportCSV}
              className="flex items-center space-x-1.5 bg-slate-800 hover:bg-slate-700 text-white font-bold px-3 py-2 rounded-lg text-xs cursor-pointer shadow-xs"
            >
              <Download className="w-4 h-4" />
              <span>Export CSV</span>
            </button>
            <button
              onClick={handlePrint}
              className="flex items-center space-x-2 bg-purple-600 hover:bg-purple-500 text-white font-bold px-4 py-2 rounded-lg text-xs cursor-pointer shadow-xs"
            >
              <Printer className="w-4 h-4" />
              <span>Print Battery Audit</span>
            </button>
          </div>
        </div>
      </div>

      {/* Printable Fleet Battery Container */}
      <div id="printable-service-history-card" className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden p-6 print:p-0 print:border-none print:shadow-none font-sans space-y-4">
        {/* Company Header */}
        <div className="border-b-2 border-slate-900 pb-4 flex justify-between items-start">
          <div>
            <h1 className="text-xl font-black text-slate-900 uppercase">
              {company?.name || 'Power Solutions & Fleet Engineering Services'}
            </h1>
            <p className="text-xs text-slate-600 mt-1">{company?.address}</p>
          </div>
          <div className="text-right">
            <span className="inline-block px-3 py-1 bg-purple-900 text-white font-black text-xs uppercase tracking-wider rounded">
              Starter Battery Audit & Life Tracker
            </span>
            <p className="text-xs text-slate-500 mt-1">Audit Date: {new Date().toISOString().split('T')[0]}</p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 text-slate-600 border-b border-slate-200 uppercase font-semibold">
                <th className="py-3 px-4">Generator & Site</th>
                <th className="py-3 px-4">Active Battery Spec</th>
                <th className="py-3 px-4">Install Date</th>
                <th className="py-3 px-4">Age (Months)</th>
                <th className="py-3 px-4">Warranty</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">History</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filtered.map(r => (
                <tr key={r.genset.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-3 px-4 font-bold text-slate-900">
                    <div className="flex flex-col">
                      <span>{r.genset.dgTag ? `${r.genset.dgTag} - ` : ''}{r.genset.siteName}</span>
                      <span className="text-[10px] text-slate-400 font-normal">{r.genset.capacity}</span>
                    </div>
                  </td>

                  <td className="py-3 px-4 font-medium text-slate-800">
                    <div className="flex items-center space-x-1.5">
                      <BatteryIcon className="w-4 h-4 text-purple-600 shrink-0" />
                      <span>{r.make} ({r.capacityAh} Ah, {r.voltage}V)</span>
                    </div>
                  </td>

                  <td className="py-3 px-4 font-mono text-slate-600">{r.installDate}</td>

                  <td className="py-3 px-4 font-mono font-bold text-slate-900">
                    {r.ageMonths} m
                  </td>

                  <td className="py-3 px-4 text-slate-600">
                    <div className="flex flex-col space-y-0.5">
                      {r.wStatus.phase === 'full' && (
                        <span className="inline-flex items-center space-x-1 font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 text-[10px] w-fit">
                          <ShieldCheck className="w-3 h-3 text-emerald-600" />
                          <span>Full Warranty ({r.wStatus.monthsRemainingInPhase}m left)</span>
                        </span>
                      )}
                      {r.wStatus.phase === 'prorata' && (
                        <span className="inline-flex items-center space-x-1 font-bold text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 text-[10px] w-fit">
                          <ShieldAlert className="w-3 h-3 text-amber-600" />
                          <span>Prorata (~{r.wStatus.prorataClaimPct}% claim est.)</span>
                        </span>
                      )}
                      {r.wStatus.phase === 'expired' && (
                        <span className="inline-flex items-center space-x-1 font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded text-[10px] w-fit">
                          <span>Warranty Expired</span>
                        </span>
                      )}
                      {r.wStatus.phase === 'no_warranty' && (
                        <span className="inline-flex items-center space-x-1 text-slate-400 text-[10px]">
                          <span>No Warranty recorded</span>
                        </span>
                      )}
                      {r.hasUnrecordedWarranty && (
                        <span className="text-[9px] text-purple-600 italic">
                          (Warranty terms unrecorded — edit service entry to set)
                        </span>
                      )}
                    </div>
                  </td>

                  <td className="py-3 px-4">
                    {r.isDue ? (
                      <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800" title={r.dueReason}>
                        <AlertCircle className="w-3 h-3 shrink-0" />
                        <span>Due Replacement</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                        <CheckCircle2 className="w-3 h-3 shrink-0" />
                        <span>Active / Healthy</span>
                      </span>
                    )}
                  </td>

                  <td className="py-3 px-4 text-right">
                    <button
                      onClick={() => setSelectedGensetForDrawer(r.genset)}
                      className="inline-flex items-center space-x-1 px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-lg transition-colors cursor-pointer"
                    >
                      <History className="w-3.5 h-3.5" />
                      <span>Life History</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Battery Life History Drawer */}
      {selectedGensetForDrawer && (
        <BatteryHistoryDrawer
          genset={selectedGensetForDrawer}
          batteries={batteries}
          serviceRecords={serviceRecords}
          onClose={() => setSelectedGensetForDrawer(null)}
        />
      )}
    </div>
  );
}
