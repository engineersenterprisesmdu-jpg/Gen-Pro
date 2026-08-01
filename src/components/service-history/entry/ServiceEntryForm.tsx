import React, { useState, useEffect, useMemo } from 'react';
import { Genset, ServiceRecord, SparePartUsed, Vendor, SparePart, Battery, ServiceType, AmcContract, AmcVisitSchedule } from '../../../types';
import { X, Plus, Trash2, Wrench, Calendar, Clock, AlertTriangle, Building2, Battery as BatteryIcon, Paperclip, CheckCircle2, ShieldCheck } from 'lucide-react';
import { calculateRecordTotalCost } from '../utils/serviceHistoryHelpers';

interface ServiceEntryFormProps {
  gensets: Genset[];
  vendors: Vendor[];
  spareParts: SparePart[];
  amcContracts?: AmcContract[];
  amcVisitSchedules?: AmcVisitSchedule[];
  prefilledAmcVisitScheduleId?: string;
  prefilledGensetId?: string;
  editingRecord?: ServiceRecord | null;
  operatorGensetId?: string;
  userRole?: 'admin' | 'operator';
  onSave: (record: ServiceRecord, newBattery?: Battery | null, updatedGensetPatch?: Partial<Genset>) => void;
  onClose: () => void;
  onQuickAddVendor?: (vendor: Vendor) => void;
  onQuickAddSparePart?: (part: SparePart) => void;
}

