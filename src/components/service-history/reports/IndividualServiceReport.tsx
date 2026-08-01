import React from 'react';
import { ServiceRecord, Genset, CompanyConfig, Vendor } from '../../../types';
import { Printer, ArrowLeft, Wrench, Calendar, CheckCircle2 } from 'lucide-react';
import { getRecordDate, getWorkDone, getVendorName, formatServiceType } from '../utils/serviceHistoryHelpers';
import { triggerPrint } from '../utils/printHelper';

interface IndividualServiceReportProps {
  record: ServiceRecord;
  genset?: Genset;
  company?: CompanyConfig;
  vendors?: Vendor[];
  onBack?: () => void;
}

export default function IndividualServiceReport({
  record,
  genset,
  company,
  vendors = [],
  onBack,
}: IndividualServiceReportProps) {
  const dateStr = getRecordDate(record);
  const workText = getWorkDone(record);
  const vendorName = record.technicianVendor || getVendorName(record.vendorId, vendors);

  const handlePrint = () => {
    triggerPrint('printable-service-history-card', `Job Card - ${record.invoiceJobCardNo || record.id.substring(0, 8)}`);
  };

  return (
    <div className="p-4 sm:p-6 space-y-4 max-w-4xl mx-auto font-sans">
      {/* Print Control Bar */}
      {onBack && (
        <div className="flex items-center justify-between bg-slate-900 text-white p-4 rounded-xl shadow print:hidden">
          <button
            onClick={onBack}
            className="flex items-center space-x-2 text-xs font-bold bg-slate-800 hover:bg-slate-700 px-3 py-1.5 rounded-lg cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Timeline</span>
          </button>
          <button
            onClick={handlePrint}
            className="flex items-center space-x-2 text-xs font-bold bg-blue-600 hover:bg-blue-500 px-4 py-2 rounded-lg shadow cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Print Job Card</span>
          </button>
        </div>
      )}

      {/* Printable Job Card Document */}
      <div id="printable-service-history-card" className="bg-white text-slate-900 p-8 rounded-2xl border border-slate-200 shadow-lg print:shadow-none print:border-none print:p-0 print:m-0 font-sans space-y-6">
        {/* Company Header */}
        <div className="border-b-2 border-slate-900 pb-4 flex justify-between items-start">
          <div>
            <h1 className="text-xl font-black text-slate-900 uppercase tracking-wide">
              {company?.name || 'Power Solutions & Fleet Engineering Services'}
            </h1>
            <p className="text-xs text-slate-600 mt-1">{company?.address}</p>
            <p className="text-xs text-slate-600">Contact: {company?.contactNumber} | GSTIN: {company?.gstin || 'N/A'}</p>
          </div>
          <div className="text-right">
            <span className="inline-block px-3 py-1 bg-slate-900 text-white font-black text-xs uppercase tracking-wider rounded">
              Service Job Card
            </span>
            <p className="text-xs font-mono font-bold text-slate-700 mt-2">Ref #{record.invoiceJobCardNo || record.id.substring(0, 8)}</p>
            <p className="text-xs text-slate-500">Date: {dateStr}</p>
          </div>
        </div>

        {/* Generator Specification Block */}
        <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 border-b border-slate-200 pb-1">
            Generator Equipment Specifications
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <span className="text-slate-500 block">Site Name</span>
              <span className="font-bold text-slate-900">{genset?.siteName || 'N/A'}</span>
            </div>
            <div>
              <span className="text-slate-500 block">DG Tag / Capacity</span>
              <span className="font-bold text-slate-900">{genset?.dgTag ? `${genset.dgTag} - ` : ''}{genset?.capacity || 'N/A'}</span>
            </div>
            <div>
              <span className="text-slate-500 block">Make & Model</span>
              <span className="font-bold text-slate-900">{genset?.makeModel || genset?.make || 'N/A'}</span>
            </div>
            <div>
              <span className="text-slate-500 block">Engine / Serial No</span>
              <span className="font-bold font-mono text-slate-900">{genset?.serialNumber || genset?.engineNo || 'N/A'}</span>
            </div>
          </div>
        </div>

        {/* Service Details & Vendor */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs bg-blue-50/50 p-4 rounded-xl border border-blue-100">
          <div>
            <span className="text-slate-500 block">Service Event Type</span>
            <span className="font-extrabold text-blue-900">{formatServiceType(record.serviceType)}</span>
          </div>
          <div>
            <span className="text-slate-500 block">Hour Meter Reading</span>
            <span className="font-mono font-bold text-slate-900">{record.meterReading} Hours</span>
          </div>
          <div>
            <span className="text-slate-500 block">Service Engineer / Vendor</span>
            <span className="font-bold text-slate-900">{vendorName}</span>
          </div>
        </div>

        {/* Complaint / Work Description */}
        <div className="space-y-1 text-xs">
          <h3 className="font-bold text-slate-800 uppercase tracking-wider">Nature of Complaint / Work Description</h3>
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 whitespace-pre-wrap leading-relaxed">
            {workText}
          </div>
        </div>

        {/* Spares Table */}
        <div className="space-y-2">
          <h3 className="font-bold text-slate-800 text-xs uppercase tracking-wider">Spare Parts & Consumables Replaced</h3>
          <table className="w-full text-xs text-left border-collapse border border-slate-200">
            <thead>
              <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                <th className="p-2.5 border-r border-slate-200">Item Description</th>
                <th className="p-2.5 border-r border-slate-200 text-center">Part #</th>
                <th className="p-2.5 border-r border-slate-200 text-center">Qty</th>
                <th className="p-2.5 border-r border-slate-200 text-right">Unit Price (₹)</th>
                <th className="p-2.5 text-right">Total (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {(record.spares || []).length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-3 text-center text-slate-400">No spare parts billed for this service event.</td>
                </tr>
              ) : (
                (record.spares || []).map((s, idx) => (
                  <tr key={idx}>
                    <td className="p-2.5 font-medium text-slate-900 border-r border-slate-200">{s.partName}</td>
                    <td className="p-2.5 font-mono text-center text-slate-600 border-r border-slate-200">{s.partNumber || '—'}</td>
                    <td className="p-2.5 font-bold text-center border-r border-slate-200">{s.quantity}</td>
                    <td className="p-2.5 text-right font-mono border-r border-slate-200">₹{(s.unitPrice || 0).toLocaleString('en-IN')}</td>
                    <td className="p-2.5 text-right font-mono font-bold text-slate-900">₹{(s.totalAmount || 0).toLocaleString('en-IN')}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Cost Summary Block */}
        <div className="flex justify-end pt-2">
          <div className="w-64 space-y-1.5 text-xs bg-slate-50 p-3 rounded-lg border border-slate-200">
            <div className="flex justify-between text-slate-600">
              <span>Spares Cost:</span>
              <span className="font-mono font-bold">₹{(record.sparesCost || 0).toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Labor Charges:</span>
              <span className="font-mono font-bold">₹{(record.laborCost || 0).toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Other / Freight:</span>
              <span className="font-mono font-bold">₹{(record.otherCost || 0).toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between text-sm font-black text-slate-900 border-t border-slate-300 pt-1.5 mt-1">
              <span>Total Expense:</span>
              <span>₹{(record.totalCost || 0).toLocaleString('en-IN')}</span>
            </div>
          </div>
        </div>

        {/* Sign-off Section */}
        <div className="grid grid-cols-2 gap-8 pt-12 text-center text-xs text-slate-600">
          <div>
            <div className="border-t border-slate-300 pt-2 font-bold text-slate-800">Technician / Engineer Signature</div>
            <p className="text-[10px] text-slate-400">{vendorName}</p>
          </div>
          <div>
            <div className="border-t border-slate-300 pt-2 font-bold text-slate-800">Authorized Site Supervisor Sign & Stamp</div>
            <p className="text-[10px] text-slate-400">{company?.name}</p>
          </div>
        </div>

        <div className="text-center text-[10px] text-slate-400 pt-6 border-t border-slate-100 italic">
          Confidential — for internal audit and equipment maintenance records only.
        </div>
      </div>
    </div>
  );
}
