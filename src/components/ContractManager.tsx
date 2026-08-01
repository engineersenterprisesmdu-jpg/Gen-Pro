/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import { 
  AppDatabase, 
  Contract, 
  ContractDocument, 
  HistoricalRate,
  ContractSecurityDeposit 
} from '../types';
import { 
  FileText, 
  Briefcase, 
  Plus, 
  Trash2, 
  Edit2, 
  Search, 
  Filter, 
  Calendar, 
  Building, 
  Upload, 
  Download, 
  RefreshCw, 
  CheckCircle, 
  AlertTriangle, 
  X, 
  Info, 
  ArrowLeft,
  FileCheck,
  Fuel,
  Users,
  Printer,
  History,
  Eye,
  ShieldCheck
} from 'lucide-react';

interface ContractManagerProps {
  db: AppDatabase;
  onUpdateDb: (updater: (prev: AppDatabase) => AppDatabase) => void;
}

export default function ContractManager({ db, onUpdateDb }: ContractManagerProps) {
  const contracts = useMemo(() => db.contracts || [], [db.contracts]);
  const gensets = useMemo(() => db.gensets || [], [db.gensets]);

  // View States: 'list' | 'create-edit' | 'renew'
  const [subView, setSubView] = useState<'list' | 'create-edit' | 'renew'>('list');
  const [editingContract, setEditingContract] = useState<Contract | null>(null);
  const [activeHistoryModalContract, setActiveHistoryModalContract] = useState<Contract | null>(null);
  
  // Radio button contract selection
  const [selectedContractId, setSelectedContractId] = useState<string>('');
  
  // Tab switcher under list view: 'contracts' | 'history-report' | 'security-deposits'
  const [activeTab, setActiveTab] = useState<'contracts' | 'history-report' | 'security-deposits'>('contracts');

  // Security Deposit Form / Modal states
  const [showAddDepositModal, setShowAddDepositModal] = useState(false);
  const [depContractId, setDepContractId] = useState('');
  const [depAmount, setDepAmount] = useState<string>('');
  const [depDatePaid, setDepDatePaid] = useState('');
  const [depMode, setDepMode] = useState<'dd' | 'cheque' | 'online' | 'other'>('dd');
  const [depRefNo, setDepRefNo] = useState('');
  const [depStatus, setDepStatus] = useState<'held' | 'refund_initiated' | 'refunded' | 'forfeited'>('held');
  const [depNotes, setDepNotes] = useState('');

  // Consolidated History Report states
  const [historySearchQuery, setHistorySearchQuery] = useState('');
  const [historyFilterDo, setHistoryFilterDo] = useState('all');
  const [historyFilterClient, setHistoryFilterClient] = useState('all');
  const [historyGroupBy, setHistoryGroupBy] = useState<'division' | 'client' | 'none'>('division');
  
  // Selection/Filtering states
  const [searchQuery, setSearchQuery] = useState('');
  const [filterFuel, setFilterFuel] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterDo, setFilterDo] = useState<string>('all');
  const [filterContractType, setFilterContractType] = useState<string>('all');
  const [filterSpecificDg, setFilterSpecificDg] = useState<string>('all');

  // Form States for creation/edit
  const [formContractType, setFormContractType] = useState<'monthly_rental' | 'yearly_rental' | 'daily_rental'>('monthly_rental');
  const [formOtApplicable, setFormOtApplicable] = useState<'yes' | 'no'>('yes');
  const [formSiteId, setFormSiteId] = useState('');
  const [formSiteName, setFormSiteName] = useState('');
  const [formDoName, setFormDoName] = useState('');
  const [formCapacity, setFormCapacity] = useState('');
  const [formFuelType, setFormFuelType] = useState<'with_fuel' | 'without_fuel'>('with_fuel');
  const [formStartDate, setFormStartDate] = useState('');
  const [formEndDate, setFormEndDate] = useState('');
  const [formMonthlyRent, setFormMonthlyRent] = useState<string>('');
  const [formOvertimeCharges, setFormOvertimeCharges] = useState<string>('');
  const [formDieselLiters, setFormDieselLiters] = useState<string>('');
  const [formOperatorOt, setFormOperatorOt] = useState<string>('');
  const [formStatus, setFormStatus] = useState<'active' | 'renewal_required' | 'completed' | 'expired'>('active');
  const [formNotes, setFormNotes] = useState('');
  const [formHsnCode, setFormHsnCode] = useState<string>('997319');
  
  // Stored Uploaded Documents in temporary state before saving
  const [formDocuments, setFormDocuments] = useState<ContractDocument[]>([]);
  const [formHistory, setFormHistory] = useState<HistoricalRate[]>([]);
  const [histInputFrom, setHistInputFrom] = useState('');
  const [histInputTo, setHistInputTo] = useState('');
  const [histInputRent, setHistInputRent] = useState('');

  // Renewal Form States
  const [renewContractId, setRenewContractId] = useState<string>('');
  const [renewSiteName, setRenewSiteName] = useState<string>('');
  const [renewStartDate, setRenewStartDate] = useState<string>('');
  const [renewEndDate, setRenewEndDate] = useState<string>('');
  const [renewMonthlyRent, setRenewMonthlyRent] = useState<string>('');
  const [renewOvertime, setRenewOvertime] = useState<string>('');
  const [renewDiesel, setRenewDiesel] = useState<string>('');
  const [renewOperatorOt, setRenewOperatorOt] = useState<string>('');
  const [renewNotes, setRenewNotes] = useState<string>('');

  // Extract District Offices for filtering
  const districtOffices = useMemo(() => {
    const set = new Set<string>();
    contracts.forEach(c => {
      if (c.doName) set.add(c.doName);
    });
    return Array.from(set).sort();
  }, [contracts]);

  // Extract unique DG / Branches
  const dgBranches = useMemo(() => {
    const set = new Set<string>();
    contracts.forEach(c => {
      if (c.siteName) set.add(c.siteName);
    });
    return Array.from(set).sort();
  }, [contracts]);

  // Selected Contract computed object
  const selectedContract = useMemo(() => {
    return contracts.find(c => c.id === selectedContractId) || null;
  }, [contracts, selectedContractId]);

  // Extract unique clients for history report filtering
  const uniqueClients = useMemo(() => {
    const set = new Set<string>();
    contracts.forEach(ct => {
      const selectedGenset = gensets.find(g => g.id === ct.siteId);
      const clientObj = selectedGenset ? db.clients.find(c => c.id === selectedGenset.clientId) : null;
      if (clientObj) {
        set.add(clientObj.name);
      }
    });
    return Array.from(set).sort();
  }, [contracts, gensets, db.clients]);

  // Gather all historical rate records across all active/expired contracts
  const allHistoricalRecords = useMemo(() => {
    const records: Array<{
      contractId: string;
      siteName: string;
      doName: string;
      clientName: string;
      gensetCapacity: string;
      fuelType: 'with_fuel' | 'without_fuel';
      fromDate: string;
      toDate: string;
      rent: number;
    }> = [];

    contracts.forEach(ct => {
      const selectedGenset = gensets.find(g => g.id === ct.siteId);
      const clientObj = selectedGenset ? db.clients.find(c => c.id === selectedGenset.clientId) : null;
      const clientName = clientObj ? clientObj.name : 'General / Independent';

      if (ct.historicalRates && ct.historicalRates.length > 0) {
        ct.historicalRates.forEach(hr => {
          records.push({
            contractId: ct.id,
            siteName: ct.siteName,
            doName: ct.doName || 'General',
            clientName,
            gensetCapacity: ct.gensetCapacity,
            fuelType: ct.fuelType,
            fromDate: hr.fromDate,
            toDate: hr.toDate,
            rent: hr.rent
          });
        });
      }
    });

    return records;
  }, [contracts, gensets, db.clients]);

  // Filter state for consolidated historical records
  const filteredHistoricalRecords = useMemo(() => {
    return allHistoricalRecords.filter(rec => {
      const matchQuery = 
        historySearchQuery === '' ||
        rec.siteName.toLowerCase().includes(historySearchQuery.toLowerCase()) ||
        rec.doName.toLowerCase().includes(historySearchQuery.toLowerCase()) ||
        rec.clientName.toLowerCase().includes(historySearchQuery.toLowerCase());

      const matchDo = historyFilterDo === 'all' || rec.doName === historyFilterDo;
      const matchClient = historyFilterClient === 'all' || rec.clientName === historyFilterClient;

      return matchQuery && matchDo && matchClient;
    });
  }, [allHistoricalRecords, historySearchQuery, historyFilterDo, historyFilterClient]);

  // Grouped state for consolidated historical records (division wise or client wise)
  const groupedHistoricalRecords = useMemo(() => {
    const groups: Record<string, typeof filteredHistoricalRecords> = {};

    filteredHistoricalRecords.forEach(rec => {
      let key = 'General';
      if (historyGroupBy === 'division') {
        key = rec.doName;
      } else if (historyGroupBy === 'client') {
        key = rec.clientName;
      } else {
        key = 'Consolidated Rent Logs';
      }

      if (!groups[key]) {
        groups[key] = [];
      }
      groups[key].push(rec);
    });

    return groups;
  }, [filteredHistoricalRecords, historyGroupBy]);

  // Auto fill form when linking to a specific site
  const handleSiteSelectChange = (siteId: string) => {
    setFormSiteId(siteId);
    const selectedSite = (db.sites || []).find(s => s.id === siteId);
    const selectedGenset = gensets.find(g => g.siteId === siteId || g.id === siteId);
    if (selectedSite || selectedGenset) {
      setFormSiteName(selectedSite?.name || (selectedGenset as any)?.siteName || '');
      if (selectedGenset) {
        setFormCapacity(selectedGenset.capacity);
        setFormDieselLiters(selectedGenset.dieselQuantityPerHour.toString());
      }
      
      const client = db.clients.find(c => c.id === (selectedSite?.clientId || (selectedGenset as any)?.clientId));
      const zone = db.zones?.find(z => z.id === selectedSite?.zoneId);
      if (zone) {
        setFormDoName(zone.name);
      } else if (client && client.zone) {
        setFormDoName(client.zone);
      }
    }
  };

  // Open creation panel
  const handleOpenCreate = () => {
    setEditingContract(null);
    setFormContractType('monthly_rental');
    setFormOtApplicable('yes');
    setFormSiteId('');
    setFormSiteName('');
    setFormDoName('');
    setFormCapacity('');
    setFormFuelType('with_fuel');
    setFormStartDate('');
    setFormEndDate('');
    setFormMonthlyRent('');
    setFormOvertimeCharges('');
    setFormDieselLiters('');
    setFormOperatorOt('');
    setFormStatus('active');
    setFormNotes('');
    setFormHsnCode('997319');
    setFormDocuments([]);
    setFormHistory([]);
    setSubView('create-edit');
  };

  // Open edit panel
  const handleOpenEdit = (ct: Contract) => {
    setEditingContract(ct);
    setFormContractType(ct.contractType || 'monthly_rental');
    setFormOtApplicable(ct.otApplicable || ((ct.overtimeCharges || ct.operatorOtAllowance) ? 'yes' : 'no'));
    setFormSiteId(ct.siteId || '');
    setFormSiteName(ct.siteName);
    setFormDoName(ct.doName);
    setFormCapacity(ct.gensetCapacity);
    setFormFuelType(ct.fuelType);
    setFormStartDate(ct.startDate);
    setFormEndDate(ct.endDate);
    setFormMonthlyRent(ct.monthlyRent.toString());
    setFormOvertimeCharges(ct.overtimeCharges?.toString() || '');
    setFormDieselLiters(ct.dieselLitersPerHour?.toString() || '');
    setFormOperatorOt(ct.operatorOtAllowance?.toString() || '');
    setFormStatus(ct.status);
    setFormNotes(ct.notes || '');
    setFormHsnCode(ct.hsnCode || '997319');
    setFormDocuments(ct.documents || []);
    setFormHistory(ct.historicalRates || []);
    setSubView('create-edit');
  };

  // Save/Create function
  const handleSaveContract = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formSiteName) {
      alert('Please specify a site name or pick an linked generator.');
      return;
    }

    const nextCt: Contract = {
      id: editingContract?.id || `ct-${Date.now()}`,
      siteId: formSiteId || undefined,
      siteName: formSiteName,
      doName: formDoName || 'General',
      gensetCapacity: formCapacity || 'Unknown KVA',
      fuelType: formFuelType,
      startDate: formStartDate,
      endDate: formEndDate,
      contractType: formContractType,
      otApplicable: formOtApplicable,
      monthlyRent: parseFloat(formMonthlyRent) || 0,
      overtimeCharges: formOtApplicable === 'yes' ? (parseFloat(formOvertimeCharges) || 0) : 0,
      dieselLitersPerHour: formFuelType === 'with_fuel' ? (parseFloat(formDieselLiters) || 0) : 0,
      operatorOtAllowance: formOtApplicable === 'yes' ? (parseFloat(formOperatorOt) || 0) : 0,
      status: formStatus,
      notes: formNotes,
      hsnCode: formHsnCode || '997319',
      documents: formDocuments,
      historicalRates: formHistory,
      createdAt: editingContract?.createdAt || new Date().toISOString()
    };

    onUpdateDb(prev => {
      const currentContracts = prev.contracts || [];
      let newContracts;
      if (editingContract) {
        newContracts = currentContracts.map(c => c.id === nextCt.id ? nextCt : c);
      } else {
        newContracts = [nextCt, ...currentContracts];
      }
      return {
        ...prev,
        contracts: newContracts
      };
    });

    setSubView('list');
    setEditingContract(null);
  };

  // Open Renewal panel
  const handleOpenRenewal = (ct: Contract) => {
    setRenewContractId(ct.id);
    setRenewSiteName(ct.siteName);
    setRenewStartDate(ct.endDate ? new Date(new Date(ct.endDate).getTime() + 24 * 60 * 60 * 1000).toISOString().split('T')[0] : '');
    setRenewEndDate('');
    setRenewMonthlyRent(ct.monthlyRent.toString());
    setRenewOvertime(ct.overtimeCharges?.toString() || '');
    setRenewDiesel(ct.dieselLitersPerHour?.toString() || '');
    setRenewOperatorOt(ct.operatorOtAllowance?.toString() || '');
    setRenewNotes('');
    setSubView('renew');
  };

  // Handle Contract Renewal submit
  const handleRenewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    onUpdateDb(prev => {
      const currentCts = prev.contracts || [];
      const updated = currentCts.map(ct => {
        if (ct.id === renewContractId) {
          // Push current active rates to history log
          const newHistRate: HistoricalRate = {
            id: `hr-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            fromDate: ct.startDate,
            toDate: ct.endDate,
            rent: ct.monthlyRent
          };
          
          const nextHistory = [...(ct.historicalRates || []), newHistRate];

          return {
            ...ct,
            startDate: renewStartDate,
            endDate: renewEndDate,
            monthlyRent: parseFloat(renewMonthlyRent) || 0,
            overtimeCharges: parseFloat(renewOvertime) || 0,
            dieselLitersPerHour: parseFloat(renewDiesel) || 0,
            operatorOtAllowance: parseFloat(renewOperatorOt) || 0,
            historicalRates: nextHistory,
            status: 'active' as const,
            notes: renewNotes ? `${ct.notes || ''}\n[Renewed on ${new Date().toLocaleDateString()}: ${renewNotes}]`.trim() : ct.notes
          };
        }
        return ct;
      });
      return { ...prev, contracts: updated };
    });

    setSubView('list');
    setRenewContractId('');
  };

  // Handle completion status directly
  const handleCompleteContract = (id: string) => {
    if (confirm('Are you sure you want to mark this contract as Completed/Finished?')) {
      onUpdateDb(prev => {
        const currentCts = prev.contracts || [];
        const updated = currentCts.map(ct => {
          if (ct.id === id) {
            return { ...ct, status: 'completed' as const };
          }
          return ct;
        });
        return { ...prev, contracts: updated };
      });
    }
  };

  // Delete function
  const handleDeleteContract = (id: string) => {
    if (confirm('Are you sure you want to delete this contract record permanently? All logged documents and historical cycles will be deleted.')) {
      onUpdateDb(prev => {
        const currentCts = prev.contracts || [];
        return {
          ...prev,
          contracts: currentCts.filter(c => c.id !== id)
        };
      });
    }
  };

  // File uploading and base64 parsing handler for contract documents
  const handleDocumentUpload = (e: React.ChangeEvent<HTMLInputElement>, docType: 'agreement' | 'workorder' | 'contract_doc' | 'other') => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const file = files[0];
    const originalName = file.name;
    const formattedSize = (file.size / (1024 * 1024)).toFixed(2) + ' MB';

    const reader = new FileReader();
    reader.onload = () => {
      const base64Data = reader.result as string;
      const newDoc: ContractDocument = {
        id: `doc-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        name: originalName,
        type: docType,
        fileData: base64Data,
        fileSize: formattedSize,
        uploadedAt: new Date().toISOString().split('T')[0]
      };

      setFormDocuments(prev => [...prev, newDoc]);
      
      // Clean inputs
      e.target.value = '';
    };

    reader.readAsDataURL(file);
  };

  // Delete document
  const handleDeleteDocument = (docId: string) => {
    setFormDocuments(prev => prev.filter(d => d.id !== docId));
  };

  // Download uploaded document payload helper
  const triggerDocumentDownload = (doc: ContractDocument) => {
    if (!doc.fileData) {
      alert('File payload data is missing.');
      return;
    }
    const link = document.createElement('a');
    link.href = doc.fileData;
    link.download = doc.name;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Filtered Contracts
  const filteredContracts = useMemo(() => {
    return contracts.filter(ct => {
      // search query
      const matchQuery = 
        searchQuery === '' ||
        ct.siteName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        ct.doName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        ct.gensetCapacity.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (ct.notes || '').toLowerCase().includes(searchQuery.toLowerCase());

      // contract type match
      const cType = ct.contractType || 'monthly_rental';
      const matchContractType = filterContractType === 'all' || cType === filterContractType;

      // fuel match
      const matchFuel = filterFuel === 'all' || ct.fuelType === filterFuel;
      
      // status match
      const matchStatus = filterStatus === 'all' || ct.status === filterStatus;

      // DO match
      const matchDo = filterDo === 'all' || ct.doName === filterDo;

      // specific Dg match
      const matchSpecificDg = filterSpecificDg === 'all' || ct.siteName === filterSpecificDg;

      return matchQuery && matchContractType && matchFuel && matchStatus && matchDo && matchSpecificDg;
    });
  }, [contracts, searchQuery, filterContractType, filterFuel, filterStatus, filterDo, filterSpecificDg]);

  if (false) {
    const printableContracts: any[] = [];
    const printExcludeSiteIds: any[] = [];
    const handleIncludeAllSites = () => {};
    const activePrintDos: any[] = [];
    const handleToggleSite = (_id: any) => {};
    const grandTotalRent = 0;
    const printFormat: string = 'clean-compact';
    const groups: any = {};
    const formatShortDate = (_d: any) => '';
    const printShowOldRates = false;

    return (
      <>

            {/* 3. Site-wise list selection exclusions */}
            <div className="lg:col-span-3 bg-slate-850/60 p-3.5 rounded-xl border border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-wider text-amber-400">
                  3. Refine Site Items ({printableContracts.length} selected)
                </span>
                {printExcludeSiteIds.length > 0 && (
                  <button 
                    type="button"
                    onClick={handleIncludeAllSites}
                    className="text-[9px] hover:underline text-blue-400 font-bold uppercase"
                  >
                    Reset All
                  </button>
                )}
              </div>
              
              <div className="space-y-1.5 max-h-[140px] overflow-y-auto pr-1">
                {contracts
                  .filter(c => activePrintDos.includes(c.doName || 'General') && !activePrintDos.includes('__none__'))
                  .map(ct => {
                    const isSiteIncluded = !printExcludeSiteIds.includes(ct.id);
                    return (
                      <label 
                        key={ct.id} 
                        className="flex items-center gap-1.5 px-2 py-1 bg-slate-900/40 rounded border border-slate-850 hover:bg-slate-800/40 transition cursor-pointer truncate"
                      >
                        <input 
                          type="checkbox"
                          checked={isSiteIncluded}
                          onChange={() => handleToggleSite(ct.id)}
                          className="rounded accent-amber-500 scale-90"
                        />
                        <span className="text-[10px] truncate font-medium text-slate-300" title={ct.siteName}>
                          {ct.siteName} <span className="text-slate-500 text-[9px]">({ct.doName})</span>
                        </span>
                      </label>
                    );
                  })}
              </div>
            </div>

            {/* 4. Live Statistics Output */}
            <div className="lg:col-span-2 bg-gradient-to-br from-slate-850 to-slate-900 p-3.5 rounded-xl border border-slate-800 flex flex-col justify-between space-y-2 text-center">
              <div>
                <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 block">Dynamic Grand Monthly Rent</span>
                <div className="font-mono text-lg font-black text-amber-400 mt-1">
                  ₹{grandTotalRent.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </div>
              </div>
              <div className="bg-slate-900/80 p-2 rounded text-[10px] text-slate-300 font-bold space-y-0.5">
                <div>Included DOs: {activePrintDos.filter(d => d !== '__none__').length}</div>
                <div>Printed Sites: {printableContracts.length} / {contracts.length}</div>
              </div>
            </div>

        {/* Dynamic Tip Placard for landscape vs portrait layouts */}
        <div className="print-hidden mb-4 p-3 bg-blue-50 border border-blue-200 text-blue-900 rounded-lg text-[11.5px] leading-relaxed flex items-center gap-1.5">
          <span>💡</span>
          <div>
            <strong>Report Format Setup:</strong> Currently using print style: 
            <span className="underline ml-1">
              {printFormat === 'excel-ledger' ? 'Classic Spreadsheet Ledger (Landscape)' : 
               printFormat === 'clean-compact' ? 'Sleek Modern List Grid (Portrait/Landscape)' : 
               'DO Page Separator (Renders independent tables separated by hard printer page-breaks)'}
            </span>. 
            In the system Print Dialog, check <strong>"Enable background graphics and colors"</strong> to keep the original spreadsheet background cell styling.
          </div>
        </div>

        {/* ==============================================================
            REPORT CONTENT SHEET: LAYOUT THE RENDERED OUTPUT
            ============================================================== */}
        <div className="bg-white p-4 border border-slate-300 rounded shadow-lg overflow-x-auto select-text">
          
          {/* FORMAT 1 & 3: HISTORICAL EXCEL LEDGER OR DO-PAGE SEPARATED TABLES */}
          {(printFormat === 'excel-ledger' || printFormat === 'simple-list') && (
            <div className="space-y-12">
              
              {/* If simple-list is selected, we loop each active DO to render completely isolated tables */}
              {Object.keys(groups).length > 0 ? (
                Object.keys(groups).map((doName, groupIdx, groupArr) => {
                  const groupDocs = groups[doName];
                  const groupTotalRent = groupDocs.reduce((acc, c) => acc + c.monthlyRent, 0);

                  // Calculate grand print header to show on the first page or Salem DO general title
                  const isFirstGroup = groupIdx === 0;

                  return (
                    <div 
                      key={doName} 
                      className={`relative font-sans ${printFormat === 'simple-list' && groupIdx < groupArr.length - 1 ? 'print-page-break' : ''}`}
                    >
                      {/* Sub-Header representing the corporate head for each page block under separator mode */}
                      {(isFirstGroup || printFormat === 'simple-list') && (
                        <div className="text-center mb-4">
                          <div className="text-sm font-black tracking-widest uppercase text-slate-900 leading-tight">
                            ENGINEERS ENTERPRISES
                          </div>
                          <div className="text-[14px] font-extrabold tracking-normal uppercase text-slate-805 mt-0.5">
                            CONTRACT LEASE LEDGER {printFormat === 'simple-list' ? `— ${doName} DIVISION` : ''}
                          </div>
                          <div className="text-[10px] text-slate-500 uppercase tracking-widest font-mono mt-1">
                            Report Generated: {new Date().toLocaleDateString('en-US', { day: '2-digit', month: 'long', year: 'numeric' })}
                          </div>
                          {printFormat === 'simple-list' && (
                            <div className="w-16 h-0.5 bg-amber-400 mx-auto mt-2" />
                          )}
                        </div>
                      )}

                      {/* Actual Table */}
                      <table className="w-full text-[11px] font-sans text-left border-collapse border border-slate-400 print-table select-text">
                        <thead>
                          {/* Row 1 Headers */}
                          <tr className="bg-emerald-100 text-slate-850 font-black uppercase tracking-wide border-t-2 border-slate-500 text-center text-[10px]">
                            <th rowSpan={2} className="border border-slate-400 p-2 min-w-[150px] vertical-align-middle">Place / Name Details</th>
                            <th rowSpan={2} className="border border-slate-400 p-2 min-w-[70px]">Genset Capacity</th>
                            <th colSpan={2} className="border border-slate-400 p-1 text-center font-bold">Contract Details</th>
                            <th colSpan={2} className="border border-slate-400 p-1 text-center font-bold bg-amber-50/55">Rent Details</th>
                            <th rowSpan={2} className="border border-slate-400 p-2 min-w-[80px]">Diesel Liters Per Hour</th>
                            <th rowSpan={2} className="border border-slate-400 p-1 text-center min-w-[90px] text-[9.5px]">Operator Over Time Allowance / hr</th>
                            
                            {/* Optional old rates headers shown only if toggled */}
                            {printShowOldRates && (
                              <>
                                <th colSpan={2} className="border border-slate-400 p-1 text-center font-bold bg-slate-100">Contract (Old Rate 1)</th>
                                <th rowSpan={2} className="border border-slate-400 p-2 text-center bg-slate-100/70">Monthly Rent</th>
                                <th colSpan={2} className="border border-slate-400 p-1 text-center font-bold bg-slate-100">Contract (Old Rate 2)</th>
                                <th rowSpan={2} className="border border-slate-400 p-2 text-center bg-slate-100/70">Monthly Rent</th>
                              </>
                            )}
                          </tr>

                          {/* Row 2 Headers */}
                          <tr className="bg-emerald-50/80 text-slate-750 font-bold uppercase border-b border-slate-400 text-center text-[9px]">
                            <th className="border border-slate-400 p-1.5 font-bold">From Date</th>
                            <th className="border border-slate-400 p-1.5 font-bold">To Date</th>
                            <th className="border border-slate-400 p-1.5 font-bold bg-amber-50/20">Monthly Cost</th>
                            <th className="border border-slate-400 p-1 text-[9px] bg-amber-50/20">OT after 6:30 PM / hr</th>
                            {printShowOldRates && (
                              <>
                                <th className="border border-slate-400 p-1.5 font-bold bg-slate-100/20">From Date</th>
                                <th className="border border-slate-400 p-1.5 font-bold bg-slate-100/20">To Date</th>
                                <th className="border border-slate-400 p-1.5 font-bold bg-slate-100/20">From Date</th>
                                <th className="border border-slate-400 p-1.5 font-bold bg-slate-100/20">To Date</th>
                              </>
                            )}
                          </tr>
                        </thead>
                        <tbody>
                          
                          {/* Region Header Row - ONLY shown for first format or if ledger option is active */}
                          {printFormat === 'excel-ledger' && (
                            <tr className="bg-amber-100 text-slate-900 font-extrabold text-xs text-center border-t border-b border-slate-400 uppercase tracking-widest print-border-thick">
                              <td colSpan={printShowOldRates ? 14 : 8} className="p-1.5 px-4 text-left border border-slate-400 font-black">
                                {doName} - Region Division
                              </td>
                            </tr>
                          )}

                          {/* Group Sites Rows */}
                          {groupDocs.map((ct) => {
                            // Fetch rates chronologically for Old column rendering
                            const sortedHist = [...(ct.historicalRates || [])].sort(
                              (a, b) => new Date(b.fromDate).getTime() - new Date(a.fromDate).getTime()
                            );

                            const hist1 = sortedHist[1] || null; // standard Old Rate 1 Details
                            const hist2 = sortedHist[0] || null; // standard Old Rate 2 Details

                            return (
                              <tr key={ct.id} className="hover:bg-slate-50 font-semibold border border-slate-300">
                                
                                {/* 1. Site details and place name */}
                                <td className="p-2 border border-slate-300 text-left font-bold text-slate-800 uppercase">
                                  {ct.siteName}
                                </td>

                                {/* 2. Genset KVA Cap */}
                                <td className="p-2 border border-slate-300 text-center font-extrabold font-mono">
                                  {ct.gensetCapacity}
                                </td>

                                {/* 3. Period Start date */}
                                <td className="p-2 border border-slate-300 text-center font-mono">
                                  {formatShortDate(ct.startDate)}
                                </td>

                                {/* 4. Period End date */}
                                <td className="p-2 border border-slate-300 text-center font-mono">
                                  {formatShortDate(ct.endDate)}
                                </td>

                                {/* 5. Current Rent cost depending on contractType */}
                                <td className="p-2 border border-slate-300 text-right font-black text-slate-900 bg-amber-50/15">
                                  {ct.monthlyRent > 0 ? `₹ ${ct.monthlyRent.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '—'}
                                  <span className="text-[9px] text-slate-450 font-normal ml-0.5 whitespace-nowrap">
                                    {ct.contractType === 'yearly_rental' ? ' /yr' : ct.contractType === 'daily_rental' ? ' /day' : ' /mo'}
                                  </span>
                                </td>

                                {/* 6. OT rates */}
                                <td className="p-2 border border-slate-300 text-right font-mono text-slate-700 bg-amber-50/15">
                                  {ct.overtimeCharges ? `₹ ${ct.overtimeCharges.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '—'}
                                </td>

                                {/* 7. Diesel consumption value */}
                                <td className="p-2 border border-slate-300 text-center font-bold">
                                  {ct.dieselLitersPerHour ? `${ct.dieselLitersPerHour.toFixed(2)} Ltrs/hr` : '—'}
                                </td>

                                {/* 8. Operator OT costs */}
                                <td className="p-2 border border-slate-300 text-right font-semibold text-slate-800">
                                  {ct.operatorOtAllowance ? `₹ ${ct.operatorOtAllowance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '—'}
                                </td>

                                {/* Optional Archive Rate Columns depending on toggle state */}
                                {printShowOldRates && (
                                  <>
                                    <td className="p-2 border border-slate-300 text-center font-mono text-slate-600 bg-slate-100/10">
                                      {hist1 ? formatShortDate(hist1.fromDate) : ''}
                                    </td>
                                    <td className="p-2 border border-slate-300 text-center font-mono text-slate-600 bg-slate-100/10">
                                      {hist1 ? formatShortDate(hist1.toDate) : ''}
                                    </td>
                                    <td className="p-2 border border-slate-300 text-right font-mono font-bold text-slate-700 bg-slate-100/10">
                                      {hist1 ? `₹ ${hist1.rent.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : ''}
                                    </td>
                                    <td className="p-2 border border-slate-300 text-center font-mono text-slate-600 bg-slate-100/10">
                                      {hist2 ? formatShortDate(hist2.fromDate) : ''}
                                    </td>
                                    <td className="p-2 border border-slate-300 text-center font-mono text-slate-600 bg-slate-100/10">
                                      {hist2 ? formatShortDate(hist2.toDate) : ''}
                                    </td>
                                    <td className="p-2 border border-slate-300 text-right font-mono font-bold text-slate-700 bg-slate-100/10">
                                      {hist2 ? `₹ ${hist2.rent.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : ''}
                                    </td>
                                  </>
                                )}

                              </tr>
                            );
                          })}

                          {/* Sub-Total Segment Row for Salem/Region groups */}
                          <tr className="bg-amber-50 text-slate-900 border-2 border-slate-400 font-extrabold print-border-thick">
                            <td colSpan={4} className="p-2 border border-slate-450 text-right uppercase font-black text-slate-800">
                              {doName} DIVISION TOTAL ({groupDocs.length} Sites)
                            </td>
                            <td className="p-2 border border-slate-450 text-right font-black text-slate-950 bg-amber-100 text-xs">
                              ₹ {groupTotalRent.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                            </td>
                            <td colSpan={printShowOldRates ? 9 : 3} className="p-2 border border-slate-450 bg-slate-50/10"></td>
                          </tr>

                        </tbody>
                      </table>
                    </div>
                  );
                })
              ) : (
                <div className="text-center py-12 text-slate-400 font-bold italic border border-dashed border-slate-300 rounded">
                  No contracts match your dynamic print parameters. Reset or pick a different Division DO!
                </div>
              )}

              {/* Grand Total output row for the classic Ledger format */}
              {printFormat === 'excel-ledger' && Object.keys(groups).length > 0 && (
                <div className="bg-amber-300 p-3 rounded-lg border-2 border-slate-500 flex justify-between items-center text-slate-950 text-sm font-black tracking-wider uppercase">
                  <span>Grand Total (All Selected Sites Across divisions)</span>
                  <span className="text-lg">₹ {grandTotalRent.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                </div>
              )}

            </div>
          )}

          {/* FORMAT 2: SIMPLE COMPACT MODERN GRID TABLE */}
          {printFormat === 'clean-compact' && (
            <div className="space-y-4 font-sans text-xs">
              
              {/* Cover title banner */}
              <div className="text-center pb-3 border-b border-slate-300 mb-6">
                <h4 className="text-base font-black uppercase text-slate-900 tracking-wide">
                  ENGINEERS ENTERPRISES — EXECUTIVE REVENUE CONTRACT DIRECTORY
                </h4>
                <div className="text-[10px] uppercase font-mono text-slate-500 mt-1">
                  Chronological report including active rent parameters • Scope: DO-wise Select
                </div>
              </div>

              <table className="w-full text-left border-collapse border border-slate-300">
                <thead>
                  <tr className="bg-slate-900 text-white font-extrabold text-[10px] uppercase">
                    <th className="p-2.5 border border-slate-300">#</th>
                    <th className="p-2.5 border border-slate-300">Division DO</th>
                    <th className="p-2.5 border border-slate-300">Site Location details</th>
                    <th className="p-2.5 border border-slate-300 text-center">Genset Capacity</th>
                    <th className="p-2.5 border border-slate-300 text-center">Effective Dates</th>
                    <th className="p-2.5 border border-slate-300 text-right">Fuel scheme</th>
                    <th className="p-2.5 border border-slate-300 text-right">Operator OT / hr</th>
                    <th className="p-2.5 border border-slate-300 text-right bg-blue-900/10 text-slate-950 font-black">Monthly Rent</th>
                  </tr>
                </thead>
                <tbody>
                  {printableContracts.length > 0 ? (
                    printableContracts.map((ct, index) => (
                      <tr 
                        key={ct.id} 
                        className={`font-semibold border-b border-slate-200 uppercase ${
                          index % 2 === 0 ? 'bg-slate-50/60' : 'bg-white'
                        }`}
                      >
                        <td className="p-2 border border-slate-200 text-center font-mono text-[10px] text-slate-400">
                          {index + 1}
                        </td>
                        <td className="p-2 border border-slate-200 text-slate-800 font-black">
                          {ct.doName || 'General'}
                        </td>
                        <td className="p-2 border border-slate-200 text-slate-900 font-bold">
                          {ct.siteName}
                        </td>
                        <td className="p-2 border border-slate-200 text-center font-mono">
                          {ct.gensetCapacity}
                        </td>
                        <td className="p-2 border border-slate-200 text-center font-mono text-[9.5px] text-slate-500 leading-tight">
                          {formatShortDate(ct.startDate)} to {formatShortDate(ct.endDate)}
                        </td>
                        <td className="p-2 border border-slate-200 text-right font-medium">
                          {ct.fuelType === 'with_fuel' ? 'With Fuel' : 'Without Fuel'}
                          {ct.dieselLitersPerHour ? ` (${ct.dieselLitersPerHour} L)` : ''}
                        </td>
                        <td className="p-2 border border-slate-200 text-right font-mono">
                          {ct.operatorOtAllowance ? `₹${ct.operatorOtAllowance}` : '—'}
                        </td>
                        <td className="p-2 border border-slate-200 text-right font-mono bg-blue-50/30 text-blue-900 font-black">
                          ₹{ct.monthlyRent.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={8} className="p-8 text-center text-slate-400 font-medium italic">
                        No locations selected. Try checking DO regions or resetting filters in the wizard.
                      </td>
                    </tr>
                  )}
                  
                  {/* Dynamic clean-compact subtotals */}
                  {printableContracts.length > 0 && (
                    <tr className="bg-slate-900 text-white font-extrabold">
                      <td colSpan={7} className="p-3 text-right uppercase tracking-wider">
                        Grand Combined Cost ({printableContracts.length} Sites)
                      </td>
                      <td className="p-3 text-right font-black font-mono text-xs text-amber-400 bg-slate-950">
                        ₹{grandTotalRent.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </>
    );
  }

  return (
    <div className="space-y-6">
      
      {/* Upper Brand Info and Command Rail */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 bg-white p-6 rounded-xl border border-slate-205 shadow-xs print-hidden">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1.5 bg-blue-105 text-blue-605 rounded-xl">
              <Briefcase className="h-5 w-5" />
            </span>
            <h1 className="text-base font-extrabold text-slate-900 uppercase tracking-wider font-sans">
              Contract Agreement Hub
            </h1>
          </div>
          <p className="text-xs text-slate-500 font-medium mt-1 font-sans">
            Store and track site lease agreements, rental pricing models, overtime charges, and attached compliance documents.
          </p>
        </div>

        {subView === 'list' && (
          <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
            <button
              onClick={handleOpenCreate}
              className="px-4 py-2 text-xs font-bold rounded-lg bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition cursor-pointer flex items-center justify-center gap-1.5"
            >
              <Plus className="h-4 w-4" />
              Add New Lease Contract
            </button>
          </div>
        )}
      </div>

      {/* VIEW: CONTRACT DIRECTORY LIST */}
      {subView === 'list' && (
        <div className="space-y-6">
          
          {/* Navigation Sub-Tabs and Print Controls Toggle */}
          <div className="flex border-b border-slate-200 bg-white p-1 rounded-xl shadow-2xs border border-slate-100 gap-1.5 print-hidden">
            <button
              type="button"
              onClick={() => setActiveTab('contracts')}
              className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-black uppercase tracking-wider rounded-lg transition-all cursor-pointer ${
                activeTab === 'contracts'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <FileCheck className="h-4 w-4 shrink-0" />
              <span>Active Contracts Ledger ({contracts.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('history-report')}
              className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-black uppercase tracking-wider rounded-lg transition-all cursor-pointer ${
                activeTab === 'history-report'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <History className="h-4 w-4 shrink-0" />
              <span>Consolidated Rates History ({allHistoricalRecords.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('security-deposits')}
              className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-black uppercase tracking-wider rounded-lg transition-all cursor-pointer ${
                activeTab === 'security-deposits'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>Security Deposits ({ (db.contractSecurityDeposits || []).length })</span>
            </button>
          </div>

          {activeTab === 'contracts' ? (
            <div className="space-y-4">
          
          {/* Quick Stats Banner based on seeded rates in active contracts */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
              <div className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider">Total Active Agreements</div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-xl font-black text-slate-800">{contracts.filter(c => c.status === 'active').length}</span>
                <span className="text-[10px] text-slate-500 font-bold">contracts live</span>
              </div>
            </div>
            
            <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
              <div className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider">With Fuel Contracts</div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-xl font-black text-blue-600">{contracts.filter(c => c.fuelType === 'with_fuel' && c.status === 'active').length}</span>
                <span className="text-[10px] text-slate-500 font-bold">running</span>
              </div>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
              <div className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider">Without Fuel Contracts</div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-xl font-black text-indigo-650">{contracts.filter(c => c.fuelType === 'without_fuel' && c.status === 'active').length}</span>
                <span className="text-[10px] text-slate-500 font-bold font-sans">running</span>
              </div>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
              <div className="text-[10px] text-amber-600 font-extrabold uppercase tracking-wider flex items-center gap-1">
                <AlertTriangle className="h-3 w-3 shrink-0" />
                Renewal Pending
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-xl font-black text-amber-705">
                  {contracts.filter(c => c.status === 'renewal_required' || (c.endDate && new Date(c.endDate) < new Date())).length}
                </span>
                <span className="text-[10px] text-slate-500 font-bold font-sans">require upload/rate review</span>
              </div>
            </div>
          </div>

          {/* Main Selectors Panel */}
          <div className="bg-slate-55 p-5 rounded-xl border border-slate-200/85 shadow-xs space-y-4">
            <div className="flex items-center gap-2 text-slate-850 pb-2 border-b border-slate-200/60 font-sans">
              <Filter className="h-4 w-4 text-blue-600 shrink-0" />
              <span className="text-xs font-extrabold uppercase tracking-widest text-slate-750">Filter Contract Ledger</span>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              
              {/* 1. Contract Type */}
              <div className="space-y-1">
                <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">Contract Type</label>
                <select
                  value={filterContractType}
                  onChange={(e) => setFilterContractType(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-220 hover:border-slate-300 rounded-lg text-xs font-semibold text-slate-700 outline-none cursor-pointer focus:border-blue-500 transition-all font-sans"
                >
                  <option value="all">All Contract Types</option>
                  <option value="monthly_rental">Monthly Rental</option>
                  <option value="yearly_rental">Yearly Rental</option>
                  <option value="daily_rental">Daily Rental</option>
                </select>
              </div>

              {/* 2. Client Division */}
              <div className="space-y-1">
                <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">Client Division / DO</label>
                <select
                  value={filterDo}
                  onChange={(e) => setFilterDo(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-220 hover:border-slate-300 rounded-lg text-xs font-semibold text-slate-700 outline-none cursor-pointer focus:border-blue-500 transition-all font-sans"
                >
                  <option value="all">All Divisions</option>
                  {districtOffices.map((doName) => (
                    <option key={doName} value={doName}>{doName}</option>
                  ))}
                </select>
              </div>

              {/* 3. Specific DG / Branch */}
              <div className="space-y-1">
                <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">Specific DG / Branch</label>
                <select
                  value={filterSpecificDg}
                  onChange={(e) => setFilterSpecificDg(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-220 hover:border-slate-300 rounded-lg text-xs font-semibold text-slate-700 outline-none cursor-pointer focus:border-blue-500 transition-all font-sans"
                >
                  <option value="all">All DG / Branches</option>
                  {dgBranches.map((dgName) => (
                    <option key={dgName} value={dgName}>{dgName}</option>
                  ))}
                </select>
              </div>

              {/* 4. Status */}
              <div className="space-y-1">
                <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">Contract Status</label>
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-220 hover:border-slate-300 rounded-lg text-xs font-semibold text-slate-700 outline-none cursor-pointer focus:border-blue-500 transition-all font-sans"
                >
                  <option value="all">All Status</option>
                  <option value="active">Active</option>
                  <option value="renewal_required">Renewal Required</option>
                  <option value="completed">Completed</option>
                  <option value="expired">Expired</option>
                </select>
              </div>

              {/* 5. Fuel Type */}
              <div className="space-y-1">
                <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">Fuel Arrangement</label>
                <select
                  value={filterFuel}
                  onChange={(e) => setFilterFuel(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-220 hover:border-slate-300 rounded-lg text-xs font-semibold text-slate-700 outline-none cursor-pointer focus:border-blue-500 transition-all font-sans"
                >
                  <option value="all">All Types</option>
                  <option value="with_fuel">With Fuel</option>
                  <option value="without_fuel">Without Fuel</option>
                </select>
              </div>

            </div>

            {/* Optional text search bar integrated */}
            <div className="flex items-center gap-2 pt-1 font-sans">
              <div className="flex-1 relative">
                <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Type to search further by site location, client division details, capacity or notes..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 bg-white hover:bg-slate-50 focus:bg-white border border-slate-200 focus:border-blue-400 outline-none rounded-lg text-xs font-medium text-slate-700 transition"
                />
              </div>
              {(searchQuery || filterContractType !== 'all' || filterDo !== 'all' || filterSpecificDg !== 'all' || filterStatus !== 'all' || filterFuel !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setFilterContractType('all');
                    setFilterDo('all');
                    setFilterSpecificDg('all');
                    setFilterStatus('all');
                    setFilterFuel('all');
                  }}
                  className="px-3 py-2 text-xs font-bold text-rose-650 bg-rose-50 hover:bg-rose-100 border border-rose-250 rounded-lg transition-all"
                >
                  Clear All Selectors
                </button>
              )}
            </div>
          </div>

          {/* Directory Listings */}
          {filteredContracts.length > 0 ? (
            <div className="space-y-4">
              
              {/* Quick Navigation Assistant */}
              <div className="bg-gradient-to-r from-blue-50/70 to-indigo-50/70 border border-blue-200/60 rounded-xl p-3.5 px-4 text-xs text-blue-900 shadow-2xs">
                <div className="flex items-start gap-2.5">
                  <span className="text-base leading-none shrink-0" style={{ marginTop: '2px' }}>💡</span>
                  <div className="space-y-1">
                    <p className="font-extrabold text-blue-950 uppercase text-[10px] tracking-wider flex items-center gap-1.5">
                      <span>Instant Access & History Panel</span>
                    </p>
                    <p className="font-medium text-slate-705 leading-relaxed text-[11px]">
                      No more scrolling horizontally to the right! Click on any <strong className="text-blue-700 font-extrabold hover:underline">🏢 Site Name</strong> in the first column to view or edit full details instantly. Click the <span className="bg-amber-100/80 text-amber-900 border border-amber-200 font-extrabold px-1.5 py-0.5 rounded text-[10px] inline-flex items-center gap-1"><History className="h-2.5 w-2.5 inline" /> History ({contracts.reduce((sum, c) => sum + (c.historicalRates?.length || 0), 0)})</span> badge next to the Site Name to inspect past contract agreement details, old rent rates, dates, and contract periods, or click <span className="bg-emerald-150 text-emerald-900 border border-emerald-250 font-extrabold px-1.5 py-0.5 rounded text-[10px]">Renew</span> to roll over current parameters!
                    </p>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-205 overflow-hidden shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-150 text-[10px] text-slate-450 uppercase tracking-wider font-extrabold">
                      <th className="p-4 pl-6 text-center w-12 select-none">Select</th>
                      <th className="p-4">Place / Site Location Details</th>
                      <th className="p-4">Region DO</th>
                      <th className="p-4 text-center">Capacity</th>
                      <th className="p-4">Contract Period</th>
                      <th className="p-4 text-right">Rent details (Monthly)</th>
                      <th className="p-4">Fuel Plan</th>
                      <th className="p-4">Status & Alarms</th>
                      <th className="p-4 text-center pr-6">Docs</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredContracts.map((ct) => {
                      // Determine if past deadline
                      const isExpiredDate = ct.endDate ? new Date(ct.endDate) < new Date() : false;
                      const displayStatus = isExpiredDate && ct.status === 'active' ? 'expired' : ct.status;
                      
                      let badgeColor = "bg-slate-100 text-slate-600";
                      if (displayStatus === 'active') badgeColor = "bg-emerald-50 text-emerald-700 border border-emerald-200";
                      else if (displayStatus === 'renewal_required') badgeColor = "bg-amber-50 text-amber-700 border border-amber-200 animate-pulse";
                      else if (displayStatus === 'completed') badgeColor = "bg-slate-100 text-slate-650 border border-slate-200";
                      else if (displayStatus === 'expired') badgeColor = "bg-red-50 text-rose-700 border border-red-200 font-bold";

                      const isSelected = selectedContractId === ct.id;

                      return (
                        <tr 
                          key={ct.id} 
                          onClick={() => setSelectedContractId(ct.id)}
                          className={`border-b border-slate-100 hover:bg-slate-50/50 transition cursor-pointer ${
                            isSelected ? 'bg-blue-50/40 border-l-4 border-l-blue-600 font-medium' : ''
                          }`}
                        >
                          
                          {/* Radio select circle */}
                          <td className="p-4 pl-6 text-center select-none" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="radio"
                              name="contractSelectionRadio"
                              checked={isSelected}
                              onChange={() => setSelectedContractId(ct.id)}
                              className="h-4.5 w-4.5 text-blue-600 focus:ring-blue-500 border-slate-300 cursor-pointer accent-blue-600"
                            />
                          </td>

                          {/* Site Description */}
                          <td className="p-4 font-sans">
                            <div className="font-extrabold text-xs text-slate-800 flex items-center gap-1.5">
                              🏢 {ct.siteName}
                            </div>
                            
                            {ct.notes && (
                              <div className="text-[10px] text-slate-400 mt-1 font-medium truncate max-w-[220px]" title={ct.notes}>
                                📝 {ct.notes}
                              </div>
                            )}
                          </td>

                          {/* District Office */}
                          <td className="p-4 font-bold text-xs text-slate-600">{ct.doName}</td>

                          {/* Capacity badge */}
                          <td className="p-4 text-center">
                            <span className="bg-slate-100 text-slate-707 px-2.5 py-1 rounded text-[10px] font-black font-mono">
                              {ct.gensetCapacity}
                            </span>
                          </td>

                          {/* Period duration From-To */}
                          <td className="p-4 text-xs text-slate-550 font-semibold font-mono space-y-0.5">
                            <div className="flex items-center gap-1">
                              <span className="text-[10px] text-slate-400 uppercase">From:</span>
                              <span>{ct.startDate ? new Date(ct.startDate + 'T00:00:00').toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Pending'}</span>
                            </div>
                            <div className="flex items-center gap-1">
                              <span className="text-[10px] text-slate-400 uppercase">To:</span>
                              <span className={isExpiredDate ? "text-rose-700 font-black decoration-line-through" : ""}>
                                {ct.endDate ? new Date(ct.endDate + 'T00:00:00').toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Pending'}
                              </span>
                            </div>
                          </td>

                          {/* Rent Pricing details with indication of archives */}
                          <td className="p-4 text-right">
                            <div className="text-xs font-black text-slate-850">
                              ₹{ct.monthlyRent.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                              <span className="text-[9.5px] text-slate-500 font-bold ml-1 uppercase">
                                {ct.contractType === 'yearly_rental' ? '/ yr' : ct.contractType === 'daily_rental' ? '/ day' : '/ mo'}
                              </span>
                            </div>
                            {(ct.overtimeCharges || ct.operatorOtAllowance) ? (
                              <div className="text-[9.5px] text-slate-455 mt-0.5 leading-none font-semibold">
                                {ct.overtimeCharges ? `OT: ₹${ct.overtimeCharges}/hr` : ''} 
                                {ct.operatorOtAllowance ? ` • Op: ₹${ct.operatorOtAllowance}/hr` : ''}
                              </div>
                            ) : null}
                            
                            {/* Past Renewal Archives indicator */}
                            {ct.historicalRates && ct.historicalRates.length > 0 && (
                              <div className="mt-1 flex items-center justify-end gap-1 text-[9px] text-amber-600 font-bold">
                                <History className="h-2.5 w-2.5" />
                                <span>{ct.historicalRates.length} Archived Cycles</span>
                              </div>
                            )}
                          </td>

                          {/* Fuel Scheme */}
                          <td className="p-4 font-sans">
                            {ct.fuelType === 'with_fuel' ? (
                              <span className="bg-blue-50 text-blue-700 border border-blue-200 px-2 py-0.5 rounded text-[10px] font-extrabold inline-flex items-center gap-1 uppercase tracking-wide">
                                <Fuel className="h-3 w-3" />
                                With Fuel
                              </span>
                            ) : (
                              <span className="bg-indigo-50 text-indigo-700 border border-indigo-200 px-2 py-0.5 rounded text-[10px] font-extrabold inline-flex items-center gap-1 uppercase tracking-wide">
                                Without Fuel
                              </span>
                            )}
                          </td>

                          {/* Active / Renewal / Finished layout status */}
                          <td className="p-4 font-sans">
                            <span className={`px-2.5 py-1 rounded text-[10px] font-black uppercase tracking-wider ${badgeColor}`}>
                              {displayStatus.replace('_', ' ')}
                            </span>
                          </td>

                          {/* Documents list */}
                          <td className="p-4 text-center pr-6">
                            {ct.documents && ct.documents.length > 0 ? (
                              <div className="inline-flex items-center justify-center bg-blue-50 text-blue-700 border border-blue-200 h-6 w-6 rounded-full text-[10px] font-black" title={`${ct.documents.length} document(s) uploaded`}>
                                {ct.documents.length}
                              </div>
                            ) : (
                              <span className="text-[10px] text-slate-350">—</span>
                            )}
                          </td>

                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Bottom selection control panel (Unified Action Trigger) */}
            <div className="bg-white rounded-xl border-2 border-blue-200 overflow-hidden shadow-sm mt-4">
              <div className="bg-gradient-to-r from-blue-700 to-indigo-850 px-6 py-4 text-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-center gap-2.5">
                  <div className="p-1.5 bg-white/10 rounded-lg text-white">
                    <Briefcase className="h-4.5 w-4.5 shrink-0" />
                  </div>
                  <div>
                    <h4 className="font-extrabold text-xs uppercase tracking-wider text-blue-100">
                      Contract Action Control Center
                    </h4>
                    <p className="text-[11px] text-blue-150 font-medium font-sans">
                      {selectedContract ? `Active Selection: ${selectedContract.siteName}` : 'Select any contract row above to unlock standard management actions'}
                    </p>
                  </div>
                </div>
                
                {selectedContract && (
                  <div className="flex items-center gap-1.5 bg-white/10 px-3 py-1 rounded-full text-[10px] font-black uppercase text-blue-105 border border-white/20">
                    Status: <span className="text-white ml-1">{selectedContract.status.replace('_', ' ')}</span>
                  </div>
                )}
              </div>

              <div className="p-5 bg-slate-50/50">
                {selectedContract ? (
                  <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-5 font-sans">
                    {/* Selected Contract info details */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 w-full lg:w-auto">
                      <div>
                        <div className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider">Site Name</div>
                        <div className="text-xs font-black text-slate-805">🏢 {selectedContract.siteName}</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider">Region DO</div>
                        <div className="text-xs font-bold text-slate-700">{selectedContract.doName}</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider">Contract Rent</div>
                        <div className="text-xs font-black text-slate-900">₹{selectedContract.monthlyRent.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider">Active Interval</div>
                        <div className="text-[11px] font-mono text-slate-605 font-semibold">
                          {selectedContract.startDate} to {selectedContract.endDate || 'N/A'}
                        </div>
                      </div>
                    </div>

                    {/* Unified button actions */}
                    <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto justify-end">
                      {/* 1. Edit */}
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(selectedContract)}
                        className="flex items-center gap-1.5 px-4 py-2.5 text-xs font-black bg-white hover:bg-slate-105 text-slate-800 border border-slate-200 rounded-lg shadow-2xs transition hover:border-slate-350 cursor-pointer"
                        title="Open Form to update pricing terms or document updates"
                      >
                        <Edit2 className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                        <span>Edit Details</span>
                      </button>

                      {/* 2. Site History */}
                      <button
                        type="button"
                        onClick={() => setActiveHistoryModalContract(selectedContract)}
                        className="flex items-center gap-1.5 px-4 py-2.5 text-xs font-black bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 rounded-lg shadow-2xs transition cursor-pointer"
                        title="Inspect historical lease roll-overs & past rate profiles for this specific branch"
                      >
                        <History className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                        <span>Site History ({selectedContract.historicalRates?.length || 0})</span>
                      </button>

                      {/* 3. Renew */}
                      {selectedContract.status !== 'completed' && (
                        <button
                          type="button"
                          onClick={() => handleOpenRenewal(selectedContract)}
                          className="flex items-center gap-1.5 px-4 py-2.5 text-xs font-black bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg shadow-2xs transition cursor-pointer"
                          title="Renew current period & log current rate to archives"
                        >
                          <RefreshCw className="h-3.5 w-3.5 shrink-0" />
                          <span>Renew Contract</span>
                        </button>
                      )}

                      {/* 4. Complete */}
                      {selectedContract.status === 'active' && (
                        <button
                          type="button"
                          onClick={() => handleCompleteContract(selectedContract.id)}
                          className="flex items-center gap-1.5 px-4 py-2.5 text-xs font-black bg-slate-200 hover:bg-slate-300 text-slate-800 border border-slate-300 rounded-lg shadow-2xs transition cursor-pointer"
                          title="Mark contract lease agreement as finished"
                        >
                          <CheckCircle className="h-3.5 w-3.5 text-slate-600 shrink-0" />
                          <span>Mark Completed</span>
                        </button>
                      )}

                      {/* 5. Delete */}
                      <button
                        type="button"
                        onClick={() => {
                          handleDeleteContract(selectedContract.id);
                          setSelectedContractId('');
                        }}
                        className="flex items-center gap-1.5 px-4 py-2.5 text-xs font-black bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg shadow-2xs transition cursor-pointer"
                        title="Permanently erase record"
                      >
                        <Trash2 className="h-3.5 w-3.5 text-rose-500 shrink-0" />
                        <span>Delete Contract</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center p-6 text-center text-slate-500">
                    <div className="p-3 bg-blue-50 text-blue-500 rounded-full mb-3">
                      <Info className="h-5 w-5" />
                    </div>
                    <h5 className="font-extrabold text-xs uppercase tracking-wider text-slate-600">No Selection</h5>
                    <p className="text-[11.5px] text-slate-455 mt-1 max-w-md font-medium">
                      Click on any contract row or select the radio button on the far left of the ledger table to enable quick bottom action items.
                    </p>
                  </div>
                )}
              </div>
            </div>

          </div>
          ) : (
            <div className="bg-white rounded-xl border border-slate-205 p-12 text-center text-slate-600">
              <Briefcase className="h-10 w-10 text-slate-300 mx-auto mb-3" />
              <h3 className="text-sm font-extrabold text-slate-800 uppercase tracking-widest leading-none">No matched contracts</h3>
              <p className="text-xs text-slate-455 mt-1.5 max-w-sm mx-auto">
                No contract records matched your selected DO location, Fuel system or search terms. Clear filters or create a new contract.
              </p>
            </div>
          )}

          {/* BOTTOM Unified Action Tracker Selector close */}
          </div>
          ) : activeTab === 'history-report' ? (
            /* CONSOLIDATED HISTORY REPORT VIEW (GROUPED DIVISION/CLIENT WISE) */
            <div className="space-y-6">
              
              {/* Report Header Card */}
              <div className="bg-white p-5 rounded-xl border border-slate-205 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <h2 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
                    Consolidated Historical Pricing & Rollover Ledger
                  </h2>
                  <p className="text-xs text-slate-500 font-medium font-sans">
                    This report compiles past rental rates, start/end contract periods, and agreement amendments archived automatically when a site lease is rolled over or renewed.
                  </p>
                </div>
                
                {/* Print button specifically for the history report */}
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-lg shadow-xs transition flex items-center gap-1.5 cursor-pointer print-hidden"
                >
                  <Printer className="h-4 w-4 text-amber-400" />
                  <span>Print Historical Report</span>
                </button>
              </div>

              {/* History Search & Selectors Panel */}
              <div className="bg-slate-55 p-5 rounded-xl border border-slate-200/85 shadow-xs space-y-4 print-hidden">
                <div className="flex items-center gap-2 text-slate-850 pb-2 border-b border-slate-200/60 font-sans">
                  <Filter className="h-4 w-4 text-blue-600 shrink-0" />
                  <span className="text-xs font-extrabold uppercase tracking-widest text-slate-755">Filter & Group Consolidated Archives</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 font-sans">
                  {/* Group By Selector */}
                  <div className="space-y-1">
                    <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">Group Records By</label>
                    <select
                      value={historyGroupBy}
                      onChange={(e) => setHistoryGroupBy(e.target.value as any)}
                      className="w-full p-2.5 bg-white border border-slate-220 hover:border-slate-300 rounded-lg text-xs font-bold text-slate-705 outline-none cursor-pointer focus:border-blue-500 transition-all"
                    >
                      <option value="division">Division-wise (Region DO)</option>
                      <option value="client">Client-wise</option>
                      <option value="none font-sans">No Grouping (Flat list)</option>
                    </select>
                  </div>

                  {/* Division (DO) Filter */}
                  <div className="space-y-1">
                    <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">Filter by Region DO</label>
                    <select
                      value={historyFilterDo}
                      onChange={(e) => setHistoryFilterDo(e.target.value)}
                      className="w-full p-2.5 bg-white border border-slate-220 hover:border-slate-300 rounded-lg text-xs font-bold text-slate-705 outline-none cursor-pointer focus:border-blue-500 transition-all font-sans"
                    >
                      <option value="all">All District Offices</option>
                      {districtOffices.map(doName => (
                        <option key={doName} value={doName}>{doName}</option>
                      ))}
                    </select>
                  </div>

                  {/* Client Filter */}
                  <div className="space-y-1">
                    <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">Filter by Client Account</label>
                    <select
                      value={historyFilterClient}
                      onChange={(e) => setHistoryFilterClient(e.target.value)}
                      className="w-full p-2.5 bg-white border border-slate-220 hover:border-slate-300 rounded-lg text-xs font-bold text-slate-705 outline-none cursor-pointer focus:border-blue-500 transition-all font-sans"
                    >
                      <option value="all">All Clients </option>
                      {uniqueClients.map(clientName => (
                        <option key={clientName} value={clientName}>{clientName}</option>
                      ))}
                    </select>
                  </div>

                  {/* Interactive Text Search */}
                  <div className="space-y-1">
                    <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">Search Location/DO/Client</label>
                    <div className="relative">
                      <Search className="absolute left-3 top-3 h-3.5 w-3.5 text-slate-400" />
                      <input
                        type="text"
                        placeholder="Search past logs..."
                        value={historySearchQuery}
                        onChange={(e) => setHistorySearchQuery(e.target.value)}
                        className="w-full pl-9 pr-4 py-2.5 bg-white hover:bg-slate-50 focus:bg-white border border-slate-200 focus:border-blue-400 outline-none rounded-lg text-xs font-semibold text-slate-700 transition"
                      />
                    </div>
                  </div>
                </div>

                {/* Reset Filters button */}
                {(historySearchQuery || historyFilterDo !== 'all' || historyFilterClient !== 'all') && (
                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setHistorySearchQuery('');
                        setHistoryFilterDo('all');
                        setHistoryFilterClient('all');
                      }}
                      className="px-3.5 py-1.5 text-[11px] font-bold text-rose-650 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-all"
                    >
                      Reset Filter Parameters
                    </button>
                  </div>
                )}
              </div>

              {/* Displaying Grouped/Filtered Results */}
              {Object.keys(groupedHistoricalRecords).length > 0 && filteredHistoricalRecords.length > 0 ? (
                <div className="space-y-6">
                  {Object.keys(groupedHistoricalRecords).map(groupKey => {
                    const groupRecords = groupedHistoricalRecords[groupKey];
                    if (groupRecords.length === 0) return null;

                    // Compute Stats for this Group
                    const totalRentInGroup = groupRecords.reduce((acc, r) => acc + r.rent, 0);
                    const avgRentInGroup = totalRentInGroup / groupRecords.length;

                    return (
                      <div key={groupKey} className="bg-white rounded-xl border border-slate-205 overflow-hidden shadow-xs print:border-none">
                        {/* Group Header Banner */}
                        <div className="bg-slate-50 border-b border-slate-150 p-4 px-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-sans">📁</span>
                            <h3 className="text-xs font-black uppercase text-slate-800 tracking-wider">
                              {groupKey}
                            </h3>
                            <span className="bg-blue-100 text-blue-800 font-extrabold px-2 py-0.5 rounded-full text-[10px]">
                              {groupRecords.length} archived cycle(s)
                            </span>
                          </div>

                          <div className="text-[10px] text-slate-500 font-semibold space-x-3 font-sans">
                            <span>Avg Rent: <strong className="text-slate-850 font-extrabold font-sans">₹{avgRentInGroup.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong></span>
                            <span>Total Past Volume: <strong className="text-slate-905 font-black font-sans">₹{totalRentInGroup.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong></span>
                          </div>
                        </div>

                        {/* Group Table */}
                        <div className="overflow-x-auto">
                          <table className="w-full text-left border-collapse">
                            <thead>
                              <tr className="bg-slate-50/50 border-b border-slate-100 text-[10px] text-slate-455 uppercase tracking-wider font-extrabold">
                                <th className="p-3.5 pl-6">Location</th>
                                <th className="p-3.5">Assigned Client</th>
                                <th className="p-3.5">Division DO</th>
                                <th className="p-3.5 text-center">Genset Capacity</th>
                                <th className="p-3.5">Historical Period</th>
                                <th className="p-3.5 text-right pr-6">Monthly Rent Rate</th>
                              </tr>
                            </thead>
                            <tbody>
                              {groupRecords.map((rec, idx) => (
                                <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50/50 transition font-sans">
                                  <td className="p-3.5 pl-6 font-bold text-xs text-slate-800">🏢 {rec.siteName}</td>
                                  <td className="p-3.5 text-xs font-medium text-slate-650">{rec.clientName}</td>
                                  <td className="p-3.5 text-xs font-bold text-slate-500">{rec.doName}</td>
                                  <td className="p-3.5 text-center">
                                    <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded text-[10px] font-black font-mono">
                                      {rec.gensetCapacity}
                                    </span>
                                  </td>
                                  <td className="p-3.5 text-xs font-semibold font-mono text-slate-500">
                                    {rec.fromDate ? new Date(rec.fromDate + 'T00:00:00').toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' }) : 'N/A'} to {rec.toDate ? new Date(rec.toDate + 'T00:00:00').toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' }) : 'N/A'}
                                  </td>
                                  <td className="p-3.5 text-right pr-6 font-black text-slate-905 font-mono">
                                    ₹{rec.rent.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="bg-white rounded-xl border border-slate-205 p-12 text-center text-slate-600 font-sans">
                  <History className="h-10 w-10 text-slate-300 mx-auto mb-3 animate-pulse" />
                  <h3 className="text-sm font-extrabold text-slate-800 uppercase tracking-widest leading-none">
                    No Archived Cycles Registered
                  </h3>
                  <p className="text-xs text-slate-455 mt-2 max-w-sm mx-auto leading-relaxed">
                    No historical rent profiles match your filter parameters. Historical contract indexes are automatically archived when selecting a contract and triggering a <strong>Renew Link / Rollover</strong>.
                  </p>
                </div>
              )}
            </div>
          ) : (
            /* CONTRACT SECURITY DEPOSITS MANAGEMENT TAB */
            <div className="space-y-6">
              <div className="bg-white p-5 rounded-xl border border-slate-205 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div>
                  <h2 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
                    Contract Security Deposits Register
                  </h2>
                  <p className="text-xs text-slate-500 font-medium font-sans">
                    Track security deposits paid to clients/departments to secure rental contracts, track refund statuses, and flag unrefunded deposits past contract expiry.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDepContractId(contracts[0]?.id || '');
                    setDepAmount('');
                    setDepDatePaid(new Date().toISOString().split('T')[0]);
                    setDepMode('dd');
                    setDepRefNo('');
                    setDepStatus('held');
                    setDepNotes('');
                    setShowAddDepositModal(true);
                  }}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg shadow-xs transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="h-4 w-4" /> Record Security Deposit
                </button>
              </div>

              {/* Security Deposits Summary Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className="bg-white p-4 rounded-xl border border-slate-200">
                  <span className="text-[10px] text-slate-400 font-extrabold uppercase">Total Held Deposits</span>
                  <p className="text-lg font-black text-slate-900 mt-1">
                    ₹{(db.contractSecurityDeposits || [])
                      .filter(d => d.status === 'held')
                      .reduce((sum, d) => sum + (d.amountPaid || 0), 0)
                      .toLocaleString('en-IN')}
                  </p>
                </div>
                <div className="bg-white p-4 rounded-xl border border-slate-200">
                  <span className="text-[10px] text-slate-400 font-extrabold uppercase">Refund Initiated</span>
                  <p className="text-lg font-black text-amber-700 mt-1">
                    ₹{(db.contractSecurityDeposits || [])
                      .filter(d => d.status === 'refund_initiated')
                      .reduce((sum, d) => sum + (d.amountPaid || 0), 0)
                      .toLocaleString('en-IN')}
                  </p>
                </div>
                <div className="bg-white p-4 rounded-xl border border-slate-200">
                  <span className="text-[10px] text-slate-400 font-extrabold uppercase">Total Refunded</span>
                  <p className="text-lg font-black text-emerald-700 mt-1">
                    ₹{(db.contractSecurityDeposits || [])
                      .filter(d => d.status === 'refunded')
                      .reduce((sum, d) => sum + (d.refundAmount || d.amountPaid || 0), 0)
                      .toLocaleString('en-IN')}
                  </p>
                </div>
                <div className="bg-white p-4 rounded-xl border border-slate-200">
                  <span className="text-[10px] text-slate-400 font-extrabold uppercase">Expired Contracts Pending Refund</span>
                  <p className="text-lg font-black text-red-600 mt-1">
                    {(db.contractSecurityDeposits || []).filter(d => {
                      if (d.status !== 'held') return false;
                      const c = contracts.find(x => x.id === d.contractId);
                      if (!c?.endDate) return false;
                      return new Date(c.endDate) < new Date();
                    }).length} Deposits
                  </p>
                </div>
              </div>

              {/* Deposits Table */}
              <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700 font-bold uppercase text-[11px] border-b border-slate-200">
                      <th className="p-3.5">Contract / Site</th>
                      <th className="p-3.5">Amount Paid</th>
                      <th className="p-3.5">Date Paid / Mode</th>
                      <th className="p-3.5">Ref No</th>
                      <th className="p-3.5">Contract End</th>
                      <th className="p-3.5 text-center">Status</th>
                      <th className="p-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-slate-800">
                    {(db.contractSecurityDeposits || []).length === 0 ? (
                      <tr>
                        <td colSpan={7} className="p-8 text-center text-slate-400 italic">No contract security deposits recorded yet. Click "Record Security Deposit" to add one.</td>
                      </tr>
                    ) : (
                      (db.contractSecurityDeposits || []).map(d => {
                        const c = contracts.find(x => x.id === d.contractId);
                        const isExpiredPending = d.status === 'held' && c?.endDate && new Date(c.endDate) < new Date();
                        return (
                          <tr key={d.id} className={`hover:bg-slate-50 font-medium ${isExpiredPending ? 'bg-red-50/40' : ''}`}>
                            <td className="p-3.5 font-bold text-slate-900">
                              {c?.siteName || 'Contract'} <span className="text-slate-400 font-normal">({c?.doName || 'DO'})</span>
                              {isExpiredPending && (
                                <span className="ml-2 px-1.5 py-0.5 bg-red-100 text-red-800 rounded text-[9px] font-black uppercase">
                                  ⚠️ Contract Expired - Refund Due
                                </span>
                              )}
                            </td>
                            <td className="p-3.5 font-mono font-bold text-blue-800">₹{d.amountPaid.toLocaleString('en-IN')}</td>
                            <td className="p-3.5">{d.datePaid} <span className="text-slate-400 uppercase text-[10px]">({d.mode})</span></td>
                            <td className="p-3.5 font-mono text-slate-600">{d.refNo || '—'}</td>
                            <td className="p-3.5 font-mono">{c?.endDate || '—'}</td>
                            <td className="p-3.5 text-center">
                              <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase ${
                                d.status === 'held' ? 'bg-amber-100 text-amber-800' :
                                d.status === 'refund_initiated' ? 'bg-blue-100 text-blue-800' :
                                d.status === 'refunded' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                              }`}>
                                {d.status.replace('_', ' ')}
                              </span>
                            </td>
                            <td className="p-3.5 text-right space-x-1">
                              {d.status === 'held' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onUpdateDb(prev => ({
                                      ...prev,
                                      contractSecurityDeposits: (prev.contractSecurityDeposits || []).map(item =>
                                        item.id === d.id ? { ...item, status: 'refund_initiated', refundInitiatedDate: new Date().toISOString().split('T')[0] } : item
                                      )
                                    }));
                                  }}
                                  className="px-2 py-1 bg-amber-600 text-white rounded text-[10px] font-bold hover:bg-amber-700"
                                >
                                  Initiate Refund
                                </button>
                              )}
                              {(d.status === 'held' || d.status === 'refund_initiated') && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onUpdateDb(prev => ({
                                      ...prev,
                                      contractSecurityDeposits: (prev.contractSecurityDeposits || []).map(item =>
                                        item.id === d.id ? { ...item, status: 'refunded', refundReceivedDate: new Date().toISOString().split('T')[0], refundAmount: d.amountPaid } : item
                                      )
                                    }));
                                  }}
                                  className="px-2 py-1 bg-emerald-600 text-white rounded text-[10px] font-bold hover:bg-emerald-700"
                                >
                                  Mark Refunded
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Record Deposit Modal */}
              {showAddDepositModal && (
                <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
                  <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 space-y-4">
                    <div className="flex justify-between items-center border-b pb-3">
                      <h3 className="font-bold text-slate-900 text-sm uppercase">Record Security Deposit Paid</h3>
                      <button onClick={() => setShowAddDepositModal(false)} className="text-slate-400 hover:text-slate-600"><X className="w-4 h-4" /></button>
                    </div>

                    <div className="space-y-3 text-xs">
                      <div>
                        <label className="block text-slate-600 font-bold mb-1">Contract / Site</label>
                        <select
                          value={depContractId}
                          onChange={e => setDepContractId(e.target.value)}
                          className="w-full border rounded px-3 py-2 bg-white"
                        >
                          {contracts.map(c => (
                            <option key={c.id} value={c.id}>{c.siteName} - {c.doName} ({c.gensetCapacity})</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-slate-600 font-bold mb-1">Amount Paid (₹)</label>
                        <input
                          type="number"
                          value={depAmount}
                          onChange={e => setDepAmount(e.target.value)}
                          placeholder="e.g. 50000"
                          className="w-full border rounded px-3 py-2"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-slate-600 font-bold mb-1">Date Paid</label>
                          <input
                            type="date"
                            value={depDatePaid}
                            onChange={e => setDepDatePaid(e.target.value)}
                            className="w-full border rounded px-3 py-2"
                          />
                        </div>
                        <div>
                          <label className="block text-slate-600 font-bold mb-1">Payment Mode</label>
                          <select
                            value={depMode}
                            onChange={e => setDepMode(e.target.value as any)}
                            className="w-full border rounded px-3 py-2 bg-white"
                          >
                            <option value="dd">Demand Draft (DD)</option>
                            <option value="cheque">Cheque</option>
                            <option value="online">Online / NEFT</option>
                            <option value="other">Other</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="block text-slate-600 font-bold mb-1">Instrument / Ref No</label>
                        <input
                          type="text"
                          value={depRefNo}
                          onChange={e => setDepRefNo(e.target.value)}
                          placeholder="e.g. DD # 482019"
                          className="w-full border rounded px-3 py-2"
                        />
                      </div>

                      <div>
                        <label className="block text-slate-600 font-bold mb-1">Notes</label>
                        <textarea
                          value={depNotes}
                          onChange={e => setDepNotes(e.target.value)}
                          placeholder="Deposit conditions, bank details, etc."
                          rows={2}
                          className="w-full border rounded px-3 py-2"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-2 border-t">
                      <button
                        type="button"
                        onClick={() => setShowAddDepositModal(false)}
                        className="px-4 py-2 border rounded text-xs font-bold text-slate-600"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const amt = parseFloat(depAmount) || 0;
                          if (!depContractId || amt <= 0 || !depDatePaid) {
                            alert('Please select a contract, date paid, and valid deposit amount.');
                            return;
                          }
                          const newDep: ContractSecurityDeposit = {
                            id: `dep-${Date.now()}`,
                            contractId: depContractId,
                            amountPaid: amt,
                            datePaid: depDatePaid,
                            mode: depMode,
                            refNo: depRefNo,
                            status: depStatus,
                            notes: depNotes
                          };
                          onUpdateDb(prev => ({
                            ...prev,
                            contractSecurityDeposits: [...(prev.contractSecurityDeposits || []), newDep]
                          }));
                          setShowAddDepositModal(false);
                        }}
                        className="px-4 py-2 bg-blue-600 text-white rounded text-xs font-bold hover:bg-blue-700"
                      >
                        Save Security Deposit
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

        </div>
      )}

      {/* VIEW: CREATE OR EDIT COMPREHENSIVE FORM */}
      {subView === 'create-edit' && (
        <form onSubmit={handleSaveContract} className="bg-white rounded-xl border border-slate-205 overflow-hidden shadow-xs">
          
          <div className="bg-gradient-to-r from-blue-700 to-indigo-850 text-white p-5 px-6 flex justify-between items-center">
            <div>
              <h3 className="text-sm font-extrabold tracking-wider uppercase flex items-center gap-2">
                <Briefcase className="h-4.5 w-4.5" />
                {editingContract ? 'Modify Rental Lease Contract Agreement' : 'Register Lease Contract Agreement'}
              </h3>
              <p className="text-[11px] text-blue-100 mt-1 leading-none">
                Define your client base parameters, monthly rents, and diesel rates.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSubView('list')}
              className="p-1 hover:bg-white/10 rounded-lg text-white/80 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="p-6 md:p-8 space-y-6 bg-slate-50/20">
            
            {/* 1. Core Identification and Site Mapping */}
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
              <h4 className="text-xs font-extrabold text-blue-900 border-b border-blue-50 pb-2 flex items-center gap-1.5 uppercase tracking-wider font-sans">
                <Building className="h-4 w-4 text-blue-600" />
                1. Place & Location Mapping
              </h4>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                
                {/* Linked site selector */}
                <div>
                  <label className="text-[10px] text-slate-500 font-extrabold uppercase tracking-wider block mb-1">
                    Link to Active Site (Optional)
                  </label>
                  <select
                    value={formSiteId}
                    onChange={(e) => handleSiteSelectChange(e.target.value)}
                    className="w-full p-2.5 bg-white border border-slate-220 hover:border-slate-300 rounded-lg text-xs font-semibold text-slate-700 outline-none cursor-pointer"
                  >
                    <option value="">-- Choose site --</option>
                    {(db.sites || []).map(s => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                  <span className="text-[9px] text-slate-400 mt-1 block">
                    Pick a logged generator to auto-fill capacity, place name, and region DO.
                  </span>
                </div>

                {/* Place Name override */}
                <div>
                  <label className="text-[10px] text-slate-500 font-extrabold uppercase tracking-wider block mb-1">
                    Place / Site Name *
                  </label>
                  <input
                    type="text"
                    value={formSiteName}
                    onChange={(e) => setFormSiteName(e.target.value)}
                    placeholder="e.g. Rasipuram LIC"
                    className="w-full p-2.5 bg-white border border-slate-220 focus:border-blue-500 rounded-lg text-xs font-semibold text-slate-800 outline-none"
                    required
                  />
                </div>

                {/* DO region name */}
                <div>
                  <label className="text-[10px] text-slate-500 font-extrabold uppercase tracking-wider block mb-1">
                    DO / Region *
                  </label>
                  <input
                    type="text"
                    value={formDoName}
                    onChange={(e) => setFormDoName(e.target.value)}
                    placeholder="e.g. Salem DO"
                    className="w-full p-2.5 bg-white border border-slate-220 focus:border-blue-500 rounded-lg text-xs font-semibold text-slate-800 outline-none"
                    required
                  />
                </div>

                {/* Capacity override */}
                <div>
                  <label className="text-[10px] text-slate-500 font-extrabold uppercase tracking-wider block mb-1">
                    Genset Capacity *
                  </label>
                  <input
                    type="text"
                    value={formCapacity}
                    onChange={(e) => setFormCapacity(e.target.value)}
                    placeholder="e.g. 30 KVA"
                    className="w-full p-2.5 bg-white border border-slate-220 focus:border-blue-500 rounded-lg text-xs font-semibold text-slate-800 outline-none"
                    required
                  />
                </div>

                {/* Fuel system switch */}
                <div>
                  <label className="text-[10px] text-slate-500 font-extrabold uppercase tracking-wider block mb-1">
                    Fuel Arrangement Type
                  </label>
                  <div className="flex bg-slate-100 p-0.5 rounded-lg border border-slate-200">
                    <button
                      type="button"
                      onClick={() => setFormFuelType('with_fuel')}
                      className={`flex-1 py-1.5 text-xs font-bold rounded-lg cursor-pointer ${
                        formFuelType === 'with_fuel'
                          ? 'bg-blue-600 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      With Fuel
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormFuelType('without_fuel')}
                      className={`flex-1 py-1.5 text-xs font-bold rounded-lg cursor-pointer ${
                        formFuelType === 'without_fuel'
                          ? 'bg-blue-600 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Without Fuel
                    </button>
                  </div>
                </div>

                {/* Lease status */}
                <div>
                  <label className="text-[10px] text-slate-500 font-extrabold uppercase tracking-wider block mb-1">
                    Lease Status
                  </label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as any)}
                    className="w-full p-2.5 bg-white border border-slate-220 focus:border-blue-500 rounded-lg text-xs font-semibold text-slate-800 outline-none cursor-pointer"
                  >
                    <option value="active">Active (Currently Running)</option>
                    <option value="renewal_required">Renewal Required / Imminent</option>
                    <option value="completed">Completed / Finished Agreement</option>
                    <option value="expired">Expired</option>
                  </select>
                </div>

                {/* HSN Code */}
                <div>
                  <label className="text-[10px] text-slate-500 font-extrabold uppercase tracking-wider block mb-1">
                    HSN Code
                  </label>
                  <input
                    type="text"
                    value={formHsnCode}
                    onChange={(e) => setFormHsnCode(e.target.value)}
                    placeholder="e.g. 997319"
                    className="w-full p-2.5 bg-white border border-slate-220 focus:border-blue-500 rounded-lg text-xs font-semibold text-slate-800 outline-none"
                  />
                  <span className="text-[9px] text-slate-400 mt-1 block">
                    e.g. 997314 (office machinery), 997319 (other machinery)
                  </span>
                </div>

              </div>
            </div>

            {/* 2. Commercial Pricing Lease Terms */}
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
              <h4 className="text-xs font-extrabold text-blue-900 border-b border-blue-50 pb-2 flex items-center gap-1.5 uppercase tracking-wider">
                <Calendar className="h-4 w-4 text-blue-600" />
                2. Landlord Lease Rent & Overtime Billing Parameters
              </h4>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                
                {/* Contract Type Selector */}
                <div>
                  <label className="text-[10px] text-slate-500 font-extrabold uppercase tracking-wider block mb-1">
                    Contract Type *
                  </label>
                  <select
                    value={formContractType}
                    onChange={(e) => setFormContractType(e.target.value as any)}
                    className="w-full p-2.5 bg-white border border-slate-220 focus:border-blue-500 rounded-lg text-xs font-semibold text-slate-800 outline-none cursor-pointer"
                  >
                    <option value="monthly_rental">Monthly Rental</option>
                    <option value="yearly_rental">Yearly Rental</option>
                    <option value="daily_rental">Daily Rental</option>
                  </select>
                </div>

                <div>
                  <label className="text-[10px] text-slate-500 font-extrabold uppercase tracking-wider block mb-1">
                    Contract Start Date *
                  </label>
                  <input
                    type="date"
                    value={formStartDate}
                    onChange={(e) => setFormStartDate(e.target.value)}
                    className="w-full p-2.5 bg-white border border-slate-220 focus:border-blue-500 rounded-lg text-xs font-semibold text-slate-800 outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="text-[10px] text-slate-500 font-extrabold uppercase tracking-wider block mb-1">
                    Contract End Date *
                  </label>
                  <input
                    type="date"
                    value={formEndDate}
                    onChange={(e) => setFormEndDate(e.target.value)}
                    className="w-full p-2.5 bg-white border border-slate-220 focus:border-blue-500 rounded-lg text-xs font-semibold text-slate-800 outline-none"
                    required
                  />
                </div>

                {/* Dynamic rate denomination occurred from contract type */}
                <div>
                  <label className="text-[10px] text-blue-700 font-black uppercase tracking-wider block mb-1">
                    {formContractType === 'yearly_rental' ? 'Yearly Rental Rate (₹) *' : formContractType === 'daily_rental' ? 'Daily Rental Rate (₹) *' : 'Monthly Rental Rate (₹) *'}
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={formMonthlyRent}
                    onChange={(e) => setFormMonthlyRent(e.target.value)}
                    placeholder={formContractType === 'yearly_rental' ? 'e.g. 85000' : formContractType === 'daily_rental' ? 'e.g. 250' : 'e.g. 7277'}
                    className="w-full p-2.5 bg-white border border-slate-220 focus:border-blue-500 rounded-lg text-xs font-semibold text-slate-805 outline-none"
                    required
                  />
                </div>

                {/* Overtime charges yes/no applicability */}
                <div>
                  <label className="text-[10px] text-slate-500 font-extrabold uppercase tracking-wider block mb-1">
                    Overtime Charges Applicable?
                  </label>
                  <div className="flex bg-slate-105 p-0.5 rounded-lg border border-slate-200">
                    <button
                      type="button"
                      onClick={() => setFormOtApplicable('yes')}
                      className={`flex-1 py-1.5 text-[10px] font-extrabold rounded-md cursor-pointer transition-all ${
                        formOtApplicable === 'yes'
                          ? 'bg-blue-600 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900 bg-white/20'
                      }`}
                    >
                      Yes
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormOtApplicable('no')}
                      className={`flex-1 py-1.5 text-[10px] font-extrabold rounded-md cursor-pointer transition-all ${
                        formOtApplicable === 'no'
                          ? 'bg-blue-600 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900 bg-white/20'
                      }`}
                    >
                      No
                    </button>
                  </div>
                </div>

                {/* Overtime rate - conditionally disabled */}
                <div>
                  <label className={`text-[10px] font-extrabold uppercase tracking-wider block mb-1 ${formOtApplicable === 'no' ? 'text-slate-300 line-through' : 'text-slate-500'}`}>
                    Overtime rate per hour (After 6.30 PM) (₹)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={formOtApplicable === 'no' ? '' : formOvertimeCharges}
                    onChange={(e) => setFormOvertimeCharges(e.target.value)}
                    disabled={formOtApplicable === 'no'}
                    placeholder={formOtApplicable === 'no' ? 'Disabled (No OT)' : 'e.g. 150'}
                    className={`w-full p-2.5 border rounded-lg text-xs font-semibold outline-none transition-all ${
                      formOtApplicable === 'no'
                        ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed select-none'
                        : 'bg-white border-slate-220 focus:border-blue-500 text-slate-805'
                    }`}
                  />
                </div>

                {/* Diesel Liters - conditionally disabled if without_fuel */}
                <div>
                  <label className={`text-[10px] font-extrabold uppercase tracking-wider block mb-1 ${formFuelType === 'without_fuel' ? 'text-slate-300 line-through' : 'text-slate-500'}`}>
                    Diesel fuel lit per hour
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={formFuelType === 'without_fuel' ? '' : formDieselLiters}
                    onChange={(e) => setFormDieselLiters(e.target.value)}
                    disabled={formFuelType === 'without_fuel'}
                    placeholder={formFuelType === 'without_fuel' ? 'Disabled (Without Fuel)' : 'e.g. 5.80'}
                    className={`w-full p-2.5 border rounded-lg text-xs font-semibold outline-none transition-all ${
                      formFuelType === 'without_fuel'
                        ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed select-none'
                        : 'bg-white border-slate-220 focus:border-blue-500 text-slate-805'
                    }`}
                  />
                </div>

                {/* Operator Overtime - conditionally disabled */}
                <div>
                  <label className={`text-[10px] font-extrabold uppercase tracking-wider block mb-1 ${formOtApplicable === 'no' ? 'text-slate-300 line-through' : 'text-slate-500'}`}>
                    Operator overtime allowance per hour (₹)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={formOtApplicable === 'no' ? '' : formOperatorOt}
                    onChange={(e) => setFormOperatorOt(e.target.value)}
                    disabled={formOtApplicable === 'no'}
                    placeholder={formOtApplicable === 'no' ? 'Disabled (No OT)' : 'e.g. 50'}
                    className={`w-full p-2.5 border rounded-lg text-xs font-semibold outline-none transition-all ${
                      formOtApplicable === 'no'
                        ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed select-none'
                        : 'bg-white border-slate-220 focus:border-blue-500 text-slate-805'
                    }`}
                  />
                </div>

              </div>
            </div>

            {/* 3. Document Drag & Drop Upload Space */}
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
              <h4 className="text-xs font-extrabold text-blue-900 border-b border-blue-50 pb-2 flex items-center gap-1.5 uppercase tracking-wider">
                <Upload className="h-4 w-4 text-blue-600" />
                3. Attached Contract Papers, Agreements & Work Orders
              </h4>

              {/* Upload controls slot */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                
                <div className="p-4 bg-slate-50 border border-dashed border-slate-300 rounded-xl text-center space-y-2">
                  <div className="text-[9.5px] font-extrabold text-slate-550 uppercase tracking-widest leading-none">Agreements</div>
                  <input
                    type="file"
                    onChange={(e) => handleDocumentUpload(e, 'agreement')}
                    className="hidden"
                    id="doc-upload-ag"
                  />
                  <label
                    htmlFor="doc-upload-ag"
                    className="inline-flex items-center justify-center gap-1 bg-white hover:bg-slate-100 text-slate-705 border border-slate-200 px-3 py-1.5 rounded text-[10px] font-bold cursor-pointer transition w-full"
                  >
                    <Upload className="h-3 w-3" />
                    <span>Upload Agreement</span>
                  </label>
                </div>

                <div className="p-4 bg-slate-50 border border-dashed border-slate-300 rounded-xl text-center space-y-2">
                  <div className="text-[9.5px] font-extrabold text-slate-550 uppercase tracking-widest leading-none">Work Orders</div>
                  <input
                    type="file"
                    onChange={(e) => handleDocumentUpload(e, 'workorder')}
                    className="hidden"
                    id="doc-upload-wo"
                  />
                  <label
                    htmlFor="doc-upload-wo"
                    className="inline-flex items-center justify-center gap-1 bg-white hover:bg-slate-100 text-slate-705 border border-slate-200 px-3 py-1.5 rounded text-[10px] font-bold cursor-pointer transition w-full"
                  >
                    <Upload className="h-3 w-3" />
                    <span>Upload Work Order</span>
                  </label>
                </div>

                <div className="p-4 bg-slate-50 border border-dashed border-slate-300 rounded-xl text-center space-y-2">
                  <div className="text-[9.5px] font-extrabold text-slate-550 uppercase tracking-widest leading-none">Contract Doc</div>
                  <input
                    type="file"
                    onChange={(e) => handleDocumentUpload(e, 'contract_doc')}
                    className="hidden"
                    id="doc-upload-cd"
                  />
                  <label
                    htmlFor="doc-upload-cd"
                    className="inline-flex items-center justify-center gap-1 bg-white hover:bg-slate-100 text-slate-705 border border-slate-200 px-3 py-1.5 rounded text-[10px] font-bold cursor-pointer transition w-full"
                  >
                    <Upload className="h-3 w-3" />
                    <span>Upload lease papers</span>
                  </label>
                </div>

                <div className="p-4 bg-slate-50 border border-dashed border-slate-300 rounded-xl text-center space-y-2">
                  <div className="text-[9.5px] font-extrabold text-slate-550 uppercase tracking-widest leading-none font-sans">Other Annexures</div>
                  <input
                    type="file"
                    onChange={(e) => handleDocumentUpload(e, 'other')}
                    className="hidden"
                    id="doc-upload-ot"
                  />
                  <label
                    htmlFor="doc-upload-ot"
                    className="inline-flex items-center justify-center gap-1 bg-white hover:bg-slate-100 text-slate-705 border border-slate-200 px-3 py-1.5 rounded text-[10px] font-bold cursor-pointer transition w-full"
                  >
                    <Upload className="h-3 w-3" />
                    <span>Upload other file</span>
                  </label>
                </div>

              </div>

              {/* Uploaded files catalog */}
              {formDocuments.length > 0 ? (
                <div className="pt-3 space-y-2">
                  <div className="text-[10px] text-slate-450 uppercase font-extrabold tracking-wider">Currently Attached Documents ({formDocuments.length})</div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {formDocuments.map((doc) => {
                      let typeLabel = "Annexure";
                      if (doc.type === 'agreement') typeLabel = "Agreement File";
                      else if (doc.type === 'workorder') typeLabel = "Work Order Doc";
                      else if (doc.type === 'contract_doc') typeLabel = "Contract papers";

                      return (
                        <div key={doc.id} className="flex items-center justify-between p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <FileCheck className="h-4.5 w-4.5 text-blue-600 shrink-0" />
                            <div className="min-w-0">
                              <span className="font-bold text-slate-800 break-all block truncate" title={doc.name}>{doc.name}</span>
                              <span className="text-[9.5px] text-slate-400 block mt-0.5">
                                category: <span className="font-black text-slate-600 uppercase">{typeLabel}</span> • size: {doc.size || doc.fileSize || 'Unknown Size'} • date: {doc.uploadedAt}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 font-mono">
                            <button
                              type="button"
                              onClick={() => triggerDocumentDownload(doc)}
                              className="p-1 bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-105 rounded"
                              title="Download document payload files"
                            >
                              <Download className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteDocument(doc.id)}
                              className="p-1 bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-105 rounded"
                              title="Remove file"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-center text-slate-400 text-xs font-semibold">
                  No documents or contract workorders currently attached to this agreement profile. Use fields above to upload.
                </div>
              )}
            </div>

            {/* 4. Optional Historical rate cycles log from spreadsheet values */}
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
              <h4 className="text-xs font-extrabold text-blue-900 border-b border-blue-50 pb-2 flex items-center gap-1.5 uppercase tracking-wider">
                <History className="h-4 w-4 text-blue-600" />
                4. Historical Pricing Cycles Rent Log (Archives)
              </h4>

              {/* Add custom archive rates builder */}
              <div className="bg-slate-50/60 p-4 rounded-lg border border-slate-200 space-y-3">
                <span className="text-[10px] text-slate-550 font-extrabold uppercase tracking-wider block">
                  Add Historical Contract Period Rates manually:
                </span>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                  <div>
                    <label className="text-[9px] text-slate-500 font-bold uppercase block mb-1">From Date</label>
                    <input 
                      type="date"
                      value={histInputFrom}
                      onChange={(e) => setHistInputFrom(e.target.value)}
                      className="w-full p-2 bg-white border border-slate-220 rounded text-xs font-semibold"
                    />
                  </div>
                  <div>
                    <label className="text-[9px] text-slate-500 font-bold uppercase block mb-1">To Date</label>
                    <input 
                      type="date"
                      value={histInputTo}
                      onChange={(e) => setHistInputTo(e.target.value)}
                      className="w-full p-2 bg-white border border-slate-220 rounded text-xs font-semibold"
                    />
                  </div>
                  <div>
                    <label className="text-[9px] text-slate-500 font-bold uppercase block mb-1">Rent Amount (₹)</label>
                    <input 
                      type="number"
                      step="any"
                      placeholder="e.g. 6300"
                      value={histInputRent}
                      onChange={(e) => setHistInputRent(e.target.value)}
                      className="w-full p-2 bg-white border border-slate-220 rounded text-xs font-semibold"
                    />
                  </div>
                  <div>
                    <button
                      type="button"
                      onClick={() => {
                        if (!histInputFrom || !histInputTo || !histInputRent) {
                          alert('Please provide from-date, to-date, and rent amount values.');
                          return;
                        }
                        const rateItem: HistoricalRate = {
                          id: `hr-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
                          fromDate: histInputFrom,
                          toDate: histInputTo,
                          rent: parseFloat(histInputRent) || 0
                        };
                        setFormHistory(prev => [...prev, rateItem]);
                        setHistInputFrom('');
                        setHistInputTo('');
                        setHistInputRent('');
                      }}
                      className="w-full py-2 bg-slate-750 hover:bg-slate-800 text-white font-bold rounded text-xs transition cursor-pointer"
                    >
                      + Add Log Entry
                    </button>
                  </div>
                </div>
              </div>

              {formHistory.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
                  {formHistory.map((h, idx) => (
                    <div key={h.id} className="p-3 bg-amber-50/40 border border-amber-200/55 rounded-lg text-xs flex justify-between items-center">
                      <div className="space-y-0.5">
                        <span className="font-extrabold text-[10px] text-amber-900 block uppercase">Archive Log #{idx + 1} — Rent Record Cycle</span>
                        <span className="font-bold text-slate-805">Rent amount: ₹{h.rent.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                        <p className="text-[10px] text-slate-500 font-mono">
                          Period cycle: {new Date(h.fromDate + 'T00:00:00').toLocaleDateString('en-US', {day: '2-digit', month: 'short', year: 'numeric'})} to {new Date(h.toDate + 'T00:00:00').toLocaleDateString('en-US', {day: '2-digit', month: 'short', year: 'numeric'})}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setFormHistory(prev => prev.filter(item => item.id !== h.id))}
                        className="p-1 hover:bg-rose-100 text-rose-700 rounded transition cursor-pointer"
                        title="Delete this historical rate"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[11px] text-slate-400 font-medium italic mt-2">
                  No historical rent logs listed in this agreement profile yet. Either log them manually above, or activate the "Renew" workflow to archive automatically on rollover.
                </p>
              )}
            </div>

            {/* 5. General Remarks and Notes */}
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-3">
              <label className="text-[10px] text-slate-500 font-extrabold uppercase tracking-wider block">
                5. Special contract stipulations & general notes
              </label>
              <textarea
                value={formNotes}
                onChange={(e) => setFormNotes(e.target.value)}
                placeholder="Write contract terms or notes..."
                className="w-full text-xs font-semibold text-slate-800 p-2.5 bg-white border border-slate-220 rounded-lg outline-none min-h-[80px]"
              />
            </div>

          </div>

          <div className="bg-slate-50 p-4 px-6 border-t border-slate-150 flex items-center justify-end gap-3.5">
            <button
              type="button"
              onClick={() => setSubView('list')}
              className="px-4 py-2 text-xs font-bold bg-white text-slate-705 border border-slate-250 hover:bg-slate-50 rounded-lg shadow-sm transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-black bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-705 text-white rounded-lg shadow-md transition cursor-pointer"
            >
              {editingContract ? 'Update Contract Agreement' : 'Register Contract Agreement'}
            </button>
          </div>

        </form>
      )}

      {/* VIEW: CONTRACT RENEWAL ROLLOVER SUBVIEW */}
      {subView === 'renew' && (
        <form onSubmit={handleRenewSubmit} className="bg-white rounded-xl border border-slate-205 overflow-hidden shadow-xs">
          
          <div className="bg-gradient-to-r from-emerald-600 to-teal-700 text-white p-5 px-6 flex justify-between items-center">
            <div>
              <h3 className="text-sm font-extrabold tracking-wider uppercase flex items-center gap-2">
                <RefreshCw className="h-4.5 w-4.5 animate-spin" />
                Rollover / Renew Contract Lease Cycle
              </h3>
              <p className="text-[11px] text-emerald-100 mt-1 leading-none">
                Renew rent parameters for <span className="font-extrabold underline">{renewSiteName}</span>. Generates archives of old rates automatically.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSubView('list')}
              className="p-1 hover:bg-white/10 rounded-lg text-white/80 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="p-6 md:p-8 space-y-6 bg-slate-50/20">
            
            <div className="bg-blue-50/50 border border-blue-200 rounded-xl p-4 flex gap-3 text-xs text-blue-900 leading-relaxed">
              <Info className="h-5 w-5 text-blue-600 shrink-0" />
              <div>
                <span className="font-extrabold block">Rollover Automation active</span>
                Saving this form will archive the current lease dates & rate model in the **Historical rent logs** section of this agreement profile. This guarantees perfect historical lookup sheets tracking.
              </div>
            </div>

            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
              <h4 className="text-xs font-extrabold text-slate-805 border-b border-slate-100 pb-2 uppercase tracking-wider">
                New Period Cycle Rates
              </h4>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                
                <div>
                  <label className="text-[10px] text-slate-500 font-extrabold uppercase tracking-wider block mb-1">
                    New Start Date *
                  </label>
                  <input
                    type="date"
                    value={renewStartDate}
                    onChange={(e) => setRenewStartDate(e.target.value)}
                    className="w-full p-2.5 bg-white border border-slate-220 focus:border-blue-500 rounded-lg text-xs font-semibold text-slate-800 outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="text-[10px] text-slate-500 font-extrabold uppercase tracking-wider block mb-1">
                    New End Date *
                  </label>
                  <input
                    type="date"
                    value={renewEndDate}
                    onChange={(e) => setRenewEndDate(e.target.value)}
                    className="w-full p-2.5 bg-white border border-slate-220 focus:border-blue-500 rounded-lg text-xs font-semibold text-slate-800 outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="text-[10px] text-slate-500 font-extrabold uppercase tracking-wider block mb-1">
                    New Monthly Rent Amount (INR ₹) *
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={renewMonthlyRent}
                    onChange={(e) => setRenewMonthlyRent(e.target.value)}
                    placeholder="e.g. 7800"
                    className="w-full p-2.5 bg-white border border-slate-220 focus:border-blue-500 rounded-lg text-xs font-semibold text-slate-800 outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="text-[10px] text-slate-500 font-extrabold uppercase tracking-wider block mb-1">
                    Overtime rate per hour (After 6.30 PM) (₹)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={renewOvertime}
                    onChange={(e) => setRenewOvertime(e.target.value)}
                    placeholder="e.g. 150"
                    className="w-full p-2.5 bg-white border border-slate-220 focus:border-blue-500 rounded-lg text-xs font-semibold text-slate-808 outline-none"
                  />
                </div>

                <div>
                  <label className="text-[10px] text-slate-500 font-extrabold uppercase tracking-wider block mb-1 font-sans">
                    New Diesel consumption lit/hour (Rate)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={renewDiesel}
                    onChange={(e) => setRenewDiesel(e.target.value)}
                    placeholder="e.g. 5.80"
                    className="w-full p-2.5 bg-white border border-slate-220 focus:border-blue-500 rounded-lg text-xs font-semibold text-slate-808 outline-none"
                  />
                </div>

                <div>
                  <label className="text-[10px] text-slate-500 font-extrabold uppercase tracking-wider block mb-1">
                    New Operator overtime allowance per hour (₹)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={renewOperatorOt}
                    onChange={(e) => setRenewOperatorOt(e.target.value)}
                    className="w-full p-2.5 bg-white border border-slate-220 focus:border-blue-500 rounded-lg text-xs font-semibold text-slate-808 outline-none"
                  />
                </div>

              </div>
            </div>

            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-3">
              <label className="text-[10px] text-slate-500 font-extrabold uppercase tracking-wider block">
                Renewal Notes / Client agreement amendment number
              </label>
              <textarea
                value={renewNotes}
                onChange={(e) => setRenewNotes(e.target.value)}
                placeholder="e.g. Renewed under LIC letter Salem Ref: LIC-S/SL-04/2026 with a 5% inflation markup."
                className="w-full text-xs font-semibold text-slate-805 p-2.5 bg-white border border-slate-220 rounded-lg outline-none min-h-[70px]"
              />
            </div>

          </div>

          <div className="bg-slate-50 p-4 px-6 border-t border-slate-150 flex items-center justify-end gap-3.5">
            <button
              type="button"
              onClick={() => setSubView('list')}
              className="px-4 py-2 text-xs font-bold bg-white text-slate-705 border border-slate-250 hover:bg-slate-50 rounded-lg shadow-sm transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-black bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white rounded-lg shadow-md transition cursor-pointer"
            >
              Execute Renewal & Save Record
            </button>
          </div>

        </form>
      )}

      {/* ----------------------------------------------------
          INTERACTIVE HISTORICAL RATES TIMELINE MODAL POPUP
          ---------------------------------------------------- */}
      {activeHistoryModalContract && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white rounded-2xl w-full max-w-xl shadow-2xl border border-slate-150 overflow-hidden transform transition-all duration-300 scale-100">
            
            {/* Header */}
            <div className="bg-slate-900 text-white p-5 flex justify-between items-center">
              <div className="flex items-center gap-2">
                <span className="p-1.5 bg-amber-500 rounded text-slate-950 font-bold">
                  <History className="h-4.5 w-4.5" />
                </span>
                <div>
                  <h3 className="font-extrabold text-xs uppercase tracking-wider">Lease Rate Period Archives</h3>
                  <p className="text-[10px] text-slate-400 mt-0.5 leading-none">Complete chronological pricing lookup history</p>
                </div>
              </div>
              <button
                onClick={() => setActiveHistoryModalContract(null)}
                className="p-1 text-slate-400 hover:text-white hover:bg-white/10 rounded cursor-pointer transition"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            {/* Contents */}
            <div className="p-6 space-y-6">
              
              {/* Header Details card */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                <div className="text-[9px] text-slate-400 font-extrabold uppercase tracking-wider">Active Current Parameters</div>
                <h4 className="font-black text-xs text-slate-800 uppercase mt-1">
                  {activeHistoryModalContract.siteName}
                </h4>
                <div className="mt-2 text-xs flex justify-between items-baseline font-semibold text-slate-650">
                  <span>Current Rent: <strong className="text-slate-900">₹{activeHistoryModalContract.monthlyRent.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong></span>
                  <span className="font-mono text-[10px] text-slate-500">
                    {activeHistoryModalContract.startDate ? new Date(activeHistoryModalContract.startDate + 'T00:00:00').toLocaleDateString() : 'N/A'} to {activeHistoryModalContract.endDate ? new Date(activeHistoryModalContract.endDate + 'T00:00:00').toLocaleDateString() : 'N/A'}
                  </span>
                </div>
              </div>

              {/* Timeline list representing chronological periods */}
              <div className="relative border-l-2 border-amber-300 ml-4 pl-6 space-y-5">
                
                {/* Active current node */}
                <div className="relative">
                  <span className="absolute -left-[31px] top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 border-2 border-white ring-4 ring-emerald-100">
                    <span className="h-1.5 w-1.5 rounded-full bg-white" />
                  </span>
                  <div>
                    <span className="bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider inline-block">Active Current Rate</span>
                    <h5 className="font-bold text-xs text-slate-900 mt-1">₹{activeHistoryModalContract.monthlyRent.toLocaleString('en-IN', { minimumFractionDigits: 2 })} / month</h5>
                    <p className="text-[10px] text-slate-500 font-mono mt-0.5">
                      Period: {activeHistoryModalContract.startDate ? new Date(activeHistoryModalContract.startDate + 'T00:00:00').toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' }) : 'N/A'} to {activeHistoryModalContract.endDate ? new Date(activeHistoryModalContract.endDate + 'T00:00:00').toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' }) : 'N/A'}
                    </p>
                  </div>
                </div>

                {/* Historical nodes chronologically sorted */}
                {activeHistoryModalContract.historicalRates && activeHistoryModalContract.historicalRates.length > 0 ? (
                  [...(activeHistoryModalContract.historicalRates)]
                    .sort((a,b) => new Date(b.fromDate).getTime() - new Date(a.fromDate).getTime())
                    .map((h, idx, arr) => {
                      // Calculate increment markup from the previous chronological rate if available
                      const previousChronoItem = arr[idx + 1];
                      let diffPercentStr = "";
                      if (previousChronoItem) {
                        const hike = h.rent - previousChronoItem.rent;
                        const percent = (hike / previousChronoItem.rent) * 100;
                        if (!isNaN(percent)) {
                          diffPercentStr = ` (+${percent.toFixed(1)}% hike / +₹${hike.toLocaleString()})`;
                        }
                      }

                      return (
                        <div key={h.id} className="relative">
                          <span className="absolute -left-[31px] top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-amber-500 border-2 border-white ring-4 ring-amber-100">
                            <span className="h-1.5 w-1.5 rounded-full bg-white" />
                          </span>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] text-slate-500 font-extrabold uppercase font-sans">Previous Cycle #{arr.length - idx}</span>
                              {diffPercentStr && (
                                <span className="text-[9px] text-amber-700 font-black">{diffPercentStr}</span>
                              )}
                            </div>
                            <h5 className="font-bold text-xs text-slate-805 mt-1">₹{h.rent.toLocaleString('en-IN', { minimumFractionDigits: 2 })} / month</h5>
                            <p className="text-[10px] text-slate-500 font-mono mt-0.5">
                              Period: {new Date(h.fromDate + 'T00:00:00').toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' })} to {new Date(h.toDate + 'T00:00:00').toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' })}
                            </p>
                          </div>
                        </div>
                      );
                    })
                ) : (
                  <p className="text-[11px] text-slate-400 italic">No previous archived rental periods available.</p>
                )}

              </div>

            </div>

            {/* Close footer button */}
            <div className="bg-slate-50 p-4 border-t border-slate-150 flex justify-end">
              <button
                type="button"
                onClick={() => setActiveHistoryModalContract(null)}
                className="px-4 py-2 bg-slate-900 text-white font-bold text-xs rounded-lg hover:bg-slate-800 transition cursor-pointer"
              >
                Close History
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
