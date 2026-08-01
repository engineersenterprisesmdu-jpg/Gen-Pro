import React, { useState, useMemo } from 'react';
import {
  AppDatabase,
  AccessoryStock,
  SiteAssetMovementEvent,
  SiteProject,
  SiteExpense,
  Genset,
  Vendor,
  Site
} from '../../types';
import BatteryTracker from '../service-history/battery/BatteryTracker';
import GensetComponentsTracker from '../service-history/GensetComponentsTracker';
import MasterConfig from '../MasterConfig';
import {
  Package,
  ArrowLeftRight,
  TrendingUp,
  Plus,
  Search,
  X,
  Edit3,
  Trash2,
  Download,
  Printer,
  Building2,
  MapPin,
  CheckCircle2,
  AlertCircle,
  FileText,
  DollarSign,
  Landmark,
  ShieldAlert,
  Calendar,
  Layers,
  Wrench,
  Battery as BatteryIcon
} from 'lucide-react';

interface InventoryAndMovementProps {
  db: AppDatabase;
  onUpdateDb: (updatedDb: AppDatabase) => void;
  userRole?: 'admin' | 'operator';
}

const ACCESSORY_ITEM_TYPES = [
  'AMF Panel',
  'Acoustic Canopy',
  'Cabling Kit & Lug Set',
  'Mobile Trolley / Trailer',
  'External Fuel Tank',
  'Exhaust Piping & Silencer',
  'Manual Changeover Switch',
  'Distribution Board',
  'Other Site Accessory'
];

