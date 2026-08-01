import React, { useState } from 'react';
import { AppDatabase, ServiceRecord, Battery, Vendor, SparePart, Genset } from '../../types';
import GensetTimeline from './timeline/GensetTimeline';
import GensetComponentsTracker from './GensetComponentsTracker';
import BatteryTracker from './battery/BatteryTracker';
import AmcContractTracker from './amc/AmcContractTracker';
import VendorMaster from './masters/VendorMaster';
import SparePartMaster from './masters/SparePartMaster';
import IndividualServiceReport from './reports/IndividualServiceReport';
import GensetHistoryReport from './reports/GensetHistoryReport';
import ConsolidatedReport from './reports/ConsolidatedReport';
import DgSpecHistoryReport from './reports/DgSpecHistoryReport';
import FleetConsolidation from './reports/FleetConsolidation';
import ServiceEntryForm from './entry/ServiceEntryForm';
import { Wrench, Battery as BatteryIcon, FileText, Database, Plus, LayoutDashboard, ShieldCheck } from 'lucide-react';

interface ServiceHistoryModuleProps {
  db: AppDatabase;
  onUpdateDb: (updatedDb: AppDatabase) => void;
  userRole?: 'admin' | 'operator';
  operatorGensetId?: string;
  initialTab?: 'timeline' | 'components' | 'battery' | 'amc';
  onNavigate?: (tab: string) => void;
}

