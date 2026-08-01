import React from 'react';
import { Battery, Genset, ServiceRecord } from '../../../types';
import { X, Battery as BatteryIcon, Wrench, ShieldCheck, ShieldAlert } from 'lucide-react';
import { calculateBatteryAgeMonths, getRecordDate, getBatteryWarrantyStatus } from '../utils/serviceHistoryHelpers';

interface BatteryHistoryDrawerProps {
  genset: Genset;
  batteries: Battery[];
  serviceRecords: ServiceRecord[];
  onClose: () => void;
}

export default function BatteryHistoryDrawer({
  genset,
  batteries = [],
  serviceRecords = [],
  onClose,
}: BatteryHistoryDrawerProps) {
  const gensetBatteries = batteries
    .filter(b => b.gensetId === genset.id)
    .sort((a, b) => new Date(b.installDate).getTime() - new Date(a.installDate).getTime());

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex justify-end z-50">
      <div className="bg-white max-w-md w-full h-full shadow-2xl flex flex-col font-sans border-l border-slate-200">
        {/* Header */}
        <div className="p-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center space-x-2.5">
            <div className="p-2 bg-purple-600 rounded-lg">
              <BatteryIcon className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="font-bold text-sm">Battery Life Cycle History</h3>
              <p className="text-[11px] text-slate-300">
                {genset.dgTag ? `${genset.dgTag} - ` : ''}{genset.siteName} ({genset.capacity})
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Battery Timeline list */}
        <div className="p-4 space-y-4 overflow-y-auto flex-1 text-xs">
          {gensetBatteries.length === 0 ? (
            <div className="text-center py-12 text-slate-400 font-medium">
              No battery installation records found for this generator.
            </div>
          ) : (
            gensetBatteries.map((bat, idx) => {
              const age = calculateBatteryAgeMonths(bat.installDate, bat.replacedDate);
              const relatedService = serviceRecords.find(r => r.id === bat.installedViaServiceRecordId);
              const wStatus = getBatteryWarrantyStatus(bat, bat.replacedDate);

              return (
                <div
                  key={bat.id || idx}
                  className={`p-4 rounded-xl border relative space-y-2 ${
                    bat.status === 'active'
                      ? 'bg-purple-50/50 border-purple-200 shadow-xs'
                      : 'bg-slate-50 border-slate-200 text-slate-600 opacity-80'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      bat.status === 'active'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-slate-200 text-slate-700'
                    }`}>
                      {bat.status === 'active' ? 'Current Active Battery' : 'Replaced / Historic'}
                    </span>
                    <span className="font-mono text-slate-500 font-bold">
                      {age} months in service
                    </span>
                  </div>

                  <div className="font-bold text-slate-900 text-sm flex items-center justify-between">
                    <span>{bat.make}</span>
                    <span>{bat.capacityAh} Ah ({bat.voltage}V)</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-600 pt-1 border-t border-slate-200/60">
                    <div>
                      <span className="block text-slate-400 text-[10px]">Install Date</span>
                      <span className="font-semibold">{bat.installDate}</span>
                    </div>
                    <div>
                      <span className="block text-slate-400 text-[10px]">Warranty Terms</span>
                      <span className="font-semibold font-mono">
                        {bat.warrantyType === 'full_plus_prorata'
                          ? `${bat.warrantyFullMonths || 0}m Full + ${bat.warrantyProrataMonths || 0}m Prorata`
                          : bat.warrantyType === 'full_only'
                          ? `${bat.warrantyFullMonths || bat.warrantyMonths || 24}m Full Replacement`
                          : 'No Warranty'}
                      </span>
                    </div>

                    <div className="col-span-2">
                      <span className="block text-slate-400 text-[10px]">Warranty Phase ({bat.status === 'replaced' ? 'at replacement' : 'current'})</span>
                      <div className="mt-0.5">
                        {wStatus.phase === 'full' && (
                          <span className="inline-flex items-center space-x-1 font-bold text-emerald-700 bg-emerald-100/80 px-2 py-0.5 rounded text-[10px]">
                            <ShieldCheck className="w-3 h-3 text-emerald-600" />
                            <span>Full Warranty Covered ({wStatus.monthsRemainingInPhase}m left)</span>
                          </span>
                        )}
                        {wStatus.phase === 'prorata' && (
                          <span className="inline-flex items-center space-x-1 font-bold text-amber-800 bg-amber-100/80 px-2 py-0.5 rounded text-[10px]">
                            <ShieldAlert className="w-3 h-3 text-amber-600" />
                            <span>Prorata Warranty (~{wStatus.prorataClaimPct}% claim est.)</span>
                          </span>
                        )}
                        {wStatus.phase === 'expired' && (
                          <span className="inline-flex items-center space-x-1 font-semibold text-slate-600 bg-slate-200 px-2 py-0.5 rounded text-[10px]">
                            <span>Warranty Expired</span>
                          </span>
                        )}
                        {wStatus.phase === 'no_warranty' && (
                          <span className="text-slate-400 text-[10px] italic">
                            Warranty not recorded
                          </span>
                        )}
                      </div>
                    </div>

                    {bat.replacedDate && (
                      <div className="col-span-2 pt-1 border-t border-slate-200/60">
                        <span className="block text-slate-400 text-[10px]">Replaced Date & Reason</span>
                        <span className="font-semibold text-red-600">
                          {bat.replacedDate} {bat.replacementReason ? `(${bat.replacementReason})` : ''}
                        </span>
                      </div>
                    )}
                  </div>

                  {relatedService && (
                    <div className="mt-2 p-2 bg-white rounded-lg border border-slate-200 text-[11px] flex items-center justify-between">
                      <span className="text-slate-500 flex items-center space-x-1">
                        <Wrench className="w-3 h-3 text-indigo-600" />
                        <span>Installed via Service #</span>
                      </span>
                      <span className="font-mono font-bold text-slate-800">
                        {getRecordDate(relatedService)} (₹{relatedService.totalCost})
                      </span>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