export default function InventoryAndMovement({
  db,
  onUpdateDb,
  userRole = 'admin',
}: InventoryAndMovementProps) {
  const [activeTab, setActiveTab] = useState<'dgs' | 'batteries' | 'accessories' | 'components' | 'movements' | 'investments'>('accessories');

  // Unified movement list combining siteAssetMovements and legacy gensetMovements
  const allMovements: SiteAssetMovementEvent[] = useMemo(() => {
    const primary = db.siteAssetMovements || [];
    const legacy = (db.gensetMovements || []).map(gm => ({
      ...gm,
      assetType: 'genset' as const,
      assetId: gm.gensetId || gm.assetId,
    }));

    // Merge by ID
    const map = new Map<string, SiteAssetMovementEvent>();
    legacy.forEach(m => map.set(m.id, m));
    primary.forEach(m => map.set(m.id, m));

    return Array.from(map.values()).sort((a, b) => 
      new Date(b.date || b.createdAt).getTime() - new Date(a.date || a.createdAt).getTime()
    );
  }, [db.siteAssetMovements, db.gensetMovements]);

  const accessories: AccessoryStock[] = db.accessories || [];
  const gensets: Genset[] = db.gensets || [];
  const vendors: Vendor[] = db.vendors || [];
  const sites: Site[] = db.sites || [];
  const siteProjects: SiteProject[] = db.siteProjects || [];
  const siteExpenses: SiteExpense[] = db.siteExpenses || [];

  // ==================== ACCESSORY TAB STATES ====================
  const [accSearchTerm, setAccSearchTerm] = useState('');
  const [accStatusFilter, setAccStatusFilter] = useState<string>('all');
  const [showAccModal, setShowAccModal] = useState(false);
  const [editingAcc, setEditingAcc] = useState<AccessoryStock | null>(null);

  // Form states for accessory
  const [accItemType, setAccItemType] = useState('AMF Panel');
  const [accCustomItemType, setAccCustomItemType] = useState('');
  const [accMake, setAccMake] = useState('');
  const [accSpec, setAccSpec] = useState('');
  const [accCost, setAccCost] = useState<number>(0);
  const [accPurchaseDate, setAccPurchaseDate] = useState(new Date().toISOString().split('T')[0]);
  const [accSupplierId, setAccSupplierId] = useState('');
  const [accStatus, setAccStatus] = useState<AccessoryStock['status']>('in_inventory');
  const [accSiteId, setAccSiteId] = useState('');

  // Deploy Modal
  const [deployingAcc, setDeployingAcc] = useState<AccessoryStock | null>(null);
  const [targetDeploySiteId, setTargetDeploySiteId] = useState('');
  const [autoCreateDeployExpense, setAutoCreateDeployExpense] = useState(true);

  // ==================== MOVEMENT TAB STATES ====================
  const [mvSearchTerm, setMvSearchTerm] = useState('');
  const [mvAssetTypeFilter, setMvAssetTypeFilter] = useState<'all' | 'genset' | 'accessory'>('all');
  const [showMvModal, setShowMvModal] = useState(false);

  // Form states for movement
  const [mvAssetType, setMvAssetType] = useState<'genset' | 'accessory'>('genset');
  const [mvAssetId, setMvAssetId] = useState('');
  const [mvEventType, setMvEventType] = useState<SiteAssetMovementEvent['eventType']>('deployed_to_site');
  const [mvDate, setMvDate] = useState(new Date().toISOString().split('T')[0]);
  const [mvFromSiteId, setMvFromSiteId] = useState('');
  const [mvToSiteId, setMvToSiteId] = useState('');
  const [mvReason, setMvReason] = useState('');
  const [mvSaleValue, setMvSaleValue] = useState<number>(0);
  const [mvApprovedBy, setMvApprovedBy] = useState('');
  const [mvDocumentUrl, setMvDocumentUrl] = useState('');

  // ==================== SITE INVESTMENT TAB STATES ====================
  const [invSelectedSiteId, setInvSelectedSiteId] = useState<string>(sites[0]?.id || gensets[0]?.siteId || '');
  const [showProjectModal, setShowProjectModal] = useState(false);
  const [showExpenseModal, setShowExpenseModal] = useState(false);

  // Project form
  const [projTitle, setProjTitle] = useState('');
  const [projStartDate, setProjStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [projNotes, setProjNotes] = useState('');

  // Expense form
  const [expProjectId, setExpProjectId] = useState('');
  const [expType, setExpType] = useState<SiteExpense['type']>('labor');
  const [expDescription, setExpDescription] = useState('');
  const [expAmount, setExpAmount] = useState<number>(0);
  const [expDate, setExpDate] = useState(new Date().toISOString().split('T')[0]);
  const [expVendorId, setExpVendorId] = useState('');

  // Quick Vendor Modal
  const [showQuickVendorModal, setShowQuickVendorModal] = useState(false);
  const [qvName, setQvName] = useState('');
  const [qvPhone, setQvPhone] = useState('');

  // Quick vendor handler
  const handleSaveQuickVendor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!qvName.trim()) return;

    const newVendor: Vendor = {
      id: `v-${Date.now()}`,
      name: qvName.trim(),
      type: 'authorized_dealer',
      contactNumber: qvPhone.trim(),
    };

    onUpdateDb({
      ...db,
      vendors: [...vendors, newVendor],
    });

    if (showAccModal) setAccSupplierId(newVendor.id);
    if (showExpenseModal) setExpVendorId(newVendor.id);

    setQvName('');
    setQvPhone('');
    setShowQuickVendorModal(false);
  };

  // ==================== ACCESSORY HANDLERS ====================
  const handleOpenAddAccModal = () => {
    setEditingAcc(null);
    setAccItemType('AMF Panel');
    setAccCustomItemType('');
    setAccMake('');
    setAccSpec('');
    setAccCost(0);
    setAccPurchaseDate(new Date().toISOString().split('T')[0]);
    setAccSupplierId('');
    setAccStatus('in_inventory');
    setAccSiteId('');
    setShowAccModal(true);
  };

  const handleOpenEditAccModal = (acc: AccessoryStock) => {
    setEditingAcc(acc);
    if (ACCESSORY_ITEM_TYPES.includes(acc.itemType)) {
      setAccItemType(acc.itemType);
      setAccCustomItemType('');
    } else {
      setAccItemType('Other Site Accessory');
      setAccCustomItemType(acc.itemType);
    }
    setAccMake(acc.make || '');
    setAccSpec(acc.spec || '');
    setAccCost(acc.cost || 0);
    setAccPurchaseDate(acc.purchaseDate || new Date().toISOString().split('T')[0]);
    setAccSupplierId(acc.supplierId || '');
    setAccStatus(acc.status || 'in_inventory');
    setAccSiteId(acc.siteId || '');
    setShowAccModal(true);
  };

  const handleSaveAcc = (e: React.FormEvent) => {
    e.preventDefault();
    const finalType = accItemType === 'Other Site Accessory' && accCustomItemType.trim() 
      ? accCustomItemType.trim() 
      : accItemType;

    const accId = editingAcc?.id || `acc-${Date.now()}`;
    const newAcc: AccessoryStock = {
      id: accId,
      itemType: finalType,
      make: accMake.trim() || undefined,
      spec: accSpec.trim() || undefined,
      cost: Number(accCost) || 0,
      purchaseDate: accPurchaseDate,
      supplierId: accSupplierId || undefined,
      status: accStatus,
      siteId: accStatus === 'deployed' ? (accSiteId || undefined) : undefined,
    };

    const updated = [...accessories];
    if (editingAcc) {
      const idx = updated.findIndex(a => a.id === editingAcc.id);
      if (idx >= 0) updated[idx] = newAcc;
      else updated.push(newAcc);
    } else {
      updated.unshift(newAcc);
    }

    onUpdateDb({
      ...db,
      accessories: updated,
    });

    setShowAccModal(false);
  };

  const handleDeleteAcc = (id: string) => {
    if (!window.confirm('Are you sure you want to delete this accessory record?')) return;
    onUpdateDb({
      ...db,
      accessories: accessories.filter(a => a.id !== id),
    });
  };

  // Deploy accessory
  const handleSaveDeploy = (e: React.FormEvent) => {
    e.preventDefault();
    if (!deployingAcc || !targetDeploySiteId) return;

    const targetSite = sites.find(s => s.id === targetDeploySiteId) || db.gensets.find(g => g.id === targetDeploySiteId);
    const siteName = targetSite ? ('name' in targetSite ? targetSite.name : targetSite.siteName) : 'Selected Site';

    // Update Accessory status
    const updatedAccs = accessories.map(a => {
      if (a.id === deployingAcc.id) {
        return {
          ...a,
          status: 'deployed' as const,
          siteId: targetDeploySiteId,
        };
      }
      return a;
    });

    // Record movement
    const mvEvent: SiteAssetMovementEvent = {
      id: `mv-acc-${Date.now()}`,
      assetType: 'accessory',
      assetId: deployingAcc.id,
      eventType: 'deployed_to_site',
      date: new Date().toISOString().split('T')[0],
      toSiteId: targetDeploySiteId,
      toSiteName: siteName,
      reason: `Deployed ${deployingAcc.itemType} to site ${siteName}`,
      createdAt: new Date().toISOString(),
    };

    const updatedMovements = [mvEvent, ...(db.siteAssetMovements || [])];

    // Optional site expense
    let updatedExpenses = [...siteExpenses];
    if (autoCreateDeployExpense && deployingAcc.cost > 0) {
      const exp: SiteExpense = {
        id: `se-acc-${deployingAcc.id}`,
        siteId: targetDeploySiteId,
        type: 'accessory',
        linkedAccessoryId: deployingAcc.id,
        description: `Accessory Deployment: ${deployingAcc.itemType} (${deployingAcc.make || 'Standard'})`,
        amount: deployingAcc.cost,
        date: new Date().toISOString().split('T')[0],
        vendorId: deployingAcc.supplierId,
      };
      updatedExpenses.unshift(exp);
    }

    onUpdateDb({
      ...db,
      accessories: updatedAccs,
      siteAssetMovements: updatedMovements,
      siteExpenses: updatedExpenses,
    });

    setDeployingAcc(null);
  };

  // ==================== MOVEMENT HANDLERS ====================
  const handleSaveMovement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mvAssetId) return;

    const mvId = `mv-${Date.now()}`;
    const fromSite = sites.find(s => s.id === mvFromSiteId) || gensets.find(g => g.id === mvFromSiteId);
    const toSite = sites.find(s => s.id === mvToSiteId) || gensets.find(g => g.id === mvToSiteId);

    const fromSiteName = fromSite ? ('name' in fromSite ? fromSite.name : fromSite.siteName) : undefined;
    const toSiteName = toSite ? ('name' in toSite ? toSite.name : toSite.siteName) : undefined;

    const newMv: SiteAssetMovementEvent = {
      id: mvId,
      assetType: mvAssetType,
      assetId: mvAssetId,
      gensetId: mvAssetType === 'genset' ? mvAssetId : undefined,
      eventType: mvEventType,
      date: mvDate,
      fromSiteId: mvFromSiteId || undefined,
      fromSiteName,
      toSiteId: mvToSiteId || undefined,
      toSiteName,
      reason: mvReason.trim() || undefined,
      saleValue: mvSaleValue || undefined,
      approvedBy: mvApprovedBy.trim() || undefined,
      documentUrl: mvDocumentUrl.trim() || undefined,
      createdAt: new Date().toISOString(),
    };

    // Apply movement logic to target asset status/site
    let updatedGensets = [...gensets];
    let updatedAccessories = [...accessories];

    if (mvAssetType === 'genset') {
      const gIdx = updatedGensets.findIndex(g => g.id === mvAssetId);
      if (gIdx >= 0) {
        if (mvEventType === 'deployed_to_site' || mvEventType === 'transferred') {
          if (toSite) {
            updatedGensets[gIdx] = {
              ...updatedGensets[gIdx],
              siteId: toSite.id,
              siteName: toSiteName || updatedGensets[gIdx].siteName,
            };
          }
        } else if (mvEventType === 'returned_to_inventory') {
          updatedGensets[gIdx] = {
            ...updatedGensets[gIdx],
            siteName: 'Central Yard / Yard Inventory',
          };
        }
      }
    } else {
      const aIdx = updatedAccessories.findIndex(a => a.id === mvAssetId);
      if (aIdx >= 0) {
        if (mvEventType === 'deployed_to_site' || mvEventType === 'transferred') {
          updatedAccessories[aIdx] = {
            ...updatedAccessories[aIdx],
            status: 'deployed',
            siteId: mvToSiteId,
          };
        } else if (mvEventType === 'returned_to_inventory') {
          updatedAccessories[aIdx] = {
            ...updatedAccessories[aIdx],
            status: 'in_inventory',
            siteId: undefined,
          };
        } else if (mvEventType === 'scrapped') {
          updatedAccessories[aIdx] = { ...updatedAccessories[aIdx], status: 'scrapped', siteId: undefined };
        } else if (mvEventType === 'sold') {
          updatedAccessories[aIdx] = { ...updatedAccessories[aIdx], status: 'sold', siteId: undefined };
        }
      }
    }

    const updatedSiteAssetMvs = [newMv, ...(db.siteAssetMovements || [])];
    const updatedGensetMvs = mvAssetType === 'genset' ? [newMv, ...(db.gensetMovements || [])] : db.gensetMovements;

    onUpdateDb({
      ...db,
      gensets: updatedGensets,
      accessories: updatedAccessories,
      siteAssetMovements: updatedSiteAssetMvs,
      gensetMovements: updatedGensetMvs,
    });

    setShowMvModal(false);
  };

  // ==================== SITE INVESTMENT HANDLERS ====================
  const handleSaveProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!projTitle.trim() || !invSelectedSiteId) return;

    const newProj: SiteProject = {
      id: `proj-${Date.now()}`,
      siteId: invSelectedSiteId,
      title: projTitle.trim(),
      startDate: projStartDate,
      status: 'ongoing',
      notes: projNotes.trim() || undefined,
    };

    onUpdateDb({
      ...db,
      siteProjects: [newProj, ...(db.siteProjects || [])],
    });

    setProjTitle('');
    setProjNotes('');
    setShowProjectModal(false);
  };

  const handleSaveExpense = (e: React.FormEvent) => {
    e.preventDefault();
    if (!expDescription.trim() || !invSelectedSiteId) return;

    const newExp: SiteExpense = {
      id: `se-${Date.now()}`,
      siteId: invSelectedSiteId,
      projectId: expProjectId || undefined,
      type: expType,
      description: expDescription.trim(),
      amount: Number(expAmount) || 0,
      date: expDate,
      vendorId: expVendorId || undefined,
    };

    onUpdateDb({
      ...db,
      siteExpenses: [newExp, ...(db.siteExpenses || [])],
    });

    setExpDescription('');
    setExpAmount(0);
    setExpVendorId('');
    setShowExpenseModal(false);
  };

  // Compute Site Investment figures for active site
  const activeSiteObj = sites.find(s => s.id === invSelectedSiteId) || gensets.find(g => g.id === invSelectedSiteId);
  const activeSiteName = activeSiteObj ? ('name' in activeSiteObj ? activeSiteObj.name : activeSiteObj.siteName) : 'Select Site';

  const siteExpensesForSelectedSite = siteExpenses.filter(e => e.siteId === invSelectedSiteId);
  const gensetsAtSelectedSite = gensets.filter(g => g.siteId === invSelectedSiteId || g.id === invSelectedSiteId);

  const totalSiteExpensesCost = siteExpensesForSelectedSite.reduce((acc, e) => acc + (e.amount || 0), 0);
  // Estimate genset capital cost (purchase value / valuation)
  const totalGensetCapitalCost = gensetsAtSelectedSite.reduce((acc, g) => acc + (g.assetValue || g.assetCost || g.purchaseCost || 0), 0);
  const totalCombinedSiteInvestment = totalSiteExpensesCost + totalGensetCapitalCost;

  return (
    <div className="space-y-6">
      {/* Top Banner Navigation */}
      <div className="bg-slate-900 text-white p-5 rounded-2xl shadow-sm border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 bg-blue-500/20 text-blue-400 rounded-xl border border-blue-500/30">
              <Package className="h-5 w-5" />
            </span>
            <h2 className="text-lg font-black tracking-tight text-white">Company Inventory, Asset Movements &amp; Site Investments</h2>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Manage site accessories, track full asset relocation lifecycle, and audit site capital investments.
          </p>
        </div>

        {/* Subtab Switcher */}
        <div className="flex bg-slate-800 p-1 rounded-xl gap-1 text-xs font-bold border border-slate-700 overflow-x-auto">
          <button
            onClick={() => setActiveTab('dgs')}
            className={`px-3 py-1.5 rounded-lg transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'dgs' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-400 hover:text-white'
            }`}
          >
            <MapPin className="h-4 w-4" />
            <span>DGs</span>
          </button>

          <button
            onClick={() => setActiveTab('batteries')}
            className={`px-3 py-1.5 rounded-lg transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'batteries' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-400 hover:text-white'
            }`}
          >
            <BatteryIcon className="h-4 w-4 text-purple-300" />
            <span>Batteries</span>
          </button>

          <button
            onClick={() => setActiveTab('accessories')}
            className={`px-3 py-1.5 rounded-lg transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'accessories' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Package className="h-4 w-4" />
            <span>Accessories</span>
          </button>

          <button
            onClick={() => setActiveTab('components')}
            className={`px-3 py-1.5 rounded-lg transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'components' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Wrench className="h-4 w-4 text-amber-300" />
            <span>Genset Components</span>
          </button>

          <button
            onClick={() => setActiveTab('movements')}
            className={`px-3 py-1.5 rounded-lg transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'movements' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-400 hover:text-white'
            }`}
          >
            <ArrowLeftRight className="h-4 w-4" />
            <span>Asset Movements</span>
          </button>

          <button
            onClick={() => setActiveTab('investments')}
            className={`px-3 py-1.5 rounded-lg transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'investments' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-400 hover:text-white'
            }`}
          >
            <TrendingUp className="h-4 w-4" />
            <span>Site Projects &amp; Investments</span>
          </button>
        </div>
      </div>

      {/* TAB: DGS */}
      {activeTab === 'dgs' && (
        <MasterConfig
          db={db}
          onUpdateDb={(updater) => {
            const nextDb = typeof updater === 'function' ? updater(db) : updater;
            onUpdateDb(nextDb);
          }}
          initialSubTab="gensets"
        />
      )}

      {/* TAB: BATTERIES */}
      {activeTab === 'batteries' && (
        <BatteryTracker
          batteries={db.batteries || []}
          gensets={db.gensets || []}
          serviceRecords={db.serviceRecords || []}
          company={db.company}
        />
      )}

      {/* TAB: GENSET COMPONENTS */}
      {activeTab === 'components' && (
        <GensetComponentsTracker
          db={db}
          onUpdateDb={onUpdateDb}
          userRole={userRole}
        />
      )}

      {/* TAB 1: ACCESSORIES STOCK */}
      {activeTab === 'accessories' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-1 min-w-[240px]">
              <div className="relative flex-1">
                <Search className="h-4 w-4 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search accessories by item type, make, spec..."
                  value={accSearchTerm}
                  onChange={(e) => setAccSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-lg text-xs font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={accStatusFilter}
                onChange={(e) => setAccStatusFilter(e.target.value)}
                className="border border-slate-200 rounded-lg px-3 py-2 text-xs font-semibold bg-white text-slate-700"
              >
                <option value="all">All Statuses</option>
                <option value="in_inventory">In Yard Inventory</option>
                <option value="deployed">Deployed at Site</option>
                <option value="scrapped">Scrapped</option>
                <option value="sold">Sold</option>
              </select>

              <button
                onClick={handleOpenAddAccModal}
                className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs px-4 py-2 rounded-lg transition cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Add Accessory</span>
              </button>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            {accessories.length === 0 ? (
              <div className="p-12 text-center text-slate-400 space-y-2">
                <Package className="h-10 w-10 mx-auto text-slate-300 stroke-1" />
                <p className="text-sm font-semibold">No accessories registered in company stock.</p>
                <p className="text-xs text-slate-400">Add panels, canopy units, cabling kits, or trolleys to inventory.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                      <th className="py-3 px-4">Item Type &amp; Make</th>
                      <th className="py-3 px-4">Specification</th>
                      <th className="py-3 px-4">Cost (₹)</th>
                      <th className="py-3 px-4">Supplier</th>
                      <th className="py-3 px-4">Status / Location</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {accessories.filter(a => {
                      if (accStatusFilter !== 'all' && a.status !== accStatusFilter) return false;
                      if (accSearchTerm) {
                        const term = accSearchTerm.toLowerCase();
                        const match = `${a.itemType} ${a.make || ''} ${a.spec || ''}`.toLowerCase();
                        if (!match.includes(term)) return false;
                      }
                      return true;
                    }).map(acc => {
                      const sup = vendors.find(v => v.id === acc.supplierId);
                      const currentSite = sites.find(s => s.id === acc.siteId) || gensets.find(g => g.id === acc.siteId);
                      const siteName = currentSite ? ('name' in currentSite ? currentSite.name : currentSite.siteName) : 'Yard Inventory';

                      return (
                        <tr key={acc.id} className="hover:bg-slate-50 transition">
                          <td className="py-3 px-4">
                            <div className="font-bold text-slate-900 text-sm">{acc.itemType}</div>
                            <div className="text-slate-500 text-[11px]">{acc.make || 'Generic'}</div>
                          </td>

                          <td className="py-3 px-4 text-slate-600">
                            {acc.spec || 'Standard Spec'}
                          </td>

                          <td className="py-3 px-4 font-mono font-bold text-slate-900">
                            ₹{(acc.cost || 0).toLocaleString('en-IN')}
                          </td>

                          <td className="py-3 px-4">
                            {sup ? sup.name : <span className="text-slate-400 italic">N/A</span>}
                          </td>

                          <td className="py-3 px-4">
                            {acc.status === 'in_inventory' && (
                              <span className="inline-flex items-center gap-1 bg-slate-100 text-slate-800 font-bold px-2.5 py-0.5 rounded-full text-[10px]">
                                In Inventory
                              </span>
                            )}
                            {acc.status === 'deployed' && (
                              <div className="space-y-0.5">
                                <span className="inline-flex items-center gap-1 bg-blue-100 text-blue-800 font-bold px-2.5 py-0.5 rounded-full text-[10px]">
                                  Deployed
                                </span>
                                <div className="text-[10px] text-blue-900 font-extrabold flex items-center gap-1">
                                  <MapPin className="h-3 w-3 text-rose-500" /> {siteName}
                                </div>
                              </div>
                            )}
                            {acc.status === 'scrapped' && (
                              <span className="bg-rose-100 text-rose-800 font-bold px-2.5 py-0.5 rounded-full text-[10px]">
                                Scrapped
                              </span>
                            )}
                            {acc.status === 'sold' && (
                              <span className="bg-emerald-100 text-emerald-800 font-bold px-2.5 py-0.5 rounded-full text-[10px]">
                                Sold
                              </span>
                            )}
                          </td>

                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-1">
                              {acc.status === 'in_inventory' && (
                                <button
                                  onClick={() => {
                                    setDeployingAcc(acc);
                                    setTargetDeploySiteId(sites[0]?.id || gensets[0]?.id || '');
                                  }}
                                  className="px-2 py-1 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 font-bold text-[11px] rounded transition"
                                >
                                  Deploy to Site
                                </button>
                              )}
                              <button
                                onClick={() => handleOpenEditAccModal(acc)}
                                className="p-1 text-slate-400 hover:text-blue-600"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                onClick={() => handleDeleteAcc(acc.id)}
                                className="p-1 text-slate-400 hover:text-rose-600"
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
        </div>
      )}

      {/* TAB 2: ASSET MOVEMENT LOG */}
      {activeTab === 'movements' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-1 min-w-[240px]">
              <div className="relative flex-1">
                <Search className="h-4 w-4 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search movement audit records..."
                  value={mvSearchTerm}
                  onChange={(e) => setMvSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-lg text-xs font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={mvAssetTypeFilter}
                onChange={(e) => setMvAssetTypeFilter(e.target.value as any)}
                className="border border-slate-200 rounded-lg px-3 py-2 text-xs font-semibold bg-white text-slate-700"
              >
                <option value="all">All Asset Types (Gensets &amp; Accessories)</option>
                <option value="genset">Gensets Only</option>
                <option value="accessory">Accessories Only</option>
              </select>

              <button
                onClick={() => {
                  setMvAssetType('genset');
                  setMvAssetId(gensets[0]?.id || '');
                  setMvEventType('deployed_to_site');
                  setMvDate(new Date().toISOString().split('T')[0]);
                  setMvFromSiteId('');
                  setMvToSiteId(sites[0]?.id || gensets[0]?.id || '');
                  setMvReason('');
                  setMvSaleValue(0);
                  setMvApprovedBy('');
                  setMvDocumentUrl('');
                  setShowMvModal(true);
                }}
                className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs px-4 py-2 rounded-lg transition cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Record Asset Movement</span>
              </button>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            {allMovements.length === 0 ? (
              <div className="p-12 text-center text-slate-400 space-y-2">
                <ArrowLeftRight className="h-10 w-10 mx-auto text-slate-300 stroke-1" />
                <p className="text-sm font-semibold">No asset movement logs recorded.</p>
                <p className="text-xs text-slate-400">Record generator relocations or accessory transfers between site locations.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4">Asset Type &amp; Name</th>
                      <th className="py-3 px-4">Event Type</th>
                      <th className="py-3 px-4">From Location</th>
                      <th className="py-3 px-4">To Location</th>
                      <th className="py-3 px-4">Reason / Notes</th>
                      <th className="py-3 px-4">Approved By</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {allMovements.filter(m => {
                      if (mvAssetTypeFilter !== 'all' && m.assetType !== mvAssetTypeFilter) return false;
                      if (mvSearchTerm) {
                        const term = mvSearchTerm.toLowerCase();
                        const match = `${m.assetType} ${m.eventType} ${m.reason || ''} ${m.fromSiteName || ''} ${m.toSiteName || ''}`.toLowerCase();
                        if (!match.includes(term)) return false;
                      }
                      return true;
                    }).map(mv => {
                      const isGenset = mv.assetType === 'genset';
                      const gObj = isGenset ? gensets.find(g => g.id === mv.assetId) : null;
                      const accObj = !isGenset ? accessories.find(a => a.id === mv.assetId) : null;

                      return (
                        <tr key={mv.id} className="hover:bg-slate-50 transition">
                          <td className="py-3 px-4 font-mono font-semibold text-slate-800">{mv.date}</td>

                          <td className="py-3 px-4">
                            <div className="flex items-center gap-1.5">
                              <span className={`px-1.5 py-0.5 rounded font-black text-[9px] uppercase tracking-wide ${
                                isGenset ? 'bg-amber-100 text-amber-900' : 'bg-indigo-100 text-indigo-900'
                              }`}>
                                {mv.assetType}
                              </span>
                              <span className="font-bold text-slate-900">
                                {isGenset ? (gObj ? `${gObj.siteName} (${gObj.capacity})` : 'DG Unit') : (accObj ? accObj.itemType : 'Accessory')}
                              </span>
                            </div>
                          </td>

                          <td className="py-3 px-4">
                            <span className="capitalize font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded text-[10px]">
                              {mv.eventType.replace(/_/g, ' ')}
                            </span>
                          </td>

                          <td className="py-3 px-4 text-slate-600">{mv.fromSiteName || 'Inventory Yard'}</td>

                          <td className="py-3 px-4 text-blue-900 font-bold">{mv.toSiteName || 'N/A'}</td>

                          <td className="py-3 px-4 text-slate-500">{mv.reason || '-'}</td>

                          <td className="py-3 px-4 font-medium text-slate-700">{mv.approvedBy || '-'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: SITE INVESTMENT REPORT */}
      {activeTab === 'investments' && (
        <div className="space-y-6">
          {/* Site Selector Bar */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="space-y-0.5">
              <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Select Site Location</span>
              <select
                value={invSelectedSiteId}
                onChange={(e) => setInvSelectedSiteId(e.target.value)}
                className="w-full sm:w-80 text-sm font-bold border border-slate-300 rounded-lg p-2 bg-slate-50"
              >
                {sites.map(s => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
                {gensets.map(g => (
                  <option key={g.id} value={g.id}>DG Site: {g.siteName} ({g.capacity})</option>
                ))}
              </select>
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => setShowProjectModal(true)}
                className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs rounded-lg transition flex items-center gap-1.5"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>New Site Project</span>
              </button>

              <button
                onClick={() => setShowExpenseModal(true)}
                className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-lg transition flex items-center gap-1.5"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Log Site Expense</span>
              </button>
            </div>
          </div>

          {/* Investment Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-1">
              <span className="text-xs font-extrabold text-slate-400 uppercase tracking-wide">Site Upgrades &amp; Expenses</span>
              <div className="text-2xl font-black text-indigo-900">₹{totalSiteExpensesCost.toLocaleString('en-IN')}</div>
              <p className="text-[11px] text-slate-500">Labor, civil work, accessories &amp; DG components installed.</p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-1">
              <span className="text-xs font-extrabold text-slate-400 uppercase tracking-wide">Genset Asset Capital Cost</span>
              <div className="text-2xl font-black text-blue-900">₹{totalGensetCapitalCost.toLocaleString('en-IN')}</div>
              <p className="text-[11px] text-slate-500">Capital valuation of DG(s) deployed at site.</p>
            </div>

            <div className="bg-gradient-to-br from-slate-900 to-indigo-950 text-white p-5 rounded-2xl shadow-md space-y-1">
              <span className="text-xs font-extrabold text-indigo-300 uppercase tracking-wide">Total Combined Site Investment</span>
              <div className="text-2xl font-black text-emerald-400">₹{totalCombinedSiteInvestment.toLocaleString('en-IN')}</div>
              <p className="text-[11px] text-slate-300">Total capital valuation + site upgrade expenditure.</p>
            </div>
          </div>

          {/* Site Projects & Expense Ledger */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <h3 className="font-bold text-slate-900 text-sm">Site Expense &amp; Upgrade History ({activeSiteName})</h3>

            {siteExpensesForSelectedSite.length === 0 ? (
              <p className="text-xs text-slate-400 italic py-6 text-center border border-dashed border-slate-200 rounded-lg">
                No site upgrade expenses recorded for this site yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">Expense Type</th>
                      <th className="py-2.5 px-3">Description</th>
                      <th className="py-2.5 px-3 font-right">Amount (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {siteExpensesForSelectedSite.map(e => (
                      <tr key={e.id}>
                        <td className="py-2.5 px-3 font-mono text-slate-700">{e.date}</td>
                        <td className="py-2.5 px-3 font-bold uppercase text-indigo-900">{e.type.replace(/_/g, ' ')}</td>
                        <td className="py-2.5 px-3 text-slate-800">{e.description}</td>
                        <td className="py-2.5 px-3 font-mono font-bold text-slate-900">₹{e.amount.toLocaleString('en-IN')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal: Add Accessory */}
      {showAccModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-slate-900 text-base">
                {editingAcc ? 'Edit Accessory Stock' : 'Add Accessory to Inventory'}
              </h3>
              <button onClick={() => setShowAccModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveAcc} className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase">Item Type *</label>
                <select
                  value={accItemType}
                  onChange={(e) => setAccItemType(e.target.value)}
                  className="w-full text-xs rounded border border-slate-200 p-2.5 bg-white font-medium"
                  required
                >
                  {ACCESSORY_ITEM_TYPES.map(t => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>

              {accItemType === 'Other Site Accessory' && (
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase">Custom Item Type *</label>
                  <input
                    type="text"
                    value={accCustomItemType}
                    onChange={(e) => setAccCustomItemType(e.target.value)}
                    className="w-full text-xs rounded border border-slate-200 p-2"
                    required
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase">Make / Brand</label>
                  <input
                    type="text"
                    value={accMake}
                    onChange={(e) => setAccMake(e.target.value)}
                    className="w-full text-xs rounded border border-slate-200 p-2"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase">Cost (₹) *</label>
                  <input
                    type="number"
                    value={accCost || ''}
                    onChange={(e) => setAccCost(parseFloat(e.target.value) || 0)}
                    className="w-full text-xs rounded border border-slate-200 p-2 font-mono font-bold"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase">Specification</label>
                <input
                  type="text"
                  value={accSpec}
                  onChange={(e) => setAccSpec(e.target.value)}
                  className="w-full text-xs rounded border border-slate-200 p-2"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase flex justify-between">
                  <span>Supplier</span>
                  <button type="button" onClick={() => setShowQuickVendorModal(true)} className="text-blue-600 hover:underline text-[10px]">
                    + Add New
                  </button>
                </label>
                <select
                  value={accSupplierId}
                  onChange={(e) => setAccSupplierId(e.target.value)}
                  className="w-full text-xs rounded border border-slate-200 p-2 bg-white"
                >
                  <option value="">-- Direct Purchase / None --</option>
                  {vendors.map(v => (
                    <option key={v.id} value={v.id}>{v.name}</option>
                  ))}
                </select>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAccModal(false)}
                  className="flex-1 border border-slate-200 text-slate-600 font-semibold text-xs py-2.5 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 bg-blue-600 text-white font-semibold text-xs py-2.5 rounded-lg hover:bg-blue-700"
                >
                  Save Accessory
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Deploy Accessory */}
      {deployingAcc && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h4 className="font-bold text-slate-900 text-sm">Deploy {deployingAcc.itemType} to Site</h4>
              <button onClick={() => setDeployingAcc(null)} className="text-slate-400 hover:text-slate-600">
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveDeploy} className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase">Select Target Site *</label>
                <select
                  value={targetDeploySiteId}
                  onChange={(e) => setTargetDeploySiteId(e.target.value)}
                  className="w-full text-xs rounded border border-slate-200 p-2.5 bg-white font-bold"
                  required
                >
                  {sites.map(s => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                  {gensets.map(g => (
                    <option key={g.id} value={g.id}>{g.siteName} ({g.capacity})</option>
                  ))}
                </select>
              </div>

              <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoCreateDeployExpense}
                    onChange={(e) => setAutoCreateDeployExpense(e.target.checked)}
                    className="rounded border-slate-300 text-blue-600 h-4 w-4"
                  />
                  <span className="text-xs font-bold text-slate-800">Auto-create Site Expense record</span>
                </label>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setDeployingAcc(null)}
                  className="flex-1 border border-slate-200 text-slate-600 font-semibold text-xs py-2 rounded"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 bg-indigo-600 text-white font-semibold text-xs py-2 rounded hover:bg-indigo-700"
                >
                  Confirm Deployment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Record Movement */}
      {showMvModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-slate-900 text-base">Record Asset Movement / Transfer</h3>
              <button onClick={() => setShowMvModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveMovement} className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase">Asset Category *</label>
                  <select
                    value={mvAssetType}
                    onChange={(e) => {
                      const type = e.target.value as 'genset' | 'accessory';
                      setMvAssetType(type);
                      setMvAssetId(type === 'genset' ? (gensets[0]?.id || '') : (accessories[0]?.id || ''));
                    }}
                    className="w-full text-xs rounded border border-slate-200 p-2.5 bg-white font-bold"
                  >
                    <option value="genset">Genset Unit</option>
                    <option value="accessory">Accessory Item</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase">Target Asset *</label>
                  <select
                    value={mvAssetId}
                    onChange={(e) => setMvAssetId(e.target.value)}
                    className="w-full text-xs rounded border border-slate-200 p-2.5 bg-white font-bold"
                    required
                  >
                    {mvAssetType === 'genset' ? (
                      gensets.map(g => (
                        <option key={g.id} value={g.id}>{g.siteName} ({g.capacity})</option>
                      ))
                    ) : (
                      accessories.map(a => (
                        <option key={a.id} value={a.id}>{a.itemType} ({a.make || 'Standard'})</option>
                      ))
                    )}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase">Event Action *</label>
                  <select
                    value={mvEventType}
                    onChange={(e) => setMvEventType(e.target.value as any)}
                    className="w-full text-xs rounded border border-slate-200 p-2.5 bg-white"
                  >
                    <option value="deployed_to_site">Deploy to Site</option>
                    <option value="transferred">Site-to-Site Transfer</option>
                    <option value="returned_to_inventory">Return to Yard Inventory</option>
                    <option value="decommissioned">Decommission</option>
                    <option value="sold">Sold</option>
                    <option value="scrapped">Scrapped</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase">Movement Date *</label>
                  <input
                    type="date"
                    value={mvDate}
                    onChange={(e) => setMvDate(e.target.value)}
                    className="w-full text-xs rounded border border-slate-200 p-2.5"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase">From Site</label>
                  <select
                    value={mvFromSiteId}
                    onChange={(e) => setMvFromSiteId(e.target.value)}
                    className="w-full text-xs rounded border border-slate-200 p-2.5 bg-white"
                  >
                    <option value="">Yard Inventory</option>
                    {sites.map(s => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                    {gensets.map(g => (
                      <option key={g.id} value={g.id}>{g.siteName}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase">To Site</label>
                  <select
                    value={mvToSiteId}
                    onChange={(e) => setMvToSiteId(e.target.value)}
                    className="w-full text-xs rounded border border-slate-200 p-2.5 bg-white"
                  >
                    <option value="">Yard Inventory</option>
                    {sites.map(s => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                    {gensets.map(g => (
                      <option key={g.id} value={g.id}>{g.siteName}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase">Reason / Notes</label>
                <textarea
                  value={mvReason}
                  onChange={(e) => setMvReason(e.target.value)}
                  placeholder="e.g. Contract completed, transferred for site expansion"
                  className="w-full text-xs rounded border border-slate-200 p-2"
                  rows={2}
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase">Approved By</label>
                  <input
                    type="text"
                    placeholder="Manager Name"
                    value={mvApprovedBy}
                    onChange={(e) => setMvApprovedBy(e.target.value)}
                    className="w-full text-xs rounded border border-slate-200 p-2"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase">Sale Value (if sold/scrapped)</label>
                  <input
                    type="number"
                    value={mvSaleValue || ''}
                    onChange={(e) => setMvSaleValue(parseFloat(e.target.value) || 0)}
                    className="w-full text-xs rounded border border-slate-200 p-2 font-mono"
                  />
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowMvModal(false)}
                  className="flex-1 border border-slate-200 text-slate-600 font-semibold text-xs py-2.5 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 bg-indigo-600 text-white font-semibold text-xs py-2.5 rounded-lg hover:bg-indigo-700"
                >
                  Save Movement Event
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: New Site Project */}
      {showProjectModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-2xl space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h4 className="font-bold text-slate-900 text-sm">Create New Site Project</h4>
              <button onClick={() => setShowProjectModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProject} className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase">Project Title *</label>
                <input
                  type="text"
                  placeholder="e.g. Initial Site Installation"
                  value={projTitle}
                  onChange={(e) => setProjTitle(e.target.value)}
                  className="w-full text-xs rounded border border-slate-200 p-2"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase">Start Date</label>
                <input
                  type="date"
                  value={projStartDate}
                  onChange={(e) => setProjStartDate(e.target.value)}
                  className="w-full text-xs rounded border border-slate-200 p-2"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase">Notes</label>
                <textarea
                  value={projNotes}
                  onChange={(e) => setProjNotes(e.target.value)}
                  className="w-full text-xs rounded border border-slate-200 p-2"
                  rows={2}
                />
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowProjectModal(false)}
                  className="flex-1 border border-slate-200 text-slate-600 font-semibold text-xs py-2 rounded"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 bg-slate-800 text-white font-semibold text-xs py-2 rounded hover:bg-slate-700"
                >
                  Save Project
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: New Site Expense */}
      {showExpenseModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-2xl space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h4 className="font-bold text-slate-900 text-sm">Log Site Expense / Upgrade</h4>
              <button onClick={() => setShowExpenseModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveExpense} className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase">Expense Category *</label>
                <select
                  value={expType}
                  onChange={(e) => setExpType(e.target.value as any)}
                  className="w-full text-xs rounded border border-slate-200 p-2 bg-white font-bold"
                >
                  <option value="labor">Labor / Commissioning</option>
                  <option value="civil_work">Civil Foundation Work</option>
                  <option value="transport">Transportation &amp; Crane Hire</option>
                  <option value="accessory">Accessory Hardware</option>
                  <option value="genset_spare">Genset Major Part</option>
                  <option value="other">Other Site Upgrade</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase">Description *</label>
                <input
                  type="text"
                  placeholder="e.g. Concrete slab foundation work"
                  value={expDescription}
                  onChange={(e) => setExpDescription(e.target.value)}
                  className="w-full text-xs rounded border border-slate-200 p-2"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase">Amount (₹) *</label>
                  <input
                    type="number"
                    value={expAmount || ''}
                    onChange={(e) => setExpAmount(parseFloat(e.target.value) || 0)}
                    className="w-full text-xs rounded border border-slate-200 p-2 font-mono font-bold"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase">Date *</label>
                  <input
                    type="date"
                    value={expDate}
                    onChange={(e) => setExpDate(e.target.value)}
                    className="w-full text-xs rounded border border-slate-200 p-2"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase flex justify-between">
                  <span>Vendor / Contractor</span>
                  <button type="button" onClick={() => setShowQuickVendorModal(true)} className="text-blue-600 hover:underline text-[10px]">
                    + Add New
                  </button>
                </label>
                <select
                  value={expVendorId}
                  onChange={(e) => setExpVendorId(e.target.value)}
                  className="w-full text-xs rounded border border-slate-200 p-2 bg-white"
                >
                  <option value="">-- None --</option>
                  {vendors.map(v => (
                    <option key={v.id} value={v.id}>{v.name}</option>
                  ))}
                </select>
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowExpenseModal(false)}
                  className="flex-1 border border-slate-200 text-slate-600 font-semibold text-xs py-2 rounded"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 bg-indigo-600 text-white font-semibold text-xs py-2 rounded hover:bg-indigo-700"
                >
                  Save Expense
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Vendor Modal */}
      {showQuickVendorModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-sm w-full p-5 shadow-2xl space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h4 className="font-bold text-slate-900 text-sm">Quick Add Vendor</h4>
              <button onClick={() => setShowQuickVendorModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveQuickVendor} className="space-y-3">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase">Vendor Name *</label>
                <input
                  type="text"
                  placeholder="e.g. Universal Logistics"
                  value={qvName}
                  onChange={(e) => setQvName(e.target.value)}
                  className="w-full text-xs rounded border border-slate-200 p-2"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase">Phone</label>
                <input
                  type="text"
                  placeholder="e.g. 98420 12345"
                  value={qvPhone}
                  onChange={(e) => setQvPhone(e.target.value)}
                  className="w-full text-xs rounded border border-slate-200 p-2"
                />
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowQuickVendorModal(false)}
                  className="flex-1 border border-slate-200 text-slate-600 font-semibold text-xs py-2 rounded"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 bg-blue-600 text-white font-semibold text-xs py-2 rounded hover:bg-blue-700"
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
