import React, { useState } from 'react';
import { AppDatabase, GensetSparePart, Genset, Vendor, SiteExpense } from '../../types';
import { Wrench, Search, Plus, X, ShieldAlert, ShieldCheck, Download, Edit3, Trash2, Building2, Landmark, CheckCircle2, AlertCircle } from 'lucide-react';

interface GensetComponentsTrackerProps {
  db: AppDatabase;
  onUpdateDb: (updatedDb: AppDatabase) => void;
  userRole?: 'admin' | 'operator';
  operatorGensetId?: string;
}

const COMMON_PART_TYPES = [
  'Alternator',
  'Radiator',
  'Starter Motor',
  'Control/AMF Card',
  'Injector Pump',
  'Turbocharger',
  'Water Pump',
  'AVR Card',
  'Electronic Governor',
  'Battery Charger',
  'Fuel Transfer Pump',
  'Other DG Component'
];

export default function GensetComponentsTracker({
  db,
  onUpdateDb,
  userRole = 'admin',
  operatorGensetId,
}: GensetComponentsTrackerProps) {
  const isOperator = userRole === 'operator' && !!operatorGensetId;

  const components: GensetSparePart[] = db.gensetSpareParts || [];
  const gensets: Genset[] = db.gensets || [];
  const vendors: Vendor[] = db.vendors || [];
  const siteExpenses: SiteExpense[] = db.siteExpenses || [];

  // Filter States
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedGensetId, setSelectedGensetId] = useState<string>(
    isOperator ? operatorGensetId : 'all'
  );
  const [selectedPartType, setSelectedPartType] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'replaced' | 'scrapped'>('active');

  // Modal States
  const [showModal, setShowModal] = useState(false);
  const [editingComponent, setEditingComponent] = useState<GensetSparePart | null>(null);

  // Form States
  const [gensetId, setGensetId] = useState<string>(operatorGensetId || gensets[0]?.id || '');
  const [partType, setPartType] = useState<string>('Alternator');
  const [customPartType, setCustomPartType] = useState<string>('');
  const [make, setMake] = useState<string>('');
  const [spec, setSpec] = useState<string>('');
  const [cost, setCost] = useState<number>(0);
  const [vendorId, setVendorId] = useState<string>('');
  const [installDate, setInstallDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [warrantyType, setWarrantyType] = useState<'full_only' | 'full_plus_prorata' | 'none'>('full_only');
  const [warrantyMonths, setWarrantyMonths] = useState<number>(12);
  const [status, setStatus] = useState<'active' | 'replaced' | 'scrapped'>('active');
  const [autoCreateExpense, setAutoCreateExpense] = useState<boolean>(true);

  // Inline Quick Vendor Modal
  const [showQuickVendor, setShowQuickVendor] = useState(false);
  const [quickVendorName, setQuickVendorName] = useState('');
  const [quickVendorType, setQuickVendorType] = useState<Vendor['type']>('authorized_dealer');
  const [quickVendorPhone, setQuickVendorPhone] = useState('');

  // Open modal for new component
  const handleOpenAddModal = () => {
    setEditingComponent(null);
    setGensetId(operatorGensetId || gensets[0]?.id || '');
    setPartType('Alternator');
    setCustomPartType('');
    setMake('');
    setSpec('');
    setCost(0);
    setVendorId('');
    setInstallDate(new Date().toISOString().split('T')[0]);
    setWarrantyType('full_only');
    setWarrantyMonths(12);
    setStatus('active');
    setAutoCreateExpense(true);
    setShowModal(true);
  };

  // Open modal for editing
  const handleOpenEditModal = (comp: GensetSparePart) => {
    setEditingComponent(comp);
    setGensetId(comp.gensetId);
    if (COMMON_PART_TYPES.includes(comp.partType)) {
      setPartType(comp.partType);
      setCustomPartType('');
    } else {
      setPartType('Other DG Component');
      setCustomPartType(comp.partType);
    }
    setMake(comp.make || '');
    setSpec(comp.spec || '');
    setCost(comp.cost || 0);
    setVendorId(comp.vendorId || '');
    setInstallDate(comp.installDate || new Date().toISOString().split('T')[0]);
    setWarrantyType(comp.warrantyType || 'none');
    setWarrantyMonths(comp.warrantyMonths || 0);
    setStatus(comp.status || 'active');
    setAutoCreateExpense(false);
    setShowModal(true);
  };

  // Quick save vendor
  const handleSaveQuickVendor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickVendorName.trim()) return;

    const newVendor: Vendor = {
      id: `v-${Date.now()}`,
      name: quickVendorName.trim(),
      type: quickVendorType,
      contactNumber: quickVendorPhone.trim(),
    };

    onUpdateDb({
      ...db,
      vendors: [...vendors, newVendor],
    });

    setVendorId(newVendor.id);
    setQuickVendorName('');
    setQuickVendorPhone('');
    setShowQuickVendor(false);
  };

  // Save Component
  const handleSaveComponent = (e: React.FormEvent) => {
    e.preventDefault();
    const finalPartType = partType === 'Other DG Component' && customPartType.trim() 
      ? customPartType.trim() 
      : partType;

    const selectedGenset = gensets.find(g => g.id === gensetId);
    const componentId = editingComponent?.id || `gcomp-${Date.now()}`;

    const savedComp: GensetSparePart = {
      id: componentId,
      gensetId,
      partType: finalPartType,
      make: make.trim() || undefined,
      spec: spec.trim() || undefined,
      cost: Number(cost) || 0,
      vendorId: vendorId || undefined,
      installDate,
      warrantyType,
      warrantyMonths: Number(warrantyMonths) || 0,
      status,
    };

    const updatedComponents = [...components];
    if (editingComponent) {
      const idx = updatedComponents.findIndex(c => c.id === editingComponent.id);
      if (idx >= 0) updatedComponents[idx] = savedComp;
      else updatedComponents.push(savedComp);
    } else {
      updatedComponents.unshift(savedComp);
    }

    // Auto Create Site Expense if checked
    let updatedExpenses = [...siteExpenses];
    if (autoCreateExpense && cost > 0 && selectedGenset) {
      const targetSiteId = selectedGenset.siteId || selectedGenset.id;
      const newExpense: SiteExpense = {
        id: `se-gcomp-${componentId}`,
        siteId: targetSiteId,
        type: 'genset_spare',
        linkedGensetSparePartId: componentId,
        description: `Genset Component: ${finalPartType} (${make || 'Major Part'}) - DG: ${selectedGenset.siteName}`,
        amount: Number(cost) || 0,
        date: installDate,
        vendorId: vendorId || undefined,
      };

      const existingExpIdx = updatedExpenses.findIndex(e => e.linkedGensetSparePartId === componentId);
      if (existingExpIdx >= 0) {
        updatedExpenses[existingExpIdx] = newExpense;
      } else {
        updatedExpenses.unshift(newExpense);
      }
    }

    onUpdateDb({
      ...db,
      gensetSpareParts: updatedComponents,
      siteExpenses: updatedExpenses,
    });

    setShowModal(false);
  };

  // Delete component
  const handleDeleteComponent = (id: string) => {
    if (!window.confirm('Are you sure you want to delete this Genset Component record?')) return;
    
    const updated = components.filter(c => c.id !== id);
    const updatedExps = siteExpenses.filter(e => e.linkedGensetSparePartId !== id);
    onUpdateDb({
      ...db,
      gensetSpareParts: updated,
      siteExpenses: updatedExps,
    });
  };

  // Filtered List
  const filteredComponents = components.filter(c => {
    if (selectedGensetId !== 'all' && c.gensetId !== selectedGensetId) return false;
    if (statusFilter !== 'all' && c.status !== statusFilter) return false;
    if (selectedPartType !== 'all' && c.partType.toLowerCase() !== selectedPartType.toLowerCase()) return false;

    if (searchTerm) {
      const g = gensets.find(item => item.id === c.gensetId);
      const v = vendors.find(item => item.id === c.vendorId);
      const term = searchTerm.toLowerCase();
      const matchText = `${c.partType} ${c.make || ''} ${c.spec || ''} ${g?.siteName || ''} ${g?.dgTag || ''} ${v?.name || ''}`.toLowerCase();
      if (!matchText.includes(term)) return false;
    }

    return true;
  });

  // Calculate stats
  const totalActiveComponents = components.filter(c => c.status === 'active').length;
  const totalComponentSpend = components.reduce((acc, c) => acc + (c.cost || 0), 0);

  const handleExportCSV = () => {
    let csv = `Genset Major Components Audit\n`;
    csv += `Site / DG Tag,Part Type,Make,Specification,Cost,Install Date,Warranty,Vendor,Status\n`;

    filteredComponents.forEach(c => {
      const g = gensets.find(item => item.id === c.gensetId);
      const v = vendors.find(item => item.id === c.vendorId);
      csv += `"${g?.siteName || 'Unknown Site'}","${c.partType}","${c.make || ''}","${c.spec || ''}",${c.cost},"${c.installDate}","${c.warrantyMonths || 0} months","${v?.name || 'N/A'}","${c.status}"\n`;
    });

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Genset_Components_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
  };

  return (
    <div className="space-y-6">
      {/* Top Banner & Stats */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900 text-white p-5 rounded-2xl shadow-sm border border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 bg-indigo-500/20 text-indigo-400 rounded-xl border border-indigo-500/30">
              <Wrench className="h-5 w-5" />
            </span>
            <h2 className="text-lg font-black tracking-tight text-white">Genset Major Components</h2>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Track major DG-internal assemblies (alternators, radiators, starter motors, AMF cards, pumps) linked to Gensets.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="bg-slate-800/80 px-3.5 py-2 rounded-xl border border-slate-700 text-right">
            <span className="text-[10px] font-bold text-slate-400 block uppercase tracking-wider">Active Components</span>
            <span className="text-sm font-black text-indigo-400">{totalActiveComponents} Active</span>
          </div>
          <div className="bg-slate-800/80 px-3.5 py-2 rounded-xl border border-slate-700 text-right">
            <span className="text-[10px] font-bold text-slate-400 block uppercase tracking-wider">Total Investment</span>
            <span className="text-sm font-black text-emerald-400">₹{totalComponentSpend.toLocaleString('en-IN')}</span>
          </div>
          <button
            onClick={handleOpenAddModal}
            className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs px-4 py-2.5 rounded-xl shadow-md transition cursor-pointer shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>Install Component</span>
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-1 min-w-[240px]">
          <div className="relative flex-1">
            <Search className="h-4 w-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search components by make, spec, vendor or site..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-lg text-xs font-medium focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {!isOperator && (
            <select
              value={selectedGensetId}
              onChange={(e) => setSelectedGensetId(e.target.value)}
              className="border border-slate-200 rounded-lg px-3 py-2 text-xs font-semibold bg-white text-slate-700"
            >
              <option value="all">All Gensets / Sites</option>
              {gensets.map(g => (
                <option key={g.id} value={g.id}>{g.siteName} ({g.capacity})</option>
              ))}
            </select>
          )}

          <select
            value={selectedPartType}
            onChange={(e) => setSelectedPartType(e.target.value)}
            className="border border-slate-200 rounded-lg px-3 py-2 text-xs font-semibold bg-white text-slate-700"
          >
            <option value="all">All Component Types</option>
            {COMMON_PART_TYPES.map(pt => (
              <option key={pt} value={pt}>{pt}</option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="border border-slate-200 rounded-lg px-3 py-2 text-xs font-semibold bg-white text-slate-700"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active Only</option>
            <option value="replaced">Replaced</option>
            <option value="scrapped">Scrapped</option>
          </select>

          <button
            onClick={handleExportCSV}
            className="flex items-center gap-1 bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-2 rounded-lg text-xs font-bold transition"
          >
            <Download className="h-3.5 w-3.5" />
            <span>CSV</span>
          </button>
        </div>
      </div>

      {/* Components Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        {filteredComponents.length === 0 ? (
          <div className="p-12 text-center text-slate-400 space-y-2">
            <Wrench className="h-10 w-10 mx-auto text-slate-300 stroke-1" />
            <p className="text-sm font-semibold">No DG major components recorded.</p>
            <p className="text-xs text-slate-400">
              Click "+ Install Component" to log major parts like Alternator, Radiator, Control/AMF Card, etc.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                  <th className="py-3 px-4">Component &amp; Spec</th>
                  <th className="py-3 px-4">Assigned Genset / Site</th>
                  <th className="py-3 px-4">Install Date</th>
                  <th className="py-3 px-4">Cost (₹)</th>
                  <th className="py-3 px-4">Vendor / Supplier</th>
                  <th className="py-3 px-4">Warranty</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {filteredComponents.map(comp => {
                  const g = gensets.find(item => item.id === comp.gensetId);
                  const v = vendors.find(item => item.id === comp.vendorId);
                  const hasExpense = siteExpenses.some(e => e.linkedGensetSparePartId === comp.id);

                  return (
                    <tr key={comp.id} className="hover:bg-slate-50/80 transition">
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900 text-sm">{comp.partType}</div>
                        <div className="text-slate-500 text-[11px]">
                          {comp.make ? <span className="font-semibold text-slate-700">{comp.make}</span> : 'Generic'}
                          {comp.spec ? ` • ${comp.spec}` : ''}
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <div className="font-bold text-indigo-900">{g?.siteName || 'Unassigned'}</div>
                        <div className="text-[10px] text-slate-500">
                          {g?.dgTag ? `Tag: ${g.dgTag}` : ''} {g?.capacity ? `(${g.capacity})` : ''}
                        </div>
                      </td>

                      <td className="py-3 px-4 font-mono font-medium text-slate-800">
                        {comp.installDate}
                      </td>

                      <td className="py-3 px-4 font-mono font-bold text-slate-900">
                        ₹{(comp.cost || 0).toLocaleString('en-IN')}
                        {hasExpense && (
                          <span className="ml-1.5 text-[9px] bg-emerald-100 text-emerald-800 font-bold px-1.5 py-0.5 rounded" title="Synced to Site Expense">
                            Site Exp
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4">
                        {v ? (
                          <div className="font-semibold text-slate-800">{v.name}</div>
                        ) : (
                          <span className="text-slate-400 italic">Not specified</span>
                        )}
                      </td>

                      <td className="py-3 px-4">
                        {comp.warrantyType && comp.warrantyType !== 'none' ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-purple-800 bg-purple-50 px-2 py-0.5 rounded border border-purple-200">
                            <ShieldCheck className="h-3 w-3 text-purple-600" />
                            {comp.warrantyMonths || 12} Mos Warranty
                          </span>
                        ) : (
                          <span className="text-slate-400 text-[11px]">None</span>
                        )}
                      </td>

                      <td className="py-3 px-4">
                        {comp.status === 'active' && (
                          <span className="inline-flex items-center gap-1 bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full font-bold text-[10px]">
                            <CheckCircle2 className="h-3 w-3" /> Active
                          </span>
                        )}
                        {comp.status === 'replaced' && (
                          <span className="inline-flex items-center gap-1 bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full font-bold text-[10px]">
                            <AlertCircle className="h-3 w-3" /> Replaced
                          </span>
                        )}
                        {comp.status === 'scrapped' && (
                          <span className="inline-flex items-center gap-1 bg-rose-100 text-rose-800 px-2 py-0.5 rounded-full font-bold text-[10px]">
                            Scrapped
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => handleOpenEditModal(comp)}
                            className="p-1.5 text-slate-400 hover:text-indigo-600 rounded-lg hover:bg-slate-100 transition"
                            title="Edit Component"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteComponent(comp.id)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-slate-100 transition"
                            title="Delete Component"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal for Adding / Editing Component */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto animate-fadeIn">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <span className="p-1.5 bg-indigo-100 text-indigo-700 rounded-lg">
                  <Wrench className="h-4 w-4" />
                </span>
                <h3 className="font-bold text-slate-900 text-base">
                  {editingComponent ? 'Edit Genset Component' : 'Install New Genset Component'}
                </h3>
              </div>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveComponent} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Target Generator / Site *</label>
                <select
                  value={gensetId}
                  onChange={(e) => setGensetId(e.target.value)}
                  className="w-full text-sm rounded-lg border border-slate-200 p-2.5 bg-white font-medium"
                  required
                >
                  {gensets.map(g => (
                    <option key={g.id} value={g.id}>{g.siteName} - {g.capacity} {g.dgTag ? `(${g.dgTag})` : ''}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Component Type *</label>
                  <select
                    value={partType}
                    onChange={(e) => setPartType(e.target.value)}
                    className="w-full text-sm rounded-lg border border-slate-200 p-2.5 bg-white font-medium"
                    required
                  >
                    {COMMON_PART_TYPES.map(pt => (
                      <option key={pt} value={pt}>{pt}</option>
                    ))}
                  </select>
                </div>

                {partType === 'Other DG Component' && (
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Custom Part Type *</label>
                    <input
                      type="text"
                      placeholder="e.g. Solenoid Valve"
                      value={customPartType}
                      onChange={(e) => setCustomPartType(e.target.value)}
                      className="w-full text-sm rounded-lg border border-slate-200 p-2.5"
                      required
                    />
                  </div>
                )}

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Make / Brand</label>
                  <input
                    type="text"
                    placeholder="e.g. Stamford, Leroy Somer, Bosch"
                    value={make}
                    onChange={(e) => setMake(e.target.value)}
                    className="w-full text-sm rounded-lg border border-slate-200 p-2.5"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Specification Details</label>
                <input
                  type="text"
                  placeholder="e.g. 30 KVA, 12V 50A, Heavy Duty Brushless"
                  value={spec}
                  onChange={(e) => setSpec(e.target.value)}
                  className="w-full text-sm rounded-lg border border-slate-200 p-2.5"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Purchase / Install Cost (₹) *</label>
                  <input
                    type="number"
                    value={cost || ''}
                    onChange={(e) => setCost(parseFloat(e.target.value) || 0)}
                    placeholder="e.g. 45000"
                    className="w-full text-sm rounded-lg border border-slate-200 p-2.5 font-mono font-bold"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wide flex justify-between items-center">
                    <span>Vendor / Supplier</span>
                    <button
                      type="button"
                      onClick={() => setShowQuickVendor(true)}
                      className="text-indigo-600 hover:underline text-[10px] font-bold"
                    >
                      + Add New
                    </button>
                  </label>
                  <select
                    value={vendorId}
                    onChange={(e) => setVendorId(e.target.value)}
                    className="w-full text-sm rounded-lg border border-slate-200 p-2.5 bg-white font-medium"
                  >
                    <option value="">-- Direct Purchase / Internal --</option>
                    {vendors.map(v => (
                      <option key={v.id} value={v.id}>{v.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Install Date *</label>
                  <input
                    type="date"
                    value={installDate}
                    onChange={(e) => setInstallDate(e.target.value)}
                    className="w-full text-sm rounded-lg border border-slate-200 p-2.5"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Warranty Term</label>
                  <select
                    value={warrantyType}
                    onChange={(e) => setWarrantyType(e.target.value as any)}
                    className="w-full text-sm rounded-lg border border-slate-200 p-2.5 bg-white"
                  >
                    <option value="none">No Warranty</option>
                    <option value="full_only">Full Warranty</option>
                    <option value="full_plus_prorata">Full + Prorata</option>
                  </select>
                </div>
              </div>

              {warrantyType !== 'none' && (
                <div className="space-y-1 bg-purple-50 p-3 rounded-xl border border-purple-100">
                  <label className="text-xs font-bold text-purple-900 uppercase tracking-wide">Warranty Duration (Months)</label>
                  <input
                    type="number"
                    value={warrantyMonths || ''}
                    onChange={(e) => setWarrantyMonths(parseInt(e.target.value) || 0)}
                    placeholder="12"
                    className="w-full text-sm rounded-lg border border-purple-200 p-2 bg-white font-bold"
                  />
                </div>
              )}

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as any)}
                  className="w-full text-sm rounded-lg border border-slate-200 p-2.5 bg-white"
                >
                  <option value="active">Active (Installed)</option>
                  <option value="replaced">Replaced</option>
                  <option value="scrapped">Scrapped</option>
                </select>
              </div>

              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoCreateExpense}
                    onChange={(e) => setAutoCreateExpense(e.target.checked)}
                    className="rounded border-slate-300 text-indigo-600 h-4 w-4"
                  />
                  <div>
                    <span className="text-xs font-bold text-slate-800 block">Auto-record Site Expense</span>
                    <span className="text-[10px] text-slate-500 block">
                      Feeds component cost directly into the Site's investment &amp; upgrade expense ledger.
                    </span>
                  </div>
                </label>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="flex-1 border border-slate-200 text-slate-600 font-semibold text-sm py-2.5 rounded-lg hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 bg-indigo-600 text-white font-semibold text-sm py-2.5 rounded-lg hover:bg-indigo-700"
                >
                  Save Component
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Vendor Modal */}
      {showQuickVendor && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-sm w-full p-5 shadow-2xl space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h4 className="font-bold text-slate-900 text-sm">Quick Add Vendor</h4>
              <button onClick={() => setShowQuickVendor(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveQuickVendor} className="space-y-3">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase">Vendor / Dealer Name *</label>
                <input
                  type="text"
                  placeholder="e.g. Apex Electricals"
                  value={quickVendorName}
                  onChange={(e) => setQuickVendorName(e.target.value)}
                  className="w-full text-xs rounded border border-slate-200 p-2"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase">Type</label>
                <select
                  value={quickVendorType}
                  onChange={(e) => setQuickVendorType(e.target.value as any)}
                  className="w-full text-xs rounded border border-slate-200 p-2 bg-white"
                >
                  <option value="authorized_dealer">Authorized Dealer</option>
                  <option value="individual_technician">Technician / Contractor</option>
                  <option value="amc_contractor">AMC Contractor</option>
                  <option value="other">Other Supplier</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase">Phone Number</label>
                <input
                  type="text"
                  placeholder="e.g. 98420 00000"
                  value={quickVendorPhone}
                  onChange={(e) => setQuickVendorPhone(e.target.value)}
                  className="w-full text-xs rounded border border-slate-200 p-2"
                />
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowQuickVendor(false)}
                  className="flex-1 border border-slate-200 text-slate-600 font-semibold text-xs py-2 rounded"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 bg-indigo-600 text-white font-semibold text-xs py-2 rounded hover:bg-indigo-700"
                >
                  Save &amp; Select
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
