import React, { useState } from 'react';
import { SparePart, ServiceRecord } from '../../../types';
import { Plus, Edit2, Trash2, Search, Wrench, IndianRupee, Tag } from 'lucide-react';

interface SparePartMasterProps {
  spareParts: SparePart[];
  serviceRecords: ServiceRecord[];
  onSaveSparePart: (part: SparePart) => void;
  onDeleteSparePart: (partId: string) => void;
}

export default function SparePartMaster({
  spareParts = [],
  serviceRecords = [],
  onSaveSparePart,
  onDeleteSparePart,
}: SparePartMasterProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingPart, setEditingPart] = useState<SparePart | null>(null);

  const [formData, setFormData] = useState<Partial<SparePart>>({
    name: '',
    partNumber: '',
    category: 'Filter',
    lastUnitPrice: 0,
  });

  const handleOpenAdd = () => {
    setEditingPart(null);
    setFormData({
      name: '',
      partNumber: '',
      category: 'Filter',
      lastUnitPrice: 0,
    });
    setShowModal(true);
  };

  const handleOpenEdit = (p: SparePart) => {
    setEditingPart(p);
    setFormData({ ...p });
    setShowModal(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name?.trim()) return;

    const partToSave: SparePart = {
      id: editingPart ? editingPart.id : `sp-${Date.now()}`,
      name: formData.name.trim(),
      partNumber: formData.partNumber || '',
      category: formData.category || 'Filter',
      lastUnitPrice: Number(formData.lastUnitPrice) || 0,
    };

    onSaveSparePart(partToSave);
    setShowModal(false);
  };

  const handleDelete = (partId: string, name: string) => {
    const isReferenced = serviceRecords.some(r => 
      (r.spares || []).some(s => s.sparePartId === partId || s.partName.toLowerCase() === name.toLowerCase())
    );
    if (isReferenced) {
      alert(`Cannot delete spare part "${name}" because it is referenced in historical service records. Keep it for audit logs.`);
      return;
    }
    if (confirm(`Are you sure you want to delete spare part "${name}"?`)) {
      onDeleteSparePart(partId);
    }
  };

  const filtered = spareParts.filter(p => 
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (p.partNumber && p.partNumber.toLowerCase().includes(searchTerm.toLowerCase())) ||
    (p.category && p.category.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  return (
    <div className="space-y-4">
      {/* Search & Actions Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search spare parts or part #..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <button
          onClick={handleOpenAdd}
          className="w-full sm:w-auto flex items-center justify-center space-x-2 bg-blue-600 hover:bg-blue-700 text-white font-bold px-4 py-2 rounded-lg text-xs shadow-xs transition-all cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Spare Part</span>
        </button>
      </div>

      {/* Spare Parts Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 text-slate-600 border-b border-slate-200 uppercase font-semibold">
                <th className="py-3 px-4">Part Name</th>
                <th className="py-3 px-4">Part Number</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Default Unit Price (₹)</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center py-8 text-slate-400 font-medium">
                    No spare parts found. Click "Add Spare Part" to create one.
                  </td>
                </tr>
              ) : (
                filtered.map(p => (
                  <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 font-bold text-slate-900 flex items-center space-x-2">
                      <Wrench className="w-4 h-4 text-indigo-600 shrink-0" />
                      <span>{p.name}</span>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-600">{p.partNumber || '—'}</td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                        {p.category || 'General'}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-bold text-slate-900">
                      ₹{(p.lastUnitPrice || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-4 text-right space-x-2">
                      <button
                        onClick={() => handleOpenEdit(p)}
                        className="p-1 text-slate-500 hover:text-blue-600 rounded transition-colors"
                        title="Edit Spare Part"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(p.id, p.name)}
                        className="p-1 text-slate-500 hover:text-red-600 rounded transition-colors"
                        title="Delete Spare Part"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Spare Part Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 space-y-4 border border-slate-200">
            <h3 className="text-base font-bold text-slate-900 flex items-center space-x-2 border-b border-slate-100 pb-3">
              <Wrench className="w-5 h-5 text-indigo-600" />
              <span>{editingPart ? 'Edit Spare Part' : 'Add New Spare Part'}</span>
            </h3>

            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Part Name *</label>
                <input
                  type="text"
                  required
                  value={formData.name || ''}
                  onChange={e => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. Lube Oil Filter (Kirloskar 100 KVA)"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Part Number / OEM Code</label>
                <input
                  type="text"
                  value={formData.partNumber || ''}
                  onChange={e => setFormData({ ...formData, partNumber: e.target.value })}
                  placeholder="e.g. KOEL-40012-A"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Category</label>
                <select
                  value={formData.category || 'Filter'}
                  onChange={e => setFormData({ ...formData, category: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:ring-2 focus:ring-blue-500"
                >
                  <option value="Filter">Filter (Oil / Fuel / Air)</option>
                  <option value="Battery">Battery & Electricals</option>
                  <option value="Oil">Lube Oil & Coolant</option>
                  <option value="Belt">Belt & Hose</option>
                  <option value="Electrical">Control Panel & AVR</option>
                  <option value="Other">Other Spare</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Default Unit Price (₹)</label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={formData.lastUnitPrice || 0}
                  onChange={e => setFormData({ ...formData, lastUnitPrice: parseFloat(e.target.value) || 0 })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:ring-2 focus:ring-blue-500 font-bold"
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg shadow-xs cursor-pointer"
                >
                  Save Spare Part
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
