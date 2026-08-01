import React, { useState } from 'react';
import { Genset, ServiceRecord, Battery, Vendor, CompanyConfig } from '../../../types';
import { Printer, ArrowLeft, Download, Building2, Layers, UserCheck, Calendar, Eye, EyeOff } from 'lucide-react';
import { getRecordDate, getWorkDone, calculateRecordTotalCost, formatServiceType, getCostBreakup } from '../utils/serviceHistoryHelpers';
import { triggerPrint } from '../utils/printHelper';

interface ConsolidatedReportProps {
  gensets: Genset[];
  serviceRecords: ServiceRecord[];
  batteries: Battery[];
  company?: CompanyConfig;
  vendors?: Vendor[];
  onBack?: () => void;
}

type GroupDimension = 'site' | 'division' | 'client' | 'assetGroup';

export default function ConsolidatedReport({
  gensets = [],
  serviceRecords = [],
  batteries = [],
  company,
  vendors = [],
  onBack,
}: ConsolidatedReportProps) {
  const [groupDimension, setGroupDimension] = useState<GroupDimension>('site');
  const [selectedGroupValue, setSelectedGroupValue] = useState<string>('ALL');

  // Default date range: last 12 months
  const twelveMonthsAgo = new Date();
  twelveMonthsAgo.setFullYear(twelveMonthsAgo.getFullYear() - 1);

  const [fromDate, setFromDate] = useState<string>(twelveMonthsAgo.toISOString().split('T')[0]);
  const [toDate, setToDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [showDetailedBreakdown, setShowDetailedBreakdown] = useState<boolean>(false);

  // Extract option lists for each dimension
  const siteOptions = Array.from(new Set(gensets.map(g => g.siteName).filter(Boolean)));
  const divisionOptions = Array.from(new Set(gensets.map(g => g.divisionName || g.divisionId).filter(Boolean))) as string[];
  const clientOptions = Array.from(new Set(gensets.map(g => g.clientName || g.clientId).filter(Boolean))) as string[];
  const assetGroupOptions = Array.from(new Set(gensets.map(g => g.assetGroupName || g.assetGroupId || g.groupId).filter(Boolean))) as string[];

  const currentOptions = groupDimension === 'site'
    ? siteOptions
    : groupDimension === 'division'
    ? divisionOptions
    : groupDimension === 'client'
    ? clientOptions
    : assetGroupOptions;

  // Filter gensets according to selected dimension value
  const matchedGensets = gensets.filter(g => {
    if (selectedGroupValue === 'ALL') return true;
    if (groupDimension === 'site') return g.siteName === selectedGroupValue;
    if (groupDimension === 'division') return (g.divisionName === selectedGroupValue || g.divisionId === selectedGroupValue);
    if (groupDimension === 'client') return (g.clientName === selectedGroupValue || g.clientId === selectedGroupValue);
    if (groupDimension === 'assetGroup') return (g.assetGroupName === selectedGroupValue || g.assetGroupId === selectedGroupValue || g.groupId === selectedGroupValue);
    return true;
  });

  const matchedGensetIds = new Set(matchedGensets.map(g => g.id));

  // Filter service records by genset and date range
  const matchedRecords = serviceRecords.filter(r => {
    if (!matchedGensetIds.has(r.gensetId)) return false;
    const rDate = getRecordDate(r);
    if (fromDate && rDate < fromDate) return false;
    if (toDate && rDate > toDate) return false;
    return true;
  });

  const totalGroupSpend = matchedRecords.reduce((acc, r) => acc + calculateRecordTotalCost(r), 0);

  const handlePrint = () => {
    const label = selectedGroupValue === 'ALL' ? `Consolidated Audit (${groupDimension.toUpperCase()})` : selectedGroupValue;
    triggerPrint('printable-service-history-card', `Consolidated Service Audit - ${label}`);
  };

  const handleExportCSV = () => {
    let csv = `Consolidated Service Audit Report (${groupDimension.toUpperCase()}: ${selectedGroupValue})\n`;
    csv += `Date Range: ${fromDate} to ${toDate}\n\n`;
    csv += `Site Name,DG Tag,Capacity,Service Count,Spares Cost,Labor Cost,Other Cost,Total Cost\n`;

    matchedGensets.forEach(g => {
      const gRecords = matchedRecords.filter(r => r.gensetId === g.id);
      const breakup = getCostBreakup(gRecords);
      csv += `"${g.siteName}","${g.dgTag || ''}","${g.capacity || ''}",${gRecords.length},${breakup.spares},${breakup.labor},${breakup.other},${breakup.total}\n`;
    });

    const grandBreakup = getCostBreakup(matchedRecords);
    csv += `\nGrand Total,,${matchedGensets.length} Units,${matchedRecords.length} Events,${grandBreakup.spares},${grandBreakup.labor},${grandBreakup.other},${grandBreakup.total}\n`;

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Consolidated_Service_${groupDimension}_${selectedGroupValue.replace(/\s+/g, '_')}.csv`;
    a.click();
  };

  return (
    <div className="space-y-6">
      {/* Control Bar (hidden on print) */}
      <div className="flex flex-col gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-xs print:hidden">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center space-x-3 w-full sm:w-auto">
            {onBack && (
              <button onClick={onBack} className="p-2 hover:bg-slate-100 rounded-lg text-slate-600 transition-colors">
                <ArrowLeft className="w-5 h-5" />
              </button>
            )}
            <div>
              <h3 className="font-bold text-slate-900 text-sm">Consolidated Maintenance Cost Report</h3>
              <p className="text-xs text-slate-500">Grouped cost audit across sites, divisions, clients, or custom asset groups</p>
            </div>
          </div>

          <div className="flex items-center space-x-2 w-full sm:w-auto justify-end">
            <button
              onClick={() => setShowDetailedBreakdown(!showDetailedBreakdown)}
              className={`flex items-center space-x-1.5 font-bold px-3 py-2 rounded-lg text-xs cursor-pointer border transition-colors ${
                showDetailedBreakdown
                  ? 'bg-blue-50 border-blue-300 text-blue-700'
                  : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {showDetailedBreakdown ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              <span>{showDetailedBreakdown ? 'Hide Detailed Events' : 'Show Detailed Breakdown'}</span>
            </button>

            <button
              onClick={handleExportCSV}
              className="flex items-center space-x-1.5 bg-slate-800 hover:bg-slate-700 text-white font-bold px-3 py-2 rounded-lg text-xs cursor-pointer shadow-xs"
            >
              <Download className="w-4 h-4" />
              <span>Export CSV</span>
            </button>

            <button
              onClick={handlePrint}
              className="flex items-center space-x-2 bg-blue-600 hover:bg-blue-500 text-white font-bold px-4 py-2 rounded-lg text-xs shadow-xs cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Print Audit</span>
            </button>
          </div>
        </div>

        {/* Filters Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-3 border-t border-slate-100 text-xs">
          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Grouping Dimension</label>
            <select
              value={groupDimension}
              onChange={(e) => {
                setGroupDimension(e.target.value as GroupDimension);
                setSelectedGroupValue('ALL');
              }}
              className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg font-bold text-slate-800 focus:ring-2 focus:ring-blue-500 cursor-pointer"
            >
              <option value="site">By Site Location</option>
              <option value="division">By Operating Division</option>
              <option value="client">By Client</option>
              <option value="assetGroup">By Custom Asset Group</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Group Value</label>
            <select
              value={selectedGroupValue}
              onChange={(e) => setSelectedGroupValue(e.target.value)}
              className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg font-bold text-slate-800 focus:ring-2 focus:ring-blue-500 cursor-pointer"
            >
              <option value="ALL">All {groupDimension.toUpperCase()}s ({currentOptions.length})</option>
              {currentOptions.map(opt => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">From Date</label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-800"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">To Date</label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-800"
            />
          </div>
        </div>
      </div>

      {/* Printable Document Container */}
      <div id="printable-service-history-card" className="bg-white text-slate-900 p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-sm print:shadow-none print:border-none print:p-0 print:m-0 font-sans space-y-6">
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
              Consolidated Maintenance Cost Audit
            </span>
            <p className="text-xs font-bold text-blue-900 mt-1 capitalize">
              {groupDimension}: <strong className="text-slate-900">{selectedGroupValue}</strong>
            </p>
            <p className="text-xs text-slate-500">Period: {fromDate} to {toDate}</p>
          </div>
        </div>

        {/* Group Summary KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
          <div>
            <span className="text-slate-500 block text-[10px] uppercase font-bold">Generators Covered</span>
            <span className="text-base font-extrabold text-slate-900">{matchedGensets.length} Units</span>
          </div>
          <div>
            <span className="text-slate-500 block text-[10px] uppercase font-bold">Service Events</span>
            <span className="text-base font-extrabold text-slate-900">{matchedRecords.length} Records</span>
          </div>
          <div>
            <span className="text-slate-500 block text-[10px] uppercase font-bold">Average Spend / DG</span>
            <span className="text-base font-extrabold text-slate-900">
              ₹{matchedGensets.length > 0 ? Math.round(totalGroupSpend / matchedGensets.length).toLocaleString('en-IN') : 0}
            </span>
          </div>
          <div>
            <span className="text-slate-500 block text-[10px] uppercase font-bold">Total Group Expenditure</span>
            <span className="text-base font-extrabold text-blue-900">₹{totalGroupSpend.toLocaleString('en-IN')}</span>
          </div>
        </div>

        {/* DEFAULT SUMMARY TABLE (One row per genset in group) */}
        {!showDetailedBreakdown && (
          <div className="space-y-3">
            <h3 className="font-bold text-slate-900 text-xs uppercase tracking-wider">Generator Cost Consolidation Summary</h3>
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 uppercase text-[10px] font-bold border-b border-slate-200">
                    <th className="py-2.5 px-3">Site Location</th>
                    <th className="py-2.5 px-3">DG Tag / Capacity</th>
                    <th className="py-2.5 px-3 text-center">Service Events</th>
                    <th className="py-2.5 px-3 text-right">Spares (₹)</th>
                    <th className="py-2.5 px-3 text-right">Labor (₹)</th>
                    <th className="py-2.5 px-3 text-right">Other (₹)</th>
                    <th className="py-2.5 px-3 text-right font-black">Total Cost (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {matchedGensets.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-4 text-center text-slate-400">No generators matched the selected filter criteria.</td>
                    </tr>
                  ) : (
                    matchedGensets.map(g => {
                      const gRecords = matchedRecords.filter(r => r.gensetId === g.id);
                      const breakup = getCostBreakup(gRecords);
                      return (
                        <tr key={g.id} className="hover:bg-slate-50/50">
                          <td className="py-2.5 px-3 font-semibold text-slate-900">{g.siteName}</td>
                          <td className="py-2.5 px-3 font-medium text-slate-800">{g.dgTag ? `${g.dgTag} - ` : ''}{g.capacity}</td>
                          <td className="py-2.5 px-3 text-center font-mono font-bold text-slate-700">{gRecords.length}</td>
                          <td className="py-2.5 px-3 text-right font-mono text-slate-700">₹{breakup.spares.toLocaleString('en-IN')}</td>
                          <td className="py-2.5 px-3 text-right font-mono text-slate-700">₹{breakup.labor.toLocaleString('en-IN')}</td>
                          <td className="py-2.5 px-3 text-right font-mono text-slate-700">₹{breakup.other.toLocaleString('en-IN')}</td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">₹{breakup.total.toLocaleString('en-IN')}</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
                {matchedGensets.length > 0 && (() => {
                  const grandBreakup = getCostBreakup(matchedRecords);
                  return (
                    <tfoot>
                      <tr className="bg-slate-900 text-white font-black text-xs">
                        <td colSpan={2} className="py-3 px-3 uppercase">Grand Total Consolidation:</td>
                        <td className="py-3 px-3 text-center font-mono">{matchedRecords.length}</td>
                        <td className="py-3 px-3 text-right font-mono">₹{grandBreakup.spares.toLocaleString('en-IN')}</td>
                        <td className="py-3 px-3 text-right font-mono">₹{grandBreakup.labor.toLocaleString('en-IN')}</td>
                        <td className="py-3 px-3 text-right font-mono">₹{grandBreakup.other.toLocaleString('en-IN')}</td>
                        <td className="py-3 px-3 text-right font-mono text-sm text-blue-300">₹{grandBreakup.total.toLocaleString('en-IN')}</td>
                      </tr>
                    </tfoot>
                  );
                })()}
              </table>
            </div>
          </div>
        )}

        {/* DETAILED BREAKDOWN MODE (Per-genset spec strip + full service table + spares line items) */}
        {showDetailedBreakdown && matchedGensets.map(g => {
          const gRecords = matchedRecords.filter(r => r.gensetId === g.id);
          const gTotal = gRecords.reduce((acc, r) => acc + calculateRecordTotalCost(r), 0);
          const activeBat = batteries.find(b => b.gensetId === g.id && b.status === 'active');

          return (
            <div key={g.id} className="space-y-3 pt-4 border-t border-slate-200">
              {/* Genset Spec Strip */}
              <div className="bg-slate-100 p-3 rounded-lg flex flex-wrap justify-between items-center text-xs font-bold text-slate-900">
                <span>{g.dgTag ? `${g.dgTag} - ` : ''}{g.siteName} ({g.capacity})</span>
                <span>Make: {g.makeModel || g.make || 'Kirloskar'}</span>
                <span>Running Meter: {g.currentRunningHours || 0} Hrs</span>
                <span>Active Battery: {activeBat ? `${activeBat.make} (${activeBat.capacityAh}Ah)` : 'Exide 180Ah'}</span>
              </div>

              {/* Service Table */}
              <table className="w-full text-xs text-left border-collapse border border-slate-200">
                <thead>
                  <tr className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200">
                    <th className="p-2 border-r border-slate-200">Date</th>
                    <th className="p-2 border-r border-slate-200">Service Type</th>
                    <th className="p-2 border-r border-slate-200">Meter</th>
                    <th className="p-2 border-r border-slate-200">Work Description & Spares</th>
                    <th className="p-2 border-r border-slate-200">Vendor</th>
                    <th className="p-2 text-right">Cost (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {gRecords.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-2.5 text-center text-slate-400">No maintenance records logged for this DG set in selected period.</td>
                    </tr>
                  ) : (
                    gRecords.map((r, idx) => (
                      <tr key={r.id || idx}>
                        <td className="p-2 font-mono border-r border-slate-200">{getRecordDate(r)}</td>
                        <td className="p-2 font-bold border-r border-slate-200">{formatServiceType(r.serviceType)}</td>
                        <td className="p-2 font-mono border-r border-slate-200">{r.meterReading}</td>
                        <td className="p-2 border-r border-slate-200">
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
                        <td className="p-2 border-r border-slate-200">{r.technicianVendor || 'Direct'}</td>
                        <td className="p-2 text-right font-mono font-bold">₹{calculateRecordTotalCost(r).toLocaleString('en-IN')}</td>
                      </tr>
                    ))
                  )}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-50 font-bold text-slate-900 border-t border-slate-200">
                    <td colSpan={5} className="p-2 text-right uppercase text-[11px]">Subtotal for {g.dgTag || g.siteName}:</td>
                    <td className="p-2 text-right font-mono text-xs">₹{gTotal.toLocaleString('en-IN')}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          );
        })}

        {/* Shared Cost Breakup — Spares vs Labor */}
        {(() => {
          const breakup = getCostBreakup(matchedRecords);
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

        {/* Sign-off */}
        <div className="grid grid-cols-3 gap-6 pt-12 text-center text-xs text-slate-700">
          <div>
            <div className="border-t border-slate-300 pt-2 font-bold">Prepared By</div>
            <p className="text-[10px] text-slate-400">Service Engineer</p>
          </div>
          <div>
            <div className="border-t border-slate-300 pt-2 font-bold">Verified By</div>
            <p className="text-[10px] text-slate-400">Fleet Operations Lead</p>
          </div>
          <div>
            <div className="border-t border-slate-300 pt-2 font-bold">Approved By</div>
            <p className="text-[10px] text-slate-400">Client Representative</p>
          </div>
        </div>

        <div className="text-center text-[10px] text-slate-400 pt-6 border-t border-slate-100 italic">
          Confidential — for internal audit and equipment maintenance records only.
        </div>
      </div>
    </div>
  );
}
