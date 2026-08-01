import React from 'react';
import { Genset, ServiceRecord, Vendor, SparePart, CompanyConfig } from '../../../types';
import { Download, IndianRupee, Wrench, AlertTriangle, Building2, BarChart2, Printer } from 'lucide-react';
import { calculateRecordTotalCost, getSparesConsumptionSummary, getVendorPerformanceSummary, getCostBreakup } from '../utils/serviceHistoryHelpers';
import { triggerPrint } from '../utils/printHelper';

interface FleetConsolidationProps {
  gensets: Genset[];
  serviceRecords: ServiceRecord[];
  vendors: Vendor[];
  spareParts: SparePart[];
  company?: CompanyConfig;
}

export default function FleetConsolidation({
  gensets = [],
  serviceRecords = [],
  vendors = [],
  spareParts = [],
  company,
}: FleetConsolidationProps) {
  const totalFleetSpend = serviceRecords.reduce((acc, r) => acc + calculateRecordTotalCost(r), 0);
  const totalBreakdowns = serviceRecords.filter(r => r.serviceType === 'breakdown').length;
  const avgCostPerGenset = gensets.length > 0 ? totalFleetSpend / gensets.length : 0;

  const sparesSummary = getSparesConsumptionSummary(serviceRecords);
  const vendorSummary = getVendorPerformanceSummary(serviceRecords, vendors);

  const handlePrint = () => {
    triggerPrint('printable-service-history-card', 'Fleet Maintenance & Cost Analytics');
  };

  const handleExportCSV = () => {
    let csv = `Fleet Service History & Maintenance Analytics Summary\n`;
    csv += `Total Gensets,${gensets.length}\n`;
    csv += `Total Fleet Maintenance Spend,${totalFleetSpend}\n`;
    csv += `Total Service Events,${serviceRecords.length}\n`;
    csv += `Total Breakdown Events,${totalBreakdowns}\n\n`;

    csv += `Spares Consumption Summary\nPart Name,Total Qty Consumed,Total Spend\n`;
    sparesSummary.forEach(s => {
      csv += `"${s.partName}",${s.totalQty},${s.totalSpend}\n`;
    });

    csv += `\nVendor Performance Summary\nVendor Name,Job Count,Total Cost,Avg Cost/Job\n`;
    vendorSummary.forEach(v => {
      csv += `"${v.vendorName}",${v.jobCount},${v.totalCost},${v.avgCost.toFixed(2)}\n`;
    });

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Fleet_Maintenance_Analytics_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
  };

  return (
    <div className="space-y-6">
      {/* Top Action Bar (hidden on print) */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-xs print:hidden">
        <div>
          <h3 className="font-bold text-slate-900 text-sm">Fleet Maintenance Analytics & Cost Consolidation</h3>
          <p className="text-xs text-slate-500">Fleet-wide KPI metrics, vendor distribution, and spares consumption</p>
        </div>
        <div className="flex items-center space-x-2 w-full sm:w-auto justify-end">
          <button
            onClick={handleExportCSV}
            className="flex items-center space-x-2 bg-slate-800 hover:bg-slate-700 text-white font-bold px-3 py-2 rounded-lg text-xs shadow-xs cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>
          <button
            onClick={handlePrint}
            className="flex items-center space-x-2 bg-blue-600 hover:bg-blue-500 text-white font-bold px-4 py-2 rounded-lg text-xs shadow-xs cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Print Fleet Report</span>
          </button>
        </div>
      </div>

      {/* Printable Report Container */}
      <div id="printable-service-history-card" className="bg-white text-slate-900 p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-sm print:shadow-none print:border-none print:p-0 print:m-0 font-sans space-y-6">
        {/* Printable Header */}
        <div className="border-b-2 border-slate-900 pb-4 flex justify-between items-start">
          <div>
            <h1 className="text-xl font-black text-slate-900 uppercase">
              {company?.name || 'Power Solutions & Fleet Engineering Services'}
            </h1>
            <p className="text-xs text-slate-600 mt-1">{company?.address}</p>
          </div>
          <div className="text-right">
            <span className="inline-block px-3 py-1 bg-slate-900 text-white font-black text-xs uppercase tracking-wider rounded">
              Fleet Maintenance Analytics
            </span>
            <p className="text-xs text-slate-500 mt-1">Audit Date: {new Date().toISOString().split('T')[0]}</p>
          </div>
        </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-xs text-slate-500 font-medium">Total Fleet Spend</span>
          <div className="text-xl font-black text-blue-600 mt-1">₹{totalFleetSpend.toLocaleString('en-IN')}</div>
          <span className="text-[11px] text-slate-400">across {gensets.length} generators</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-xs text-slate-500 font-medium">Avg Spend per Genset</span>
          <div className="text-xl font-black text-slate-900 mt-1">₹{Math.round(avgCostPerGenset).toLocaleString('en-IN')}</div>
          <span className="text-[11px] text-slate-400">lifetime average</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-xs text-slate-500 font-medium">Total Service Jobs</span>
          <div className="text-xl font-black text-indigo-600 mt-1">{serviceRecords.length}</div>
          <span className="text-[11px] text-slate-400">logged service events</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-xs text-slate-500 font-medium">Breakdown Incidents</span>
          <div className="text-xl font-black text-red-600 mt-1">{totalBreakdowns}</div>
          <span className="text-[11px] text-slate-400">fault / emergency repairs</span>
        </div>
      </div>

      {/* Cost Breakup — Spares vs Labor */}
      {(() => {
        const breakup = getCostBreakup(serviceRecords);
        return (
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-3">
            <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider flex items-center space-x-2">
              <BarChart2 className="w-4 h-4 text-blue-600" />
              <span>Fleet Cost Breakup — Spares vs Labor</span>
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <span className="text-slate-500 text-[10px] uppercase font-bold block">Spares Cost</span>
                <span className="font-mono font-bold text-slate-900">₹{breakup.spares.toLocaleString('en-IN')} ({breakup.sparesPct}%)</span>
              </div>
              <div>
                <span className="text-slate-500 text-[10px] uppercase font-bold block">Labor Cost</span>
                <span className="font-mono font-bold text-slate-900">₹{breakup.labor.toLocaleString('en-IN')} ({breakup.laborPct}%)</span>
              </div>
              <div>
                <span className="text-slate-500 text-[10px] uppercase font-bold block">Other Charges</span>
                <span className="font-mono font-bold text-slate-900">₹{breakup.other.toLocaleString('en-IN')} ({breakup.otherPct}%)</span>
              </div>
              <div>
                <span className="text-slate-500 text-[10px] uppercase font-bold block">Grand Total</span>
                <span className="font-mono font-extrabold text-blue-900">₹{breakup.total.toLocaleString('en-IN')} (100%)</span>
              </div>
            </div>

            <div className="w-full bg-slate-100 h-3.5 rounded-full overflow-hidden flex">
              <div style={{ width: `${breakup.sparesPct}%` }} className="bg-indigo-600 h-full" title={`Spares: ${breakup.sparesPct}%`} />
              <div style={{ width: `${breakup.laborPct}%` }} className="bg-emerald-500 h-full" title={`Labor: ${breakup.laborPct}%`} />
              <div style={{ width: `${breakup.otherPct}%` }} className="bg-amber-500 h-full" title={`Other: ${breakup.otherPct}%`} />
            </div>
          </div>
        );
      })()}

      {/* Tables Row: Spares & Vendors */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Spares Consumed */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-3">
          <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider flex items-center space-x-2">
            <Wrench className="w-4 h-4 text-indigo-600" />
            <span>Spares & Consumables Ranking</span>
          </h4>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                  <th className="py-2 px-3">Part Description</th>
                  <th className="py-2 px-3 text-center">Qty Used</th>
                  <th className="py-2 px-3 text-right">Total Spend (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {sparesSummary.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="text-center py-6 text-slate-400">No spare parts recorded yet.</td>
                  </tr>
                ) : (
                  sparesSummary.slice(0, 8).map((s, idx) => (
                    <tr key={idx}>
                      <td className="py-2 px-3 font-bold text-slate-800">{s.partName}</td>
                      <td className="py-2 px-3 text-center font-bold">{s.totalQty}</td>
                      <td className="py-2 px-3 text-right font-mono font-bold text-slate-900">
                        ₹{s.totalSpend.toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Vendor Breakdown */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-3">
          <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider flex items-center space-x-2">
            <Building2 className="w-4 h-4 text-blue-600" />
            <span>Service Vendor Performance</span>
          </h4>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                  <th className="py-2 px-3">Vendor / Dealer</th>
                  <th className="py-2 px-3 text-center">Jobs</th>
                  <th className="py-2 px-3 text-right">Total Cost (₹)</th>
                  <th className="py-2 px-3 text-right">Avg Cost/Job</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {vendorSummary.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="text-center py-6 text-slate-400">No vendor assignments recorded yet.</td>
                  </tr>
                ) : (
                  vendorSummary.map((v, idx) => (
                    <tr key={idx}>
                      <td className="py-2 px-3 font-bold text-slate-800">{v.vendorName}</td>
                      <td className="py-2 px-3 text-center font-bold">{v.jobCount}</td>
                      <td className="py-2 px-3 text-right font-mono font-bold text-slate-900">
                        ₹{v.totalCost.toLocaleString('en-IN')}
                      </td>
                      <td className="py-2 px-3 text-right font-mono text-slate-600">
                        ₹{Math.round(v.avgCost).toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Footer signoff for print */}
      <div className="text-center text-[10px] text-slate-400 pt-6 border-t border-slate-100 italic">
        Confidential — for internal fleet audit and equipment maintenance records only.
      </div>
    </div>
  </div>
  );
}
