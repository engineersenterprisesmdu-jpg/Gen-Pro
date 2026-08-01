import React, { useState } from 'react';
import { Genset, GensetMovementEvent, Vendor, CompanyConfig } from '../../../types';
import { Printer, ArrowLeft, Search, Truck, ShieldCheck, Wrench, Calendar, Building, Info } from 'lucide-react';
import { triggerPrint } from '../utils/printHelper';

interface DgSpecHistoryReportProps {
  gensets: Genset[];
  movements: GensetMovementEvent[];
  vendors?: Vendor[];
  company?: CompanyConfig;
  preSelectedGensetId?: string;
  onBack?: () => void;
}

export default function DgSpecHistoryReport({
  gensets = [],
  movements = [],
  vendors = [],
  company,
  preSelectedGensetId,
  onBack,
}: DgSpecHistoryReportProps) {
  const [selectedGensetId, setSelectedGensetId] = useState<string>(
    preSelectedGensetId || (gensets.length > 0 ? gensets[0].id : '')
  );
  const [searchTerm, setSearchTerm] = useState('');

  const selectedGenset = gensets.find(g => g.id === selectedGensetId) || gensets[0];

  const gensetMovements = movements
    .filter(m => m.gensetId === selectedGenset?.id)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const purchaseVendor = vendors.find(v => v.id === selectedGenset?.purchaseVendorId || v.name === selectedGenset?.supplier);
  const amcVendor = vendors.find(v => v.id === selectedGenset?.amcVendorId);

  const filteredGensets = gensets.filter(g =>
    g.siteName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (g.dgTag && g.dgTag.toLowerCase().includes(searchTerm.toLowerCase())) ||
    (g.make && g.make.toLowerCase().includes(searchTerm.toLowerCase())) ||
    (g.serialNo && g.serialNo.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const handlePrint = () => {
    const title = selectedGenset ? `DG Spec & Lifecycle - ${selectedGenset.dgTag || selectedGenset.siteName}` : 'DG Spec History Report';
    triggerPrint('printable-service-history-card', title);
  };

  const formatEventType = (type: GensetMovementEvent['eventType']) => {
    switch (type) {
      case 'added_to_inventory': return 'Added to Inventory';
      case 'deployed_to_site': return 'Deployed to Site';
      case 'transferred': return 'Site-to-Site Transfer';
      case 'returned_to_inventory': return 'Returned to Inventory';
      case 'decommissioned': return 'Decommissioned';
      case 'sold': return 'Sold';
      case 'scrapped': return 'Scrapped';
      default: return type;
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Bar (Hidden on print) */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-xs print:hidden">
        <div className="flex items-center space-x-3 w-full sm:w-auto">
          {onBack && (
            <button
              onClick={onBack}
              className="p-2 hover:bg-slate-100 rounded-lg text-slate-600 transition-colors cursor-pointer"
              title="Go Back"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}
          <div>
            <h3 className="font-bold text-slate-900 text-sm">DG Spec & Lifecycle Audit Sheet</h3>
            <p className="text-xs text-slate-500">Asset technical specifications, purchase metadata, and physical movement log</p>
          </div>
        </div>

        <div className="flex items-center space-x-3 w-full sm:w-auto justify-end">
          {/* Genset Selector */}
          <div className="relative w-64">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <select
              value={selectedGensetId}
              onChange={(e) => setSelectedGensetId(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 focus:ring-2 focus:ring-blue-500 focus:outline-hidden cursor-pointer"
            >
              {filteredGensets.map(g => (
                <option key={g.id} value={g.id}>
                  {g.dgTag ? `${g.dgTag} - ` : ''}{g.siteName} ({g.capacity || `${g.ratedKva || ''} KVA`})
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={handlePrint}
            className="flex items-center space-x-2 bg-blue-600 hover:bg-blue-500 text-white font-bold px-4 py-2 rounded-lg text-xs shadow-xs cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Print Spec Sheet</span>
          </button>
        </div>
      </div>

      {!selectedGenset ? (
        <div className="bg-white p-12 text-center text-slate-500 rounded-xl border border-slate-200">
          No generator selected or found.
        </div>
      ) : (
        /* Printable Report Canvas */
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
                DG Specification & Asset Lifecycle Record
              </span>
              <p className="text-xs text-slate-500 mt-1">Tag: <strong className="text-slate-900">{selectedGenset.dgTag || 'N/A'}</strong> | Site: {selectedGenset.siteName}</p>
            </div>
          </div>

          {/* PART 1: Technical & Commercial Specifications */}
          <div>
            <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider border-b border-slate-200 pb-1 mb-3 flex items-center space-x-2">
              <Info className="w-4 h-4 text-blue-600 print:hidden" />
              <span>1. Technical & Commercial Specifications</span>
            </h2>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
              <div>
                <span className="block text-[10px] uppercase font-bold text-slate-400">DG Tag / Name</span>
                <span className="font-bold text-slate-900">{selectedGenset.dgTag || 'N/A'}</span>
              </div>
              <div>
                <span className="block text-[10px] uppercase font-bold text-slate-400">Current Site</span>
                <span className="font-bold text-slate-900">{selectedGenset.siteName}</span>
              </div>
              <div>
                <span className="block text-[10px] uppercase font-bold text-slate-400">Division / Client</span>
                <span className="font-semibold text-slate-800">{selectedGenset.divisionName || selectedGenset.clientName || 'General Fleet'}</span>
              </div>
              <div>
                <span className="block text-[10px] uppercase font-bold text-slate-400">Asset Group</span>
                <span className="font-semibold text-slate-800">{selectedGenset.assetGroupName || selectedGenset.groupId || 'Unassigned'}</span>
              </div>

              <div>
                <span className="block text-[10px] uppercase font-bold text-slate-400">Make & Model</span>
                <span className="font-bold text-slate-900">{selectedGenset.make || 'N/A'} {selectedGenset.model || ''}</span>
              </div>
              <div>
                <span className="block text-[10px] uppercase font-bold text-slate-400">Rated Capacity</span>
                <span className="font-bold text-blue-700">{selectedGenset.capacity || `${selectedGenset.ratedKva || 0} KVA`} ({selectedGenset.ratedKw || Math.round((selectedGenset.ratedKva || 0) * 0.8)} kW)</span>
              </div>
              <div>
                <span className="block text-[10px] uppercase font-bold text-slate-400">Fuel Type</span>
                <span className="font-semibold uppercase text-slate-800">{selectedGenset.fuelType || 'Diesel'}</span>
              </div>
              <div>
                <span className="block text-[10px] uppercase font-bold text-slate-400">Status</span>
                <span className="font-bold capitalize text-slate-900">{selectedGenset.status || 'Running'}</span>
              </div>

              <div>
                <span className="block text-[10px] uppercase font-bold text-slate-400">Engine Serial No.</span>
                <span className="font-mono font-bold text-slate-900">{selectedGenset.engineNo || selectedGenset.serialNo || selectedGenset.serialNumber || 'N/A'}</span>
              </div>
              <div>
                <span className="block text-[10px] uppercase font-bold text-slate-400">Alternator Serial No.</span>
                <span className="font-mono font-bold text-slate-900">{selectedGenset.alternatorNo || selectedGenset.alternatorMakeModel || 'N/A'}</span>
              </div>
              <div>
                <span className="block text-[10px] uppercase font-bold text-slate-400">Mfg Year / Commissioned</span>
                <span className="font-semibold text-slate-800">{selectedGenset.yearOfManufacture || 'N/A'} / {selectedGenset.commissioningDate || 'N/A'}</span>
              </div>
              <div>
                <span className="block text-[10px] uppercase font-bold text-slate-400">Current Meter Hours</span>
                <span className="font-mono font-bold text-slate-900">{selectedGenset.currentRunningHours || 0} Hrs</span>
              </div>

              <div>
                <span className="block text-[10px] uppercase font-bold text-slate-400">Purchase Date & Cost</span>
                <span className="font-semibold text-slate-800">
                  {selectedGenset.purchaseDate || 'N/A'} {selectedGenset.purchaseCost ? `(₹${selectedGenset.purchaseCost.toLocaleString()})` : ''}
                </span>
              </div>
              <div>
                <span className="block text-[10px] uppercase font-bold text-slate-400">Supplier / Vendor</span>
                <span className="font-semibold text-slate-800">{purchaseVendor?.name || selectedGenset.supplier || 'N/A'}</span>
              </div>
              <div>
                <span className="block text-[10px] uppercase font-bold text-slate-400">Warranty End Date</span>
                <span className="font-semibold text-slate-800">{selectedGenset.warrantyEndDate || selectedGenset.warrantyPeriod || 'N/A'}</span>
              </div>
              <div>
                <span className="block text-[10px] uppercase font-bold text-slate-400">AMC Vendor & Contract</span>
                <span className="font-semibold text-slate-800">
                  {amcVendor?.name || 'N/A'} {selectedGenset.amcContractEnd ? `(thru ${selectedGenset.amcContractEnd})` : ''}
                </span>
              </div>
            </div>
          </div>

          {/* PART 2: Physical Movement & Deployment Audit Log */}
          <div>
            <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider border-b border-slate-200 pb-1 mb-3 flex items-center space-x-2">
              <Truck className="w-4 h-4 text-purple-600 print:hidden" />
              <span>2. Asset Physical Movement & Location Audit Log</span>
            </h2>

            {gensetMovements.length === 0 ? (
              <div className="bg-slate-50 border border-dashed border-slate-300 rounded-xl p-6 text-center text-xs text-slate-500">
                No physical movement or deployment logs recorded for this generator set yet. Initial commissioning location: <strong>{selectedGenset.siteName}</strong>.
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700 uppercase text-[10px] font-bold border-b border-slate-200">
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">Event Type</th>
                      <th className="py-2.5 px-3">From Location</th>
                      <th className="py-2.5 px-3">To Location</th>
                      <th className="py-2.5 px-3">Reason / Notes</th>
                      <th className="py-2.5 px-3 text-right">Approved By / Value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {gensetMovements.map(m => (
                      <tr key={m.id} className="hover:bg-slate-50/50">
                        <td className="py-2.5 px-3 font-semibold text-slate-900 whitespace-nowrap">{m.date}</td>
                        <td className="py-2.5 px-3">
                          <span className="inline-block px-2 py-0.5 rounded font-bold text-[10px] bg-purple-50 text-purple-800 border border-purple-200">
                            {formatEventType(m.eventType)}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-600">{m.fromSiteName || '—'}</td>
                        <td className="py-2.5 px-3 font-semibold text-slate-900">{m.toSiteName || '—'}</td>
                        <td className="py-2.5 px-3 text-slate-600 italic">{m.reason || 'Routine movement'}</td>
                        <td className="py-2.5 px-3 text-right font-medium text-slate-800">
                          {m.saleValue ? `₹${m.saleValue.toLocaleString()}` : (m.approvedBy || 'System Admin')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Footer signoff for print */}
          <div className="pt-8 border-t border-slate-200 grid grid-cols-2 text-xs">
            <div>
              <p className="text-slate-400 text-[10px] uppercase font-bold">Audit Verified By</p>
              <div className="mt-8 border-b border-slate-400 w-48"></div>
              <p className="mt-1 text-slate-600 font-semibold">Fleet Engineer / Asset Manager</p>
            </div>
            <div className="text-right">
              <p className="text-slate-400 text-[10px] uppercase font-bold">Document Authentication</p>
              <div className="mt-8 border-b border-slate-400 w-48 ml-auto"></div>
              <p className="mt-1 text-slate-600 font-semibold">Authorised Signatory</p>
            </div>
          </div>

          <div className="text-center text-[10px] text-slate-400 pt-2 italic">
            Confidential — for internal fleet audit and generator equipment lifetime tracking only.
          </div>
        </div>
      )}
    </div>
  );
}
