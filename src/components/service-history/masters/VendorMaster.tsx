import React, { useState } from 'react';
import { Vendor, ServiceRecord } from '../../../types';
import { Plus, Edit2, Trash2, Search, Building2, Phone, Tag, ShieldCheck } from 'lucide-react';

interface VendorMasterProps {
  vendors: Vendor[];
  serviceRecords: ServiceRecord[];
  onSaveVendor: (vendor: Vendor) => void;
  onDeleteVendor: (vendorId: string) => void;
}

export default function VendorMaster({
  vendors = [],
  serviceRecords = [],
  onSaveVendor,
  onDeleteVendor,
}: VendorMasterProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingVendor, setEditingVendor] = useState<Vendor | null>(null);

  const [formData, setFormData] = useState<Partial<Vendor>>({
    name: '',
    type: 'authorized_dealer',
    contactNumber: '',
    specialization: '',
    notes: '',
  });

  const handleOpenAdd = () => {
    setEditingVendor(null);
    setFormData({
      name: '',
      type: 'authorized_dealer',
      contactNumber: '',
      specialization: '',
      notes: '',
    });
    setShowModal(true);
  };

  const handleOpenEdit = (v: Vendor) => {
    setEditingVendor(v);
    setFormData({ ...v });
    setShowModal(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name?.trim()) return;

    const vendorToSave: Vendor = {
      id: editingVendor ? editingVendor.id : `v-${Date.now()}`,
      name: formData.name.trim(),
      type: formData.type || 'authorized_dealer',
      contactNumber: formData.contactNumber || '',
      specialization: formData.specialization || '',
      notes: formData.notes || '',
    };

    onSaveVendor(vendorToSave);
    setShowModal(false);
  };

  const handleDelete = (vendorId: string, name: string) => {
    const isReferenced = serviceRecords.some(r => r.vendorId === vendorId);
    if (isReferenced) {
      alert(`Cannot delete vendor "${name}" because it is referenced in historical service records. Keep it for audit logs.`);
      return;
    }
    if (confirm(`Are you sure you want to delete vendor "${name}"?`)) {
      onDeleteVendor(vendorId);
    }
  };

  const filtered = vendors.filter(v => 
    v.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (v.specialization && v.specialization.toLowerCase().includes(searchTerm.toLowerCase())) ||
    (v.contactNumber && v.contactNumber.includes(searchTerm))
  );

  return (
    <div className="space-y-4">
      {/* Search & Actions Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search vendors or contact..."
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
          <span>Add Service Vendor</span>
        </button>
      </div>

      {/* Vendor Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 text-slate-600 border-b border-slate-200 uppercase font-semibold">
                <th className="py-3 px-4">Vendor Name</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Contact Number</th>
                <th className="py-3 px-4">Specialization</th>
                <th className="py-3 px-4">Jobs Executed</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-8 text-slate-400 font-medium">
                    No vendors found. Click "Add Service Vendor" to create one.
                  </td>
                </tr>
              ) : (
                filtered.map(v => {
                  const jobCount = serviceRecords.filter(r => r.vendorId === v.id).length;
                  return (
                    <tr key={v.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 font-bold text-slate-900 flex items-center space-x-2">
                        <Building2 className="w-4 h-4 text-blue-600 shrink-0" />
                        <span>{v.name}</span>
                      </td>
                      <td className="py-3 px-4">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          v.type === 'authorized_dealer' ? 'bg-emerald-100 text-emerald-800' :
                          v.type === 'amc_contractor' ? 'bg-indigo-100 text-indigo-800' :
                          'bg-amber-100 text-amber-800'
                        }`}>
                          {v.type.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        {v.contactNumber ? (
                          <span className="flex items-center space-x-1">
                            <Phone className="w-3 h-3 text-slate-400" />
                            <span>{v.contactNumber}</span>
                          </span>
                        ) : '—'}
                      </td>
                      <td className="py-3 px-4 text-slate-600">{v.specialization || '—'}</td>
                      <td className="py-3 px-4 font-semibold text-slate-900">{jobCount} jobs</td>
                      <td className="py-3 px-4 text-right space-x-2">
                        <button
                          onClick={() => handleOpenEdit(v)}
                          className="p-1 text-slate-500 hover:text-blue-600 rounded transition-colors"
                          title="Edit Vendor"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(v.id, v.name)}
                          className="p-1 text-slate-500 hover:text-red-600 rounded transition-colors"
                          title="Delete Vendor"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Vendor Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 space-y-4 border border-slate-200">
            <h3 className="text-base font-bold text-slate-900 flex items-center space-x-2 border-b border-slate-100 pb-3">
              <Building2 className="w-5 h-5 text-blue-600" />
              <span>{editingVendor ? 'Edit Vendor' : 'Add New Service Vendor'}</span>
            </h3>

            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Vendor / Agency Name *</label>
                <input
                  type="text"
                  required
                  value={formData.name || ''}
                  onChange={e => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. Kirloskar Care South Dealer"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Vendor Type</label>
                <select
                  value={formData.type || 'authorized_dealer'}
                  onChange={e => setFormData({ ...formData, type: e.target.value as any })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:ring-2 focus:ring-blue-500"
                >
                  <option value="authorized_dealer">OEM Authorized Dealer</option>
                  <option value="amc_contractor">AMC Maintenance Contractor</option>
                  <option value="individual_technician">Individual Technician</option>
                  <option value="other">Other Vendor</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Contact Number</label>
                <input
                  type="text"
                  value={formData.contactNumber || ''}
                  onChange={e => setFormData({ ...formData, contactNumber: e.target.value })}
                  placeholder="+91 98400 00000"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Specialization / Make</label>
                <input
                  type="text"
                  value={formData.specialization || ''}
                  onChange={e => setFormData({ ...formData, specialization: e.target.value })}
                  placeholder="e.g. Kirloskar / Ashok Leyland / Stamford AVR"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Notes / Address</label>
                <textarea
                  rows={2}
                  value={formData.notes || ''}
                  onChange={e => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="Special instructions or address..."
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:ring-2 focus:ring-blue-500"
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
                  Save Vendor
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