export default function ServiceEntryForm({
  gensets = [],
  vendors = [],
  spareParts = [],
  amcContracts = [],
  amcVisitSchedules = [],
  prefilledAmcVisitScheduleId,
  prefilledGensetId,
  editingRecord,
  operatorGensetId,
  userRole,
  onSave,
  onClose,
  onQuickAddVendor,
  onQuickAddSparePart,
}: ServiceEntryFormProps) {
  const isOperator = userRole === 'operator' && !!operatorGensetId;

  // Initial Form State
  const [gensetId, setGensetId] = useState<string>(
    editingRecord?.gensetId || prefilledGensetId || operatorGensetId || (gensets[0]?.id || '')
  );
  const [serviceType, setServiceType] = useState<ServiceType>(
    editingRecord?.serviceType || (prefilledAmcVisitScheduleId ? 'amc_visit' : 'regular_service')
  );
  const [amcVisitScheduleId, setAmcVisitScheduleId] = useState<string>(
    editingRecord?.amcVisitScheduleId || prefilledAmcVisitScheduleId || ''
  );
  const [date, setDate] = useState<string>(
    editingRecord?.date || editingRecord?.serviceDate || new Date().toISOString().split('T')[0]
  );
  const [meterReading, setMeterReading] = useState<string>(
    editingRecord?.meterReading ? String(editingRecord.meterReading) : ''
  );
  const [complaintOrReason, setComplaintOrReason] = useState<string>(editingRecord?.complaintOrReason || '');
  const [workDone, setWorkDone] = useState<string>(
    editingRecord?.workDone || editingRecord?.workDescription || ''
  );
  const [downtimeStart, setDowntimeStart] = useState<string>(editingRecord?.downtimeStart || '');
  const [downtimeEnd, setDowntimeEnd] = useState<string>(editingRecord?.downtimeEnd || '');
  
  const [vendorId, setVendorId] = useState<string>(editingRecord?.vendorId || '');
  const [technicianVendor, setTechnicianVendor] = useState<string>(editingRecord?.technicianVendor || '');

  // Spares
  const [spares, setSpares] = useState<SparePartUsed[]>(
    editingRecord?.spares ? [...editingRecord.spares] : []
  );

  // Costs
  const [laborCost, setLaborCost] = useState<number>(editingRecord?.laborCost || 0);
  const [otherCost, setOtherCost] = useState<number>(editingRecord?.otherCost || 0);

  // Next service recommendations
  const [nextServiceDueDate, setNextServiceDueDate] = useState<string>(editingRecord?.nextServiceDueDate || '');
  const [nextServiceDueHours, setNextServiceDueHours] = useState<string>(
    editingRecord?.nextServiceDueHours ? String(editingRecord.nextServiceDueHours) : 
    editingRecord?.nextServiceDueMeter ? String(editingRecord.nextServiceDueMeter) : ''
  );

  // Attachment URL
  const [attachmentInput, setAttachmentInput] = useState<string>('');
  const [attachmentUrls, setAttachmentUrls] = useState<string[]>(editingRecord?.attachmentUrls || []);

  // Battery sub-form state (conditional on battery_change)
  const [batteryMake, setBatteryMake] = useState<string>('Exide Heavy Duty');
  const [batteryAh, setBatteryAh] = useState<number>(180);
  const [batteryVoltage, setBatteryVoltage] = useState<number>(12);
  const [batteryWarrantyType, setBatteryWarrantyType] = useState<'full_only' | 'full_plus_prorata' | 'none'>('full_only');
  const [batteryWarrantyFullMonths, setBatteryWarrantyFullMonths] = useState<number>(24);
  const [batteryWarrantyProrataMonths, setBatteryWarrantyProrataMonths] = useState<number>(12);

  // Quick inline modals
  const [showQuickVendorModal, setShowQuickVendorModal] = useState(false);
  const [newVendorName, setNewVendorName] = useState('');
  const [newVendorPhone, setNewVendorPhone] = useState('');

  // Selected Genset
  const selectedGenset = gensets.find(g => g.id === gensetId);

  // Active AMC Contract for selected Genset
  const activeAmcContract = useMemo(() => {
    return amcContracts.find(c => c.gensetId === gensetId && c.status === 'active');
  }, [amcContracts, gensetId]);

  const amcVendor = useMemo(() => {
    if (!activeAmcContract) return null;
    return vendors.find(v => v.id === activeAmcContract.vendorId);
  }, [vendors, activeAmcContract]);

  const pendingAmcVisits = useMemo(() => {
    if (!activeAmcContract) return [];
    return amcVisitSchedules
      .filter(s => s.amcContractId === activeAmcContract.id && s.status !== 'completed' && !s.linkedServiceRecordId)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [amcVisitSchedules, activeAmcContract]);

  // Auto-suggest nearest pending visit schedule if serviceType is amc_visit or active contract exists
  useEffect(() => {
    if ((serviceType === 'amc_visit' || activeAmcContract) && !amcVisitScheduleId && pendingAmcVisits.length > 0) {
      setAmcVisitScheduleId(pendingAmcVisits[0].id);
    }
  }, [serviceType, activeAmcContract, pendingAmcVisits]);

  // Auto update meter reading if new
  useEffect(() => {
    if (selectedGenset && !editingRecord && selectedGenset.currentRunningHours) {
      if (!meterReading) setMeterReading(String(selectedGenset.currentRunningHours));
    }
  }, [selectedGenset]);

  const sparesTotal = spares.reduce((acc, s) => acc + (s.totalAmount || 0), 0);
  const totalCost = sparesTotal + laborCost + otherCost;

  // Handlers for spares
  const handleAddSpareRow = () => {
    const firstPart = spareParts[0];
    const newSpare: SparePartUsed = {
      id: `sprow-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`,
      sparePartId: firstPart ? firstPart.id : undefined,
      partName: firstPart ? firstPart.name : 'Filter / Oil Spare',
      partNumber: firstPart ? firstPart.partNumber : '',
      quantity: 1,
      unitPrice: firstPart ? (firstPart.lastUnitPrice || 0) : 0,
      totalAmount: firstPart ? (firstPart.lastUnitPrice || 0) : 0,
    };
    setSpares([...spares, newSpare]);
  };

  const handleSelectSparePart = (index: number, partId: string) => {
    const part = spareParts.find(p => p.id === partId);
    if (!part) return;
    const updated = [...spares];
    updated[index] = {
      ...updated[index],
      sparePartId: part.id,
      partName: part.name,
      partNumber: part.partNumber || '',
      unitPrice: part.lastUnitPrice || 0,
      totalAmount: (updated[index].quantity || 1) * (part.lastUnitPrice || 0),
    };
    setSpares(updated);
  };

  const handleUpdateSpareRow = (index: number, field: keyof SparePartUsed, val: any) => {
    const updated = [...spares];
    const item = { ...updated[index], [field]: val };
    if (field === 'quantity' || field === 'unitPrice') {
      item.totalAmount = (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0);
    }
    updated[index] = item;
    setSpares(updated);
  };

  const handleRemoveSpareRow = (index: number) => {
    setSpares(spares.filter((_, i) => i !== index));
  };

  // Add Attachment URL
  const handleAddAttachment = () => {
    if (!attachmentInput.trim()) return;
    setAttachmentUrls([...attachmentUrls, attachmentInput.trim()]);
    setAttachmentInput('');
  };

  const handleRemoveAttachment = (idx: number) => {
    setAttachmentUrls(attachmentUrls.filter((_, i) => i !== idx));
  };

  // Save quick vendor
  const handleCreateQuickVendor = () => {
    if (!newVendorName.trim()) return;
    const v: Vendor = {
      id: `v-${Date.now()}`,
      name: newVendorName.trim(),
      type: 'authorized_dealer',
      contactNumber: newVendorPhone.trim(),
    };
    if (onQuickAddVendor) onQuickAddVendor(v);
    setVendorId(v.id);
    setTechnicianVendor(v.name);
    setShowQuickVendorModal(false);
    setNewVendorName('');
    setNewVendorPhone('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!gensetId) {
      alert('Please select a generator.');
      return;
    }

    const recordId = editingRecord ? editingRecord.id : `serv-${Date.now()}`;
    const parsedMeter = parseFloat(meterReading) || 0;
    const selVendor = vendors.find(v => v.id === vendorId);

    // Prepare battery entry if battery_change
    let newBattery: Battery | null = null;
    if (serviceType === 'battery_change') {
      const fullM = batteryWarrantyType !== 'none' ? (Number(batteryWarrantyFullMonths) || 0) : 0;
      const prorataM = batteryWarrantyType === 'full_plus_prorata' ? (Number(batteryWarrantyProrataMonths) || 0) : 0;
      newBattery = {
        id: `bat-${recordId}`,
        gensetId,
        make: batteryMake || 'Exide Heavy Duty',
        capacityAh: Number(batteryAh) || 180,
        voltage: Number(batteryVoltage) || 12,
        installDate: date,
        installedViaServiceRecordId: recordId,
        warrantyType: batteryWarrantyType,
        warrantyFullMonths: fullM,
        warrantyProrataMonths: prorataM,
        warrantyMonths: fullM + prorataM,
        cost: totalCost || 14500,
        status: 'active',
      };
    }

    const recordToSave: ServiceRecord = {
      id: recordId,
      gensetId,
      serviceType,
      date,
      serviceDate: date,
      meterReading: parsedMeter,
      complaintOrReason: serviceType === 'breakdown' ? complaintOrReason : undefined,
      workDone: workDone.trim(),
      workDescription: workDone.trim(),
      downtimeStart: serviceType === 'breakdown' ? downtimeStart : undefined,
      downtimeEnd: serviceType === 'breakdown' ? downtimeEnd : undefined,
      vendorId: vendorId || activeAmcContract?.vendorId || undefined,
      technicianVendor: selVendor ? selVendor.name : amcVendor ? amcVendor.name : technicianVendor || 'In-House / Direct',
      amcVisitScheduleId: amcVisitScheduleId || undefined,
      spares,
      sparesCost: sparesTotal,
      laborCost: Number(laborCost) || 0,
      otherCost: Number(otherCost) || 0,
      totalCost,
      batteryId: newBattery ? newBattery.id : editingRecord?.batteryId,
      nextServiceDueDate: nextServiceDueDate || undefined,
      nextServiceDueHours: nextServiceDueHours ? parseFloat(nextServiceDueHours) : undefined,
      nextServiceDueMeter: nextServiceDueHours || undefined,
      attachmentUrls,
      enteredBy: userRole === 'operator' ? 'Operator' : 'Admin',
      createdAt: editingRecord?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      status: 'completed',
    };

    // Prepare genset patch
    const updatedGensetPatch: Partial<Genset> = {};
    if (parsedMeter > (selectedGenset?.currentRunningHours || 0)) {
      updatedGensetPatch.currentRunningHours = parsedMeter;
    }
    if (nextServiceDueDate) {
      updatedGensetPatch.nextServiceDueDate = nextServiceDueDate;
    }
    if (nextServiceDueHours) {
      updatedGensetPatch.nextServiceDueHours = parseFloat(nextServiceDueHours);
    }

    onSave(recordToSave, newBattery, updatedGensetPatch);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 z-50 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full max-h-[92vh] flex flex-col border border-slate-200 overflow-hidden font-sans my-auto">
        {/* Header */}
        <div className="bg-slate-900 text-white p-4 sm:px-6 flex items-center justify-between shrink-0">
          <div className="flex items-center space-x-2.5">
            <div className="p-2 bg-blue-600 rounded-lg">
              <Wrench className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold">
                {editingRecord ? 'Edit Service Record' : 'Record Generator Service & Maintenance'}
              </h2>
              <p className="text-[11px] text-slate-400">
                Log regular service, breakdown, oil change, or battery installation
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 overflow-y-auto text-xs text-slate-800">
          {/* Top Row: Genset & Service Type */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Select Generator (DG Set) *</label>
              <select
                required
                disabled={isOperator}
                value={gensetId}
                onChange={e => setGensetId(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 font-medium focus:ring-2 focus:ring-blue-500 disabled:bg-slate-100"
              >
                {gensets.map(g => (
                  <option key={g.id} value={g.id}>
                    {g.dgTag ? `${g.dgTag} - ` : ''}{g.siteName} ({g.capacity})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Service Event Type *</label>
              <select
                required
                value={serviceType}
                onChange={e => setServiceType(e.target.value as ServiceType)}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 font-bold focus:ring-2 focus:ring-blue-500"
              >
                <option value="regular_service">Regular Service (A-Check)</option>
                <option value="oil_service">Lube Oil & Filter Change (B-Check)</option>
                <option value="breakdown">Breakdown Repair / Fault Fix</option>
                <option value="battery_change">Starter Battery Replacement</option>
                <option value="major_overhaul">Major Overhaul / Engine Repair</option>
                <option value="amc_visit">AMC Inspection Visit</option>
                <option value="load_test">Load & Performance Test</option>
                <option value="spares_change">Spares / Hose Replacement</option>
                <option value="other">Other Maintenance</option>
              </select>
            </div>
          </div>

          {/* AMC Contract Link Banner (If generator has active contract or service is amc_visit) */}
          {activeAmcContract && (
            <div className="bg-indigo-50/80 border border-indigo-200 rounded-xl p-3.5 space-y-2 animate-fade-in">
              <div className="flex items-center justify-between text-indigo-950 font-extrabold text-xs">
                <div className="flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-indigo-600" />
                  <span>Active AMC Contract: {amcVendor?.name || 'Contractor'}</span>
                </div>
                <span className="text-[10px] uppercase font-extrabold bg-indigo-200 text-indigo-900 px-2 py-0.5 rounded">
                  {pendingAmcVisits.length} Pending Visit(s)
                </span>
              </div>

              {pendingAmcVisits.length > 0 ? (
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Match with Scheduled AMC Visit Due Date:
                  </label>
                  <select
                    value={amcVisitScheduleId}
                    onChange={e => setAmcVisitScheduleId(e.target.value)}
                    className="w-full p-2 bg-white border border-indigo-300 rounded-lg text-slate-900 font-bold focus:ring-2 focus:ring-indigo-500 text-xs"
                  >
                    <option value="">-- Unlinked Service Event --</option>
                    {pendingAmcVisits.map((v, i) => {
                      const isOverdue = v.dueDate < new Date().toISOString().split('T')[0];
                      return (
                        <option key={v.id} value={v.id}>
                          Visit #{i + 1} • Due Date: {v.dueDate} {isOverdue ? '⚠️ (OVERDUE)' : ''}
                        </option>
                      );
                    })}
                  </select>
                  <p className="text-[10.5px] text-indigo-700 font-medium mt-1">
                    Saving will automatically mark this scheduled visit as completed on the AMC tracker.
                  </p>
                </div>
              ) : (
                <p className="text-[11px] text-indigo-700 font-medium">
                  All scheduled visits for this generator's contract period have been logged/completed.
                </p>
              )}
            </div>
          )}

          {/* Date, Meter Reading, Vendor */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Service Date *</label>
              <input
                type="date"
                required
                value={date}
                onChange={e => setDate(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:ring-2 focus:ring-blue-500 font-mono"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Meter Reading (Hours) *</label>
              <input
                type="number"
                step="0.1"
                required
                value={meterReading}
                onChange={e => setMeterReading(e.target.value)}
                placeholder="e.g. 1420.5"
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 font-mono font-bold focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="font-bold text-slate-700">Vendor / Technician</label>
                <button
                  type="button"
                  onClick={() => setShowQuickVendorModal(true)}
                  className="text-[11px] text-blue-600 font-bold hover:underline"
                >
                  + Add Vendor
                </button>
              </div>
              <select
                value={vendorId}
                onChange={e => {
                  setVendorId(e.target.value);
                  const v = vendors.find(x => x.id === e.target.value);
                  if (v) setTechnicianVendor(v.name);
                }}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:ring-2 focus:ring-blue-500"
              >
                <option value="">-- Direct / In-House Technician --</option>
                {vendors.map(v => (
                  <option key={v.id} value={v.id}>{v.name}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Breakdown Specific Fields */}
          {serviceType === 'breakdown' && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl space-y-3">
              <div className="flex items-center space-x-2 text-red-800 font-bold text-xs">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Breakdown & Downtime Details</span>
              </div>

              <div>
                <label className="block font-bold text-red-900 mb-1">Nature of Complaint / Fault Cause *</label>
                <input
                  type="text"
                  required
                  value={complaintOrReason}
                  onChange={e => setComplaintOrReason(e.target.value)}
                  placeholder="e.g. Low lube oil pressure alarm, radiator leak, starter motor fail..."
                  className="w-full p-2.5 bg-white border border-red-300 rounded-lg text-slate-900 focus:ring-2 focus:ring-red-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Downtime Start Time</label>
                  <input
                    type="datetime-local"
                    value={downtimeStart}
                    onChange={e => setDowntimeStart(e.target.value)}
                    className="w-full p-2 bg-white border border-slate-200 rounded-lg text-slate-900 focus:ring-2 focus:ring-red-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Restoration / End Time</label>
                  <input
                    type="datetime-local"
                    value={downtimeEnd}
                    onChange={e => setDowntimeEnd(e.target.value)}
                    className="w-full p-2 bg-white border border-slate-200 rounded-lg text-slate-900 focus:ring-2 focus:ring-red-500"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Battery Change Sub-Form */}
          {serviceType === 'battery_change' && (
            <div className="p-3.5 bg-purple-50 border border-purple-200 rounded-xl space-y-3">
              <div className="flex items-center space-x-2 text-purple-900 font-bold text-xs">
                <BatteryIcon className="w-4 h-4 shrink-0" />
                <span>New Starter Battery Specifications (Will update Battery Master)</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1 text-xs">Make / Brand</label>
                  <input
                    type="text"
                    value={batteryMake}
                    onChange={e => setBatteryMake(e.target.value)}
                    placeholder="Exide / Amaron"
                    className="w-full p-2 bg-white border border-purple-200 rounded-lg text-slate-900 font-medium text-xs"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1 text-xs">Capacity (Ah)</label>
                  <input
                    type="number"
                    value={batteryAh}
                    onChange={e => setBatteryAh(parseFloat(e.target.value) || 0)}
                    placeholder="180"
                    className="w-full p-2 bg-white border border-purple-200 rounded-lg text-slate-900 font-bold text-xs"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1 text-xs">Voltage (V)</label>
                  <input
                    type="number"
                    value={batteryVoltage}
                    onChange={e => setBatteryVoltage(parseFloat(e.target.value) || 0)}
                    placeholder="12"
                    className="w-full p-2 bg-white border border-purple-200 rounded-lg text-slate-900 font-bold text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 border-t border-purple-200/60">
                <div>
                  <label className="block font-bold text-slate-700 mb-1 text-xs">Warranty Terms</label>
                  <select
                    value={batteryWarrantyType}
                    onChange={e => setBatteryWarrantyType(e.target.value as 'full_only' | 'full_plus_prorata' | 'none')}
                    className="w-full p-2 bg-white border border-purple-200 rounded-lg text-slate-900 font-bold text-xs"
                  >
                    <option value="full_only">Full Replacement Only</option>
                    <option value="full_plus_prorata">Full + Prorata Warranty</option>
                    <option value="none">No Warranty / Unspecified</option>
                  </select>
                </div>

                {batteryWarrantyType !== 'none' && (
                  <div>
                    <label className="block font-bold text-slate-700 mb-1 text-xs">Full Free Replacement (Months)</label>
                    <input
                      type="number"
                      value={batteryWarrantyFullMonths}
                      onChange={e => setBatteryWarrantyFullMonths(parseFloat(e.target.value) || 0)}
                      placeholder="24"
                      className="w-full p-2 bg-white border border-purple-200 rounded-lg text-slate-900 font-bold text-xs"
                    />
                  </div>
                )}

                {batteryWarrantyType === 'full_plus_prorata' && (
                  <div>
                    <label className="block font-bold text-slate-700 mb-1 text-xs">Additional Prorata (Months)</label>
                    <input
                      type="number"
                      value={batteryWarrantyProrataMonths}
                      onChange={e => setBatteryWarrantyProrataMonths(parseFloat(e.target.value) || 0)}
                      placeholder="12"
                      className="w-full p-2 bg-white border border-purple-200 rounded-lg text-slate-900 font-bold text-xs"
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Detailed Work Done */}
          <div>
            <label className="block font-bold text-slate-700 mb-1">Work Done & Observations *</label>
            <textarea
              required
              rows={3}
              value={workDone}
              onChange={e => setWorkDone(e.target.value)}
              placeholder="e.g. Replaced lube oil & oil filter, cleaned air filter element, checked battery gravity (1.260), voltage on load 12.4V. No leaks found."
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Spares Used Table */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="font-bold text-slate-800 flex items-center space-x-1.5">
                <Wrench className="w-3.5 h-3.5 text-indigo-600" />
                <span>Spare Parts Consumed</span>
              </label>
              <button
                type="button"
                onClick={handleAddSpareRow}
                className="flex items-center space-x-1 text-xs text-blue-600 font-bold hover:underline cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>+ Add Spare Item</span>
              </button>
            </div>

            {spares.length === 0 ? (
              <div className="p-3 bg-slate-50 border border-dashed border-slate-200 rounded-lg text-center text-slate-400">
                No spare parts added to this job. Click "+ Add Spare Item" if filters/oils/parts were used.
              </div>
            ) : (
              <div className="space-y-2">
                {spares.map((s, idx) => (
                  <div key={s.id || idx} className="grid grid-cols-12 gap-2 items-center bg-slate-50 p-2 rounded-lg border border-slate-200">
                    <div className="col-span-5">
                      <select
                        value={s.sparePartId || ''}
                        onChange={e => handleSelectSparePart(idx, e.target.value)}
                        className="w-full p-1.5 bg-white border border-slate-200 rounded text-slate-900 text-xs font-medium"
                      >
                        <option value="">-- Select Master Spare --</option>
                        {spareParts.map(p => (
                          <option key={p.id} value={p.id}>{p.name} (₹{p.lastUnitPrice})</option>
                        ))}
                      </select>
                    </div>

                    <div className="col-span-2">
                      <input
                        type="number"
                        min="0.1"
                        step="0.1"
                        placeholder="Qty"
                        value={s.quantity}
                        onChange={e => handleUpdateSpareRow(idx, 'quantity', parseFloat(e.target.value) || 0)}
                        className="w-full p-1.5 bg-white border border-slate-200 rounded text-slate-900 font-bold text-center"
                      />
                    </div>

                    <div className="col-span-2">
                      <input
                        type="number"
                        min="0"
                        step="1"
                        placeholder="Unit ₹"
                        value={s.unitPrice}
                        onChange={e => handleUpdateSpareRow(idx, 'unitPrice', parseFloat(e.target.value) || 0)}
                        className="w-full p-1.5 bg-white border border-slate-200 rounded text-slate-900 font-bold text-right"
                      />
                    </div>

                    <div className="col-span-2 font-bold text-right text-slate-900">
                      ₹{(s.totalAmount || 0).toLocaleString('en-IN')}
                    </div>

                    <div className="col-span-1 text-right">
                      <button
                        type="button"
                        onClick={() => handleRemoveSpareRow(idx)}
                        className="p-1 text-slate-400 hover:text-red-600 rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Costs Breakdown Row */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 bg-slate-100 p-3.5 rounded-xl border border-slate-200">
            <div>
              <label className="block text-[11px] font-bold text-slate-600">Spares Subtotal</label>
              <div className="text-sm font-black text-slate-800">
                ₹{sparesTotal.toLocaleString('en-IN')}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600">Labor / Tech Charges (₹)</label>
              <input
                type="number"
                min="0"
                value={laborCost}
                onChange={e => setLaborCost(parseFloat(e.target.value) || 0)}
                className="w-full p-1.5 bg-white border border-slate-300 rounded font-bold text-slate-900"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600">Other / Freight (₹)</label>
              <input
                type="number"
                min="0"
                value={otherCost}
                onChange={e => setOtherCost(parseFloat(e.target.value) || 0)}
                className="w-full p-1.5 bg-white border border-slate-300 rounded font-bold text-slate-900"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-blue-900">Total Service Expense</label>
              <div className="text-base font-black text-blue-700">
                ₹{totalCost.toLocaleString('en-IN')}
              </div>
            </div>
          </div>

          {/* Next Due Parameters */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-amber-50/60 border border-amber-200/80 rounded-xl">
            <div>
              <label className="block font-bold text-amber-900 mb-1">Next Service Due Date</label>
              <input
                type="date"
                value={nextServiceDueDate}
                onChange={e => setNextServiceDueDate(e.target.value)}
                className="w-full p-2 bg-white border border-amber-200 rounded-lg text-slate-900 font-mono"
              />
            </div>

            <div>
              <label className="block font-bold text-amber-900 mb-1">Next Service Due Meter (Hours)</label>
              <input
                type="number"
                value={nextServiceDueHours}
                onChange={e => setNextServiceDueHours(e.target.value)}
                placeholder="e.g. 1670 (usually +250 hrs)"
                className="w-full p-2 bg-white border border-amber-200 rounded-lg text-slate-900 font-mono font-bold"
              />
            </div>
          </div>

          {/* Job Card Photo / Attachments */}
          <div className="space-y-2">
            <label className="font-bold text-slate-700 flex items-center space-x-1.5">
              <Paperclip className="w-3.5 h-3.5 text-slate-500" />
              <span>Job Card / Invoice Image URLs</span>
            </label>
            <div className="flex space-x-2">
              <input
                type="text"
                value={attachmentInput}
                onChange={e => setAttachmentInput(e.target.value)}
                placeholder="Paste image URL or file link..."
                className="flex-1 p-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
              />
              <button
                type="button"
                onClick={handleAddAttachment}
                className="px-3 py-2 bg-slate-800 hover:bg-slate-900 text-white font-bold rounded-lg cursor-pointer"
              >
                Attach
              </button>
            </div>
            {attachmentUrls.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {attachmentUrls.map((url, i) => (
                  <div key={i} className="flex items-center space-x-1 px-2.5 py-1 bg-slate-100 rounded-lg text-slate-700 font-mono text-[11px] border border-slate-200">
                    <span className="truncate max-w-[180px]">{url}</span>
                    <button type="button" onClick={() => handleRemoveAttachment(i)} className="text-red-500 hover:text-red-700 ml-1">
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Footer Submit Bar */}
          <div className="flex items-center justify-end space-x-3 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl cursor-pointer transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-md transition-all cursor-pointer flex items-center space-x-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Save Service Record</span>
            </button>
          </div>
        </form>
      </div>

      {/* Quick Add Vendor Sub-Modal */}
      {showQuickVendorModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-60">
          <div className="bg-white rounded-2xl p-5 max-w-sm w-full space-y-3 shadow-xl border border-slate-200">
            <h4 className="font-bold text-slate-900 text-sm">Quick Add New Vendor</h4>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Vendor Name *</label>
              <input
                type="text"
                required
                value={newVendorName}
                onChange={e => setNewVendorName(e.target.value)}
                placeholder="e.g. Salem Diesel Tech"
                className="w-full p-2 bg-slate-50 border border-slate-200 rounded text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Phone Number</label>
              <input
                type="text"
                value={newVendorPhone}
                onChange={e => setNewVendorPhone(e.target.value)}
                placeholder="+91 90000 00000"
                className="w-full p-2 bg-slate-50 border border-slate-200 rounded text-xs"
              />
            </div>
            <div className="flex justify-end space-x-2 pt-2">
              <button
                type="button"
                onClick={() => setShowQuickVendorModal(false)}
                className="px-3 py-1.5 bg-slate-100 text-slate-700 rounded font-bold text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleCreateQuickVendor}
                className="px-3 py-1.5 bg-blue-600 text-white rounded font-bold text-xs"
              >
                Add & Select
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
