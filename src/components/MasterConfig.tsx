/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { AppDatabase, Client, ClientDivision, Site, Zone, Genset, CompanyConfig, BankDetails, Group, BusinessType, Branch } from '../types';
import { 
  Building2, 
  MapPin, 
  Users, 
  Settings2, 
  Plus, 
  Trash2, 
  Edit3, 
  Check, 
  CreditCard,
  PenTool,
  Upload,
  RefreshCw,
  Layers,
  FolderOpen,
  ChevronRight,
  ChevronDown,
  Tag,
  Landmark,
  Globe,
  X
} from 'lucide-react';

interface MasterConfigProps {
  db: AppDatabase;
  onUpdateDb: (updater: (prev: AppDatabase) => AppDatabase) => void;
  initialSubTab?: 'company' | 'clients' | 'gensets' | 'fuel-rates' | 'groups';
}

export default function MasterConfig({ db, onUpdateDb, initialSubTab = 'company' }: MasterConfigProps) {
  const [activeSubTab, setActiveSubTab] = useState<'company' | 'clients' | 'gensets' | 'fuel-rates' | 'groups'>(initialSubTab);

  useEffect(() => {
    if (initialSubTab) {
      setActiveSubTab(initialSubTab);
    }
  }, [initialSubTab]);

  // Form states for Groups
  const [groupNameInput, setGroupNameInput] = useState('');
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);

  const handleAddGroup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupNameInput.trim()) return;

    onUpdateDb((prev) => {
      const existingGroups = prev.groups || [];
      const newGroup: Group = {
        id: `group-${Date.now()}`,
        name: groupNameInput.trim()
      };
      return {
        ...prev,
        groups: [...existingGroups, newGroup]
      };
    });
    setGroupNameInput('');
  };

  const handleSaveGroupEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingGroupId || !groupNameInput.trim()) return;

    onUpdateDb((prev) => {
      const existingGroups = prev.groups || [];
      return {
        ...prev,
        groups: existingGroups.map(g => g.id === editingGroupId ? { ...g, name: groupNameInput.trim() } : g)
      };
    });
    setGroupNameInput('');
    setEditingGroupId(null);
  };

  const handleDeleteGroup = (groupId: string) => {
    if (!confirm('Are you sure you want to delete this group? Gensets with this group will become ungrouped.')) return;
    onUpdateDb((prev) => {
      const existingGroups = prev.groups || [];
      const updatedGensets = prev.gensets.map(g => g.groupId === groupId ? { ...g, groupId: undefined } : g);
      return {
        ...prev,
        gensets: updatedGensets,
        groups: existingGroups.filter(g => g.id !== groupId)
      };
    });
  };
  
  // Dynamic lists from DB with fallbacks for legacy/undefined arrays
  const companiesList: CompanyConfig[] = db.companies && db.companies.length > 0 
    ? db.companies 
    : [{ ...db.company, id: 'co-engineers' }];

  const bankAccountsList: BankDetails[] = db.bankAccounts && db.bankAccounts.length > 0
    ? db.bankAccounts
    : [{ ...db.company.bankDetails, id: 'bank-canara' }];

  const uniqueSubzones = useMemo(() => {
    const zones = new Set<string>();
    db.zonePrices.forEach(zp => {
      if (zp.zoneName) zones.add(zp.zoneName);
    });
    // Fallbacks if empty
    if (zones.size === 0) {
      ['Salem Area', 'Namakkal Area', 'Pathanam Area', 'Kottayam Area', 'Idukki Area', 'Alapuzha Area'].forEach(z => zones.add(z));
    }
    return Array.from(zones).sort();
  }, [db.zonePrices]);

  // Active Selected Company in editor
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>(companiesList[0]?.id || 'co-engineers');

  // Signature Drawing state
  const sigCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);

  // Form states for clients
  const [cName, setCName] = useState('');
  const [cAddress, setCAddress] = useState('');
  const [cGstin, setCGstin] = useState('');
  const [cPan, setCPan] = useState('');
  const [cZone, setCZone] = useState('');
  const [cHasDivisions, setCHasDivisions] = useState(false);
  const [cDefaultBankAccountId, setCDefaultBankAccountId] = useState('');
  const [editingClientId, setEditingClientId] = useState<string | null>(null);

  // Form & modal states for Client Divisions
  const [showDivisionModal, setShowDivisionModal] = useState(false);
  const [editingDivisionId, setEditingDivisionId] = useState<string | null>(null);
  const [divClientId, setDivClientId] = useState('');
  const [divName, setDivName] = useState('');
  const [divAddress, setDivAddress] = useState('');
  const [divDefaultBankAccountId, setDivDefaultBankAccountId] = useState('');

  // Form & modal states for Sites
  const [showSiteModal, setShowSiteModal] = useState(false);
  const [editingSiteId, setEditingSiteId] = useState<string | null>(null);
  const [siteClientId, setSiteClientId] = useState('');
  const [siteDivisionId, setSiteDivisionId] = useState('');
  const [siteName, setSiteName] = useState('');
  const [siteBillingAddress, setSiteBillingAddress] = useState('');
  const [siteContactPerson, setSiteContactPerson] = useState('');
  const [siteContactNumber, setSiteContactNumber] = useState('');
  const [siteZoneId, setSiteZoneId] = useState('');
  const [siteGroupId, setSiteGroupId] = useState('');
  const [siteUseClientGstPan, setSiteUseClientGstPan] = useState(true);
  const [siteGstin, setSiteGstin] = useState('');
  const [sitePan, setSitePan] = useState('');
  const [siteBankAccountId, setSiteBankAccountId] = useState('');

  // Form & state for Zone Master CRUD
  const [zoneNameInput, setZoneNameInput] = useState('');
  const [editingZoneId, setEditingZoneId] = useState<string | null>(null);

  // Form states for Gensets
  const [gSiteName, setGSiteName] = useState('');
  const [gSiteAddress, setGSiteAddress] = useState('');
  const [gClientId, setGClientId] = useState('');
  const [gCapacity, setGCapacity] = useState('');
  const [gDieselPerHour, setGDieselPerHour] = useState('');
  const [gGstType, setGGstType] = useState<'CGST_SGST' | 'IGST'>('CGST_SGST');
  const [gMeterFormat, setGMeterFormat] = useState<'HH:MM' | 'DECIMAL'>('HH:MM');
  const [gCompanyId, setGCompanyId] = useState('');
  const [gBankAccountId, setGBankAccountId] = useState('');
  const [gFuelType, setGFuelType] = useState<'with_fuel' | 'without_fuel'>('with_fuel');
  const [gMainTankCapacity, setGMainTankCapacity] = useState('500');
  const [gHasExternalTank, setGHasExternalTank] = useState(true);
  const [gExternalTankCapacity, setGExternalTankCapacity] = useState('200');
  const [gOpeningInventoryValue, setGOpeningInventoryValue] = useState('');
  const [gGroupId, setGGroupId] = useState('');
  
  // Equipment specs & machine cost states
  const [gAssetCost, setGAssetCost] = useState('');
  const [gSerialNumber, setGSerialNumber] = useState('');
  const [gMakeModel, setGMakeModel] = useState('');
  const [gCommissioningDate, setGCommissioningDate] = useState('');
  const [gAlternatorMakeModel, setGAlternatorMakeModel] = useState('');
  const [gPhaseVoltage, setGPhaseVoltage] = useState('3 Phase, 415V, 50Hz');
  const [gInstallationCivilCost, setGInstallationCivilCost] = useState('');
  const [gPanelAccessoriesCost, setGPanelAccessoriesCost] = useState('');
  const [gWarrantyPeriod, setGWarrantyPeriod] = useState('');
  const [gBatterySpec, setGBatterySpec] = useState('');

  const [editingGensetId, setEditingGensetId] = useState<string | null>(null);

  // Genset subzone linking
  const [gZoneName, setGZoneName] = useState('');
  const [newSubzoneName, setNewSubzoneName] = useState('');
  const [showNewSubzoneInput, setShowNewSubzoneInput] = useState(false);

  // States for Master Subzone tab
  const [selectedSubzoneMonth, setSelectedSubzoneMonth] = useState('2026-04');
  const [subzoneNameInput, setSubzoneNameInput] = useState('');
  const [editingSubzoneId, setEditingSubzoneId] = useState<string | null>(null);
  const [szPrice1st, setSzPrice1st] = useState('');
  const [szPriceLast, setSzPriceLast] = useState('');
  const [szPriceAvg, setSzPriceAvg] = useState('');

  // Company states
  const [coName, setCoName] = useState(db.company.name || '');
  const [coLogoUrl, setCoLogoUrl] = useState(db.company.logoUrl || '');
  const [coHideName, setCoHideName] = useState(db.company.hideCompanyNameWithLogo || false);
  const [coAddress, setCoAddress] = useState(db.company.address || '');
  const [coContact, setCoContact] = useState(db.company.contactNumber || '');
  const [coEmail, setCoEmail] = useState(db.company.email || '');
  const [coGstin, setCoGstin] = useState(db.company.gstin || '');
  const [coPan, setCoPan] = useState(db.company.pan || '');
  const [sigUrl, setSigUrl] = useState(db.company.signatureUrl || '');

  // Business Type & Entity particulars states
  const [coBusinessType, setCoBusinessType] = useState<BusinessType>(db.company.businessType || 'pvt_ltd');
  const [proprietorName, setProprietorName] = useState(db.company.proprietorshipDetails?.proprietorName || '');
  const [proprietorRegNo, setProprietorRegNo] = useState(db.company.proprietorshipDetails?.registrationNo || '');
  const [partnershipFirmRegNo, setPartnershipFirmRegNo] = useState(db.company.partnershipDetails?.firmRegistrationNo || '');
  const [partners, setPartners] = useState<{ name: string; sharePercent?: number }[]>(
    db.company.partnershipDetails?.partners && db.company.partnershipDetails.partners.length > 0
      ? db.company.partnershipDetails.partners
      : [{ name: '' }]
  );
  const [llpin, setLlpin] = useState(db.company.llpDetails?.llpin || '');
  const [llpPartners, setLlpPartners] = useState<{ name: string }[]>(
    db.company.llpDetails?.partners && db.company.llpDetails.partners.length > 0
      ? db.company.llpDetails.partners
      : [{ name: '' }]
  );
  const [cin, setCin] = useState(db.company.companyDetails?.cin || '');
  const [incorporationDate, setIncorporationDate] = useState(db.company.companyDetails?.incorporationDate || '');
  const [directors, setDirectors] = useState<{ name: string }[]>(
    db.company.companyDetails?.directors && db.company.companyDetails.directors.length > 0
      ? db.company.companyDetails.directors
      : [{ name: '' }]
  );

  // Branches & Bank resolution states
  const [coBranches, setCoBranches] = useState<Branch[]>(db.company.branches || []);
  const [defaultBankAccountId, setDefaultBankAccountId] = useState(db.company.defaultBankAccountId || '');

  // Branch inline form state
  const [showBranchForm, setShowBranchForm] = useState(false);
  const [editingBranchId, setEditingBranchId] = useState<string | null>(null);
  const [bNameInput, setBNameInput] = useState('');
  const [bAddressInput, setBAddressInput] = useState('');
  const [bContactInput, setBContactInput] = useState('');
  const [bEmailInput, setBEmailInput] = useState('');
  const [bSameGstPanToggle, setBSameGstPanToggle] = useState(true);
  const [bGstinInput, setBGstinInput] = useState('');
  const [bPanInput, setBPanInput] = useState('');

  // Form states for dynamic bank additions
  const [bName, setBName] = useState('');
  const [bBranch, setBBranch] = useState('');
  const [bAccount, setBAccount] = useState('');
  const [bIfsc, setBIfsc] = useState('');
  const [editingBankId, setEditingBankId] = useState<string | null>(null);

  // Load selected company into form inputs whenever selectedCompanyId changes
  useEffect(() => {
    if (selectedCompanyId === 'new-company') {
      setCoName('');
      setCoLogoUrl('');
      setCoHideName(false);
      setCoAddress('');
      setCoContact('');
      setCoEmail('');
      setCoGstin('');
      setCoPan('');
      setSigUrl('');
      setCoBusinessType('pvt_ltd');
      setProprietorName('');
      setProprietorRegNo('');
      setPartnershipFirmRegNo('');
      setPartners([{ name: '' }]);
      setLlpin('');
      setLlpPartners([{ name: '' }]);
      setCin('');
      setIncorporationDate('');
      setDirectors([{ name: '' }]);
      setCoBranches([]);
      setDefaultBankAccountId('');
    } else {
      const currentCo = companiesList.find(c => c.id === selectedCompanyId);
      if (currentCo) {
        setCoName(currentCo.name);
        setCoLogoUrl(currentCo.logoUrl || '');
        setCoHideName(currentCo.hideCompanyNameWithLogo || false);
        setCoAddress(currentCo.address);
        setCoContact(currentCo.contactNumber);
        setCoEmail(currentCo.email || '');
        setCoGstin(currentCo.gstin);
        setCoPan(currentCo.pan);
        setSigUrl(currentCo.signatureUrl || '');
        setCoBusinessType(currentCo.businessType || 'pvt_ltd');
        setProprietorName(currentCo.proprietorshipDetails?.proprietorName || '');
        setProprietorRegNo(currentCo.proprietorshipDetails?.registrationNo || '');
        setPartnershipFirmRegNo(currentCo.partnershipDetails?.firmRegistrationNo || '');
        setPartners(currentCo.partnershipDetails?.partners && currentCo.partnershipDetails.partners.length > 0 ? currentCo.partnershipDetails.partners : [{ name: '' }]);
        setLlpin(currentCo.llpDetails?.llpin || '');
        setLlpPartners(currentCo.llpDetails?.partners && currentCo.llpDetails.partners.length > 0 ? currentCo.llpDetails.partners : [{ name: '' }]);
        setCin(currentCo.companyDetails?.cin || '');
        setIncorporationDate(currentCo.companyDetails?.incorporationDate || '');
        setDirectors(currentCo.companyDetails?.directors && currentCo.companyDetails.directors.length > 0 ? currentCo.companyDetails.directors : [{ name: '' }]);
        setCoBranches(currentCo.branches || []);
        setDefaultBankAccountId(currentCo.defaultBankAccountId || '');
      }
    }
  }, [selectedCompanyId, db.companies]);

  // Branch form handlers
  const resetBranchForm = () => {
    setEditingBranchId(null);
    setBNameInput('');
    setBAddressInput('');
    setBContactInput('');
    setBEmailInput('');
    setBSameGstPanToggle(true);
    setBGstinInput('');
    setBPanInput('');
    setShowBranchForm(false);
  };

  const handleSaveBranch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bNameInput.trim() || !bAddressInput.trim()) {
      alert('Please enter Branch Name and Address.');
      return;
    }

    const branchObj: Branch = {
      id: editingBranchId || `branch-${Date.now()}`,
      name: bNameInput.trim(),
      address: bAddressInput.trim(),
      contactNumber: bContactInput.trim() || undefined,
      email: bEmailInput.trim() || undefined,
      sameGstPanAsCompany: bSameGstPanToggle,
      gstin: !bSameGstPanToggle ? (bGstinInput.trim() || undefined) : undefined,
      pan: !bSameGstPanToggle ? (bPanInput.trim() || undefined) : undefined,
    };

    setCoBranches(prev => {
      if (editingBranchId) {
        return prev.map(b => b.id === editingBranchId ? branchObj : b);
      } else {
        return [...prev, branchObj];
      }
    });

    resetBranchForm();
  };

  const handleStartEditBranch = (branch: Branch) => {
    setEditingBranchId(branch.id);
    setBNameInput(branch.name);
    setBAddressInput(branch.address);
    setBContactInput(branch.contactNumber || '');
    setBEmailInput(branch.email || '');
    setBSameGstPanToggle(branch.sameGstPanAsCompany ?? true);
    setBGstinInput(branch.gstin || '');
    setBPanInput(branch.pan || '');
    setShowBranchForm(true);
  };

  const handleDeleteBranch = (branchId: string) => {
    if (confirm('Are you sure you want to delete this branch?')) {
      setCoBranches(prev => prev.filter(b => b.id !== branchId));
    }
  };

  // Save company data directly on logo or signature upload to prevent tab-switch unmount loss
  const saveCompanyWithParams = (newLogo?: string, newSig?: string) => {
    const savedCompanyId = selectedCompanyId === 'new-company' ? `co-${Date.now()}` : selectedCompanyId;
    const logoToUse = newLogo !== undefined ? newLogo : coLogoUrl;
    const sigToUse = newSig !== undefined ? newSig : sigUrl;

    const updatedCompanyObj: CompanyConfig = {
      id: savedCompanyId,
      name: coName || 'My Company',
      logoUrl: logoToUse,
      hideCompanyNameWithLogo: coHideName,
      address: coAddress,
      contactNumber: coContact,
      email: coEmail,
      gstin: coGstin,
      pan: coPan,
      bankDetails: {
        id: bankAccountsList[0]?.id || 'bank-canara',
        bankName: bankAccountsList[0]?.bankName || 'CANARA BANK',
        branch: bankAccountsList[0]?.branch || '',
        accountNumber: bankAccountsList[0]?.accountNumber || '',
        ifscCode: bankAccountsList[0]?.ifscCode || ''
      },
      signatureUrl: sigToUse,
      businessType: coBusinessType,
      proprietorshipDetails: coBusinessType === 'proprietorship' ? {
        proprietorName,
        registrationNo: proprietorRegNo || undefined
      } : undefined,
      partnershipDetails: coBusinessType === 'partnership' ? {
        firmRegistrationNo: partnershipFirmRegNo || undefined,
        partners: partners.filter(p => p.name.trim() !== '')
      } : undefined,
      llpDetails: coBusinessType === 'llp' ? {
        llpin,
        partners: llpPartners.filter(p => p.name.trim() !== '')
      } : undefined,
      companyDetails: (coBusinessType === 'pvt_ltd' || coBusinessType === 'public_ltd') ? {
        cin,
        incorporationDate: incorporationDate || undefined,
        directors: directors.filter(d => d.name.trim() !== '')
      } : undefined,
      branches: coBranches,
      defaultBankAccountId: defaultBankAccountId || undefined
    };

    onUpdateDb((prev) => {
      let currentCompanies = prev.companies && prev.companies.length > 0 
        ? [...prev.companies] 
        : [{ ...prev.company, id: 'co-engineers' }];

      const exists = currentCompanies.some(c => c.id === savedCompanyId);
      if (exists) {
        currentCompanies = currentCompanies.map(c => c.id === savedCompanyId ? updatedCompanyObj : c);
      } else {
        currentCompanies.push(updatedCompanyObj);
      }

      return {
        ...prev,
        company: updatedCompanyObj, // Always sync active legacy fallback
        companies: currentCompanies
      };
    });

    if (selectedCompanyId === 'new-company') {
      setSelectedCompanyId(savedCompanyId);
    }
  };

  // Handle company info save
  const handleSaveCompany = (e: React.FormEvent) => {
    e.preventDefault();
    if (!coName) {
      alert('Please enter a Company Name.');
      return;
    }

    const savedCompanyId = selectedCompanyId === 'new-company' ? `co-${Date.now()}` : selectedCompanyId;

    const updatedCompanyObj: CompanyConfig = {
      id: savedCompanyId,
      name: coName,
      logoUrl: coLogoUrl,
      hideCompanyNameWithLogo: coHideName,
      address: coAddress,
      contactNumber: coContact,
      email: coEmail,
      gstin: coGstin,
      pan: coPan,
      bankDetails: {
        id: bankAccountsList[0]?.id || 'bank-canara',
        bankName: bankAccountsList[0]?.bankName || 'CANARA BANK',
        branch: bankAccountsList[0]?.branch || '',
        accountNumber: bankAccountsList[0]?.accountNumber || '',
        ifscCode: bankAccountsList[0]?.ifscCode || ''
      },
      signatureUrl: sigUrl,
      businessType: coBusinessType,
      proprietorshipDetails: coBusinessType === 'proprietorship' ? {
        proprietorName,
        registrationNo: proprietorRegNo || undefined
      } : undefined,
      partnershipDetails: coBusinessType === 'partnership' ? {
        firmRegistrationNo: partnershipFirmRegNo || undefined,
        partners: partners.filter(p => p.name.trim() !== '')
      } : undefined,
      llpDetails: coBusinessType === 'llp' ? {
        llpin,
        partners: llpPartners.filter(p => p.name.trim() !== '')
      } : undefined,
      companyDetails: (coBusinessType === 'pvt_ltd' || coBusinessType === 'public_ltd') ? {
        cin,
        incorporationDate: incorporationDate || undefined,
        directors: directors.filter(d => d.name.trim() !== '')
      } : undefined,
      branches: coBranches,
      defaultBankAccountId: defaultBankAccountId || undefined
    };

    onUpdateDb((prev) => {
      let currentCompanies = prev.companies && prev.companies.length > 0 
        ? [...prev.companies] 
        : [{ ...prev.company, id: 'co-engineers' }];

      const exists = currentCompanies.some(c => c.id === savedCompanyId);
      if (exists) {
        currentCompanies = currentCompanies.map(c => c.id === savedCompanyId ? updatedCompanyObj : c);
      } else {
        currentCompanies.push(updatedCompanyObj);
      }

      return {
        ...prev,
        company: updatedCompanyObj, // Always sync active legacy fallback
        companies: currentCompanies
      };
    });

    setSelectedCompanyId(savedCompanyId);
    alert('Company Profile saved successfully!');
  };

  const handleDeleteCompany = (coId: string) => {
    if (companiesList.length <= 1) {
      alert('You must have at least one registered Company Profile.');
      return;
    }
    const associatedGensets = db.gensets.filter(g => g.companyId === coId);
    if (associatedGensets.length > 0) {
      alert(`Cannot delete this company profile because it is registered to ${associatedGensets.length} generator sites. Retarget those sites first.`);
      return;
    }

    if (confirm('Are you sure you want to delete this Company Profile?')) {
      onUpdateDb(prev => {
        const remaining = (prev.companies || []).filter(c => c.id !== coId);
        const fallbackCompany = remaining[0] || prev.company;
        return {
          ...prev,
          companies: remaining,
          company: fallbackCompany
        };
      });
      const remainingList = companiesList.filter(c => c.id !== coId);
      setSelectedCompanyId(remainingList[0]?.id || 'co-engineers');
    }
  };

  // Handle Bank Account Submit
  const handleBankSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bName || !bAccount || !bIfsc) {
      alert('Please fill out Bank Name, Account Number and IFSC.');
      return;
    }

    onUpdateDb(prev => {
      let currentBanks = prev.bankAccounts && prev.bankAccounts.length > 0 
        ? [...prev.bankAccounts] 
        : [{ ...prev.company.bankDetails, id: 'bank-canara' }];
      
      if (editingBankId) {
        currentBanks = currentBanks.map(b => b.id === editingBankId ? { ...b, bankName: bName, branch: bBranch, accountNumber: bAccount, ifscCode: bIfsc } : b);
      } else {
        currentBanks.push({
          id: `bank-${Date.now()}`,
          bankName: bName,
          branch: bBranch,
          accountNumber: bAccount,
          ifscCode: bIfsc
        });
      }
      return { ...prev, bankAccounts: currentBanks };
    });

    setBName('');
    setBBranch('');
    setBAccount('');
    setBIfsc('');
    setEditingBankId(null);
    alert('Bank account details saved!');
  };

  const startEditBank = (b: BankDetails) => {
    setEditingBankId(b.id || null);
    setBName(b.bankName);
    setBBranch(b.branch);
    setBAccount(b.accountNumber);
    setBIfsc(b.ifscCode);
  };

  const handleDeleteBank = (bankId: string) => {
    const associatedGensets = db.gensets.filter(g => g.bankAccountId === bankId);
    if (associatedGensets.length > 0) {
      alert(`Cannot delete this bank account because it is already linked to ${associatedGensets.length} generator sites. Please unlink them in the Gensets Master first.`);
      return;
    }

    if (confirm('Are you sure you want to delete this settlement bank account?')) {
      onUpdateDb(prev => {
        const remaining = (prev.bankAccounts || []).filter(b => b.id !== bankId);
        return {
          ...prev,
          bankAccounts: remaining
        };
      });
    }
  };

  // Drawing Canvas helpers
  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    // get accurate coordinate
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    ctx.lineTo(x, y);
    ctx.strokeStyle = '#1e3a8a'; // Deep blue sign ink
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.stroke();
  };

  const stopDrawing = () => {
    setIsDrawing(false);
    saveCanvasToSig();
  };

  const clearCanvas = () => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setSigUrl('');
    saveCompanyWithParams(undefined, '');
  };

  const saveCanvasToSig = () => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    setSigUrl(url);
    saveCompanyWithParams(undefined, url);
  };

  // Create or Update client
  const handleClientSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cName) {
      alert('Please enter Client Name');
      return;
    }

    onUpdateDb((prev) => {
      let updatedClients = [...prev.clients];
      if (editingClientId) {
        updatedClients = updatedClients.map(c => 
          c.id === editingClientId ? { 
            ...c, 
            name: cName, 
            address: cAddress, 
            gstin: cGstin, 
            pan: cPan || undefined,
            zone: cZone || c.zone || 'Salem DO', 
            hasDivisions: cHasDivisions, 
            defaultBankAccountId: cDefaultBankAccountId || undefined 
          } : c
        );
      } else {
        const newClient: Client = {
          id: `client-${Date.now()}`,
          name: cName,
          address: cAddress,
          gstin: cGstin,
          pan: cPan || undefined,
          zone: cZone || 'Salem DO',
          hasDivisions: cHasDivisions,
          defaultBankAccountId: cDefaultBankAccountId || undefined
        };
        updatedClients.push(newClient);
      }
      return { ...prev, clients: updatedClients };
    });

    // Reset Form
    setCName('');
    setCAddress('');
    setCGstin('');
    setCPan('');
    setCZone('');
    setCHasDivisions(false);
    setCDefaultBankAccountId('');
    setEditingClientId(null);
  };

  const startEditClient = (c: Client) => {
    setEditingClientId(c.id);
    setCName(c.name);
    setCAddress(c.address || '');
    setCGstin(c.gstin || '');
    setCPan(c.pan || '');
    setCZone(c.zone || '');
    setCHasDivisions(!!c.hasDivisions);
    setCDefaultBankAccountId(c.defaultBankAccountId || '');
  };

  const handleDeleteClient = (clientId: string) => {
    const associatedSites = (db.sites || []).filter(s => s.clientId === clientId);
    const associatedGensets = db.gensets.filter(g => g.clientId === clientId);
    if (associatedGensets.length > 0 || associatedSites.length > 0) {
      alert(`Cannot delete this client. It has ${associatedSites.length} registered sites and ${associatedGensets.length} associated Generator assets. Delete or reassign those site locations first.`);
      return;
    }
    if (confirm('Are you sure you want to delete this client?')) {
      onUpdateDb((prev) => ({
        ...prev,
        clients: prev.clients.filter(c => c.id !== clientId),
        clientDivisions: (prev.clientDivisions || []).filter(d => d.clientId !== clientId)
      }));
    }
  };

  // Division Handlers
  const openAddDivisionModal = (clientId: string) => {
    setDivClientId(clientId);
    setEditingDivisionId(null);
    setDivName('');
    setDivAddress('');
    setDivDefaultBankAccountId('');
    setShowDivisionModal(true);
  };

  const openEditDivisionModal = (div: ClientDivision) => {
    setDivClientId(div.clientId);
    setEditingDivisionId(div.id);
    setDivName(div.name);
    setDivAddress(div.address || '');
    setDivDefaultBankAccountId(div.defaultBankAccountId || '');
    setShowDivisionModal(true);
  };

  const handleSaveDivision = (e: React.FormEvent) => {
    e.preventDefault();
    if (!divName.trim() || !divClientId) return;

    onUpdateDb((prev) => {
      let clientDivisions = prev.clientDivisions ? [...prev.clientDivisions] : [];
      if (editingDivisionId) {
        clientDivisions = clientDivisions.map(d => 
          d.id === editingDivisionId ? {
            ...d,
            name: divName.trim(),
            address: divAddress || undefined,
            defaultBankAccountId: divDefaultBankAccountId || undefined
          } : d
        );
      } else {
        clientDivisions.push({
          id: `div-${Date.now()}`,
          clientId: divClientId,
          name: divName.trim(),
          address: divAddress || undefined,
          defaultBankAccountId: divDefaultBankAccountId || undefined
        });
      }
      return { ...prev, clientDivisions };
    });

    setShowDivisionModal(false);
    setEditingDivisionId(null);
  };

  const handleDeleteDivision = (divId: string) => {
    const associatedSites = (db.sites || []).filter(s => s.divisionId === divId);
    if (associatedSites.length > 0) {
      alert(`Cannot delete division. There are ${associatedSites.length} sites attached to this division.`);
      return;
    }
    if (confirm('Are you sure you want to delete this division?')) {
      onUpdateDb((prev) => ({
        ...prev,
        clientDivisions: (prev.clientDivisions || []).filter(d => d.id !== divId)
      }));
    }
  };

  // Site Handlers
  const openAddSiteModal = (clientId: string, divisionId?: string) => {
    setSiteClientId(clientId);
    setSiteDivisionId(divisionId || '');
    setEditingSiteId(null);
    setSiteName('');
    setSiteBillingAddress('');
    setSiteContactPerson('');
    setSiteContactNumber('');
    setSiteZoneId(db.zones?.[0]?.id || 'zone-1');
    setSiteGroupId(db.groups?.[0]?.id || '');
    setSiteUseClientGstPan(true);
    setSiteGstin('');
    setSitePan('');
    setSiteBankAccountId('');
    setShowSiteModal(true);
  };

  const openEditSiteModal = (site: Site) => {
    setSiteClientId(site.clientId);
    setSiteDivisionId(site.divisionId || '');
    setEditingSiteId(site.id);
    setSiteName(site.name);
    setSiteBillingAddress(site.billingAddress || '');
    setSiteContactPerson(site.contactPerson || '');
    setSiteContactNumber(site.contactNumber || '');
    setSiteZoneId(site.zoneId);
    setSiteGroupId(site.groupId || '');
    setSiteUseClientGstPan(site.useClientGstPan ?? true);
    setSiteGstin(site.gstin || '');
    setSitePan(site.pan || '');
    setSiteBankAccountId(site.bankAccountId || '');
    setShowSiteModal(true);
  };

  const handleSaveSite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!siteName.trim() || !siteClientId || !siteZoneId) {
      alert('Please enter Site Name, Client, and Zone');
      return;
    }

    onUpdateDb((prev) => {
      let sites = prev.sites ? [...prev.sites] : [];
      let updatedGensets = [...prev.gensets];

      if (editingSiteId) {
        sites = sites.map(s => 
          s.id === editingSiteId ? {
            ...s,
            clientId: siteClientId,
            divisionId: siteDivisionId || undefined,
            zoneId: siteZoneId,
            groupId: siteGroupId || undefined,
            name: siteName.trim(),
            billingAddress: siteBillingAddress,
            contactPerson: siteContactPerson || undefined,
            contactNumber: siteContactNumber || undefined,
            useClientGstPan: siteUseClientGstPan,
            gstin: !siteUseClientGstPan ? siteGstin : undefined,
            pan: !siteUseClientGstPan ? sitePan : undefined,
            bankAccountId: siteBankAccountId || undefined
          } : s
        );



      } else {
        const newSiteId = `site-${Date.now()}`;
        const newSite: Site = {
          id: newSiteId,
          clientId: siteClientId,
          divisionId: siteDivisionId || undefined,
          zoneId: siteZoneId,
          groupId: siteGroupId || undefined,
          name: siteName.trim(),
          billingAddress: siteBillingAddress,
          contactPerson: siteContactPerson || undefined,
          contactNumber: siteContactNumber || undefined,
          useClientGstPan: siteUseClientGstPan,
          gstin: !siteUseClientGstPan ? siteGstin : undefined,
          pan: !siteUseClientGstPan ? sitePan : undefined,
          bankAccountId: siteBankAccountId || undefined
        };
        sites.push(newSite);
      }

      return {
        ...prev,
        sites,
        gensets: updatedGensets
      };
    });

    setShowSiteModal(false);
    setEditingSiteId(null);
  };

  const handleDeleteSite = (siteId: string) => {
    const associatedGensets = db.gensets.filter(g => g.siteId === siteId);
    if (associatedGensets.length > 0) {
      alert(`Cannot delete site. There are ${associatedGensets.length} generator assets assigned to this site. Redeploy or remove them first.`);
      return;
    }
    if (confirm('Are you sure you want to delete this site?')) {
      onUpdateDb((prev) => ({
        ...prev,
        sites: (prev.sites || []).filter(s => s.id !== siteId)
      }));
    }
  };

  // Zone Master CRUD Handlers
  const handleSaveZone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!zoneNameInput.trim()) return;

    onUpdateDb((prev) => {
      let zones = prev.zones ? [...prev.zones] : [];
      if (editingZoneId) {
        zones = zones.map(z => z.id === editingZoneId ? { ...z, name: zoneNameInput.trim() } : z);
      } else {
        zones.push({
          id: `zone-${Date.now()}`,
          name: zoneNameInput.trim()
        });
      }
      return { ...prev, zones };
    });

    setZoneNameInput('');
    setEditingZoneId(null);
  };

  const handleDeleteZone = (zoneId: string) => {
    const associatedSites = (db.sites || []).filter(s => s.zoneId === zoneId);
    if (associatedSites.length > 0) {
      alert(`Cannot delete zone. ${associatedSites.length} sites are assigned to this zone.`);
      return;
    }
    if (confirm('Are you sure you want to delete this zone?')) {
      onUpdateDb((prev) => ({
        ...prev,
        zones: (prev.zones || []).filter(z => z.id !== zoneId)
      }));
    }
  };

  // Create or Update Genset Site
  const handleGensetSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    const isWithFuel = gFuelType === 'with_fuel';

    if (!gCapacity) {
      alert('Please fill out the generator capacity.');
      return;
    }

    if (isWithFuel && !gDieselPerHour) {
      alert('Hourly Fuel Consumption Rate (Liters/Hr) is required for "With Fuel" sites.');
      return;
    }

    if (isWithFuel && !gZoneName && !showNewSubzoneInput) {
      alert('Please select or link a Subzone Fuel Area for "With Fuel" sites.');
      return;
    }

    const dRate = gDieselPerHour ? parseFloat(gDieselPerHour) : 0;
    if (isWithFuel && (isNaN(dRate) || dRate < 0)) {
      alert('Valid Hourly Fuel Consumption Rate (Liters/Hr) is required.');
      return;
    }

    let finalZoneName = gZoneName;
    if (isWithFuel && showNewSubzoneInput) {
      if (!newSubzoneName.trim()) {
        alert('Please enter a valid new Sub Zone name.');
        return;
      }
      finalZoneName = newSubzoneName.trim();
    }

    onUpdateDb((prev) => {
      let updatedGensets = [...prev.gensets];
      let updatedZonePrices = [...prev.zonePrices];

      // If we added a new subzone, ensure it exists in zonePrices for all relevant months
      if (isWithFuel && showNewSubzoneInput && finalZoneName) {
        const uniqueMonths = Array.from(new Set([
          '2026-04',
          '2026-05',
          new Date().toISOString().split('T')[0].substring(0, 7),
          ...prev.zonePrices.map(zp => zp.monthKey),
          ...prev.siteLogs.map(l => l.monthKey)
        ]));

        uniqueMonths.forEach(mKey => {
          const alreadyExists = prev.zonePrices.some(zp => zp.zoneName.toLowerCase() === finalZoneName.toLowerCase() && zp.monthKey === mKey);
          if (!alreadyExists) {
            updatedZonePrices.push({
              id: `zp-${mKey}-${finalZoneName.replace(/\s+/g, '-').toLowerCase()}-${Date.now()}`,
              zoneName: finalZoneName,
              monthKey: mKey,
              price1st: 0,
              priceLast: 0,
              averagePrice: 0
            });
          }
        });
      }

      const finalGensetFuelType = gFuelType;
      const mainCap = parseFloat(gMainTankCapacity) || 500;
      const hasExt = gHasExternalTank;
      const extCap = hasExt ? (parseFloat(gExternalTankCapacity) || 200) : 0;
      const opInvVal = gOpeningInventoryValue !== '' ? parseFloat(gOpeningInventoryValue) : undefined;

      const parsedAssetCost = gAssetCost !== '' ? parseFloat(gAssetCost) : undefined;
      const parsedInstCost = gInstallationCivilCost !== '' ? parseFloat(gInstallationCivilCost) : undefined;
      const parsedPanelCost = gPanelAccessoriesCost !== '' ? parseFloat(gPanelAccessoriesCost) : undefined;

      if (editingGensetId) {
        updatedGensets = updatedGensets.map(g => 
          g.id === editingGensetId 
            ? { 
                ...g, 
                capacity: gCapacity, 
                dieselQuantityPerHour: dRate, 
                gstType: gGstType, 
                meterFormat: gMeterFormat,
                companyId: gCompanyId || undefined,
                bankAccountId: gBankAccountId || undefined,
                fuelType: finalGensetFuelType,
                mainTankCapacity: mainCap,
                hasExternalTank: hasExt,
                externalTankCapacity: extCap,
                openingInventoryValue: opInvVal,
                groupId: gGroupId || undefined,
                assetCost: parsedAssetCost,
                serialNumber: gSerialNumber || undefined,
                makeModel: gMakeModel || undefined,
                commissioningDate: gCommissioningDate || undefined,
                alternatorMakeModel: gAlternatorMakeModel || undefined,
                phaseVoltage: gPhaseVoltage || undefined,
                installationCivilCost: parsedInstCost,
                panelAccessoriesCost: parsedPanelCost,
                warrantyPeriod: gWarrantyPeriod || undefined,
                batterySpec: gBatterySpec || undefined,
              } 
            : g
        );
      } else {
        const newGenset: Genset = {
          id: `genset-${Date.now()}`,
          capacity: gCapacity,
          dieselQuantityPerHour: dRate,
          gstType: gGstType,
          meterFormat: gMeterFormat,
          companyId: gCompanyId || undefined,
          bankAccountId: gBankAccountId || undefined,
          fuelType: finalGensetFuelType,
          mainTankCapacity: mainCap,
          hasExternalTank: hasExt,
          externalTankCapacity: extCap,
          openingInventoryValue: opInvVal,
          groupId: gGroupId || undefined,
          assetCost: parsedAssetCost,
          serialNumber: gSerialNumber || undefined,
          makeModel: gMakeModel || undefined,
          commissioningDate: gCommissioningDate || undefined,
          alternatorMakeModel: gAlternatorMakeModel || undefined,
          phaseVoltage: gPhaseVoltage || undefined,
          installationCivilCost: parsedInstCost,
          panelAccessoriesCost: parsedPanelCost,
          warrantyPeriod: gWarrantyPeriod || undefined,
          batterySpec: gBatterySpec || undefined,
        };
        updatedGensets.push(newGenset);
      }
      return { 
         ...prev, 
         gensets: updatedGensets,
         zonePrices: updatedZonePrices
      };
    });

    // Reset Form
    setGSiteName('');
    setGSiteAddress('');
    setGClientId('');
    setGCapacity('');
    setGDieselPerHour('');
    setGGstType('CGST_SGST');
    setGMeterFormat('HH:MM');
    setGCompanyId('');
    setGBankAccountId('');
    setGFuelType('with_fuel');
    setGZoneName('');
    setNewSubzoneName('');
    setShowNewSubzoneInput(false);
    setGMainTankCapacity('500');
    setGHasExternalTank(true);
    setGExternalTankCapacity('200');
    setGOpeningInventoryValue('');
    setGGroupId('');
    setGAssetCost('');
    setGSerialNumber('');
    setGMakeModel('');
    setGCommissioningDate('');
    setGAlternatorMakeModel('');
    setGPhaseVoltage('3 Phase, 415V, 50Hz');
    setGInstallationCivilCost('');
    setGPanelAccessoriesCost('');
    setGWarrantyPeriod('');
    setGBatterySpec('');
    setEditingGensetId(null);
  };

  const startEditGenset = (g: Genset) => {
    setEditingGensetId(g.id);
    setGSiteName(g.siteName);
    setGSiteAddress(g.siteAddress || '');
    setGClientId(g.clientId);
    setGCapacity(g.capacity);
    setGDieselPerHour(g.dieselQuantityPerHour ? g.dieselQuantityPerHour.toString() : '');
    setGGstType(g.gstType);
    setGMeterFormat(g.meterFormat || 'HH:MM');
    setGCompanyId(g.companyId || '');
    setGBankAccountId(g.bankAccountId || '');
    setGFuelType(g.fuelType || (g.zoneName ? 'with_fuel' : 'without_fuel'));
    setGZoneName(g.zoneName || '');
    setNewSubzoneName('');
    setShowNewSubzoneInput(false);
    setGMainTankCapacity(g.mainTankCapacity !== undefined ? g.mainTankCapacity.toString() : '500');
    setGHasExternalTank(g.hasExternalTank !== undefined ? g.hasExternalTank : true);
    setGExternalTankCapacity(g.externalTankCapacity !== undefined ? g.externalTankCapacity.toString() : '200');
    setGOpeningInventoryValue(g.openingInventoryValue !== undefined ? g.openingInventoryValue.toString() : '');
    setGGroupId(g.groupId || '');
    setGAssetCost(g.assetCost !== undefined ? g.assetCost.toString() : '');
    setGSerialNumber(g.serialNumber || '');
    setGMakeModel(g.makeModel || '');
    setGCommissioningDate(g.commissioningDate || '');
    setGAlternatorMakeModel(g.alternatorMakeModel || '');
    setGPhaseVoltage(g.phaseVoltage || '3 Phase, 415V, 50Hz');
    setGInstallationCivilCost(g.installationCivilCost !== undefined ? g.installationCivilCost.toString() : '');
    setGPanelAccessoriesCost(g.panelAccessoriesCost !== undefined ? g.panelAccessoriesCost.toString() : '');
    setGWarrantyPeriod(g.warrantyPeriod || '');
    setGBatterySpec(g.batterySpec || '');
  };

  const handleDeleteGenset = (id: string) => {
    if (confirm('Are you sure you want to delete this generator site? This will remove it from future billing calculations.')) {
      onUpdateDb(prev => ({
        ...prev,
        gensets: prev.gensets.filter(g => g.id !== id)
      }));
    }
  };

  const fuelMonthsOptions = useMemo(() => {
    const list = new Set<string>();
    db.zonePrices.forEach(zp => {
      if (zp.monthKey) list.add(zp.monthKey);
    });
    db.siteLogs.forEach(l => {
      if (l.monthKey) list.add(l.monthKey);
    });
    
    // add fallback/standard months
    const today = new Date();
    for (let i = -12; i <= 6; i++) {
      const d = new Date(today.getFullYear(), today.getMonth() + i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      list.add(key);
    }
    return Array.from(list).sort().reverse();
  }, [db.zonePrices, db.siteLogs]);

  const subzonePricesForMonth = useMemo(() => {
    return db.zonePrices.filter(zp => zp.monthKey === selectedSubzoneMonth);
  }, [db.zonePrices, selectedSubzoneMonth]);

  const handleAddSubzoneMaster = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subzoneNameInput.trim()) {
      alert('Please enter a valid Subzone Name.');
      return;
    }
    const sName = subzoneNameInput.trim();
    
    const exists = db.zonePrices.some(zp => zp.zoneName.toLowerCase() === sName.toLowerCase() && zp.monthKey === selectedSubzoneMonth);
    if (exists) {
      alert(`Subzone "${sName}" already exists for ${selectedSubzoneMonth}!`);
      return;
    }

    onUpdateDb(prev => {
      const newConfig = {
        id: `zp-${selectedSubzoneMonth}-${sName.replace(/\s+/g, '-').toLowerCase()}-${Date.now()}`,
        zoneName: sName,
        monthKey: selectedSubzoneMonth,
        price1st: 0,
        priceLast: 0,
        averagePrice: 0
      };
      return {
        ...prev,
        zonePrices: [...prev.zonePrices, newConfig]
      };
    });

    setSubzoneNameInput('');
  };

  const startEditSubzonePricing = (zp: any) => {
    setEditingSubzoneId(zp.id);
    setSzPrice1st(zp.price1st.toString());
    setSzPriceLast(zp.priceLast.toString());
    setSzPriceAvg(zp.averagePrice.toString());
  };

  const handleSaveSubzonePricing = (id: string) => {
    const p1 = parseFloat(szPrice1st) || 0;
    const pL = parseFloat(szPriceLast) || 0;
    
    let pA = parseFloat(szPriceAvg) || 0;
    if (pA === 0 || !szPriceAvg) {
      pA = parseFloat(((p1 + pL) / 2).toFixed(2));
    }

    onUpdateDb(prev => ({
      ...prev,
      zonePrices: prev.zonePrices.map(zp => 
        zp.id === id ? { ...zp, price1st: p1, priceLast: pL, averagePrice: pA } : zp
      )
    }));

    setEditingSubzoneId(null);
  };

  const handleDeleteSubzone = (zoneName: string) => {
    const isAssociated = db.gensets.some(g => g.zoneName?.toLowerCase() === zoneName.toLowerCase());
    const extraMsg = isAssociated ? "\n\n⚠️ WARNING: Some Generator site locations are linked to this rate zone. Deleting it will cause them to fall back to auto-matching." : "";
    
    if (confirm(`Are you sure you want to delete the Subzone "${zoneName}" fuel prices for ${selectedSubzoneMonth}?${extraMsg}`)) {
      onUpdateDb(prev => ({
        ...prev,
        zonePrices: prev.zonePrices.filter(zp => !(zp.zoneName.toLowerCase() === zoneName.toLowerCase() && zp.monthKey === selectedSubzoneMonth))
      }));
    }
  };

  return (
    <div className="space-y-4" id="master-config-tab">
      
      {/* Header Panel */}
      <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Masters Maintenance & Setup</h1>
          <p className="text-slate-500 text-xs mt-0.5">Configure company particulars, client offices and genset sizes.</p>
        </div>
        <div className="flex bg-slate-100 p-1 rounded-lg gap-1 h-fit text-xs">
          <button
            onClick={() => setActiveSubTab('company')}
            className={`px-3 py-1.5 rounded-md font-bold transition-all cursor-pointer ${activeSubTab === 'company' ? 'bg-white text-blue-600 shadow-xs' : 'text-slate-600 hover:text-slate-800'}`}
          >
            Company Profile
          </button>
          <button
            onClick={() => setActiveSubTab('clients')}
            className={`px-3 py-1.5 rounded-md font-bold transition-all cursor-pointer ${activeSubTab === 'clients' ? 'bg-white text-blue-600 shadow-xs' : 'text-slate-600 hover:text-slate-800'}`}
          >
            Clients Master
          </button>
          <button
            onClick={() => setActiveSubTab('gensets')}
            className={`px-3 py-1.5 rounded-md font-bold transition-all cursor-pointer ${activeSubTab === 'gensets' ? 'bg-white text-blue-600 shadow-xs' : 'text-slate-600 hover:text-slate-800'}`}
          >
            Gensets Master
          </button>
          <button
            onClick={() => setActiveSubTab('fuel-rates')}
            className={`px-3 py-1.5 rounded-md font-bold transition-all cursor-pointer ${activeSubTab === 'fuel-rates' ? 'bg-white text-blue-600 shadow-xs' : 'text-slate-600 hover:text-slate-800'}`}
          >
            Subzone Fuel Rates
          </button>
          <button
            onClick={() => setActiveSubTab('groups')}
            className={`px-3 py-1.5 rounded-md font-bold transition-all cursor-pointer ${activeSubTab === 'groups' ? 'bg-white text-blue-600 shadow-xs' : 'text-slate-600 hover:text-slate-800'}`}
          >
            Internal Groups
          </button>
        </div>
      </div>

      {activeSubTab === 'company' && (
        <div className="space-y-6">
          {/* Company switcher bar */}
          <div className="bg-slate-900 text-white p-4 rounded-xl border border-slate-800 shadow-md flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3 w-full sm:w-auto">
              <Building2 className="h-5 w-5 text-blue-400 shrink-0" />
              <div className="w-full sm:w-64">
                <label className="text-[10px] text-slate-400 font-bold block uppercase tracking-wide">Active Company Profile</label>
                <select
                  value={selectedCompanyId}
                  onChange={(e) => setSelectedCompanyId(e.target.value)}
                  className="bg-slate-850 hover:bg-slate-800 text-sm py-1.5 px-3 rounded border border-slate-700 text-white font-semibold cursor-pointer w-full focus:ring-1 focus:ring-blue-500"
                >
                  {companiesList.map(c => (
                    <option key={c.id} value={c.id}>{c.name} {c.id === db.company.id ? '(Active Default)' : ''}</option>
                  ))}
                  <option value="new-company">+ Add New Company Profile</option>
                </select>
              </div>
            </div>
            
            <div className="flex gap-2 w-full sm:w-auto justify-end">
              {selectedCompanyId !== 'new-company' && (
                <button
                  type="button"
                  onClick={() => handleDeleteCompany(selectedCompanyId)}
                  className="px-3 py-1.5 bg-rose-950/40 text-rose-400 border border-rose-900 rounded-lg text-xs font-bold hover:bg-rose-900/60 flex items-center gap-1.5 transition"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete Company
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedCompanyId('new-company')}
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg flex items-center gap-1.5 transition"
              >
                <Plus className="h-3.5 w-3.5" />
                New Company
              </button>
            </div>
          </div>

          <form onSubmit={handleSaveCompany} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* Main Info */}
            <div className="lg:col-span-2 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
              <h2 className="text-sm font-bold text-slate-800 flex items-center gap-1.5 border-b border-slate-150 pb-2">
                <Building2 className="h-4.5 w-4.5 text-blue-600 font-bold" />
                {selectedCompanyId === 'new-company' ? 'New Company Profile Details' : `${coName || 'Company'} Profile Specification`}
              </h2>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Business Type Dropdown */}
                <div className="space-y-1.5 md:col-span-2 bg-blue-50/50 p-3.5 rounded-xl border border-blue-100">
                  <label className="text-xs font-extrabold text-blue-900 uppercase tracking-wide block">
                    Business Entity Type *
                  </label>
                  <select
                    value={coBusinessType}
                    onChange={(e) => setCoBusinessType(e.target.value as BusinessType)}
                    className="w-full rounded-lg border-slate-300 text-sm font-semibold focus:ring-blue-500 focus:border-blue-500 p-2.5 bg-white cursor-pointer"
                  >
                    <option value="proprietorship">Sole Proprietorship</option>
                    <option value="partnership">Partnership Firm</option>
                    <option value="llp">Limited Liability Partnership (LLP)</option>
                    <option value="pvt_ltd">Private Limited Company (Pvt. Ltd.)</option>
                    <option value="public_ltd">Public Limited Company (Public Ltd.)</option>
                    <option value="huf">Hindu Undivided Family (HUF)</option>
                    <option value="other">Other Entity Type</option>
                  </select>
                  <p className="text-[11px] text-slate-500">
                    Select entity type to reveal corresponding governance & registration fields (Partners, Directors, CIN, LLPIN, etc.)
                  </p>
                </div>

                <div className="space-y-1.5 md:col-span-2">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Company Display Name (Letterhead Name)</label>
                  <input
                    type="text"
                    value={coName}
                    onChange={(e) => setCoName(e.target.value)}
                    className="w-full rounded-lg border-slate-200 text-sm focus:ring-blue-500 focus:border-blue-500 p-2.5"
                    required
                    placeholder="e.g. ENGINEERS ENTERPRISES"
                  />
                </div>

                {/* Conditional Business Details Blocks */}
                {coBusinessType === 'proprietorship' && (
                  <div className="md:col-span-2 border border-slate-200 rounded-xl p-4 bg-slate-50/50 space-y-3">
                    <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                      <Users className="h-4 w-4 text-blue-600" />
                      Proprietorship Particulars
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-600">Proprietor Full Name</label>
                        <input
                          type="text"
                          value={proprietorName}
                          onChange={(e) => setProprietorName(e.target.value)}
                          placeholder="Name of proprietor"
                          className="w-full rounded-lg border-slate-200 text-sm p-2 bg-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-600">Registration / MSME No. (Optional)</label>
                        <input
                          type="text"
                          value={proprietorRegNo}
                          onChange={(e) => setProprietorRegNo(e.target.value)}
                          placeholder="Registration number"
                          className="w-full rounded-lg border-slate-200 text-sm p-2 bg-white"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {coBusinessType === 'partnership' && (
                  <div className="md:col-span-2 border border-slate-200 rounded-xl p-4 bg-slate-50/50 space-y-3">
                    <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                      <Users className="h-4 w-4 text-blue-600" />
                      Partnership Firm Particulars
                    </h3>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-600">Firm Registration Number (ROF / Deed No.)</label>
                      <input
                        type="text"
                        value={partnershipFirmRegNo}
                        onChange={(e) => setPartnershipFirmRegNo(e.target.value)}
                        placeholder="Firm registration no."
                        className="w-full rounded-lg border-slate-200 text-sm p-2 bg-white"
                      />
                    </div>
                    <div className="space-y-2 pt-2">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-bold text-slate-700">List of Partners</label>
                        <button
                          type="button"
                          onClick={() => setPartners(prev => [...prev, { name: '' }])}
                          className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" /> Add Partner
                        </button>
                      </div>
                      {partners.map((p, idx) => (
                        <div key={idx} className="flex items-center gap-2">
                          <input
                            type="text"
                            value={p.name}
                            onChange={(e) => {
                              const val = e.target.value;
                              setPartners(prev => prev.map((item, i) => i === idx ? { ...item, name: val } : item));
                            }}
                            placeholder={`Partner ${idx + 1} Name`}
                            className="flex-1 rounded-lg border-slate-200 text-sm p-2 bg-white"
                          />
                          <input
                            type="number"
                            value={p.sharePercent ?? ''}
                            onChange={(e) => {
                              const val = e.target.value ? parseFloat(e.target.value) : undefined;
                              setPartners(prev => prev.map((item, i) => i === idx ? { ...item, sharePercent: val } : item));
                            }}
                            placeholder="Share %"
                            className="w-24 rounded-lg border-slate-200 text-sm p-2 bg-white"
                          />
                          {partners.length > 1 && (
                            <button
                              type="button"
                              onClick={() => setPartners(prev => prev.filter((_, i) => i !== idx))}
                              className="p-2 text-rose-500 hover:text-rose-700 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {coBusinessType === 'llp' && (
                  <div className="md:col-span-2 border border-slate-200 rounded-xl p-4 bg-slate-50/50 space-y-3">
                    <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                      <Users className="h-4 w-4 text-blue-600" />
                      Limited Liability Partnership (LLP) Particulars
                    </h3>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-600">LLPIN (LLP Identification Number)</label>
                      <input
                        type="text"
                        value={llpin}
                        onChange={(e) => setLlpin(e.target.value)}
                        placeholder="e.g. AAB-1234"
                        className="w-full rounded-lg border-slate-200 text-sm p-2 bg-white"
                      />
                    </div>
                    <div className="space-y-2 pt-2">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-bold text-slate-700">Designated Partners</label>
                        <button
                          type="button"
                          onClick={() => setLlpPartners(prev => [...prev, { name: '' }])}
                          className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" /> Add Partner
                        </button>
                      </div>
                      {llpPartners.map((p, idx) => (
                        <div key={idx} className="flex items-center gap-2">
                          <input
                            type="text"
                            value={p.name}
                            onChange={(e) => {
                              const val = e.target.value;
                              setLlpPartners(prev => prev.map((item, i) => i === idx ? { ...item, name: val } : item));
                            }}
                            placeholder={`Designated Partner ${idx + 1} Name`}
                            className="flex-1 rounded-lg border-slate-200 text-sm p-2 bg-white"
                          />
                          {llpPartners.length > 1 && (
                            <button
                              type="button"
                              onClick={() => setLlpPartners(prev => prev.filter((_, i) => i !== idx))}
                              className="p-2 text-rose-500 hover:text-rose-700 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {(coBusinessType === 'pvt_ltd' || coBusinessType === 'public_ltd') && (
                  <div className="md:col-span-2 border border-slate-200 rounded-xl p-4 bg-slate-50/50 space-y-3">
                    <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                      <Building2 className="h-4 w-4 text-blue-600" />
                      Company Corporate Registration & Board of Directors
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-600">CIN (Corporate Identification Number)</label>
                        <input
                          type="text"
                          value={cin}
                          onChange={(e) => setCin(e.target.value)}
                          placeholder="21-digit CIN e.g. U74999TN2020PTC123456"
                          className="w-full rounded-lg border-slate-200 text-sm p-2 bg-white font-mono"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-600">Incorporation Date</label>
                        <input
                          type="date"
                          value={incorporationDate}
                          onChange={(e) => setIncorporationDate(e.target.value)}
                          className="w-full rounded-lg border-slate-200 text-sm p-2 bg-white"
                        />
                      </div>
                    </div>
                    <div className="space-y-2 pt-2">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-bold text-slate-700">Board of Directors</label>
                        <button
                          type="button"
                          onClick={() => setDirectors(prev => [...prev, { name: '' }])}
                          className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" /> Add Director
                        </button>
                      </div>
                      {directors.map((d, idx) => (
                        <div key={idx} className="flex items-center gap-2">
                          <input
                            type="text"
                            value={d.name}
                            onChange={(e) => {
                              const val = e.target.value;
                              setDirectors(prev => prev.map((item, i) => i === idx ? { ...item, name: val } : item));
                            }}
                            placeholder={`Director ${idx + 1} Name`}
                            className="flex-1 rounded-lg border-slate-200 text-sm p-2 bg-white"
                          />
                          {directors.length > 1 && (
                            <button
                              type="button"
                              onClick={() => setDirectors(prev => prev.filter((_, i) => i !== idx))}
                              className="p-2 text-rose-500 hover:text-rose-700 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Logo Upload Row */}
                <div id="company-logo-uploader-card" className="space-y-1.5 md:col-span-2 border border-slate-150 rounded-lg p-3 bg-slate-50/50">
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 font-sans">
                    <div className="space-y-1">
                      <label className="text-xs font-extrabold text-blue-900 uppercase tracking-wide flex items-center gap-1">
                        <Upload className="h-3.5 w-3.5" />
                        Company Logo Image (Header)
                      </label>
                      <p className="text-[10px] text-slate-400">Supporting PNG/JPG/SVG formats.</p>
                    </div>
                    <input
                      type="file"
                      accept="image/*"
                      id="company-logo-file"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          const reader = new FileReader();
                          reader.onloadend = () => {
                            const dataUrl = reader.result as string;
                            setCoLogoUrl(dataUrl);
                            // Immediate database persistence!
                            saveCompanyWithParams(dataUrl, undefined);
                          };
                          reader.readAsDataURL(file);
                        }
                      }}
                      className="text-xs file:mr-2 file:py-1 file:px-2.5 file:rounded file:border-0 file:text-xs file:font-bold file:bg-blue-100 file:text-blue-700 hover:file:bg-blue-200 cursor-pointer"
                    />
                  </div>

                  {coLogoUrl && (
                    <div className="mt-3.5 p-2 bg-white rounded border border-slate-200 flex items-center justify-between gap-4 animate-fadeIn">
                      <div className="flex items-center gap-3">
                        <img referrerPolicy="no-referrer" src={coLogoUrl} alt="Logo preview" className="h-10 object-contain max-w-[140px]" />
                        <span className="text-[10px] text-emerald-600 font-bold flex items-center gap-1">
                          <Check className="h-3.5 w-3.5 shrink-0" />
                          Logo Saved to Database!
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setCoLogoUrl('');
                          saveCompanyWithParams('', undefined);
                        }}
                        className="text-red-500 hover:text-red-700 text-xs font-bold font-sans cursor-pointer"
                      >
                        Remove Logo
                      </button>
                    </div>
                  )}

                  {coLogoUrl && (
                    <div className="mt-2.5 border-t border-slate-150 pt-2">
                      <label className="inline-flex items-center gap-2 cursor-pointer text-xs text-slate-700 font-semibold select-none">
                        <input
                          type="checkbox"
                          checked={coHideName}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setCoHideName(checked);
                            
                            // Immediate save to DB
                            onUpdateDb((prev) => {
                              const updatedCompanyObj: CompanyConfig = {
                                ...prev.company,
                                id: selectedCompanyId,
                                hideCompanyNameWithLogo: checked
                              };
                              return {
                                ...prev,
                                company: updatedCompanyObj,
                                companies: (prev.companies || []).map(c => c.id === selectedCompanyId ? updatedCompanyObj : c)
                              };
                            });
                          }}
                          className="rounded text-blue-650 focus:ring-blue-500 h-4 w-4"
                        />
                        Hide text company display name (If logo image contains name graphic already)
                      </label>
                    </div>
                  )}
                </div>

                <div className="space-y-1.5 md:col-span-2">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Registered Office Address</label>
                  <textarea
                    value={coAddress}
                    onChange={(e) => setCoAddress(e.target.value)}
                    className="w-full rounded-lg border-slate-200 text-sm focus:ring-blue-500 focus:border-blue-500 p-2.5"
                    rows={2}
                    required
                    placeholder="Provide full tax address"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Primary Contact Phone</label>
                  <input
                    type="text"
                    value={coContact}
                    onChange={(e) => setCoContact(e.target.value)}
                    className="w-full rounded-lg border-slate-200 text-sm focus:ring-blue-500 focus:border-blue-500 p-2.5"
                    required
                    placeholder="944..."
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Email Id</label>
                  <input
                    type="email"
                    value={coEmail}
                    onChange={(e) => setCoEmail(e.target.value)}
                    className="w-full rounded-lg border-slate-200 text-sm focus:ring-blue-500 focus:border-blue-500 p-2.5"
                    placeholder="contact@..."
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">GSTIN (Company GST)</label>
                  <input
                    type="text"
                    value={coGstin}
                    onChange={(e) => setCoGstin(e.target.value)}
                    className="w-full rounded-lg border-slate-200 text-sm focus:ring-blue-500 focus:border-blue-500 p-2.5"
                    required
                    placeholder="GSTIN Number"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">PAN Account No.</label>
                  <input
                    type="text"
                    value={coPan}
                    onChange={(e) => setCoPan(e.target.value)}
                    className="w-full rounded-lg border-slate-200 text-sm focus:ring-blue-500 focus:border-blue-500 p-2.5"
                    required
                    placeholder="10-digit PAN ID"
                  />
                </div>

                {/* Default Settlement Bank Account Dropdown */}
                <div className="space-y-1.5 md:col-span-2 border-t border-slate-150 pt-3">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">
                    Default Settlement Bank Account
                  </label>
                  <select
                    value={defaultBankAccountId}
                    onChange={(e) => setDefaultBankAccountId(e.target.value)}
                    className="w-full rounded-lg border-slate-200 text-sm focus:ring-blue-500 focus:border-blue-500 p-2.5 bg-white cursor-pointer"
                  >
                    <option value="">-- Use Primary Bank Account as Fallback --</option>
                    {bankAccountsList.map(b => (
                      <option key={b.id} value={b.id}>
                        {b.bankName} - {b.accountNumber} ({b.branch})
                      </option>
                    ))}
                  </select>
                  <p className="text-[10px] text-slate-400">
                    Fallback bank for resolving settlement account on invoices when site bank is not specified.
                  </p>
                </div>

                {/* Branches Sub-section */}
                <div className="md:col-span-2 border-t border-slate-200 pt-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                        <MapPin className="h-4 w-4 text-blue-600" />
                        Company Branches & Regional Offices ({coBranches.length})
                      </h3>
                      <p className="text-[11px] text-slate-400">Add branch locations for state/regional billing and operations.</p>
                    </div>
                    {!showBranchForm && (
                      <button
                        type="button"
                        onClick={() => {
                          resetBranchForm();
                          setShowBranchForm(true);
                        }}
                        className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-bold rounded-lg flex items-center gap-1 cursor-pointer transition"
                      >
                        <Plus className="h-3.5 w-3.5" /> Add Branch
                      </button>
                    )}
                  </div>

                  {/* Branch Inline Form Card */}
                  {showBranchForm && (
                    <div className="bg-slate-50 border border-blue-200 rounded-xl p-4 space-y-3 animate-fadeIn">
                      <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                        <h4 className="text-xs font-bold text-blue-900 uppercase">
                          {editingBranchId ? 'Edit Branch Location' : 'Register New Branch Location'}
                        </h4>
                        <button
                          type="button"
                          onClick={resetBranchForm}
                          className="text-xs text-slate-500 hover:text-slate-700 font-semibold cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label className="text-[11px] font-bold text-slate-600">Branch Name *</label>
                          <input
                            type="text"
                            value={bNameInput}
                            onChange={(e) => setBNameInput(e.target.value)}
                            placeholder="e.g. South Regional Office - Madurai"
                            className="w-full text-xs rounded-lg border-slate-200 p-2 bg-white"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] font-bold text-slate-600">Contact Number</label>
                          <input
                            type="text"
                            value={bContactInput}
                            onChange={(e) => setBContactInput(e.target.value)}
                            placeholder="Contact phone"
                            className="w-full text-xs rounded-lg border-slate-200 p-2 bg-white"
                          />
                        </div>
                        <div className="space-y-1 md:col-span-2">
                          <label className="text-[11px] font-bold text-slate-600">Branch Address *</label>
                          <textarea
                            value={bAddressInput}
                            onChange={(e) => setBAddressInput(e.target.value)}
                            placeholder="Full branch address"
                            rows={2}
                            className="w-full text-xs rounded-lg border-slate-200 p-2 bg-white"
                          />
                        </div>
                        <div className="space-y-1 md:col-span-2">
                          <label className="text-[11px] font-bold text-slate-600">Branch Email</label>
                          <input
                            type="email"
                            value={bEmailInput}
                            onChange={(e) => setBEmailInput(e.target.value)}
                            placeholder="branch@..."
                            className="w-full text-xs rounded-lg border-slate-200 p-2 bg-white"
                          />
                        </div>

                        {/* GST / PAN toggle for branch */}
                        <div className="space-y-2 md:col-span-2 pt-1 border-t border-slate-200">
                          <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-700 select-none">
                            <input
                              type="checkbox"
                              checked={bSameGstPanToggle}
                              onChange={(e) => setBSameGstPanToggle(e.target.checked)}
                              className="rounded text-blue-600 focus:ring-blue-500 h-4 w-4"
                            />
                            Same GSTIN / PAN as Head Office / Company
                          </label>

                          {!bSameGstPanToggle && (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-3 bg-white rounded-lg border border-slate-200 mt-1">
                              <div className="space-y-1">
                                <label className="text-[10px] font-bold text-slate-500 uppercase">Branch GSTIN (Optional)</label>
                                <input
                                  type="text"
                                  value={bGstinInput}
                                  onChange={(e) => setBGstinInput(e.target.value)}
                                  placeholder="State Branch GSTIN"
                                  className="w-full text-xs rounded-lg border-slate-200 p-2"
                                />
                              </div>
                              <div className="space-y-1">
                                <label className="text-[10px] font-bold text-slate-500 uppercase">Branch PAN (Optional)</label>
                                <input
                                  type="text"
                                  value={bPanInput}
                                  onChange={(e) => setBPanInput(e.target.value)}
                                  placeholder="Branch PAN"
                                  className="w-full text-xs rounded-lg border-slate-200 p-2"
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex justify-end gap-2 pt-2">
                        <button
                          type="button"
                          onClick={handleSaveBranch}
                          className="px-4 py-2 bg-blue-600 text-white font-bold text-xs rounded-lg hover:bg-blue-700 transition cursor-pointer"
                        >
                          {editingBranchId ? 'Update Branch' : 'Save Branch'}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Branches List */}
                  {coBranches.length === 0 ? (
                    <div className="text-center py-4 bg-slate-50 rounded-xl border border-dashed border-slate-200 text-slate-400 text-xs">
                      No additional branches registered yet. Head Office address will be used by default.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {coBranches.map(br => (
                        <div key={br.id} className="p-3 bg-white border border-slate-200 rounded-xl space-y-1 text-xs">
                          <div className="flex items-center justify-between font-bold text-slate-800">
                            <span>{br.name}</span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleStartEditBranch(br)}
                                className="p-1 text-slate-500 hover:text-blue-600 cursor-pointer"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteBranch(br.id)}
                                className="p-1 text-slate-500 hover:text-rose-600 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                          <p className="text-slate-500 text-[11px]">{br.address}</p>
                          {br.contactNumber && <p className="text-slate-400 text-[10px]">Ph: {br.contactNumber}</p>}
                          <div className="pt-1 flex items-center gap-2 text-[10px]">
                            <span className={`px-1.5 py-0.5 rounded font-bold ${br.sameGstPanAsCompany ? 'bg-slate-100 text-slate-600' : 'bg-blue-50 text-blue-700'}`}>
                              {br.sameGstPanAsCompany ? 'Head Office GST/PAN' : `GST: ${br.gstin || 'N/A'}`}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 flex justify-end gap-2">
                {selectedCompanyId === 'new-company' && (
                  <button
                    type="button"
                    onClick={() => setSelectedCompanyId(companiesList[0]?.id || 'co-engineers')}
                    className="px-4 py-2 border-slate-200 text-slate-650 border rounded-lg text-sm font-semibold hover:bg-slate-50 transition"
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="submit"
                  id="save-company-btn"
                  className="bg-blue-650 text-white font-bold text-sm px-6 py-2.5 rounded-lg hover:bg-blue-700 transition shadow-sm"
                >
                  {selectedCompanyId === 'new-company' ? 'Register New Profile' : 'Save Company Details'}
                </button>
              </div>
            </div>

            {/* Sub-tab sidebar widgets (Sign Pad) */}

          {/* Authorised Seal & Sign Pad */}
          <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-4">
            <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2 border-b border-slate-100 pb-3">
              <PenTool className="h-5 w-5 text-blue-600" />
              Company Authorized Seal & Signature Info
            </h2>
            
            <p className="text-xs text-slate-500">
              Draw or sign below using your cursor. This signature can then be dynamically included or omitted before generating finalized billing PDFs to directly email clients.
            </p>

            {/* Signature Pad */}
            <div className="border border-slate-200 rounded-xl bg-slate-50 relative overflow-hidden h-44">
              <canvas
                ref={sigCanvasRef}
                width={320}
                height={170}
                onMouseDown={startDrawing}
                onMouseMove={draw}
                onMouseUp={stopDrawing}
                onMouseLeave={stopDrawing}
                className="absolute inset-0 cursor-crosshair w-full h-full touch-none"
              />
              {sigUrl && (
                <div className="absolute top-2 right-2 bg-emerald-150 text-emerald-800 font-semibold text-[10px] px-2 py-0.5 rounded border border-emerald-300">
                  Signature Active
                </div>
              )}
            </div>

            {/* Canvas buttons */}
            <div className="flex gap-2 justify-between items-center border-b border-slate-100 pb-3.5 mb-2">
              <button
                type="button"
                onClick={clearCanvas}
                className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-rose-600 border border-slate-200 rounded-lg px-3 py-2 transition"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Clear Sign Pad
              </button>
              
              <div className="text-[11px] text-slate-400 italic flex items-center">
                Sign with cursor above
              </div>
            </div>

            {/* OR Upload a File option */}
            <div className="space-y-2 border border-slate-150 rounded-xl p-3 bg-indigo-50/20">
              <label className="text-[11px] font-extrabold text-indigo-950 uppercase block tracking-wider flex items-center gap-1">
                <Upload className="h-3.5 w-3.5" />
                OR Upload Scanned Seal & Sign File
              </label>
              <p className="text-[10px] text-slate-400 leading-normal">
                Upload a scanned stamp and signature image file directly (transparent background PNG is highly recommended).
              </p>
              <input
                type="file"
                accept="image/*"
                id="signature-file-uploader"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    const reader = new FileReader();
                    reader.onloadend = () => {
                      const dataUrl = reader.result as string;
                      setSigUrl(dataUrl);
                      // Save immediately to DB
                      saveCompanyWithParams(undefined, dataUrl);
                    };
                    reader.readAsDataURL(file);
                  }
                }}
                className="w-full text-xs file:mr-2 file:py-1 file:px-2 file:rounded file:border-0 file:text-[10px] file:font-black file:bg-indigo-100 file:text-indigo-700 hover:file:bg-indigo-200 cursor-pointer"
              />
            </div>

            {/* Preview loaded */}
            {sigUrl && (
              <div className="mt-4 p-3 bg-slate-50 rounded-xl border border-dashed border-slate-200 text-center">
                <span className="text-xs font-semibold text-slate-500 block mb-1">Generated Seal Preview:</span>
                <img referrerPolicy="no-referrer" src={sigUrl} alt="Signature Preview" className="mx-auto h-20 object-contain mix-blend-multiply" />
                <span className="text-[10px] text-emerald-600 font-bold block mt-1">✓ Signature Saved to Database!</span>
              </div>
            )}
          </div>

        </form>

        {/* Dynamic Settlement Bank Accounts Section */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs mt-6 space-y-4">
          <div className="border-b border-slate-150 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-800 flex items-center gap-2">
                <CreditCard className="h-5 w-5 text-emerald-600" />
                Settlement Bank Accounts Directory
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">Define multiple corporate bank accounts. Generator sites can be mapped to individual banks directly.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* Inline Bank Form */}
            <div className="border border-slate-150 rounded-xl p-4 bg-slate-50/50 h-fit space-y-3">
              <h3 className="text-xs font-extrabold text-slate-700 uppercase tracking-wider">
                {editingBankId ? '✏️ Edit Settlement Account' : '➕ Register New Bank Account'}
              </h3>
              
              <form onSubmit={handleBankSubmit} className="space-y-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Beneficiary Bank Name</label>
                  <input
                    type="text"
                    value={bName}
                    onChange={(e) => setBName(e.target.value)}
                    placeholder="e.g. STATE BANK OF INDIA"
                    className="w-full text-xs rounded-md border-slate-200 focus:ring-blue-500 focus:border-blue-500 p-2"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Branch City/Details</label>
                  <input
                    type="text"
                    value={bBranch}
                    onChange={(e) => setBBranch(e.target.value)}
                    placeholder="e.g. Industrial Area Branch, Madurai"
                    className="w-full text-xs rounded-md border-slate-200 focus:ring-blue-500 focus:border-blue-500 p-2"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Savings/Current Account Number</label>
                  <input
                    type="text"
                    value={bAccount}
                    onChange={(e) => setBAccount(e.target.value)}
                    placeholder="e.g. 3420201000269"
                    className="w-full text-xs font-mono rounded-md border-slate-200 focus:ring-blue-500 focus:border-blue-500 p-2"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">IFSC Routing Code</label>
                  <input
                    type="text"
                    value={bIfsc}
                    onChange={(e) => setBIfsc(e.target.value)}
                    placeholder="e.g. SBIN0001235"
                    className="w-full text-xs font-mono uppercase rounded-md border-slate-200 focus:ring-blue-500 focus:border-blue-500 p-2"
                    required
                  />
                </div>

                <div className="flex gap-2 pt-1">
                  <button
                    type="submit"
                    className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs py-2 rounded transition shadow-xs"
                  >
                    {editingBankId ? 'Update Bank' : 'Add Bank Account'}
                  </button>
                  {editingBankId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingBankId(null);
                        setBName('');
                        setBBranch('');
                        setBAccount('');
                        setBIfsc('');
                      }}
                      className="border border-slate-200 text-slate-500 text-xs py-2 px-2.5 rounded hover:bg-slate-50"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </form>
            </div>

            {/* List of accounts directory */}
            <div className="lg:col-span-2 space-y-3">
              <h3 className="text-xs font-extrabold text-slate-500 uppercase tracking-wider">Configured Accounts Directory</h3>
              {bankAccountsList.length === 0 ? (
                <p className="text-xs text-slate-400 italic py-6 text-center border border-dashed border-slate-200 rounded-lg">No settlement banks defined yet.</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[340px] overflow-y-auto pr-1">
                  {bankAccountsList.map(bank => (
                    <div key={bank.id || `${bank.accountNumber}-${bank.ifscCode}`} className="border border-slate-200 rounded-xl p-3 bg-white hover:border-slate-350 transition relative flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-extrabold px-1.5 py-0.5 bg-emerald-50 text-emerald-800 rounded uppercase tracking-wide">
                            {bank.bankName}
                          </span>
                          <div className="flex gap-1.5 z-10">
                            <button
                              onClick={() => startEditBank(bank)}
                              className="text-slate-400 hover:text-blue-600 p-1 transition"
                              title="Edit account details"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteBank(bank.id || '')}
                              className="text-slate-400 hover:text-red-500 p-1 transition"
                              title="Delete account"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="mt-2 space-y-1 text-slate-600">
                          <p className="text-[11px] font-semibold text-slate-800 font-mono">A/C: {bank.accountNumber}</p>
                          <p className="text-[10px] text-slate-400 uppercase tracking-wider font-mono">IFSC: {bank.ifscCode}</p>
                          <p className="text-[10px] text-slate-500 leading-tight">Branch: {bank.branch}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

          </div>
        </div>
      </div>
    )}

      {activeSubTab === 'clients' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* Client Form */}
            <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm h-fit">
              <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2 border-b border-slate-100 pb-3 mb-4">
                <Users className="h-5 w-5 text-blue-600" />
                {editingClientId ? 'Edit Client Parameters' : 'Add New Client Profile'}
              </h2>

              <form onSubmit={handleClientSubmit} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Client / Company Name *</label>
                  <input
                    type="text"
                    placeholder="e.g. Life Insurance Corporation of India"
                    value={cName}
                    onChange={(e) => setCName(e.target.value)}
                    className="w-full text-sm rounded-lg border-slate-200 focus:ring-blue-500 focus:border-blue-500 p-2.5"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Primary Zone / Region</label>
                  <input
                    type="text"
                    placeholder="e.g. Salem DO or Southern Zone"
                    value={cZone}
                    onChange={(e) => setCZone(e.target.value)}
                    className="w-full text-sm rounded-lg border-slate-200 focus:ring-blue-500 focus:border-blue-500 p-2.5"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">GSTIN</label>
                    <input
                      type="text"
                      placeholder="33AAACL0582H1ZT"
                      value={cGstin}
                      onChange={(e) => setCGstin(e.target.value)}
                      className="w-full text-sm rounded-lg border-slate-200 focus:ring-blue-500 focus:border-blue-500 p-2.5 font-mono"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">PAN</label>
                    <input
                      type="text"
                      placeholder="AAACL0582H"
                      value={cPan}
                      onChange={(e) => setCPan(e.target.value)}
                      className="w-full text-sm rounded-lg border-slate-200 focus:ring-blue-500 focus:border-blue-500 p-2.5 font-mono"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Headquarter / Billing Address</label>
                  <textarea
                    placeholder="Street information, city, postal code"
                    value={cAddress}
                    onChange={(e) => setCAddress(e.target.value)}
                    className="w-full text-sm rounded-lg border-slate-200 focus:ring-blue-500 focus:border-blue-500 p-2.5"
                    rows={2}
                  />
                </div>

                {/* Has Divisions Toggle */}
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-2">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cHasDivisions}
                      onChange={(e) => setCHasDivisions(e.target.checked)}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 h-4 w-4"
                    />
                    <span className="text-xs font-bold text-slate-800">Has Organizational Divisions / Branch Offices</span>
                  </label>
                  <p className="text-[10px] text-slate-500 leading-relaxed">
                    Enable if sites attach via divisions (e.g. LIC Divisions). If unchecked, sites attach directly to the client.
                  </p>
                </div>

                {/* Default Bank Account */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Default Settlement Bank Account</label>
                  <select
                    value={cDefaultBankAccountId}
                    onChange={(e) => setCDefaultBankAccountId(e.target.value)}
                    className="w-full text-sm rounded-lg border-slate-200 focus:ring-blue-500 focus:border-blue-500 p-2.5 bg-white"
                  >
                    <option value="">-- Inherit Company Default Bank --</option>
                    {bankAccountsList.map(b => (
                      <option key={b.id} value={b.id}>{b.bankName} - A/c {b.accountNumber.slice(-4)}</option>
                    ))}
                  </select>
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="submit"
                    className="flex-1 bg-blue-600 text-white font-semibold text-sm px-4 py-2.5 rounded-lg hover:bg-blue-700 transition"
                  >
                    {editingClientId ? 'Update Client' : 'Add Client'}
                  </button>
                  {editingClientId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingClientId(null);
                        setCName('');
                        setCAddress('');
                        setCGstin('');
                        setCPan('');
                        setCZone('');
                        setCHasDivisions(false);
                        setCDefaultBankAccountId('');
                      }}
                      className="border border-slate-200 text-slate-500 px-4 py-2 rounded-lg hover:bg-slate-50 text-sm"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </form>
            </div>

            {/* Hierarchy Tree & Master List */}
            <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="text-lg font-bold text-slate-800">
                  Client Hierarchy Tree ({db.clients.length} Clients, {db.sites?.length || 0} Sites)
                </h2>
                <span className="text-xs text-slate-400 font-medium">Phase 2: Client → Division → Site</span>
              </div>

              {db.clients.length === 0 ? (
                <p className="text-slate-400 text-sm text-center py-8">No clients registered. Use the left form to add.</p>
              ) : (
                <div className="space-y-4 max-h-[700px] overflow-y-auto pr-2">
                  {db.clients.map(client => {
                    const clientDivisions = (db.clientDivisions || []).filter(d => d.clientId === client.id);
                    const clientDirectSites = (db.sites || []).filter(s => s.clientId === client.id && !s.divisionId);
                    const defaultBank = bankAccountsList.find(b => b.id === client.defaultBankAccountId);

                    return (
                      <div key={client.id} className="border border-slate-200 rounded-xl bg-slate-50/50 overflow-hidden shadow-xs">
                        {/* Client Header Card */}
                        <div className="bg-white p-4 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-bold px-2 py-0.5 bg-blue-100 text-blue-800 rounded">{client.zone || 'Salem DO'}</span>
                              {client.hasDivisions && (
                                <span className="text-[10px] font-bold px-2 py-0.5 bg-indigo-100 text-indigo-800 rounded-full flex items-center gap-1">
                                  <Layers className="h-3 w-3" /> Has Divisions ({clientDivisions.length})
                                </span>
                              )}
                              {client.gstin && (
                                <span className="text-[10px] font-mono text-slate-500 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                                  GST: {client.gstin}
                                </span>
                              )}
                              {client.pan && (
                                <span className="text-[10px] font-mono text-slate-500 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                                  PAN: {client.pan}
                                </span>
                              )}
                            </div>
                            <h3 className="font-bold text-slate-900 text-base mt-1.5">{client.name}</h3>
                            <p className="text-xs text-slate-500 mt-0.5">{client.address || 'No Address Provided'}</p>
                            {defaultBank && (
                              <div className="mt-1 flex items-center gap-1 text-[11px] text-emerald-700 font-semibold">
                                <Landmark className="h-3.5 w-3.5" /> Client Default Bank: {defaultBank.bankName} (..{defaultBank.accountNumber.slice(-4)})
                              </div>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 self-start md:self-center">
                            {client.hasDivisions ? (
                              <button
                                onClick={() => openAddDivisionModal(client.id)}
                                className="px-2.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold rounded-lg transition flex items-center gap-1"
                              >
                                <Plus className="h-3.5 w-3.5" /> Add Division
                              </button>
                            ) : (
                              <button
                                onClick={() => openAddSiteModal(client.id)}
                                className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-bold rounded-lg transition flex items-center gap-1"
                              >
                                <Plus className="h-3.5 w-3.5" /> Add Site
                              </button>
                            )}
                            <button
                              onClick={() => startEditClient(client)}
                              className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-slate-100 rounded-lg transition"
                              title="Edit Client"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => handleDeleteClient(client.id)}
                              className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                              title="Delete Client"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>

                        {/* Divisions & Sites Body */}
                        <div className="p-3 space-y-3">
                          {client.hasDivisions ? (
                            clientDivisions.length === 0 ? (
                              <div className="text-center py-4 bg-white rounded-lg border border-dashed border-slate-200">
                                <p className="text-xs text-slate-400 italic">No divisions added yet.</p>
                                <button
                                  onClick={() => openAddDivisionModal(client.id)}
                                  className="text-xs font-bold text-indigo-600 hover:underline mt-1 inline-block"
                                >
                                  + Create First Division
                                </button>
                              </div>
                            ) : (
                              clientDivisions.map(div => {
                                const divSites = (db.sites || []).filter(s => s.divisionId === div.id);
                                const divBank = bankAccountsList.find(b => b.id === div.defaultBankAccountId);

                                return (
                                  <div key={div.id} className="bg-white rounded-lg border border-slate-200 p-3 space-y-2">
                                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                                      <div className="flex items-center gap-2">
                                        <FolderOpen className="h-4 w-4 text-indigo-600" />
                                        <span className="font-bold text-slate-800 text-xs">{div.name} Division</span>
                                        {divBank && (
                                          <span className="text-[10px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded font-medium border border-emerald-200 flex items-center gap-1">
                                            <Landmark className="h-3 w-3" /> {divBank.bankName}
                                          </span>
                                        )}
                                      </div>
                                      <div className="flex items-center gap-1">
                                        <button
                                          onClick={() => openAddSiteModal(client.id, div.id)}
                                          className="text-[11px] font-bold text-emerald-700 hover:bg-emerald-50 px-2 py-1 rounded transition flex items-center gap-1"
                                        >
                                          <Plus className="h-3 w-3" /> Site
                                        </button>
                                        <button
                                          onClick={() => openEditDivisionModal(div)}
                                          className="p-1 text-slate-400 hover:text-blue-600 rounded"
                                        >
                                          <Edit3 className="h-3.5 w-3.5" />
                                        </button>
                                        <button
                                          onClick={() => handleDeleteDivision(div.id)}
                                          className="p-1 text-slate-400 hover:text-rose-600 rounded"
                                        >
                                          <Trash2 className="h-3.5 w-3.5" />
                                        </button>
                                      </div>
                                    </div>

                                    {/* Division Sites */}
                                    {divSites.length === 0 ? (
                                      <p className="text-[11px] text-slate-400 italic pl-6 py-1">No sites in this division.</p>
                                    ) : (
                                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pl-4">
                                        {divSites.map(site => (
                                          <SiteCard 
                                            key={site.id} 
                                            site={site} 
                                            db={db} 
                                            bankAccountsList={bankAccountsList}
                                            onEdit={() => openEditSiteModal(site)}
                                            onDelete={() => handleDeleteSite(site.id)}
                                          />
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                );
                              })
                            )
                          ) : (
                            /* Direct Client Sites */
                            clientDirectSites.length === 0 ? (
                              <div className="text-center py-4 bg-white rounded-lg border border-dashed border-slate-200">
                                <p className="text-xs text-slate-400 italic">No sites created directly under this client.</p>
                                <button
                                  onClick={() => openAddSiteModal(client.id)}
                                  className="text-xs font-bold text-emerald-600 hover:underline mt-1 inline-block"
                                >
                                  + Add Site Location
                                </button>
                              </div>
                            ) : (
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                {clientDirectSites.map(site => (
                                  <SiteCard 
                                    key={site.id} 
                                    site={site} 
                                    db={db} 
                                    bankAccountsList={bankAccountsList}
                                    onEdit={() => openEditSiteModal(site)}
                                    onDelete={() => handleDeleteSite(site.id)}
                                  />
                                ))}
                              </div>
                            )
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

          </div>
        </div>
      )}

      {activeSubTab === 'gensets' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Genset Form */}
          <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm h-fit">
            <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2 border-b border-slate-100 pb-3 mb-4">
              <Settings2 className="h-5 w-5 text-blue-600" />
              {editingGensetId ? 'Edit Site Genset Details' : 'Register New Site Generator'}
            </h2>

            <form onSubmit={handleGensetSubmit} className="space-y-4">
              {/* Generator Unit Specs */}

              {/* Fuel Billing / Contract configuration */}
              <div className="space-y-1 bg-slate-50 p-3 rounded-lg border border-slate-150">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide block">Contract Fuel Type Option</label>
                <div className="flex flex-col gap-2 pt-1.5 md:flex-row md:gap-4">
                  <label className="flex items-center gap-1.5 text-xs text-slate-700 font-semibold cursor-pointer">
                    <input
                      type="radio"
                      name="gFuelType"
                      checked={gFuelType === 'with_fuel'}
                      onChange={() => setGFuelType('with_fuel')}
                      className="text-blue-600 focus:ring-blue-500 h-4 w-4"
                    />
                    With Fuel billing (Requires consumption rate & subzone)
                  </label>
                  <label className="flex items-center gap-1.5 text-xs text-slate-700 font-semibold cursor-pointer">
                    <input
                      type="radio"
                      name="gFuelType"
                      checked={gFuelType === 'without_fuel'}
                      onChange={() => {
                        setGFuelType('without_fuel');
                        // Optional clear
                        if (!editingGensetId) {
                          setGZoneName('');
                          setGDieselPerHour('');
                        }
                      }}
                      className="text-blue-600 focus:ring-blue-500 h-4 w-4"
                    />
                    Without Fuel (Pure rent / No fuel rate billing)
                  </label>
                </div>
              </div>

              {/* Subzone Fuel Area Select with Create Trigger option */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wide flex justify-between">
                  <span>Subzone Fuel Area</span>
                  {gFuelType === 'without_fuel' ? (
                    <span className="text-slate-400 font-bold text-[10px] lowercase italic bg-slate-100 px-1.5 py-0.5 rounded">optional for non-fuel contract</span>
                  ) : (
                    <span className="text-red-500 font-black">*</span>
                  )}
                </label>
                <select
                  value={showNewSubzoneInput ? "ADD_NEW_SUBZONE" : gZoneName}
                  disabled={gFuelType === 'without_fuel'}
                  onChange={(e) => {
                    if (e.target.value === "ADD_NEW_SUBZONE") {
                      setShowNewSubzoneInput(true);
                      setGZoneName('');
                    } else {
                      setShowNewSubzoneInput(false);
                      setGZoneName(e.target.value);
                    }
                  }}
                  className={`w-full text-sm rounded-lg border-slate-200 focus:ring-blue-500 focus:border-blue-500 p-2.5 bg-slate-50/50 ${gFuelType === 'without_fuel' ? 'opacity-50 cursor-not-allowed' : ''}`}
                  required={gFuelType === 'with_fuel' && !showNewSubzoneInput}
                >
                  <option value="">{gFuelType === 'without_fuel' ? 'No Fuel Zone Required' : 'Select or Link Fuel Rate Zone'}</option>
                  {uniqueSubzones.map(z => (
                    <option key={z} value={z}>{z}</option>
                  ))}
                  <option value="ADD_NEW_SUBZONE" className="text-blue-600 font-bold font-mono">+ Create & Link a New Sub Zone...</option>
                </select>
              </div>

              {showNewSubzoneInput && gFuelType === 'with_fuel' && (
                <div className="space-y-1 p-2.5 bg-blue-50/50 border border-blue-150 rounded-lg animate-fadeIn">
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">New Sub Zone Name <span className="text-red-500 font-black">*</span></label>
                  <input
                    type="text"
                    placeholder="e.g. Trichy Area"
                    value={newSubzoneName}
                    onChange={(e) => setNewSubzoneName(e.target.value)}
                    className="w-full text-xs rounded border border-slate-200 focus:ring-blue-500 focus:border-blue-500 p-2 bg-white"
                    required={gFuelType === 'with_fuel'}
                  />
                  <div className="text-[9px] text-slate-400 font-medium">This will automatically map this site, and register a new pricing node across standard periods.</div>
                </div>
              )}

              {/* Company and Bank Selection Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Linked Company</label>
                  <select
                    value={gCompanyId}
                    onChange={(e) => setGCompanyId(e.target.value)}
                    className="w-full text-xs rounded-lg border-slate-200 focus:ring-blue-500 focus:border-blue-500 p-2"
                  >
                    <option value="">Default Company</option>
                    {companiesList.map(c => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Settlement Bank</label>
                  <select
                    value={gBankAccountId}
                    onChange={(e) => setGBankAccountId(e.target.value)}
                    className="w-full text-xs rounded-lg border-slate-200 focus:ring-blue-500 focus:border-blue-500 p-2"
                  >
                    <option value="">Default Bank</option>
                    {bankAccountsList.map(b => (
                      <option key={b.id} value={b.id}>{b.bankName} - A/c {b.accountNumber.slice(-4)}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Capacity</label>
                  <input
                    type="text"
                    placeholder="e.g. 100 KVA, 30 KVA"
                    value={gCapacity}
                    onChange={(e) => setGCapacity(e.target.value)}
                    className="w-full text-sm rounded-lg border-slate-200 focus:ring-blue-500 focus:border-blue-500 p-2.5"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wide flex justify-between">
                    <span>Diesel Ltr/Hr</span>
                    {gFuelType === 'without_fuel' ? (
                      <span className="text-slate-400 font-bold text-[10px] lowercase italic bg-slate-100 px-1.5 py-0.5 rounded">optional</span>
                    ) : (
                      <span className="text-red-500 font-black">*</span>
                    )}
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    placeholder={gFuelType === 'without_fuel' ? '0.0 (optional)' : 'e.g. 16.9 or 5.8'}
                    value={gDieselPerHour}
                    onChange={(e) => setGDieselPerHour(e.target.value)}
                    className="w-full text-sm rounded-lg border-slate-200 focus:ring-blue-500 focus:border-blue-500 p-2.5"
                    required={gFuelType === 'with_fuel'}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wide block">Tax Pattern / GST Type</label>
                <div className="flex gap-4 pt-1">
                  <label className="flex items-center gap-1.5 text-sm text-slate-700 cursor-pointer">
                    <input
                      type="radio"
                      name="gstType"
                      checked={gGstType === 'CGST_SGST'}
                      onChange={() => setGGstType('CGST_SGST')}
                      className="text-blue-600 focus:ring-blue-500"
                    />
                    CGST + SGST (9%+9%)
                  </label>
                  <label className="flex items-center gap-1.5 text-sm text-slate-700 cursor-pointer">
                    <input
                      type="radio"
                      name="gstType"
                      checked={gGstType === 'IGST'}
                      onChange={() => setGGstType('IGST')}
                      className="text-blue-600 focus:ring-blue-500"
                    />
                    IGST (18%)
                  </label>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wide block">Generator Meter Format</label>
                <div className="flex gap-4 pt-1">
                  <label className="flex items-center gap-1.5 text-sm text-slate-700 cursor-pointer">
                    <input
                      type="radio"
                      name="meterFormat"
                      checked={gMeterFormat === 'HH:MM'}
                      onChange={() => setGMeterFormat('HH:MM')}
                      className="text-blue-600 focus:ring-blue-500"
                    />
                    HH:MM (e.g. 100:30)
                  </label>
                  <label className="flex items-center gap-1.5 text-sm text-slate-700 cursor-pointer">
                    <input
                      type="radio"
                      name="meterFormat"
                      checked={gMeterFormat === 'DECIMAL'}
                      onChange={() => setGMeterFormat('DECIMAL')}
                      className="text-blue-600 focus:ring-blue-500"
                    />
                    DECIMAL (e.g. 100.5)
                  </label>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Internal Group Tag</label>
                <select
                  value={gGroupId}
                  onChange={(e) => setGGroupId(e.target.value)}
                  className="w-full text-xs rounded-lg border-slate-200 focus:ring-blue-500 focus:border-blue-500 p-2 bg-white"
                >
                  <option value="">Ungrouped</option>
                  {(db.groups || []).map(group => (
                    <option key={group.id} value={group.id}>{group.name}</option>
                  ))}
                </select>
                <p className="text-[9.5px] text-slate-400">Purely for splitting reports (does not affect tax billing, invoices, or legal structures).</p>
              </div>

              {/* Storage Tank Configurations */}
              <div className="p-3.5 bg-slate-50/70 rounded-xl border border-slate-200/80 space-y-3 mt-3">
                <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest block">
                  Storage Tank Config
                </span>
                
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">
                      Main Tank (Ltrs)
                    </label>
                    <input
                      type="number"
                      step="1"
                      placeholder="e.g. 500"
                      value={gMainTankCapacity}
                      onChange={(e) => setGMainTankCapacity(e.target.value)}
                      className="w-full text-xs rounded-lg border-slate-200 focus:ring-blue-500 focus:border-blue-500 p-2 bg-white"
                      required
                    />
                  </div>
                  
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">
                      External Tank?
                    </label>
                    <select
                      value={gHasExternalTank ? "true" : "false"}
                      onChange={(e) => setGHasExternalTank(e.target.value === "true")}
                      className="w-full text-xs rounded-lg border-slate-200 focus:ring-blue-500 focus:border-blue-500 p-2 bg-white cursor-pointer"
                    >
                      <option value="true">Yes, Available</option>
                      <option value="false">No External Tank</option>
                    </select>
                  </div>
                </div>

                {gHasExternalTank && (
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">
                      External Tank Capacity (Ltrs)
                    </label>
                    <input
                      type="number"
                      step="1"
                      placeholder="e.g. 200"
                      value={gExternalTankCapacity}
                      onChange={(e) => setGExternalTankCapacity(e.target.value)}
                      className="w-full text-xs rounded-lg border-slate-200 focus:ring-blue-500 focus:border-blue-500 p-2 bg-white"
                      required={gHasExternalTank}
                    />
                  </div>
                )}

                <div className="space-y-1 pt-2 border-t border-slate-200/50">
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wide flex items-center justify-between">
                    <span>Opening Stock Value (₹)</span>
                    <span className="text-[8px] text-slate-400 font-normal italic">one-time starting cost basis</span>
                  </label>
                  <input
                    type="number"
                    step="any"
                    placeholder="e.g. 23500 (Optional)"
                    value={gOpeningInventoryValue}
                    onChange={(e) => setGOpeningInventoryValue(e.target.value)}
                    className="w-full text-xs rounded-lg border-slate-200 focus:ring-blue-500 focus:border-blue-500 p-2 bg-white"
                  />
                  <p className="text-[8.5px] text-slate-400 leading-tight">
                    Rupee value of starting fuel. If left blank, defaults to first logged purchase rate.
                  </p>
                </div>

                {/* Technical Specifications & Purchase Costs Section */}
                <div className="pt-3 border-t border-slate-200 space-y-3">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                    <Settings2 className="h-4 w-4 text-amber-500" />
                    <span>Machine Specs &amp; Capital Investment Costs</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">
                        Engine Make &amp; Model
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Kirloskar KOEL iGreen"
                        value={gMakeModel}
                        onChange={(e) => setGMakeModel(e.target.value)}
                        className="w-full text-xs rounded-lg border-slate-200 p-2 bg-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">
                        Engine Serial No.
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. KG-100KVA-88912"
                        value={gSerialNumber}
                        onChange={(e) => setGSerialNumber(e.target.value)}
                        className="w-full text-xs rounded-lg border-slate-200 p-2 bg-white font-mono"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">
                        Commissioning Date
                      </label>
                      <input
                        type="date"
                        value={gCommissioningDate}
                        onChange={(e) => setGCommissioningDate(e.target.value)}
                        className="w-full text-xs rounded-lg border-slate-200 p-2 bg-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">
                        DG Purchase Cost (₹)
                      </label>
                      <input
                        type="number"
                        placeholder="e.g. 685000"
                        value={gAssetCost}
                        onChange={(e) => setGAssetCost(e.target.value)}
                        className="w-full text-xs rounded-lg border-slate-200 p-2 bg-white font-bold text-emerald-700"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">
                        Alternator Make/Model
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Stamford UCI274D"
                        value={gAlternatorMakeModel}
                        onChange={(e) => setGAlternatorMakeModel(e.target.value)}
                        className="w-full text-xs rounded-lg border-slate-200 p-2 bg-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">
                        Phase &amp; Voltage
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. 3 Phase, 415V, 50Hz"
                        value={gPhaseVoltage}
                        onChange={(e) => setGPhaseVoltage(e.target.value)}
                        className="w-full text-xs rounded-lg border-slate-200 p-2 bg-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">
                        Installation &amp; Civil (₹)
                      </label>
                      <input
                        type="number"
                        placeholder="e.g. 45000"
                        value={gInstallationCivilCost}
                        onChange={(e) => setGInstallationCivilCost(e.target.value)}
                        className="w-full text-xs rounded-lg border-slate-200 p-2 bg-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">
                        Panel &amp; Cabling (₹)
                      </label>
                      <input
                        type="number"
                        placeholder="e.g. 65000"
                        value={gPanelAccessoriesCost}
                        onChange={(e) => setGPanelAccessoriesCost(e.target.value)}
                        className="w-full text-xs rounded-lg border-slate-200 p-2 bg-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">
                        Battery Spec
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Exide 12V 180Ah"
                        value={gBatterySpec}
                        onChange={(e) => setGBatterySpec(e.target.value)}
                        className="w-full text-xs rounded-lg border-slate-200 p-2 bg-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">
                        Warranty Terms
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. 24 Months / 5000 Hrs"
                        value={gWarrantyPeriod}
                        onChange={(e) => setGWarrantyPeriod(e.target.value)}
                        className="w-full text-xs rounded-lg border-slate-200 p-2 bg-white"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  className="flex-1 bg-blue-600 text-white font-semibold text-sm px-4 py-2 rounded-lg hover:bg-blue-700 transition"
                >
                  {editingGensetId ? 'Update Generator Site' : 'Add Generator Site'}
                </button>
                {editingGensetId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingGensetId(null);
                      setGSiteName('');
                      setGClientId('');
                      setGCapacity('');
                      setGDieselPerHour('');
                      setGGstType('CGST_SGST');
                      setGCompanyId('');
                      setGBankAccountId('');
                    }}
                    className="border border-slate-200 text-slate-500 px-4 py-2 rounded-lg hover:bg-slate-50 text-sm"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </div>

          {/* Genset List */}
          <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
            <h2 className="text-lg font-bold text-slate-800 border-b border-slate-100 pb-3 mb-4">
              Registered Locations & Generator Sizes ({db.gensets.length})
            </h2>

            {db.gensets.length === 0 ? (
              <p className="text-slate-400 text-sm text-center py-8">No sites configured. Fill out form to begin.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 text-xs font-bold text-slate-400 uppercase tracking-wider bg-slate-50">
                      <th className="py-2.5 px-3">Location / Site Name</th>
                      <th className="py-2.5 px-3">KVA Genset</th>
                      <th className="py-2.5 px-3">Company & Settlement Bank Details</th>
                      <th className="py-2.5 px-3 text-right">Ltrs Ratio / Hr</th>
                      <th className="py-2.5 px-3">Client (Zone)</th>
                      <th className="py-2.5 px-3 text-center">GST</th>
                      <th className="py-2.5 px-3 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {db.gensets.map(g => {
                      const client = db.clients.find(c => c.id === g.clientId);
                      const co = companiesList.find(c => c.id === g.companyId) || companiesList[0];
                      const bk = bankAccountsList.find(b => b.id === g.bankAccountId) || bankAccountsList[0];
                      return (
                        <tr key={g.id} className="hover:bg-slate-55 transition text-slate-700 text-xs">
                          <td className="py-3 px-3 font-semibold text-slate-800">
                            <div>{g.siteName}</div>
                            {g.siteAddress && (
                              <div className="text-[10px] text-slate-400 font-normal italic leading-tight mt-0.5 max-w-[200px] truncate" title={g.siteAddress}>
                                📍 {g.siteAddress}
                              </div>
                            )}
                            <div className="flex flex-wrap gap-1 items-center mt-1">
                              <span className="px-1.5 py-0.5 rounded font-mono font-bold text-[9px] bg-slate-100 text-slate-700">
                                Format: {g.meterFormat || 'HH:MM'}
                              </span>
                              <span className={`px-1.5 py-0.5 rounded font-bold text-[9px] ${g.fuelType === 'without_fuel' ? 'bg-indigo-100 text-indigo-800' : 'bg-amber-50 text-amber-800 border border-amber-200'}`}>
                                {g.fuelType === 'without_fuel' ? '🚫 Without Fuel' : '⛽ With Fuel'}
                              </span>
                              {g.fuelType !== 'without_fuel' && (
                                <span className="px-1.5 py-0.5 rounded font-mono font-bold text-[9px] bg-slate-100 text-slate-650 border border-slate-200">
                                  Main: {g.mainTankCapacity || 500}L{g.hasExternalTank !== false ? ` · Ext: ${g.externalTankCapacity || 200}L` : ' · No Ext'}
                                </span>
                              )}
                              {g.fuelType !== 'without_fuel' && (g.zoneName ? (
                                <span className="px-1.5 py-0.5 rounded font-bold text-[9px] bg-indigo-50 text-indigo-700 border border-indigo-150">
                                  Rate Zone: {g.zoneName}
                                </span>
                              ) : (
                                <span className="px-1.5 py-0.5 rounded font-bold text-[9px] bg-gray-50 text-gray-400 italic" title="Will auto-match based on site/client name">
                                  Auto Rate Match
                                </span>
                              ))}
                            </div>
                          </td>
                          <td className="py-3 px-3 font-medium text-blue-650">{g.capacity}</td>
                          <td className="py-3 px-3">
                            <div className="text-[11px] font-bold text-slate-800 truncate max-w-[180px]">{co?.name || 'Main Company'}</div>
                            <div className="text-[10px] text-emerald-600 truncate max-w-[180px]">{bk?.bankName} (..{bk?.accountNumber.slice(-4)})</div>
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-slate-500">
                            {g.fuelType === 'without_fuel' ? (
                              <span className="text-slate-400 italic text-[11px]">No Fuel (Rent Only)</span>
                            ) : (
                              <strong className="text-emerald-600 font-bold">{g.dieselQuantityPerHour} L</strong>
                            )}
                          </td>
                          <td className="py-3 px-3 text-slate-500 font-medium">
                            {client ? `${client.name} (${client.zone})` : 'Orphan Generator'}
                          </td>
                          <td className="py-3 px-3 text-center">
                            <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${g.gstType === 'IGST' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}`}>
                              {g.gstType}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-center flex justify-center gap-1">
                            <button
                              onClick={() => startEditGenset(g)}
                              className="text-slate-450 hover:text-blue-600 p-1 transition"
                              title="Edit Site parameters"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => handleDeleteGenset(g.id)}
                              className="text-slate-450 hover:text-rose-600 p-1 transition"
                              title="Delete site"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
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

      {activeSubTab === 'fuel-rates' && (
        <div className="space-y-6" id="master-fuel-rates-panel">
          
          {/* Subzone Month selector & Create header */}
          <div className="bg-slate-900 text-white p-5 rounded-2xl border border-slate-800 shadow-md flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <MapPin className="h-5 w-5 text-emerald-400 shrink-0" />
              <div>
                <h3 className="text-sm font-black uppercase tracking-wider">Subzone Pricing Periods</h3>
                <p className="text-[10px] text-slate-400">Configure distinct diesel fuel prices for each region/subzone.</p>
              </div>
            </div>

            <div className="flex items-center gap-2 w-full md:w-auto justify-end">
              <span className="text-xs font-bold text-slate-400 uppercase whitespace-nowrap">Select Period Month:</span>
              <select
                value={selectedSubzoneMonth}
                onChange={(e) => setSelectedSubzoneMonth(e.target.value)}
                className="bg-slate-800 hover:bg-slate-750 text-white font-bold text-xs py-1.5 px-3 rounded-lg border border-slate-700 cursor-pointer focus:ring-1 focus:ring-emerald-500"
              >
                {fuelMonthsOptions.map(m => (
                  <option key={m} value={m}>
                    {new Date(m + '-01').toLocaleDateString('en', { month: 'long', year: 'numeric' })} ({m})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* Left side: Register new subzone */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm h-fit space-y-4">
              <h2 className="text-sm font-bold text-slate-800 flex items-center gap-1.5 border-b border-slate-150 pb-2.5">
                <Plus className="h-4 w-4 text-emerald-600" />
                Add New Pricing Subzone
              </h2>

              <form onSubmit={handleAddSubzoneMaster} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Subzone Area Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Tiruchirappalli Area"
                    value={subzoneNameInput}
                    onChange={(e) => setSubzoneNameInput(e.target.value)}
                    className="w-full text-sm rounded-lg border-slate-200 focus:ring-blue-500 focus:border-blue-500 p-2.5"
                    required
                  />
                  <span className="text-[9.5px] text-slate-400 block leading-tight mt-1">
                    This adds a new subzone template for fuel rate index mapping. Generator sites can link to this to fetch precise rates.
                  </span>
                </div>

                <button
                  type="submit"
                  className="w-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black py-2.5 px-4 rounded-lg cursor-pointer shadow-sm transition"
                >
                  Create Fuel Subzone
                </button>
              </form>
            </div>

            {/* Right side: Subzones pricing list spreadsheet */}
            <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
              <h2 className="text-sm font-bold text-slate-800 border-b border-slate-150 pb-2.5 mb-4">
                Fuel Rates for {new Date(selectedSubzoneMonth + '-01').toLocaleDateString('en', { month: 'long', year: 'numeric' })} ({subzonePricesForMonth.length} Regions)
              </h2>

              {subzonePricesForMonth.length === 0 ? (
                <div className="text-center py-10 space-y-2 border border-dashed border-slate-200 rounded-xl">
                  <p className="text-xs text-slate-400 italic">No subzone prices configured for this month key.</p>
                  <button
                    onClick={() => {
                      // Seed standard zones
                      onUpdateDb(prev => {
                        const standardList = ['Salem Area', 'Namakkal Area', 'Pathanam Area', 'Kottayam Area', 'Idukki Area', 'Alapuzha Area'];
                        const newSeeded = standardList.map((sn, index) => ({
                          id: `zp-${selectedSubzoneMonth}-${index}-${Date.now()}`,
                          zoneName: sn,
                          monthKey: selectedSubzoneMonth,
                          price1st: 0,
                          priceLast: 0,
                          averagePrice: 0
                        }));
                        return {
                          ...prev,
                          zonePrices: [...prev.zonePrices, ...newSeeded]
                        };
                      });
                    }}
                    className="text-[11px] font-bold text-blue-600 hover:underline"
                  >
                    + Auto-Seed Default 6 Regions (₹0.00 rate)
                  </button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border border-slate-150 border-collapse">
                    <thead>
                      <tr className="bg-slate-50 text-slate-500 uppercase font-bold tracking-wider text-[10px] border-b border-slate-150">
                        <th className="p-2.5 border-r border-slate-150">Subzone Name</th>
                        <th className="p-2.5 border-r border-slate-150 w-24 text-right">Price on 1st (₹)</th>
                        <th className="p-2.5 border-r border-slate-150 w-24 text-right">Price on Last (₹)</th>
                        <th className="p-2.5 border-r border-slate-150 w-24 text-right">Average (₹)</th>
                        <th className="p-2.5 text-center w-24">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-150">
                      {subzonePricesForMonth.map(zp => {
                        const isEditing = editingSubzoneId === zp.id;
                        return (
                          <tr key={zp.id} className="hover:bg-slate-50">
                            <td className="p-2.5 border-r border-slate-150 font-bold text-slate-700 uppercase">
                              {zp.zoneName}
                            </td>
                            <td className="p-2.5 border-r border-slate-150 text-right">
                              {isEditing ? (
                                <input
                                  type="number"
                                  step="0.01"
                                  value={szPrice1st}
                                  onChange={(e) => setSzPrice1st(e.target.value)}
                                  className="w-16 text-right p-1 text-xs border rounded focus:ring-1 focus:ring-emerald-500"
                                />
                              ) : (
                                <span className={zp.price1st === 0 ? "text-rose-500 font-bold" : "font-mono font-semibold"}>
                                  ₹{zp.price1st.toFixed(2)}
                                </span>
                              )}
                            </td>
                            <td className="p-2.5 border-r border-slate-150 text-right">
                              {isEditing ? (
                                <input
                                  type="number"
                                  step="0.01"
                                  value={szPriceLast}
                                  onChange={(e) => setSzPriceLast(e.target.value)}
                                  className="w-16 text-right p-1 text-xs border rounded focus:ring-1 focus:ring-emerald-500"
                                />
                              ) : (
                                <span className={zp.priceLast === 0 ? "text-rose-500 font-bold" : "font-mono font-semibold"}>
                                  ₹{zp.priceLast.toFixed(2)}
                                </span>
                              )}
                            </td>
                            <td className="p-2.5 border-r border-slate-150 text-right font-bold text-slate-800">
                              {isEditing ? (
                                <input
                                  type="number"
                                  step="0.01"
                                  value={szPriceAvg}
                                  onChange={(e) => setSzPriceAvg(e.target.value)}
                                  placeholder="Auto"
                                  className="w-16 text-right p-1 text-xs border rounded focus:ring-1 focus:ring-emerald-500"
                                />
                              ) : (
                                <span className={zp.averagePrice === 0 ? "text-rose-500" : "font-mono"}>
                                  ₹{zp.averagePrice.toFixed(2)}
                                </span>
                              )}
                            </td>
                            <td className="p-2.5 text-center">
                              {isEditing ? (
                                <div className="flex gap-1 justify-center">
                                  <button
                                    onClick={() => handleSaveSubzonePricing(zp.id)}
                                    className="p-1 text-emerald-600 hover:bg-emerald-50 rounded"
                                    title="Save rates"
                                  >
                                    <Check className="h-4 w-4" />
                                  </button>
                                  <button
                                    onClick={() => setEditingSubzoneId(null)}
                                    className="p-1 text-slate-400 hover:bg-slate-50 rounded"
                                    title="Cancel"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                </div>
                              ) : (
                                <div className="flex gap-1 justify-center">
                                  <button
                                    onClick={() => startEditSubzonePricing(zp)}
                                    className="p-1 text-blue-600 hover:bg-blue-50 rounded"
                                    title="Edit rate"
                                  >
                                    <Edit3 className="h-4 w-4" />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteSubzone(zp.zoneName)}
                                    className="p-1 text-red-500 hover:bg-red-50 rounded"
                                    title="Delete subzone pricing"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                </div>
                              )}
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
        </div>
      )}

      {activeSubTab === 'groups' && (
        <div className="space-y-6" id="master-groups-panel">
          
          {/* Header */}
          <div className="bg-slate-900 text-white p-5 rounded-2xl border border-slate-800 shadow-md flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Users className="h-5 w-5 text-indigo-400 shrink-0" />
              <div>
                <h3 className="text-sm font-black uppercase tracking-wider">Internal Groups Management</h3>
                <p className="text-[10px] text-slate-400">Define lightweight groups to split and filter reports (e.g., our DGs vs partner DGs).</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* Left side: Create/Edit Group */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm h-fit space-y-4">
              <h2 className="text-sm font-bold text-slate-800 flex items-center gap-1.5 border-b border-slate-150 pb-2.5">
                {editingGroupId ? <Edit3 className="h-4 w-4 text-indigo-600" /> : <Plus className="h-4 w-4 text-indigo-600" />}
                {editingGroupId ? 'Edit Internal Group' : 'Add New Internal Group'}
              </h2>

              <form onSubmit={editingGroupId ? handleSaveGroupEdit : handleAddGroup} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Group Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Partner Fleet, Our Fleet"
                    value={groupNameInput}
                    onChange={(e) => setGroupNameInput(e.target.value)}
                    className="w-full text-sm rounded-lg border-slate-200 focus:ring-blue-500 focus:border-blue-500 p-2.5"
                    required
                  />
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="submit"
                    className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs py-2.5 px-4 rounded-lg cursor-pointer transition-colors text-center"
                  >
                    {editingGroupId ? 'Save Changes' : 'Add Group'}
                  </button>
                  {editingGroupId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingGroupId(null);
                        setGroupNameInput('');
                      }}
                      className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs py-2.5 px-4 rounded-lg cursor-pointer transition-colors text-center"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </form>
            </div>

            {/* Right side: List of Groups */}
            <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
              <h2 className="text-sm font-bold text-slate-800 border-b border-slate-150 pb-2.5">
                Existing Groups ({db.groups?.length || 0})
              </h2>

              {(!db.groups || db.groups.length === 0) ? (
                <div className="text-center py-12 text-slate-400 text-sm">
                  No internal groups defined yet. Define some to split reports.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-slate-600">
                    <thead className="text-[10px] uppercase font-black tracking-wider text-slate-400 bg-slate-50 border-b border-slate-150">
                      <tr>
                        <th className="py-2.5 px-3">Group Name</th>
                        <th className="py-2.5 px-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {db.groups.map((g) => (
                        <tr key={g.id} className="hover:bg-slate-50/50 transition-colors">
                          <td className="py-3 px-3 font-semibold text-slate-800">{g.name}</td>
                          <td className="py-3 px-3 text-right">
                            <div className="flex justify-end gap-1.5">
                              <button
                                onClick={() => {
                                  setEditingGroupId(g.id);
                                  setGroupNameInput(g.name);
                                }}
                                className="p-1 text-slate-500 hover:bg-slate-100 rounded"
                                title="Edit Group"
                              >
                                <Edit3 className="h-4 w-4" />
                              </button>
                              <button
                                onClick={() => handleDeleteGroup(g.id)}
                                className="p-1 text-red-500 hover:bg-red-50 rounded"
                                title="Delete Group"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

          </div>
        </div>
      )}

      {/* Division Modal */}
      {showDivisionModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 animate-fadeIn">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-slate-900 text-base">
                {editingDivisionId ? 'Edit Division' : 'Add New Division'}
              </h3>
              <button onClick={() => setShowDivisionModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveDivision} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Division Name *</label>
                <input
                  type="text"
                  placeholder="e.g. Salem Division Office"
                  value={divName}
                  onChange={(e) => setDivName(e.target.value)}
                  className="w-full text-sm rounded-lg border border-slate-200 p-2.5"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Division Office Address</label>
                <textarea
                  placeholder="Address details..."
                  value={divAddress}
                  onChange={(e) => setDivAddress(e.target.value)}
                  className="w-full text-sm rounded-lg border border-slate-200 p-2.5"
                  rows={2}
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Division Default Bank Override</label>
                <select
                  value={divDefaultBankAccountId}
                  onChange={(e) => setDivDefaultBankAccountId(e.target.value)}
                  className="w-full text-sm rounded-lg border border-slate-200 p-2.5 bg-white"
                >
                  <option value="">-- Inherit Client / Company Bank --</option>
                  {bankAccountsList.map(b => (
                    <option key={b.id} value={b.id}>{b.bankName} - A/c {b.accountNumber.slice(-4)}</option>
                  ))}
                </select>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowDivisionModal(false)}
                  className="flex-1 border border-slate-200 text-slate-600 font-semibold text-sm py-2.5 rounded-lg hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 bg-indigo-600 text-white font-semibold text-sm py-2.5 rounded-lg hover:bg-indigo-700"
                >
                  Save Division
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Site Modal */}
      {showSiteModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto animate-fadeIn">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-slate-900 text-base">
                {editingSiteId ? 'Edit Site Location' : 'Add New Site Location'}
              </h3>
              <button onClick={() => setShowSiteModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSite} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Site Name *</label>
                <input
                  type="text"
                  placeholder="e.g. Namakkal Branch Office"
                  value={siteName}
                  onChange={(e) => setSiteName(e.target.value)}
                  className="w-full text-sm rounded-lg border border-slate-200 p-2.5"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Zone *</label>
                  <select
                    value={siteZoneId}
                    onChange={(e) => setSiteZoneId(e.target.value)}
                    className="w-full text-sm rounded-lg border border-slate-200 p-2.5 bg-white"
                    required
                  >
                    <option value="">Select Zone</option>
                    {(db.zones || []).map(z => (
                      <option key={z.id} value={z.id}>{z.name}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Internal Group</label>
                  <select
                    value={siteGroupId}
                    onChange={(e) => setSiteGroupId(e.target.value)}
                    className="w-full text-sm rounded-lg border border-slate-200 p-2.5 bg-white"
                  >
                    <option value="">None (Default)</option>
                    {(db.groups || []).map(g => (
                      <option key={g.id} value={g.id}>{g.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Contact Person</label>
                  <input
                    type="text"
                    placeholder="e.g. Mr. S. Kumar"
                    value={siteContactPerson}
                    onChange={(e) => setSiteContactPerson(e.target.value)}
                    className="w-full text-sm rounded-lg border border-slate-200 p-2.5"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Contact Phone</label>
                  <input
                    type="text"
                    placeholder="e.g. 98420 12345"
                    value={siteContactNumber}
                    onChange={(e) => setSiteContactNumber(e.target.value)}
                    className="w-full text-sm rounded-lg border border-slate-200 p-2.5"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Site / Billing Address</label>
                <textarea
                  placeholder="Full site premises address..."
                  value={siteBillingAddress}
                  onChange={(e) => setSiteBillingAddress(e.target.value)}
                  className="w-full text-sm rounded-lg border border-slate-200 p-2.5"
                  rows={2}
                />
              </div>

              {/* GST / PAN Settings */}
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-3">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={siteUseClientGstPan}
                    onChange={(e) => setSiteUseClientGstPan(e.target.checked)}
                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 h-4 w-4"
                  />
                  <span className="text-xs font-bold text-slate-800">Use Parent Client GSTIN and PAN</span>
                </label>

                {!siteUseClientGstPan && (
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-500 uppercase">Site GSTIN</label>
                      <input
                        type="text"
                        value={siteGstin}
                        onChange={(e) => setSiteGstin(e.target.value)}
                        className="w-full text-xs rounded border border-slate-200 p-2 font-mono bg-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-500 uppercase">Site PAN</label>
                      <input
                        type="text"
                        value={sitePan}
                        onChange={(e) => setSitePan(e.target.value)}
                        className="w-full text-xs rounded border border-slate-200 p-2 font-mono bg-white"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Settlement Bank Override */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Settlement Bank Account Override</label>
                <select
                  value={siteBankAccountId}
                  onChange={(e) => setSiteBankAccountId(e.target.value)}
                  className="w-full text-sm rounded-lg border border-slate-200 p-2.5 bg-white"
                >
                  <option value="">-- Inherit Division / Client / Company Bank --</option>
                  {bankAccountsList.map(b => (
                    <option key={b.id} value={b.id}>{b.bankName} - A/c {b.accountNumber.slice(-4)}</option>
                  ))}
                </select>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowSiteModal(false)}
                  className="flex-1 border border-slate-200 text-slate-600 font-semibold text-sm py-2.5 rounded-lg hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 bg-emerald-600 text-white font-semibold text-sm py-2.5 rounded-lg hover:bg-emerald-700"
                >
                  Save Site
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}

function SiteCard({ site, db, bankAccountsList, onEdit, onDelete }: {
  key?: string;
  site: Site;
  db: AppDatabase;
  bankAccountsList: BankDetails[];
  onEdit: () => void;
  onDelete: () => void;
}) {
  const zone = db.zones?.find(z => z.id === site.zoneId);
  const group = db.groups?.find(g => g.id === site.groupId);
  const siteBank = bankAccountsList.find(b => b.id === site.bankAccountId);
  const gensetCount = db.gensets.filter(g => g.siteId === site.id).length;

  return (
    <div className="border border-slate-200 rounded-lg p-2.5 bg-slate-50 hover:bg-white transition space-y-1.5 shadow-2xs">
      <div className="flex items-center justify-between gap-1">
        <div className="flex items-center gap-1.5 truncate">
          <MapPin className="h-3.5 w-3.5 text-rose-500 shrink-0" />
          <span className="font-bold text-slate-800 text-xs truncate">{site.name}</span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button onClick={onEdit} className="p-1 text-slate-400 hover:text-blue-600"><Edit3 className="h-3 w-3" /></button>
          <button onClick={onDelete} className="p-1 text-slate-400 hover:text-rose-600"><Trash2 className="h-3 w-3" /></button>
        </div>
      </div>

      <div className="flex items-center gap-1.5 flex-wrap text-[10px]">
        {zone && <span className="bg-blue-100 text-blue-800 font-bold px-1.5 py-0.2 rounded">{zone.name}</span>}
        {group && <span className="bg-indigo-100 text-indigo-800 font-bold px-1.5 py-0.2 rounded">{group.name}</span>}
        <span className="bg-emerald-100 text-emerald-800 font-bold px-1.5 py-0.2 rounded">{gensetCount} Genset(s)</span>
      </div>

      {siteBank && (
        <div className="text-[10px] text-emerald-700 font-medium flex items-center gap-1">
          <Landmark className="h-3 w-3" /> Bank: {siteBank.bankName} (..{siteBank.accountNumber.slice(-4)})
        </div>
      )}

      {site.contactPerson && (
        <div className="text-[10px] text-slate-500 truncate">
          Contact: {site.contactPerson} {site.contactNumber ? `(${site.contactNumber})` : ''}
        </div>
      )}
    </div>
  );
}
