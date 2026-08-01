import React, { useState, useRef } from 'react';
import { AppDatabase, Employee, Department, Designation } from '../types';
import { hashPassword } from '../utils/crypto';
import { 
  Users, 
  UserPlus, 
  Mail, 
  Phone, 
  MapPin, 
  CreditCard, 
  UploadCloud, 
  Eye, 
  Search, 
  Filter, 
  Trash2, 
  Edit2, 
  Briefcase, 
  Plus, 
  Check, 
  X, 
  FileText, 
  Building, 
  AlertCircle, 
  Calendar,
  Layers,
  ArrowLeft,
  ChevronRight,
  Download,
  Lock
} from 'lucide-react';

interface EmployeeManagerProps {
  db: AppDatabase;
  onUpdateDb: (updater: (prev: AppDatabase) => AppDatabase) => void;
}

export default function EmployeeManager({ db, onUpdateDb }: EmployeeManagerProps) {
  // Graceful fallback for older localStorage structure
  const departments: Department[] = db.departments || [
    { id: 'dept-eng', name: 'Engineering', description: 'Core engineers for site setup and inspections' },
    { id: 'dept-serv', name: 'Maintenance & Service', description: 'Genset servicing, running operations, and refuelling' },
    { id: 'dept-hr', name: 'Human Resources', description: 'Staffing, recruiting, and office environment' },
    { id: 'dept-admin', name: 'Administration', description: 'Office admin and operations' },
    { id: 'dept-fin', name: 'Finance & Billing', description: 'Client billing, invoices, payments, and bookkeeping' }
  ];

  const designations: Designation[] = db.designations || [
    { id: 'desg-mgr', name: 'Manager', description: 'Overall operations manager' },
    { id: 'desg-eng', name: 'Site Engineer', description: 'Designated Field Engineer' },
    { id: 'desg-tech-sr', name: 'Senior Technician', description: 'Lead generator electrician and mechanic' },
    { id: 'desg-tech', name: 'Technician', description: 'Field generator operator' },
    { id: 'desg-staff', name: 'Office Staff', description: 'Administrative or log clerical duties' }
  ];

  const employees: Employee[] = db.employees || [
    {
      id: 'emp-1',
      firstName: 'Karthik',
      lastName: 'Ramanathan',
      contactNumber: '9448822331',
      email: 'karthik.r@engineers.com',
      permanentAddress: '12B, South Car Street, Madurai - 625001',
      communicationAddress: '12B, South Car Street, Madurai - 625001',
      aadharNumber: '543210987654',
      panNumber: 'ABCDE1234F',
      emergencyContactNumber: '9448822332',
      designationId: 'desg-eng',
      departmentId: 'dept-eng',
      joiningDate: '2025-05-15',
      status: 'active'
    },
    {
      id: 'emp-2',
      firstName: 'Meenakshi',
      lastName: 'Sundaram',
      contactNumber: '9843322110',
      email: 'meenakshi.s@engineers.com',
      permanentAddress: 'No.45, West Street, Gomathipuram, Madurai - 625020',
      communicationAddress: 'No.45, West Street, Gomathipuram, Madurai - 625020',
      aadharNumber: '987654321098',
      panNumber: 'XYZWV5678G',
      emergencyContactNumber: '9843322111',
      designationId: 'desg-mgr',
      departmentId: 'dept-admin',
      joiningDate: '2024-04-01',
      status: 'active'
    }
  ];

  // Component state navigation: 'list' | 'create-edit' | 'dept-desg' | 'role-assignment'
  const [subView, setSubView] = useState<'list' | 'create-edit' | 'dept-desg' | 'role-assignment'>('list');

  // Specific separated Role & Web Access Assignment Form states
  const [assignEmpId, setAssignEmpId] = useState<string>('');
  const [assignDeptId, setAssignDeptId] = useState<string>('');
  const [assignDesgId, setAssignDesgId] = useState<string>('');
  const [assignJoiningDate, setAssignJoiningDate] = useState<string>('');
  const [assignSiteId, setAssignSiteId] = useState<string>('');
  const [assignPortalAccess, setAssignPortalAccess] = useState<boolean>(false);
  const [assignUsername, setAssignUsername] = useState<string>('');
  const [assignPassword, setAssignPassword] = useState<string>('');
  const [assignRole, setAssignRole] = useState<'admin' | 'operator'>('operator');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterDept, setFilterDept] = useState('all');
  const [filterDesg, setFilterDesg] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');

  // Employee Form State
  const [editingEmployeeId, setEditingEmployeeId] = useState<string | null>(null);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [contactNumber, setContactNumber] = useState('');
  const [email, setEmail] = useState('');
  const [permanentAddress, setPermanentAddress] = useState('');
  const [communicationAddress, setCommunicationAddress] = useState('');
  const [sameAsPermanent, setSameAsPermanent] = useState(false);
  const [aadharNumber, setAadharNumber] = useState('');
  const [panNumber, setPanNumber] = useState('');
  const [emergencyContactNumber, setEmergencyContactNumber] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [designationId, setDesignationId] = useState('');
  const [joiningDate, setJoiningDate] = useState('');
  const [status, setStatus] = useState<'active' | 'inactive'>('active');
  const [employeeRole, setEmployeeRole] = useState<'admin' | 'operator'>('operator');
  const [assignedSiteId, setAssignedSiteId] = useState<string>('');
  const [portalAccess, setPortalAccess] = useState<boolean>(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  // Bank Account details
  const [bankName, setBankName] = useState('');
  const [bankAccountNumber, setBankAccountNumber] = useState('');
  const [bankIfscCode, setBankIfscCode] = useState('');
  const [bankBranch, setBankBranch] = useState('');

  // Attachment states
  const [aadharAttachment, setAadharAttachment] = useState<string | undefined>(undefined);
  const [aadharFileName, setAadharFileName] = useState<string | undefined>(undefined);
  const [panAttachment, setPanAttachment] = useState<string | undefined>(undefined);
  const [panFileName, setPanFileName] = useState<string | undefined>(undefined);

  // Department & Designation Configuration Form States
  const [deptFormName, setDeptFormName] = useState('');
  const [deptFormDesc, setDeptFormDesc] = useState('');
  const [editingDeptId, setEditingDeptId] = useState<string | null>(null);

  const [desgFormName, setDesgFormName] = useState('');
  const [desgFormDesc, setDesgFormDesc] = useState('');
  const [editingDesgId, setEditingDesgId] = useState<string | null>(null);

  // Modal / Preview triggers
  const [previewModalFile, setPreviewModalFile] = useState<{ name: string; url: string } | null>(null);

  const fileInputAadharRef = useRef<HTMLInputElement>(null);
  const fileInputPanRef = useRef<HTMLInputElement>(null);

  // Copy addresses
  const handleToggleSameAddress = (checked: boolean) => {
    setSameAsPermanent(checked);
    if (checked) {
      setCommunicationAddress(permanentAddress);
    }
  };

  const handlePermanentAddressChange = (val: string) => {
    setPermanentAddress(val);
    if (sameAsPermanent) {
      setCommunicationAddress(val);
    }
  };

  // Convert files to base64
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>, type: 'aadhar' | 'pan') => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      if (type === 'aadhar') {
        setAadharAttachment(dataUrl);
        setAadharFileName(file.name);
      } else {
        setPanAttachment(dataUrl);
        setPanFileName(file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  // Open Form for Adding
  const handleOpenAdd = () => {
    setEditingEmployeeId(null);
    setFirstName('');
    setLastName('');
    setContactNumber('');
    setEmail('');
    setPermanentAddress('');
    setCommunicationAddress('');
    setSameAsPermanent(false);
    setAadharNumber('');
    setPanNumber('');
    setAadharAttachment(undefined);
    setAadharFileName(undefined);
    setPanAttachment(undefined);
    setPanFileName(undefined);
    setEmergencyContactNumber('');
    setDepartmentId('');
    setDesignationId('');
    setJoiningDate('');
    setStatus('active');
    setEmployeeRole('operator');
    setAssignedSiteId('');
    setPortalAccess(false);
    setUsername('');
    setPassword('');
    setBankName('');
    setBankAccountNumber('');
    setBankIfscCode('');
    setBankBranch('');
    setSubView('create-edit');
  };

  // Open Form for Editing
  const handleOpenEdit = (emp: Employee) => {
    setEditingEmployeeId(emp.id);
    setFirstName(emp.firstName || '');
    setLastName(emp.lastName || '');
    setContactNumber(emp.contactNumber || '');
    setEmail(emp.email || '');
    setPermanentAddress(emp.permanentAddress || '');
    setCommunicationAddress(emp.communicationAddress || '');
    setSameAsPermanent(emp.permanentAddress === emp.communicationAddress && !!emp.permanentAddress);
    setAadharNumber(emp.aadharNumber || '');
    setPanNumber(emp.panNumber || '');
    setAadharAttachment(emp.aadharAttachment);
    setAadharFileName(emp.aadharFileName);
    setPanAttachment(emp.panAttachment);
    setPanFileName(emp.panFileName);
    setEmergencyContactNumber(emp.emergencyContactNumber || '');
    setDepartmentId(emp.departmentId || (departments[0]?.id || ''));
    setDesignationId(emp.designationId || (designations[0]?.id || ''));
    setJoiningDate(emp.joiningDate || new Date().toISOString().split('T')[0]);
    setStatus(emp.status || 'active');
    setEmployeeRole(emp.role || 'operator');
    setAssignedSiteId(emp.assignedSiteId || '');
    setPortalAccess(emp.portalAccess !== undefined ? emp.portalAccess : !!(emp.username || emp.password));
    setUsername(emp.username || '');
    setPassword(emp.password || '');
    setBankName(emp.bankName || '');
    setBankAccountNumber(emp.bankAccountNumber || '');
    setBankIfscCode(emp.bankIfscCode || '');
    setBankBranch(emp.bankBranch || '');
    setSubView('create-edit');
  };

  const handleLoadEmployeeForAssignment = (empId: string) => {
    setAssignEmpId(empId);
    const emp = (db.employees || employees).find(e => e.id === empId);
    if (emp) {
      setAssignDeptId(emp.departmentId || '');
      setAssignDesgId(emp.designationId || '');
      setAssignJoiningDate(emp.joiningDate || new Date().toISOString().split('T')[0]);
      setAssignSiteId(emp.assignedSiteId || '');
      setAssignPortalAccess(emp.portalAccess !== undefined ? emp.portalAccess : !!(emp.username || emp.password));
      setAssignUsername(emp.username || '');
      setAssignPassword(emp.password || '');
      setAssignRole(emp.role || 'operator');
    } else {
      setAssignDeptId('');
      setAssignDesgId('');
      setAssignJoiningDate(new Date().toISOString().split('T')[0]);
      setAssignSiteId('');
      setAssignPortalAccess(false);
      setAssignUsername('');
      setAssignPassword('');
      setAssignRole('operator');
    }
  };

  const handleSaveRoleAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignEmpId) {
      alert('Please select an employee first.');
      return;
    }

    const currentDesgObj = designations.find(d => d.id === assignDesgId);
    const isOperator = currentDesgObj 
      ? currentDesgObj.name.toLowerCase().includes('operator') || currentDesgObj.name.toLowerCase().includes('technician')
      : false;

    const finalPassword = assignPortalAccess && assignPassword
      ? (/^[a-f0-9]{64}$/i.test(assignPassword) ? assignPassword : await hashPassword(assignPassword))
      : '';

    onUpdateDb(prev => {
      const currentEmployees = prev.employees || employees;
      const nextEmployees = currentEmployees.map(emp => {
        if (emp.id === assignEmpId) {
          const targetSite = isOperator ? assignSiteId : '';
          return {
            ...emp,
            departmentId: assignDeptId,
            designationId: assignDesgId,
            joiningDate: assignJoiningDate,
            assignedSiteId: targetSite,
            portalAccess: assignPortalAccess,
            username: assignPortalAccess ? assignUsername.trim() : '',
            password: finalPassword,
            role: assignPortalAccess ? assignRole : (emp.role || 'operator')
          };
        }
        return emp;
      });

      return {
        ...prev,
        employees: nextEmployees
      };
    });

    setSubView('list');
    setAssignEmpId('');
  };

  // Save Employee record (includes fallback for db persistence sync trigger)
  const handleSaveEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName || !lastName || !contactNumber) {
      alert('First name, Last Name, and Contact number are required.');
      return;
    }

    const finalPassword = portalAccess && password
      ? (/^[a-f0-9]{64}$/i.test(password) ? password : await hashPassword(password))
      : '';

    const effSiteId = (employeeRole === 'operator' || designations.find(d => d.id === designationId)?.name.toLowerCase().includes('operator') || designations.find(d => d.id === designationId)?.name.toLowerCase().includes('technician')) ? assignedSiteId : '';

    const employeePayload: Employee = {
      id: editingEmployeeId || `emp-${Date.now()}`,
      firstName,
      lastName,
      contactNumber,
      email,
      permanentAddress,
      communicationAddress,
      aadharNumber,
      panNumber,
      aadharAttachment,
      aadharFileName,
      panAttachment,
      panFileName,
      emergencyContactNumber,
      designationId,
      departmentId,
      joiningDate,
      status,
      role: employeeRole,
      assignedSiteId: effSiteId,
      portalAccess: portalAccess,
      username: portalAccess ? username.trim() : '',
      password: finalPassword,
      bankName: bankName.trim(),
      bankAccountNumber: bankAccountNumber.trim(),
      bankIfscCode: bankIfscCode.trim(),
      bankBranch: bankBranch.trim()
    };

    onUpdateDb(prev => {
      const currentEmployees = prev.employees || employees;
      let nextEmployees: Employee[];
      if (editingEmployeeId) {
        nextEmployees = currentEmployees.map(emp => emp.id === editingEmployeeId ? employeePayload : emp);
      } else {
        nextEmployees = [...currentEmployees, employeePayload];
      }

      return {
        ...prev,
        employees: nextEmployees,
        // Guarantee these configurations reside safely inside state
        departments: prev.departments || departments,
        designations: prev.designations || designations
      };
    });

    setSubView('list');
  };

  // Toggle active status
  const handleToggleStatus = (empId: string) => {
    onUpdateDb(prev => {
      const curList = prev.employees || employees;
      return {
        ...prev,
        employees: curList.map(emp => emp.id === empId ? { ...emp, status: emp.status === 'active' ? 'inactive' : 'active' } : emp)
      };
    });
  };

  // Deleted Employee
  const handleDeleteEmployee = (id: string) => {
    if (!confirm('Are you sure you want to delete this employee record?')) return;
    onUpdateDb(prev => ({
      ...prev,
      employees: (prev.employees || employees).filter(emp => emp.id !== id)
    }));
  };

  // --- Departments Operations ---
  const handleSaveDept = (e: React.FormEvent) => {
    e.preventDefault();
    if (!deptFormName.trim()) return;

    onUpdateDb(prev => {
      const activeDepts = prev.departments || departments;
      let nextDepts: Department[];

      if (editingDeptId) {
        nextDepts = activeDepts.map(d => d.id === editingDeptId ? { ...d, name: deptFormName, description: deptFormDesc } : d);
      } else {
        nextDepts = [...activeDepts, { id: `dept-${Date.now()}`, name: deptFormName, description: deptFormDesc }];
      }

      return { ...prev, departments: nextDepts };
    });

    setDeptFormName('');
    setDeptFormDesc('');
    setEditingDeptId(null);
  };

  const handleEditDept = (dept: Department) => {
    setEditingDeptId(dept.id);
    setDeptFormName(dept.name);
    setDeptFormDesc(dept.description || '');
  };

  const handleDeleteDept = (id: string) => {
    // Check if any employee is currently assigned to this department
    const activeEmps = db.employees || employees;
    const isAssigned = activeEmps.some(e => e.departmentId === id);
    if (isAssigned) {
      alert('Cannot delete this department because employees are currently assigned to it. Please reassign them first.');
      return;
    }

    if (!confirm('Are you sure you want to delete this department?')) return;
    onUpdateDb(prev => ({
      ...prev,
      departments: (prev.departments || departments).filter(d => d.id !== id)
    }));
  };

  // --- Designations Operations ---
  const handleSaveDesg = (e: React.FormEvent) => {
    e.preventDefault();
    if (!desgFormName.trim()) return;

    onUpdateDb(prev => {
      const activeDesgs = prev.designations || designations;
      let nextDesgs: Designation[];

      if (editingDesgId) {
        nextDesgs = activeDesgs.map(d => d.id === editingDesgId ? { ...d, name: desgFormName, description: desgFormDesc } : d);
      } else {
        nextDesgs = [...activeDesgs, { id: `desg-${Date.now()}`, name: desgFormName, description: desgFormDesc }];
      }

      return { ...prev, designations: nextDesgs };
    });

    setDesgFormName('');
    setDesgFormDesc('');
    setEditingDesgId(null);
  };

  const handleEditDesg = (desg: Designation) => {
    setEditingDesgId(desg.id);
    setDesgFormName(desg.name);
    setDesgFormDesc(desg.description || '');
  };

  const handleDeleteDesg = (id: string) => {
    // Check if any employee is currently assigned
    const activeEmps = db.employees || employees;
    const isAssigned = activeEmps.some(e => e.designationId === id);
    if (isAssigned) {
      alert('Cannot delete this designation because employees are currently assigned to it. Please reassign them first.');
      return;
    }

    if (!confirm('Are you sure you want to delete this designation?')) return;
    onUpdateDb(prev => ({
      ...prev,
      designations: (prev.designations || designations).filter(d => d.id !== id)
    }));
  };

  // Grid / Table render queries
  const processedEmployees = (db.employees || employees).filter(emp => {
    const matchesSearch = `${emp.firstName} ${emp.lastName}`.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          emp.contactNumber.includes(searchQuery) ||
                          emp.aadharNumber.includes(searchQuery) ||
                          emp.panNumber.includes(searchQuery) ||
                          emp.email.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesDept = filterDept === 'all' ? true : emp.departmentId === filterDept;
    const matchesDesg = filterDesg === 'all' ? true : emp.designationId === filterDesg;
    const matchesStatus = filterStatus === 'all' ? true : emp.status === filterStatus;

    return matchesSearch && matchesDept && matchesDesg && matchesStatus;
  });

  return (
    <div className="space-y-6">
      
      {/* Header Widget */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-blue-500/10 rounded-xl text-blue-600">
            <Users className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">Staff & Engineers Hub</h1>
            <p className="text-xs text-slate-500 font-medium">
              Manage office personnel, engineers, service teams, departments, and custom credential files.
            </p>
          </div>
        </div>

      </div>

      {/* Subviews Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 pb-3">
        <button
          onClick={() => setSubView('list')}
          className={`px-4 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer flex items-center gap-2 ${
            subView === 'list'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'bg-white text-slate-650 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Users className="h-3.5 w-3.5" />
          Employee Directory
        </button>
        <button
          onClick={() => {
            handleOpenAdd();
            setSubView('create-edit');
          }}
          className={`px-4 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer flex items-center gap-2 ${
            subView === 'create-edit'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'bg-white text-slate-650 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <UserPlus className="h-3.5 w-3.5" />
          Register New Employee
        </button>
        <button
          onClick={() => {
            setSubView('role-assignment');
            const firstEmpId = assignEmpId || (db.employees || employees)[0]?.id || '';
            handleLoadEmployeeForAssignment(firstEmpId);
          }}
          className={`px-4 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer flex items-center gap-2 ${
            subView === 'role-assignment'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'bg-white text-slate-650 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Briefcase className="h-3.5 w-3.5" />
          Role Assignment & Web Access
        </button>
        <button
          onClick={() => setSubView('dept-desg')}
          className={`px-4 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer flex items-center gap-2 ${
            subView === 'dept-desg'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'bg-white text-slate-650 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Layers className="h-3.5 w-3.5" />
          Config Departments & Designations
        </button>
      </div>

      {/* Main rendering context */}
      {subView === 'list' && (
        <div className="space-y-4">
          
          {/* Filtering Bars */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-wrap md:flex-nowrap items-center gap-3 shadow-xs">
            
            {/* Search Input */}
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by name, phone, aadhar, PAN, or email..."
                className="w-full pl-9 pr-4 py-1.5 bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white rounded-lg text-xs font-medium text-slate-800 outline-none transition"
              />
            </div>

            {/* Department Filter */}
            <div className="flex items-center gap-1.5 min-w-[140px]">
              <Filter className="h-3 w-3 text-slate-400" />
              <select
                value={filterDept}
                onChange={(e) => setFilterDept(e.target.value)}
                className="w-full p-1.5 bg-slate-50 border border-slate-200 hover:border-slate-300 rounded-lg text-xs font-medium text-slate-800 outline-none cursor-pointer"
              >
                <option value="all">All Departments</option>
                {departments.map(dept => (
                  <option key={dept.id} value={dept.id}>{dept.name}</option>
                ))}
              </select>
            </div>

            {/* Designation Filter */}
            <div className="flex items-center gap-1.5 min-w-[140px]">
              <Briefcase className="h-3 w-3 text-slate-400" />
              <select
                value={filterDesg}
                onChange={(e) => setFilterDesg(e.target.value)}
                className="w-full p-1.5 bg-slate-50 border border-slate-200 hover:border-slate-300 rounded-lg text-xs font-medium text-slate-800 outline-none cursor-pointer"
              >
                <option value="all">All Designations</option>
                {designations.map(desg => (
                  <option key={desg.id} value={desg.id}>{desg.name}</option>
                ))}
              </select>
            </div>

            {/* Status Filter */}
            <div className="flex items-center gap-1.5 min-w-[120px]">
              <Building className="h-3 w-3 text-slate-400" />
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="w-full p-1.5 bg-slate-50 border border-slate-200 hover:border-slate-300 rounded-lg text-xs font-medium text-slate-800 outline-none cursor-pointer"
              >
                <option value="all">All Status</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>

            {/* Reset Filter Button */}
            {(searchQuery || filterDept !== 'all' || filterDesg !== 'all' || filterStatus !== 'all') && (
              <button
                onClick={() => {
                  setSearchQuery('');
                  setFilterDept('all');
                  setFilterDesg('all');
                  setFilterStatus('all');
                }}
                className="px-3 py-1.5 hover:bg-slate-100 rounded-lg text-xs text-blue-600 font-bold max-sm:w-full transition cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>

          {/* Directory Listings */}
          {processedEmployees.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-slate-500">
              <Users className="h-10 w-10 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-bold text-slate-700">No employees found matching the filters</p>
              <p className="text-xs text-slate-400 mt-1">Try resetting the search filters or add a new employee profile.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {processedEmployees.map(emp => {
                const dept = departments.find(d => d.id === emp.departmentId);
                const desg = designations.find(dg => dg.id === emp.designationId);

                return (
                  <div key={emp.id} className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between hover:shadow-md transition duration-200 group relative">
                    
                    {/* Status badge */}
                    <div className="absolute top-4 right-4 flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider ${
                        emp.status === 'active' 
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' 
                          : 'bg-slate-100 text-slate-500 border border-slate-200'
                      }`}>
                        {emp.status}
                      </span>
                    </div>

                    <div className="space-y-4">
                      {/* Name/Roles */}
                      <div className="flex items-start gap-3">
                        <div className="h-10 w-10 bg-blue-100 text-blue-700 font-bold shrink-0 rounded-full flex items-center justify-center font-sans tracking-wide text-sm">
                          {emp.firstName?.[0]?.toUpperCase()}{emp.lastName?.[0]?.toUpperCase()}
                        </div>
                        <div className="min-w-0 pr-16">
                          <h4 className="text-sm font-extrabold text-slate-900 group-hover:text-blue-600 transition truncate leading-snug">
                            {emp.firstName} {emp.lastName}
                          </h4>
                          <p className="text-[11px] text-slate-500 font-medium flex items-center flex-wrap gap-1.5 mt-0.5">
                            {desg?.name ? (
                              <span className="font-bold text-slate-700">{desg.name}</span>
                            ) : (
                              <span className="bg-amber-50 text-amber-805 border border-amber-250 px-1.5 py-0.5 rounded text-[10px] font-black animate-pulse">
                                ⚠️ Needs Role Assignment
                              </span>
                            )}
                            <span className="text-slate-300">•</span>
                            <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                              dept?.name 
                                ? 'bg-slate-100 text-slate-650' 
                                : 'bg-red-50 text-rose-700 border border-slate-200'
                            }`}>
                              {dept?.name || 'Unassigned Dept'}
                            </span>
                          </p>
                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                            {emp.role === 'admin' ? (
                              <span className="bg-blue-50 text-blue-700 border border-blue-200 px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase tracking-wider">
                                System Role: Admin
                              </span>
                            ) : (
                              <span className="bg-sky-50 text-sky-800 border border-sky-200 px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase tracking-wider">
                                Role: Operator 👤
                              </span>
                            )}
                            {emp.role === 'operator' && (emp.assignedSiteId || (emp as any).assignedGensetId) && (
                              (() => {
                                const site = (db.sites || []).find(s => s.id === (emp.assignedSiteId || (emp as any).assignedGensetId));
                                const g = !site ? db.gensets.find(item => item.id === (emp.assignedSiteId || (emp as any).assignedGensetId)) : null;
                                const siteName = site ? site.name : (g ? (g as any).siteName : 'Unknown Site');
                                return (
                                  <span className="bg-amber-50 text-amber-800 border border-amber-200 px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase tracking-widest max-w-[150px] truncate">
                                    📍 Site: {siteName}
                                  </span>
                                );
                              })()
                            )}
                            {emp.username && (
                              <span className="bg-slate-100 text-slate-800 border border-slate-200 px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider flex items-center gap-1">
                                <Lock className="h-2.5 w-2.5 text-blue-600 shrink-0" />
                                Portal Check: <span className="font-mono text-blue-700 lowercase">{emp.username}</span> / <span className="font-mono text-slate-600" title={emp.password}>{emp.password ? (/^[a-f0-9]{64}$/i.test(emp.password) ? '•••••••• [secured]' : emp.password) : '••••'}</span>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Contacts Pane */}
                      <div className="grid grid-cols-2 gap-3 bg-slate-50 p-2.5 rounded-lg border border-slate-150/60 text-xs">
                        <div className="space-y-1.5">
                          <p className="flex items-center gap-1 text-slate-600 font-medium truncate">
                            <Phone className="h-3 w-3 text-slate-400 shrink-0" />
                            <span>{emp.contactNumber}</span>
                          </p>
                          <p className="flex items-center gap-1 text-slate-600 font-medium truncate" title={emp.email || 'No email'}>
                            <Mail className="h-3 w-3 text-slate-400 shrink-0" />
                            <span>{emp.email || 'No Email'}</span>
                          </p>
                          <p className="text-[10px] text-slate-400 font-mono flex items-center gap-1">
                            <Calendar className="h-3 w-3 text-slate-400 shrink-0" />
                            <span>Joined: {emp.joiningDate ? new Date(emp.joiningDate + 'T00:00:00').toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Pending Assignment'}</span>
                          </p>
                        </div>
                        <div className="space-y-1 bg-white/70 p-1.5 rounded border border-slate-100 flex flex-col justify-center">
                          <p className="text-[10px] text-slate-400 uppercase font-black tracking-wider leading-snug">Emergency Contact</p>
                          <p className="font-extrabold text-slate-800 text-xs flex items-center gap-1">
                            <Phone className="h-3 w-3 text-slate-500" />
                            {emp.emergencyContactNumber || 'None'}
                          </p>
                        </div>
                      </div>

                      {/* Banking Details Box (if entered) */}
                      {(emp.bankAccountNumber || emp.bankName) ? (
                        <div className="bg-emerald-50/50 p-2.5 rounded-lg border border-emerald-100/60 flex items-center justify-between text-xs gap-2">
                          <div className="min-w-0">
                            <span className="text-[9px] text-emerald-600 font-extrabold uppercase tracking-wider block mb-0.5">Verified Bank Details</span>
                            <p className="font-extrabold text-slate-800 text-[11px] truncate">
                              🏦 {emp.bankName || 'Unspecified Bank'}
                            </p>
                            <p className="text-[10px] text-slate-500 font-medium">
                              A/C: <span className="font-semibold text-slate-700">{emp.bankAccountNumber || 'N/A'}</span>
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <span className="text-[9px] text-emerald-600 font-extrabold uppercase tracking-wider block mb-0.5">IFSC / Branch</span>
                            <p className="font-mono font-bold text-slate-800 text-[10px]">
                              {emp.bankIfscCode || 'N/A'}
                            </p>
                            <p className="text-[9.5px] text-slate-400 capitalize truncate max-w-[120px]">
                              {emp.bankBranch || 'N/A'}
                            </p>
                          </div>
                        </div>
                      ) : (
                        <div className="bg-slate-50/55 p-2 rounded-lg border border-slate-100 text-[10px] text-slate-450 italic flex items-center gap-1">
                          <span>ℹ️ Bank accounts absent. Supplier needs verification before transfer.</span>
                        </div>
                      )}

                      {/* Address / IDs */}
                      <div className="grid grid-cols-2 gap-3 text-xs border-t border-slate-100 pt-3">
                        <div>
                          <span className="text-[10px] text-slate-400 font-black uppercase tracking-wider block mb-0.5">Current Address</span>
                          <span className="text-[11px] text-slate-650 font-medium leading-relaxed block line-clamp-2" title={emp.communicationAddress}>
                            {emp.communicationAddress || 'No Communication Address'}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 font-black uppercase tracking-wider block mb-0.5">Permanent Address</span>
                          <span className="text-[11px] text-slate-650 font-medium leading-relaxed block line-clamp-2" title={emp.permanentAddress}>
                            {emp.permanentAddress || 'No Permanent Address'}
                          </span>
                        </div>
                      </div>

                      {/* Identity Docs Verification & Attachment Panel */}
                      <div className="border-t border-slate-100 pt-3 flex flex-wrap gap-2.5 items-center justify-between">
                        <div className="flex gap-4">
                          <div className="text-xs">
                            <span className="text-[10px] text-slate-400 font-black uppercase tracking-wider block">Aadhar UI</span>
                            <span className="font-mono font-bold text-slate-800 flex items-center gap-1">
                              <CreditCard className="h-3 w-3 text-blue-500" />
                              {emp.aadharNumber ? `${emp.aadharNumber.slice(0, 4)}••••${emp.aadharNumber.slice(-4)}` : 'Missing'}
                            </span>
                          </div>
                          <div className="text-xs">
                            <span className="text-[10px] text-slate-400 font-black uppercase tracking-wider block">PAN ID</span>
                            <span className="font-mono font-bold text-slate-800 flex items-center gap-1">
                              <CreditCard className="h-3 w-3 text-indigo-500" />
                              {emp.panNumber || 'Missing'}
                            </span>
                          </div>
                        </div>

                        {/* File downloads and view */}
                        <div className="flex gap-1.5">
                          {emp.aadharAttachment ? (
                            <button
                              onClick={() => setPreviewModalFile({ name: `${emp.firstName}_Aadhar`, url: emp.aadharAttachment! })}
                              className="p-1 px-2.5 bg-blue-50 hover:bg-blue-100 text-blue-600 border border-blue-200 rounded-md text-[10px] font-bold flex items-center gap-1 transition"
                              title="View uploaded Aadhar card"
                            >
                              <Eye className="h-3 w-3" />
                              Aadhar
                            </button>
                          ) : (
                            <span className="px-2 py-1 bg-slate-50 text-slate-400 rounded-md text-[9px] font-medium border border-slate-100 italic" title="Aadhar attachment missing">
                              No Aadhar File
                            </span>
                          )}

                          {emp.panAttachment ? (
                            <button
                              onClick={() => setPreviewModalFile({ name: `${emp.firstName}_PAN`, url: emp.panAttachment! })}
                              className="p-1 px-2.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 border border-indigo-200 rounded-md text-[10px] font-bold flex items-center gap-1 transition"
                              title="View uploaded PAN card"
                            >
                              <Eye className="h-3 w-3" />
                              PAN
                            </button>
                          ) : (
                            <span className="px-2 py-1 bg-slate-50 text-slate-400 rounded-md text-[9px] font-medium border border-slate-100 italic" title="PAN attachment missing">
                              No PAN File
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Quick utilities */}
                    <div className="border-t border-slate-150/65 mt-4 pt-3 flex items-center justify-between">
                      <button
                        onClick={() => handleToggleStatus(emp.id)}
                        className={`text-xs font-bold transition px-2.5 py-1 rounded border cursor-pointer ${
                          emp.status === 'active' 
                            ? 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-600'
                            : 'bg-emerald-50 hover:bg-emerald-100 border-emerald-250 text-emerald-800'
                        }`}
                      >
                        Set {emp.status === 'active' ? 'Inactive' : 'Active'}
                      </button>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => {
                            handleLoadEmployeeForAssignment(emp.id);
                            setSubView('role-assignment');
                          }}
                          className="px-2.5 py-1 text-xs font-bold bg-blue-50 text-blue-750 hover:bg-blue-100 border border-blue-200 rounded-lg flex items-center gap-1 transition-all cursor-pointer"
                          title="Assign department, designation, and web login details"
                        >
                          <Briefcase className="h-3 w-3 text-blue-600 shrink-0" />
                          <span>Assign Role</span>
                        </button>

                        <button
                          onClick={() => handleOpenEdit(emp)}
                          className="p-1.5 bg-slate-50 hover:bg-slate-150 rounded-lg text-slate-600 hover:text-slate-900 border border-slate-200 transition cursor-pointer"
                          title="Edit employee record"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteEmployee(emp.id)}
                          className="p-1.5 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg text-rose-600 hover:text-rose-800 transition cursor-pointer"
                          title="Delete employee profile permanently"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                  </div>
                );
              })}
            </div>
          )}

        </div>
      )}

      {/* Adding / Editing Views */}
      {subView === 'create-edit' && (
        <form onSubmit={handleSaveEmployee} className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
          
          <div className="bg-slate-50 border-b border-slate-150 p-4 px-6 flex justify-between items-center">
            <h3 className="text-sm font-extrabold text-slate-800 tracking-tight">
              {editingEmployeeId ? `Edit Record: Employee ID #${editingEmployeeId.slice(-6)}` : 'Add New Employee Profile'}
            </h3>
            <button
              type="button"
              onClick={() => setSubView('list')}
              className="p-1 hover:bg-slate-200 text-slate-500 hover:text-slate-800 rounded-lg cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="p-6 md:p-8 space-y-8 bg-slate-50/40">
            
            {/* 1. Personal Information */}
            <div className="bg-white p-5 md:p-6 rounded-xl border border-slate-200/80 shadow-xs space-y-5">
              <h4 className="text-xs font-extrabold text-blue-900 border-b border-blue-100 pb-2.5 flex items-center gap-2 uppercase tracking-wider font-sans">
                <Users className="h-4.5 w-4.5 text-blue-600 animate-pulse" />
                1. Personal Information Profile
              </h4>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] text-slate-500 font-extrabold uppercase tracking-wider block mb-1">First Name *</label>
                    <input
                      type="text"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="e.g. Karthik"
                      className="w-full p-2.5 bg-white border border-slate-200 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 rounded-lg text-xs font-semibold text-slate-800 outline-none transition"
                      required
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500 font-extrabold uppercase tracking-wider block mb-1">Last Name *</label>
                    <input
                      type="text"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      placeholder="e.g. Ramanathan"
                      className="w-full p-2.5 bg-white border border-slate-200 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 rounded-lg text-xs font-semibold text-slate-800 outline-none transition"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] text-slate-500 font-extrabold uppercase tracking-wider block mb-1">Contact Number *</label>
                    <input
                      type="tel"
                      value={contactNumber}
                      onChange={(e) => setContactNumber(e.target.value)}
                      placeholder="e.g. 9448822331"
                      className="w-full p-2.5 bg-white border border-slate-200 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 rounded-lg text-xs font-semibold text-slate-800 outline-none transition"
                      required
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500 font-extrabold uppercase tracking-wider block mb-1">Email Address (Gmail for Login)</label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="e.g. karthik.r@domain.com"
                      className="w-full p-2.5 bg-white border border-slate-200 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 rounded-lg text-xs font-semibold text-slate-800 outline-none transition"
                    />
                  </div>
                </div>

                <div className="md:col-span-2">
                  <label className="text-[10px] text-slate-500 font-extrabold uppercase tracking-wider block mb-1">Emergency Contact Number *</label>
                  <input
                    type="tel"
                    value={emergencyContactNumber}
                    onChange={(e) => setEmergencyContactNumber(e.target.value)}
                    placeholder="e.g. 9843322110 (Close relationship name/phone)"
                    className="w-full p-2.5 bg-white border border-slate-200 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 rounded-lg text-xs font-semibold text-slate-800 outline-none transition"
                    required
                  />
                </div>

                {/* Addresses */}
                <div className="md:col-span-2 space-y-4 pt-1">
                  <div>
                    <label className="text-[10px] text-slate-500 font-extrabold uppercase tracking-wider block mb-1">Permanent Residential Address</label>
                    <textarea
                      value={permanentAddress}
                      onChange={(e) => handlePermanentAddressChange(e.target.value)}
                      placeholder="Flat/Door No, Street Name, City, Pincode"
                      rows={2}
                      className="w-full p-2.5 bg-white border border-slate-200 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 rounded-lg text-xs font-semibold text-slate-800 outline-none transition resize-none"
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="same-address-check"
                      checked={sameAsPermanent}
                      onChange={(e) => handleToggleSameAddress(e.target.checked)}
                      className="h-4 w-4 text-blue-600 bg-white rounded border-slate-300 focus:ring-blue-500 cursor-pointer"
                    />
                    <label htmlFor="same-address-check" className="text-xs text-slate-650 font-semibold cursor-pointer select-none">
                      Communication Address is same as Permanent Address
                    </label>
                  </div>

                  {!sameAsPermanent && (
                    <div className="animate-fade-in">
                      <label className="text-[10px] text-slate-500 font-extrabold uppercase tracking-wider block mb-1">Communication Address *</label>
                      <textarea
                        value={communicationAddress}
                        onChange={(e) => setCommunicationAddress(e.target.value)}
                        placeholder="Communication / Mailing Address"
                        rows={2}
                        className="w-full p-2.5 bg-white border border-slate-200 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 rounded-lg text-xs font-semibold text-slate-800 outline-none transition resize-none"
                        required={!sameAsPermanent}
                      />
                    </div>
                  )}
                </div>

              </div>
            </div>

            {/* 2. Identity Verification Proofs */}
            <div className="bg-white p-5 md:p-6 rounded-xl border border-slate-200/80 shadow-xs space-y-5">
              <h4 className="text-xs font-extrabold text-blue-900 border-b border-blue-100 pb-2.5 flex items-center gap-2 uppercase tracking-wider font-sans">
                <FileText className="h-4.5 w-4.5 text-blue-600" />
                2. Identity Verification & Government Proofs
              </h4>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                
                {/* Aadhar Block */}
                <div className="space-y-3 bg-slate-50/50 p-4 rounded-xl border border-slate-200/60">
                  <div>
                    <label className="text-[10px] text-slate-500 font-extrabold uppercase tracking-wider block mb-1">Aadhar Card Number (12 Digits)</label>
                    <input
                      type="text"
                      maxLength={12}
                      value={aadharNumber}
                      onChange={(e) => setAadharNumber(e.target.value.replace(/\D/g, ''))}
                      placeholder="e.g. 12-digit UID"
                      className="w-full p-2.5 bg-white border border-slate-200 focus:border-blue-500 rounded-lg text-xs font-medium text-slate-800 outline-none transition"
                    />
                  </div>

                  <div>
                    <span className="text-[10px] text-slate-500 font-extrabold uppercase tracking-wider block mb-1.5">Aadhar Copy Image / PDF</span>
                    <div className="bg-white border border-dashed border-slate-250 p-3 rounded-lg text-center">
                      <input
                        type="file"
                        ref={fileInputAadharRef}
                        onChange={(e) => handleFileChange(e, 'aadhar')}
                        accept="image/*,.pdf"
                        className="hidden"
                      />
                      {aadharAttachment ? (
                        <div className="flex items-center justify-between bg-slate-50 p-2 border border-slate-150 rounded-lg text-xs">
                          <span className="truncate max-w-[150px] font-semibold text-slate-700">{aadharFileName || 'Aadhar_Doc.jpg'}</span>
                          <div className="flex gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => setPreviewModalFile({ name: 'Aadhar Preview', url: aadharAttachment })}
                              className="p-1 px-2.5 bg-blue-50 hover:bg-blue-100 text-blue-600 rounded text-[10px] font-bold cursor-pointer"
                            >
                              View
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setAadharAttachment(undefined);
                                setAadharFileName(undefined);
                              }}
                              className="p-1 text-rose-500 hover:bg-slate-100 rounded cursor-pointer"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div 
                          onClick={() => fileInputAadharRef.current?.click()}
                          className="cursor-pointer group flex flex-col items-center justify-center py-1.5"
                        >
                          <UploadCloud className="h-6 w-6 text-slate-400 group-hover:text-blue-500 transition mb-0.5" />
                          <p className="text-[11px] font-bold text-slate-650 group-hover:text-blue-600">Click to Upload copy</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* PAN Block */}
                <div className="space-y-3 bg-slate-50/50 p-4 rounded-xl border border-slate-200/60">
                  <div>
                    <label className="text-[10px] text-slate-500 font-extrabold uppercase tracking-wider block mb-1">PAN Card Number</label>
                    <input
                      type="text"
                      maxLength={10}
                      value={panNumber}
                      onChange={(e) => setPanNumber(e.target.value.toUpperCase())}
                      placeholder="e.g. ABCDE1234F"
                      className="w-full p-2.5 bg-white border border-slate-200 focus:border-blue-500 rounded-lg text-xs font-medium text-slate-800 outline-none transition"
                    />
                  </div>

                  <div>
                    <span className="text-[10px] text-slate-500 font-extrabold uppercase tracking-wider block mb-1.5">PAN Card copy Document</span>
                    <div className="bg-white border border-dashed border-slate-250 p-3 rounded-lg text-center">
                      <input
                        type="file"
                        ref={fileInputPanRef}
                        onChange={(e) => handleFileChange(e, 'pan')}
                        accept="image/*,.pdf"
                        className="hidden"
                      />
                      {panAttachment ? (
                        <div className="flex items-center justify-between bg-slate-50 p-2 border border-slate-150 rounded-lg text-xs">
                          <span className="truncate max-w-[150px] font-semibold text-slate-700">{panFileName || 'PAN_Doc.jpg'}</span>
                          <div className="flex gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => setPreviewModalFile({ name: 'PAN Preview', url: panAttachment })}
                              className="p-1 px-2.5 bg-blue-50 hover:bg-blue-100 text-blue-600 rounded text-[10px] font-bold cursor-pointer"
                            >
                              View
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setPanAttachment(undefined);
                                setPanFileName(undefined);
                              }}
                              className="p-1 text-rose-500 hover:bg-slate-100 rounded cursor-pointer"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div 
                          onClick={() => fileInputPanRef.current?.click()}
                          className="cursor-pointer group flex flex-col items-center justify-center py-1.5"
                        >
                          <UploadCloud className="h-6 w-6 text-slate-400 group-hover:text-blue-500 transition mb-0.5" />
                          <p className="text-[11px] font-bold text-slate-650 group-hover:text-blue-600">Click to Upload copy</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

              </div>
            </div>

            {/* 3. Bank Account Details */}
            <div className="bg-white p-5 md:p-6 rounded-xl border border-slate-200/80 shadow-xs space-y-5">
              <h4 className="text-xs font-extrabold text-blue-900 border-b border-blue-100 pb-2.5 flex items-center gap-2 uppercase tracking-wider font-sans">
                <CreditCard className="h-4.5 w-4.5 text-blue-600" />
                3. Employee Verified Bank Account Details
              </h4>
              
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div>
                  <label className="text-[10px] text-slate-500 font-extrabold uppercase tracking-wider block mb-1">Bank Name</label>
                  <input
                    type="text"
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    placeholder="e.g. State Bank of India"
                    className="w-full p-2.5 bg-white border border-slate-200 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 rounded-lg text-xs font-semibold text-slate-800 outline-none transition"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-500 font-extrabold uppercase tracking-wider block mb-1">Account Number</label>
                  <input
                    type="text"
                    value={bankAccountNumber}
                    onChange={(e) => setBankAccountNumber(e.target.value)}
                    placeholder="e.g. 38240590821"
                    className="w-full p-2.5 bg-white border border-slate-200 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 rounded-lg text-xs font-semibold text-slate-800 outline-none transition"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-500 font-extrabold uppercase tracking-wider block mb-1">IFSC Code</label>
                  <input
                    type="text"
                    value={bankIfscCode}
                    onChange={(e) => setBankIfscCode(e.target.value.toUpperCase())}
                    placeholder="e.g. SBIN0001234"
                    className="w-full p-2.5 bg-white border border-slate-200 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 rounded-lg text-xs font-semibold text-slate-800 outline-none transition"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-500 font-extrabold uppercase tracking-wider block mb-1">Branch Name</label>
                  <input
                    type="text"
                    value={bankBranch}
                    onChange={(e) => setBankBranch(e.target.value)}
                    placeholder="e.g. Namakkal Main"
                    className="w-full p-2.5 bg-white border border-slate-200 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 rounded-lg text-xs font-semibold text-slate-800 outline-none transition"
                  />
                </div>
              </div>
            </div>

          </div>

          <div className="bg-slate-50 p-4 px-6 border-t border-slate-150 flex items-center justify-end gap-3.5">
            <button
              type="button"
              onClick={() => setSubView('list')}
              className="px-4 py-2 text-xs font-bold bg-white text-slate-700 border border-slate-250 hover:bg-slate-50 rounded-lg shadow-sm transition-all cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-bold bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-lg shadow-md transition-all cursor-pointer"
            >
              {editingEmployeeId ? 'Save Profile Changes' : 'Create Employee Record'}
            </button>
          </div>

        </form>
      )}

      {/* 2. SPECIFIC SEPARATE ROLE ASSIGNMENT & ACCESS WORKSPACE */}
      {subView === 'role-assignment' && (
        <form onSubmit={handleSaveRoleAssignment} className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
          
          <div className="bg-gradient-to-r from-blue-700 to-indigo-850 text-white p-5 px-6 flex justify-between items-center">
            <div>
              <h3 className="text-sm font-extrabold tracking-wider uppercase flex items-center gap-2">
                <Briefcase className="h-4.5 w-4.5 animate-pulse text-blue-300" />
                Step 2: Professional Role Assignment & Web Portal Access
              </h3>
              <p className="text-[11px] text-blue-100 mt-1">
                Configure job positions, joining dates, generator site constraints, and secure web logins.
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

          <div className="p-6 md:p-8 bg-slate-50/40 space-y-6">
            
            {/* Employee Selector Block */}
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
              <label className="text-[11px] text-blue-900 font-extrabold uppercase tracking-wider block">
                1. Select Registered Employee Profile *
              </label>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                <select
                  value={assignEmpId}
                  onChange={(e) => handleLoadEmployeeForAssignment(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-250 focus:border-blue-500 rounded-lg text-xs font-bold text-slate-800 outline-none cursor-pointer"
                  required
                >
                  <option value="">-- Choose Registered Employee --</option>
                  {(db.employees || employees).map(emp => {
                    const assignedDesg = designations.find(d => d.id === emp.designationId);
                    const statusText = assignedDesg ? `assigned as: ${assignedDesg.name}` : '❌ Roles Pending Assignment';
                    return (
                      <option key={emp.id} value={emp.id}>
                        {emp.firstName} {emp.lastName} ({emp.contactNumber}) — [{statusText}]
                      </option>
                    );
                  })}
                </select>

                {assignEmpId && (() => {
                  const currentEmp = (db.employees || employees).find(e => e.id === assignEmpId);
                  if (!currentEmp) return null;
                  return (
                    <div className="bg-blue-50/40 border border-blue-150 p-2.5 px-4 rounded-lg text-xs">
                      <div className="font-extrabold text-blue-900">Selected Employee Verification File</div>
                      <div className="text-slate-600 mt-0.5 font-medium">
                        Aadhar ID: <span className="font-mono">{currentEmp.aadharNumber || 'Missing'}</span> • 
                        PAN Code: <span className="font-mono">{currentEmp.panNumber || 'Missing'}</span>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>

            {assignEmpId ? (
              <div className="space-y-6">
                
                {/* Designation, Department, and Date */}
                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-5">
                  <h4 className="text-xs font-extrabold text-indigo-900 border-b border-indigo-50 pb-2 flex items-center gap-2 uppercase tracking-wider">
                    <Layers className="h-4 w-4 text-indigo-600" />
                    2. Institutional Placement & Designations
                  </h4>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                    <div>
                      <label className="text-[10px] text-slate-500 font-extrabold uppercase tracking-wider block mb-1">
                        Select Department *
                      </label>
                      <select
                        value={assignDeptId}
                        onChange={(e) => setAssignDeptId(e.target.value)}
                        className="w-full p-2.5 bg-white border border-slate-205 focus:border-blue-500 rounded-lg text-xs font-semibold text-slate-800 outline-none cursor-pointer"
                        required
                      >
                        <option value="">-- Choose Department --</option>
                        {departments.map(d => (
                          <option key={d.id} value={d.id}>{d.name}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="text-[10px] text-slate-500 font-extrabold uppercase tracking-wider block mb-1">
                        Select Designation (Job Role) *
                      </label>
                      <select
                        value={assignDesgId}
                        onChange={(e) => setAssignDesgId(e.target.value)}
                        className="w-full p-2.5 bg-white border border-slate-205 focus:border-blue-500 rounded-lg text-xs font-semibold text-slate-800 outline-none cursor-pointer"
                        required
                      >
                        <option value="">-- Choose Designation --</option>
                        {designations.map(ds => (
                          <option key={ds.id} value={ds.id}>{ds.name}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="text-[10px] text-slate-500 font-extrabold uppercase tracking-wider block mb-1">
                        Joining Date *
                      </label>
                      <input
                        type="date"
                        value={assignJoiningDate}
                        onChange={(e) => setAssignJoiningDate(e.target.value)}
                        className="w-full p-2.5 bg-white border border-slate-205 focus:border-blue-500 rounded-lg text-xs font-semibold text-slate-800 outline-none"
                        required
                      />
                    </div>
                  </div>
                </div>

                {/* Operator generator site assignment & portal access */}
                <div className="bg-gradient-to-br from-indigo-50/30 to-blue-50/20 p-5 rounded-xl border border-blue-200/60 shadow-xs space-y-5">
                  <h4 className="text-xs font-extrabold text-blue-900 border-b border-blue-105 pb-2 flex items-center gap-2 uppercase tracking-wide">
                    <Building className="h-4.5 w-4.5 text-blue-600" />
                    3. Dynamic operator site assignment option
                  </h4>

                  {/* Operator Site restriction */}
                  {(() => {
                    const currentDesgObj = designations.find(d => d.id === assignDesgId);
                    const isOperator = currentDesgObj 
                      ? currentDesgObj.name.toLowerCase().includes('operator') || currentDesgObj.name.toLowerCase().includes('technician')
                      : false;

                    return (
                      <div className="space-y-5">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          
                          {/* Site selection - ONLY enabled for operator */}
                          <div>
                            <label className="text-[10px] text-slate-500 font-extrabold uppercase tracking-wider block mb-1">
                              Assign Site {isOperator ? '*' : '(Disabled)'}
                            </label>
                            <select
                              value={assignSiteId}
                              onChange={(e) => setAssignSiteId(e.target.value)}
                              disabled={!isOperator}
                              className={`w-full p-2.5 bg-white border border-slate-205 rounded-lg text-xs font-semibold outline-none cursor-pointer ${
                                !isOperator ? 'opacity-55 cursor-not-allowed bg-slate-100/80 text-slate-400' : 'text-slate-800'
                              }`}
                              required={isOperator}
                            >
                              <option value="">-- Choose Assigned Site --</option>
                              {(db.sites || []).map(site => (
                                <option key={site.id} value={site.id}>{site.name}</option>
                              ))}
                            </select>
                            <span className="text-[9.5px] text-slate-400 mt-1 block">
                              {isOperator 
                                ? "Locks this worker's login down to entering data for this specific generator location." 
                                : "Option only active when job role designation is 'Operator' or 'Technician'."}
                            </span>
                          </div>

                          {/* Choose Portal Access: Yes / No */}
                          <div>
                            <label className="text-[10px] text-slate-500 font-extrabold uppercase tracking-wider block mb-1">
                              Choose Portal Access Requirement
                            </label>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setAssignPortalAccess(true)}
                                className={`flex-1 py-1.5 px-3 text-xs font-bold rounded-lg border transition cursor-pointer ${
                                  assignPortalAccess
                                    ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                                    : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
                                }`}
                              >
                                Yes (Create User Login)
                              </button>
                              <button
                                type="button"
                                onClick={() => setAssignPortalAccess(false)}
                                className={`flex-1 py-1.5 px-3 text-xs font-bold rounded-lg border transition cursor-pointer ${
                                  !assignPortalAccess
                                    ? 'bg-slate-700 text-white border-slate-700 shadow-sm'
                                    : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
                                }`}
                              >
                                No (Choose Off-grid Record)
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Portal Credentials panel if portalAccess yes */}
                        {assignPortalAccess && (
                          <div className="p-5 bg-white border border-blue-150 rounded-xl space-y-4 animate-fade-in shadow-xs">
                            <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-blue-900 border-b border-slate-100 pb-1.5 uppercase tracking-wide">
                              <Lock className="h-4 w-4 text-blue-600 animate-pulse" />
                              Configure Portal Account Credentials
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                              <div>
                                <label className="text-[10px] text-slate-500 font-extrabold uppercase tracking-wider block mb-1">
                                  Login Username *
                                </label>
                                <input
                                  type="text"
                                  value={assignUsername}
                                  onChange={(e) => setAssignUsername(e.target.value)}
                                  placeholder="e.g. karthik_madurai"
                                  className="w-full p-2.5 bg-white border border-slate-205 focus:border-blue-500 rounded-lg text-xs font-semibold text-slate-800 outline-none transition"
                                  required={assignPortalAccess}
                                />
                              </div>
                              
                              <div>
                                <label className="text-[10px] text-slate-500 font-extrabold uppercase tracking-wider block mb-1">
                                  Login Password *
                                </label>
                                <input
                                  type="text"
                                  value={assignPassword}
                                  onChange={(e) => setAssignPassword(e.target.value)}
                                  placeholder="e.g. Security#77"
                                  className="w-full p-2.5 bg-white border border-slate-205 focus:border-blue-500 rounded-lg text-xs font-semibold text-slate-800 outline-none transition"
                                  required={assignPortalAccess}
                                />
                              </div>

                              <div>
                                <label className="text-[10px] text-slate-500 font-extrabold uppercase tracking-wider block mb-1">
                                  Access Role Rights *
                                </label>
                                <select
                                  value={assignRole}
                                  onChange={(e) => setAssignRole(e.target.value as 'admin' | 'operator')}
                                  className="w-full p-2.5 bg-white border border-slate-205 focus:border-blue-500 rounded-lg text-xs font-semibold text-slate-800 outline-none cursor-pointer"
                                  required={assignPortalAccess}
                                >
                                  <option value="operator">Operator Mode (Allowed Site daily logs access)</option>
                                  <option value="admin">Admin Mode (Full Access to Setup, Billing & Sheets)</option>
                                </select>
                                <span className="text-[9px] text-slate-400 mt-1 block">
                                  Defines user permissions. Admin can change this in the future.
                                </span>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })()}

                </div>

                {/* Submitting buttons */}
                <div className="bg-slate-50 p-4 px-6 border-t border-slate-150 flex items-center justify-end gap-3.5 rounded-b-xl">
                  <button
                    type="button"
                    onClick={() => {
                      setSubView('list');
                      setAssignEmpId('');
                    }}
                    className="px-4 py-2 text-xs font-bold bg-white text-slate-705 border border-slate-250 hover:bg-slate-50 rounded-lg shadow-sm transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 text-xs font-black bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white rounded-lg shadow-md transition cursor-pointer"
                  >
                    {assignPortalAccess ? 'Assign Role & Enable Portal Access' : 'Assign Role'}
                  </button>
                </div>

              </div>
            ) : (
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-8 text-center text-slate-600">
                <Briefcase className="h-8 w-8 text-amber-500 mx-auto mb-2 animate-bounce" />
                <h4 className="text-xs font-extrabold text-amber-900 uppercase tracking-widest">Select an Employee to Begin</h4>
                <p className="text-[11px] text-slate-500 mt-1 max-w-md mx-auto">
                  Please pick any employee profile from the list dropdown at the top of this panel to define their department, role, joining details, and credential rights.
                </p>
              </div>
            )}

          </div>

        </form>
      )}

      {/* Configurations Tab (Departments & Designations list and modification form) */}
      {subView === 'dept-desg' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          
          {/* Managing Departments Section */}
          <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Building className="h-5 w-5 text-blue-600" />
              <h3 className="font-extrabold text-slate-800 text-sm">Configure Departments</h3>
            </div>

            {/* Department mini form */}
            <form onSubmit={handleSaveDept} className="bg-slate-50 p-4 rounded-xl border border-slate-150/60 space-y-3">
              <h4 className="text-xs font-black uppercase text-slate-500 tracking-wider">
                {editingDeptId ? 'Modify Department Details' : 'Add New Department'}
              </h4>
              <div className="space-y-4">
                <div>
                  <label className="text-[10px] text-slate-400 font-black uppercase tracking-wider block mb-1">Department Name *</label>
                  <input
                    type="text"
                    value={deptFormName}
                    onChange={(e) => setDeptFormName(e.target.value)}
                    placeholder="e.g. Technical Services"
                    className="w-full p-2 bg-white border border-slate-200 focus:border-blue-500 rounded-lg text-xs font-medium text-slate-800 outline-none transition"
                    required
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 font-black uppercase tracking-wider block mb-1">Brief Description</label>
                  <input
                    type="text"
                    value={deptFormDesc}
                    onChange={(e) => setDeptFormDesc(e.target.value)}
                    placeholder="e.g. Technical staff managing diesel billing"
                    className="w-full p-2 bg-white border border-slate-200 focus:border-blue-500 rounded-lg text-xs font-medium text-slate-800 outline-none transition"
                  />
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200/50">
                {editingDeptId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingDeptId(null);
                      setDeptFormName('');
                      setDeptFormDesc('');
                    }}
                    className="px-2.5 py-1 text-xs text-slate-500 hover:text-slate-800 transition cursor-pointer"
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="submit"
                  className="px-3 py-1.5 bg-blue-650 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="h-3 w-3" />
                  {editingDeptId ? 'Save' : 'Add Department'}
                </button>
              </div>
            </form>

            {/* Department List */}
            <div className="space-y-2 overflow-y-auto max-h-[350px] pr-1">
              {departments.map(dept => (
                <div key={dept.id} className="flex justify-between items-center bg-white p-3 border border-slate-200 rounded-lg hover:border-slate-350 transition gap-4">
                  <div className="min-w-0">
                    <h5 className="text-xs font-extrabold text-slate-800 truncate">{dept.name}</h5>
                    <p className="text-[11px] text-slate-500 truncate mt-0.5">{dept.description || 'No description provided'}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => handleEditDept(dept)}
                      className="p-1 hover:bg-slate-100 text-slate-600 hover:text-slate-900 rounded transition cursor-pointer"
                      title="Edit department details"
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => handleDeleteDept(dept.id)}
                      className="p-1 hover:bg-rose-50 text-rose-500 hover:text-rose-700 rounded transition cursor-pointer"
                      title="Delete department permanently"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Managing Designations Section */}
          <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Briefcase className="h-5 w-5 text-indigo-600" />
              <h3 className="font-extrabold text-slate-800 text-sm">Configure Designations</h3>
            </div>

            {/* Designation mini form */}
            <form onSubmit={handleSaveDesg} className="bg-slate-50 p-4 rounded-xl border border-slate-150/60 space-y-3">
              <h4 className="text-xs font-black uppercase text-slate-500 tracking-wider">
                {editingDesgId ? 'Modify Designation Details' : 'Add New Designation'}
              </h4>
              <div className="space-y-4">
                <div>
                  <label className="text-[10px] text-slate-400 font-black uppercase tracking-wider block mb-1">Designation Name *</label>
                  <input
                    type="text"
                    value={desgFormName}
                    onChange={(e) => setDesgFormName(e.target.value)}
                    placeholder="e.g. Senior Site Auditor"
                    className="w-full p-2 bg-white border border-slate-200 focus:border-blue-500 rounded-lg text-xs font-medium text-slate-800 outline-none transition"
                    required
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 font-black uppercase tracking-wider block mb-1">Responsibilities / Scope</label>
                  <input
                    type="text"
                    value={desgFormDesc}
                    onChange={(e) => setDesgFormDesc(e.target.value)}
                    placeholder="e.g. Conducts site meters inspection"
                    className="w-full p-2 bg-white border border-slate-200 focus:border-blue-500 rounded-lg text-xs font-medium text-slate-800 outline-none transition"
                  />
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200/50">
                {editingDesgId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingDesgId(null);
                      setDesgFormName('');
                      setDesgFormDesc('');
                    }}
                    className="px-2.5 py-1 text-xs text-slate-500 hover:text-slate-800 transition cursor-pointer"
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="submit"
                  className="px-3 py-1.5 bg-indigo-650 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="h-3 w-3" />
                  {editingDesgId ? 'Save' : 'Add Designation'}
                </button>
              </div>
            </form>

            {/* Designation List */}
            <div className="space-y-2 overflow-y-auto max-h-[350px] pr-1">
              {designations.map(desg => (
                <div key={desg.id} className="flex justify-between items-center bg-white p-3 border border-slate-200 rounded-lg hover:border-slate-350 transition gap-4">
                  <div className="min-w-0">
                    <h5 className="text-xs font-extrabold text-slate-800 truncate">{desg.name}</h5>
                    <p className="text-[11px] text-slate-500 truncate mt-0.5">{desg.description || 'No description provided'}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => handleEditDesg(desg)}
                      className="p-1 hover:bg-slate-100 text-slate-600 hover:text-slate-900 rounded transition cursor-pointer"
                      title="Edit designation details"
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => handleDeleteDesg(desg.id)}
                      className="p-1 hover:bg-rose-50 text-rose-500 hover:text-rose-700 rounded transition cursor-pointer"
                      title="Delete designation permanently"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

        </div>
      )}

      {/* Base64 Attachment Viewer Modal Preview Card */}
      {previewModalFile && (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-250 max-w-3xl w-full flex flex-col h-[85vh] overflow-hidden">
            
            {/* Header */}
            <div className="bg-slate-50 px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h4 className="text-sm font-extrabold text-slate-800 tracking-tight">{previewModalFile.name}</h4>
                <p className="text-[10px] text-slate-500 font-medium font-sans">Document preview engine</p>
              </div>
              <div className="flex gap-2">
                <a
                  href={previewModalFile.url}
                  download={previewModalFile.name}
                  className="p-1.5 bg-blue-50 hover:bg-blue-100 text-blue-600 border border-blue-200 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  title="Download attachment file natively to your client device"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download
                </a>
                <button
                  onClick={() => setPreviewModalFile(null)}
                  className="p-1.5 bg-slate-150 hover:bg-slate-200 text-slate-600 rounded-lg cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Viewer Stage */}
            <div className="flex-1 bg-slate-100 p-6 overflow-auto flex items-center justify-center">
              {previewModalFile.url.startsWith('data:application/pdf') ? (
                <div className="text-center p-8 bg-white rounded-xl shadow-xs border border-slate-200 max-w-md">
                  <FileText className="h-12 w-12 text-slate-400 mx-auto mb-2" />
                  <h5 className="text-sm font-bold text-slate-800">PDF Document</h5>
                  <p className="text-xs text-slate-500 leading-relaxed mt-1">
                    Your browser does not support inline rendering of data PDF links inside sandboxed frames.
                  </p>
                  <p className="text-xs text-blue-600 font-semibold mt-3">
                    Please use the "Download" button at the top right to download and view this document securely.
                  </p>
                </div>
              ) : previewModalFile.url.startsWith('data:image') ? (
                <img
                  src={previewModalFile.url}
                  alt={previewModalFile.name}
                  className="max-w-full max-h-full object-contain rounded-lg border border-slate-250 shadow-sm"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="text-center p-8 bg-white rounded-xl shadow-xs border border-slate-200 max-w-md">
                  <AlertCircle className="h-12 w-12 text-slate-400 mx-auto mb-2" />
                  <h5 className="text-sm font-bold text-slate-800">Unknown Document Format</h5>
                  <p className="text-xs text-slate-400 leading-relaxed mt-1">
                    This file is stored in an unfamiliar compatible URL format.
                  </p>
                  <a
                    href={previewModalFile.url}
                    download={previewModalFile.name}
                    className="text-xs text-blue-600 hover:underline font-extrabold block mt-3"
                  >
                    Click to Download Directly ➔
                  </a>
                </div>
              )}
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