export default function ServiceHistoryModule({
  db,
  onUpdateDb,
  userRole = 'admin',
  operatorGensetId,
  initialTab = 'timeline',
  onNavigate,
}: ServiceHistoryModuleProps) {
  const isOperator = userRole === 'operator' && !!operatorGensetId;

  const [activeTab, setActiveTab] = useState<'timeline' | 'components' | 'battery' | 'amc'>(initialTab);
  const [activeReportSubTab, setActiveReportSubTab] = useState<'consolidated' | 'genset_history' | 'dg_spec_history' | 'fleet_analytics'>('consolidated');
  const [activeMasterSubTab, setActiveMasterSubTab] = useState<'vendors' | 'spare_parts'>('vendors');

  // Modals & Active print items
  const [showEntryModal, setShowEntryModal] = useState(false);
  const [prefilledAmcVisitScheduleId, setPrefilledAmcVisitScheduleId] = useState<string | undefined>(undefined);
  const [prefilledGensetId, setPrefilledGensetId] = useState<string | undefined>(undefined);
  const [editingRecord, setEditingRecord] = useState<ServiceRecord | null>(null);
  const [printingRecord, setPrintingRecord] = useState<ServiceRecord | null>(null);

  // Data helpers
  const serviceRecords = db.serviceRecords || [];
  const gensets = db.gensets || [];
  const batteries = db.batteries || [];
  const vendors = db.vendors || [];
  const spareParts = db.spareParts || [];
  const gensetMovements = db.gensetMovements || [];
  const amcContracts = db.amcContracts || [];
  const amcVisitSchedules = db.amcVisitSchedules || [];

  // Handlers for record saving
  const handleSaveRecord = (
    recordToSave: ServiceRecord,
    newBattery?: Battery | null,
    updatedGensetPatch?: Partial<Genset>
  ) => {
    const updatedRecords = [...serviceRecords];
    const existingIndex = updatedRecords.findIndex(r => r.id === recordToSave.id);

    if (existingIndex >= 0) {
      updatedRecords[existingIndex] = recordToSave;
    } else {
      updatedRecords.unshift(recordToSave);
    }

    // Handle battery update
    const updatedBatteries = [...batteries];
    if (newBattery) {
      // Mark old active battery for this genset as replaced
      updatedBatteries.forEach(b => {
        if (b.gensetId === recordToSave.gensetId && b.status === 'active') {
          b.status = 'replaced';
          b.replacedDate = recordToSave.date || recordToSave.serviceDate;
          b.replacedViaServiceRecordId = recordToSave.id;
        }
      });
      updatedBatteries.push(newBattery);
    }

    // Handle genset meter/next due patch
    const updatedGensets = [...gensets];
    if (updatedGensetPatch) {
      const gIdx = updatedGensets.findIndex(g => g.id === recordToSave.gensetId);
      if (gIdx >= 0) {
        updatedGensets[gIdx] = { ...updatedGensets[gIdx], ...updatedGensetPatch };
      }
    }

    // Handle AMC visit schedule status update if linked
    let updatedAmcVisitSchedules = [...amcVisitSchedules];
    if (recordToSave.amcVisitScheduleId) {
      updatedAmcVisitSchedules = updatedAmcVisitSchedules.map(s => {
        if (s.id === recordToSave.amcVisitScheduleId) {
          return {
            ...s,
            status: 'completed' as const,
            linkedServiceRecordId: recordToSave.id,
          };
        }
        return s;
      });
    }

    onUpdateDb({
      ...db,
      serviceRecords: updatedRecords,
      batteries: updatedBatteries,
      gensets: updatedGensets,
      amcVisitSchedules: updatedAmcVisitSchedules,
    });
  };

  const handleDeleteRecord = (recordId: string) => {
    const updatedRecords = serviceRecords.filter(r => r.id !== recordId);
    onUpdateDb({ ...db, serviceRecords: updatedRecords });
  };

  // Vendor & Spare Part Masters Handlers
  const handleSaveVendor = (vendor: Vendor) => {
    const updatedVendors = [...vendors];
    const idx = updatedVendors.findIndex(v => v.id === vendor.id);
    if (idx >= 0) updatedVendors[idx] = vendor;
    else updatedVendors.push(vendor);

    onUpdateDb({ ...db, vendors: updatedVendors });
  };

  const handleDeleteVendor = (vendorId: string) => {
    onUpdateDb({ ...db, vendors: vendors.filter(v => v.id !== vendorId) });
  };

  const handleSaveSparePart = (part: SparePart) => {
    const updatedParts = [...spareParts];
    const idx = updatedParts.findIndex(p => p.id === part.id);
    if (idx >= 0) updatedParts[idx] = part;
    else updatedParts.push(part);

    onUpdateDb({ ...db, spareParts: updatedParts });
  };

  const handleDeleteSparePart = (partId: string) => {
    onUpdateDb({ ...db, spareParts: spareParts.filter(p => p.id !== partId) });
  };

  // If viewing single job card print
  if (printingRecord) {
    const genset = gensets.find(g => g.id === printingRecord.gensetId);
    return (
      <IndividualServiceReport
        record={printingRecord}
        genset={genset}
        company={db.company}
        vendors={vendors}
        onBack={() => setPrintingRecord(null)}
      />
    );
  }

  return (
    <div className="space-y-6 font-sans">
      {/* Top Header & Tab Navigation */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center space-x-3">
          <div className="p-2.5 bg-blue-600 rounded-xl text-white shadow-xs">
            <Wrench className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-base font-black text-slate-900 tracking-tight">
              Service History & Maintenance Module
            </h2>
            <p className="text-xs text-slate-500">
              Fleet maintenance logging, battery life tracking, site audit reports, and masters
            </p>
          </div>
        </div>

        {/* Header without subtab strip since AMC and Battery/Components have dedicated top-level / inventory locations */}
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 bg-blue-600 rounded-xl text-white shadow-xs">
              <Wrench className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base font-black text-slate-900 tracking-tight">
                Service History & Maintenance Log
              </h2>
              <p className="text-xs text-slate-500">
                Log and view generator maintenance records and service history events
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content: Timeline */}
      <GensetTimeline
        records={serviceRecords}
        gensets={gensets}
        batteries={batteries}
        vendors={vendors}
        userRole={userRole}
        operatorGensetId={operatorGensetId}
        onOpenAddModal={() => {
          setEditingRecord(null);
          setShowEntryModal(true);
        }}
        onEditRecord={r => {
          setEditingRecord(r);
          setShowEntryModal(true);
        }}
        onDeleteRecord={handleDeleteRecord}
        onSelectPrintRecord={setPrintingRecord}
        onPrintLedger={() => {
          if (onNavigate) {
            onNavigate('reports-service-fleet');
          } else {
            window.print();
          }
        }}
      />

      {/* Service Entry Modal */}
      {showEntryModal && (
        <ServiceEntryForm
          gensets={gensets}
          vendors={vendors}
          spareParts={spareParts}
          amcContracts={amcContracts}
          amcVisitSchedules={amcVisitSchedules}
          prefilledAmcVisitScheduleId={prefilledAmcVisitScheduleId}
          prefilledGensetId={prefilledGensetId}
          editingRecord={editingRecord}
          operatorGensetId={operatorGensetId}
          userRole={userRole}
          onSave={handleSaveRecord}
          onClose={() => {
            setShowEntryModal(false);
            setPrefilledAmcVisitScheduleId(undefined);
            setPrefilledGensetId(undefined);
          }}
          onQuickAddVendor={handleSaveVendor}
          onQuickAddSparePart={handleSaveSparePart}
        />
      )}
    </div>
  );
}
