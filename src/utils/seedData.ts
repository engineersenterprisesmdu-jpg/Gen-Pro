/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { AppDatabase } from '../types';

export const INITIAL_DATABASE: AppDatabase = {
  company: {
    id: 'co-engineers',
    name: 'ENGINEERS ENTERPRISES',
    address: 'No.8.M.M.Complex, Kalpalam Road, (Opp to Simasan Zim), Madurai - 625002.',
    contactNumber: '9443992243',
    email: 'engineers.enterprises@gmail.com',
    gstin: '33CILPS6514G1Z3',
    pan: 'CILPS6514G',
    bankDetails: {
      id: 'bank-canara',
      bankName: 'CANARA BANK',
      branch: 'Gomathipuram, Madurai-625020.',
      accountNumber: '3420201000269',
      ifscCode: 'CNRB0003420',
    },
  },
  companies: [
    {
      id: 'co-engineers',
      name: 'ENGINEERS ENTERPRISES',
      address: 'No.8.M.M.Complex, Kalpalam Road, (Opp to Simasan Zim), Madurai - 625002.',
      contactNumber: '9443992243',
      email: 'engineers.enterprises@gmail.com',
      gstin: '33CILPS6514G1Z3',
      pan: 'CILPS6514G',
      bankDetails: {
        id: 'bank-canara',
        bankName: 'CANARA BANK',
        branch: 'Gomathipuram, Madurai-625020.',
        accountNumber: '3420201000269',
        ifscCode: 'CNRB0003420',
      },
    },
    {
      id: 'co-southern',
      name: 'SOUTHERN POWER ENGINES & CO',
      address: 'Plot No. 42, Sidco Industrial Estate, Kappalur, Madurai - 625008.',
      contactNumber: '9842144770',
      email: 'southern.power@gmail.com',
      gstin: '33AAMCS8852M1Z8',
      pan: 'AAMCS8852M',
      bankDetails: {
        id: 'bank-sbi',
        bankName: 'STATE BANK OF INDIA',
        branch: 'Industrial Branch, Kappalur.',
        accountNumber: '40992384712',
        ifscCode: 'SBIN0001235',
      },
    }
  ],
  bankAccounts: [
    {
      id: 'bank-canara',
      bankName: 'CANARA BANK',
      branch: 'Gomathipuram, Madurai-625020.',
      accountNumber: '3420201000269',
      ifscCode: 'CNRB0003420',
    },
    {
      id: 'bank-sbi',
      bankName: 'STATE BANK OF INDIA',
      branch: 'Industrial Branch, Kappalur.',
      accountNumber: '40992384712',
      ifscCode: 'SBIN0001235',
    },
    {
      id: 'bank-hdfc',
      bankName: 'HDFC BANK LTD',
      branch: 'KK Nagar, Madurai-625020.',
      accountNumber: '50200049123458',
      ifscCode: 'HDFC0000083',
    }
  ],
  zones: [
    { id: 'zone-1', name: 'Salem DO' },
    { id: 'zone-2', name: 'Kottayam DO' }
  ],
  clientDivisions: [
    { id: 'div-salem-south', clientId: 'lic-salem', name: 'South Salem Sales Division', defaultBankAccountId: 'bank-canara' },
    { id: 'div-salem-north', clientId: 'lic-salem', name: 'North Salem Sales Division', defaultBankAccountId: 'bank-canara' }
  ],
  sites: [
    { id: 'site-namakkal', clientId: 'lic-salem', divisionId: 'div-salem-south', zoneId: 'zone-1', name: 'Namakkal LIC Branch Office', billingAddress: 'LIC Divisional Office Building, Paramathi Road, Namakkal - 637001', useClientGstPan: true, bankAccountId: 'bank-canara' },
    { id: 'site-salem-north', clientId: 'lic-salem', divisionId: 'div-salem-north', zoneId: 'zone-1', name: 'Salem North LIC Branch Office', billingAddress: 'Near Collectorate Complex, Cherry Road, Salem - 636007', useClientGstPan: true, bankAccountId: 'bank-canara' },
    { id: 'site-rasipuram', clientId: 'lic-salem', divisionId: 'div-salem-south', zoneId: 'zone-1', name: 'Rasipuram LIC Branch Office', billingAddress: 'Main Road, Rasipuram - 637408', useClientGstPan: true },
    { id: 'site-velur', clientId: 'lic-salem', divisionId: 'div-salem-south', zoneId: 'zone-1', name: 'Paramathivelur Office', billingAddress: 'Near Bus Stand, Paramathivelur - 638182', useClientGstPan: true },
    { id: 'site-komarapalayam', clientId: 'lic-salem', divisionId: 'div-salem-north', zoneId: 'zone-1', name: 'Komarapalayam LIC Branch Office', billingAddress: 'Main Street, Komarapalayam', useClientGstPan: true },
    { id: 'site-salem-clia', clientId: 'lic-salem', divisionId: 'div-salem-north', zoneId: 'zone-1', name: 'Salem CLIA Office', billingAddress: 'Salem Central', useClientGstPan: true },
    { id: 'site-thiruvalla', clientId: 'lic-kottayam', zoneId: 'zone-2', name: 'Thiruvalla Branch Office', billingAddress: 'Kottayam Road, Thiruvalla - 689101', useClientGstPan: true, bankAccountId: 'bank-sbi' }
  ],
  clients: [
    {
      id: 'lic-salem',
      name: 'The Manager, LIC of India',
      address: 'Salem Divisional Office, Salem, Tamil Nadu',
      gstin: '33AAACL0582H1ZT',
      zone: 'Salem DO',
      hasDivisions: true,
      defaultBankAccountId: 'bank-canara',
    },
    {
      id: 'lic-kottayam',
      name: 'The Manager, LIC of India',
      address: 'Kottayam Divisional Office, Kottayam, Kerala',
      gstin: '32AAACL0582H1Z6',
      zone: 'Kottayam DO',
      hasDivisions: false,
      defaultBankAccountId: 'bank-sbi',
    },
  ],
  gensets: [
    // Salem DO Sites
    {
      id: 'g-namakkal',
      clientId: 'lic-salem',
      siteName: 'Namakkal LIC Branch Office',
      siteAddress: 'LIC Divisional Office Building, Paramathi Road, Namakkal - 637001',
      capacity: '100 KVA',
      dieselQuantityPerHour: 16.9,
      gstType: 'CGST_SGST',
      makeModel: 'Kirloskar Green KOEL iGreen 100KVA',
      serialNumber: 'KG-100KVA-2022-88912',
      commissioningDate: '2022-04-15',
      assetCost: 685000,
      installationCivilCost: 45000,
      panelAccessoriesCost: 65000,
      alternatorMakeModel: 'Stamford UCI274D (100KVA)',
      phaseVoltage: '3 Phase, 415V, 50Hz',
      warrantyPeriod: '24 Months / 5000 Hours',
      batterySpec: 'Exide Express 12V 180Ah',
      mainTankCapacity: 500,
      hasExternalTank: true,
      externalTankCapacity: 200,
    },
    {
      id: 'g-salem-north',
      clientId: 'lic-salem',
      siteName: 'Salem North LIC Branch Office',
      siteAddress: 'Near Collectorate Complex, Cherry Road, Salem - 636007',
      capacity: '100 KVA',
      dieselQuantityPerHour: 16.9,
      gstType: 'CGST_SGST',
      makeModel: 'Ashok Leyland Silent DG 100KVA',
      serialNumber: 'AL-100K-2021-44012',
      commissioningDate: '2021-08-10',
      assetCost: 650000,
      installationCivilCost: 40000,
      panelAccessoriesCost: 55000,
      alternatorMakeModel: 'Leroy Somer LSA44.3 (100KVA)',
      phaseVoltage: '3 Phase, 415V, 50Hz',
      warrantyPeriod: '24 Months / 5000 Hours',
      batterySpec: 'Amaron Hi-Way 12V 150Ah',
      mainTankCapacity: 500,
      hasExternalTank: true,
      externalTankCapacity: 200,
    },
    {
      id: 'g-rasipuram',
      clientId: 'lic-salem',
      siteName: 'Rasipuram LIC Branch Office',
      siteAddress: 'Main Road, Rasipuram - 637408',
      capacity: '30 KVA',
      dieselQuantityPerHour: 5.8,
      gstType: 'CGST_SGST',
      makeModel: 'Mahindra Powerol 30KVA Silent',
      serialNumber: 'MP-30K-2023-11029',
      commissioningDate: '2023-01-20',
      assetCost: 340000,
      installationCivilCost: 25000,
      panelAccessoriesCost: 35000,
      alternatorMakeModel: 'Crompton Greaves 30KVA',
      phaseVoltage: '3 Phase, 415V, 50Hz',
      warrantyPeriod: '24 Months',
      batterySpec: 'Exide 12V 100Ah',
      mainTankCapacity: 250,
      hasExternalTank: false,
    },
    {
      id: 'g-velur',
      clientId: 'lic-salem',
      siteName: 'Paramathivelur Office', // P.Velur
      siteAddress: 'Near Bus Stand, Paramathivelur - 638182',
      capacity: '30 KVA',
      dieselQuantityPerHour: 5.8,
      gstType: 'CGST_SGST',
      makeModel: 'Kirloskar Silent 30KVA',
      serialNumber: 'KG-30K-2022-55102',
      commissioningDate: '2022-11-05',
      assetCost: 355000,
      installationCivilCost: 28000,
      panelAccessoriesCost: 32000,
      alternatorMakeModel: 'Stamford 30KVA',
      phaseVoltage: '3 Phase, 415V, 50Hz',
      warrantyPeriod: '24 Months',
      batterySpec: 'Exide 12V 100Ah',
      mainTankCapacity: 250,
      hasExternalTank: false,
    },
    {
      id: 'g-komarapalayam',
      clientId: 'lic-salem',
      siteName: 'Komarapalayam LIC Branch Office',
      capacity: '30 KVA',
      dieselQuantityPerHour: 5.8,
      gstType: 'CGST_SGST',
    },
    {
      id: 'g-salem-clia',
      clientId: 'lic-salem',
      siteName: 'Salem CLIA Office',
      capacity: '20 KVA',
      dieselQuantityPerHour: 3.8,
      gstType: 'CGST_SGST',
    },

    // Kottayam DO Sites
    {
      id: 'g-thiruvella',
      clientId: 'lic-kottayam',
      siteName: 'Thiruvella LIC Branch Office',
      capacity: '125 KVA',
      dieselQuantityPerHour: 21.4,
      gstType: 'IGST',
    },
    {
      id: 'g-changanachery',
      clientId: 'lic-kottayam',
      siteName: 'Changanachery Branch Office',
      capacity: '30 KVA',
      dieselQuantityPerHour: 5.8,
      gstType: 'IGST',
    },
    {
      id: 'g-vandiperiyar',
      clientId: 'lic-kottayam',
      siteName: 'Vandiperiyar Branch Office',
      capacity: '30 KVA',
      dieselQuantityPerHour: 5.8,
      gstType: 'IGST',
    },
    {
      id: 'g-charamoodu',
      clientId: 'lic-kottayam',
      siteName: 'Charamoodu Office',
      capacity: '15 KVA',
      dieselQuantityPerHour: 3.0,
      gstType: 'IGST',
    },
    {
      id: 'g-kozhenchery',
      clientId: 'lic-kottayam',
      siteName: 'Kozhenchery Office',
      capacity: '15 KVA',
      dieselQuantityPerHour: 3.0,
      gstType: 'IGST',
    },
    {
      id: 'g-kadampanad',
      clientId: 'lic-kottayam',
      siteName: 'Kadampanad Office',
      capacity: '15 KVA',
      dieselQuantityPerHour: 3.0,
      gstType: 'IGST',
    },
    {
      id: 'g-thiruvella-clia',
      clientId: 'lic-kottayam',
      siteName: 'Thiruvella CLIA Office',
      capacity: '15 KVA',
      dieselQuantityPerHour: 3.0,
      gstType: 'IGST',
    },
    {
      id: 'g-mallapally',
      clientId: 'lic-kottayam',
      siteName: 'Mallapally Office',
      capacity: '15 KVA',
      dieselQuantityPerHour: 3.0,
      gstType: 'IGST',
    },
    {
      id: 'g-cheruthoni',
      clientId: 'lic-kottayam',
      siteName: 'Cheruthoni Office',
      capacity: '15 KVA',
      dieselQuantityPerHour: 3.0,
      gstType: 'IGST',
    },
    {
      id: 'g-adimali',
      clientId: 'lic-kottayam',
      siteName: 'Adimali Office',
      capacity: '82.5 KVA',
      dieselQuantityPerHour: 13.8,
      gstType: 'IGST',
    },
  ],
  zonePrices: [
    // Salem DO Price sub-zones (Apr 2026)
    {
      id: 'zp-salem',
      zoneName: 'Salem Area',
      monthKey: '2026-04',
      price1st: 93.44,
      priceLast: 93.26,
      averagePrice: 93.35,
    },
    {
      id: 'zp-namakkal',
      zoneName: 'Namakkal Area',
      monthKey: '2026-04',
      price1st: 93.06,
      priceLast: 93.06,
      averagePrice: 93.06,
    },
    // Kottayam DO Price sub-zones (Apr 2026)
    {
      id: 'zp-pathanam',
      zoneName: 'Pathanam Area',
      monthKey: '2026-04',
      price1st: 95.29,
      priceLast: 95.71,
      averagePrice: 95.50,
    },
    {
      id: 'zp-kottayam-area',
      zoneName: 'Kottayam Area',
      monthKey: '2026-04',
      price1st: 95.44,
      priceLast: 95.14,
      averagePrice: 95.29,
    },
    {
      id: 'zp-idukki',
      zoneName: 'Idukki Area',
      monthKey: '2026-04',
      price1st: 94.87,
      priceLast: 95.61,
      averagePrice: 95.24,
    },
    {
      id: 'zp-alapuzha',
      zoneName: 'Alapuzha Area',
      monthKey: '2026-04',
      price1st: 94.96,
      priceLast: 94.96,
      averagePrice: 94.96,
    },
  ],
  siteLogs: [
    // Seeding log books for April 2026
    // Namakkal (total clock 00:54 Hrs)
    {
      id: 'log-namakkal',
      gensetId: 'g-namakkal',
      monthKey: '2026-04',
      startMeter: '933.7',
      endMeter: '934.6',
      billNo: 'Eng/26-27/0027',
      billDate: '2026-05-01',
      entries: [
        { id: '1', startTime: '10:00', endTime: '10:18', durationMinutes: 18 },
        { id: '2', startTime: '01:10', endTime: '01:28', durationMinutes: 18 },
        { id: '3', startTime: '02:00', endTime: '02:12', durationMinutes: 12 },
        { id: '4', startTime: '03:00', endTime: '03:06', durationMinutes: 6 },
      ],
      fuelOpeningStock: 120,
      fuelClosingStock: 95,
      fuelPurchases: [
        { id: 'p-nam-1', date: '2026-04-05', quantity: 80, rate: 93.35, tank: 'Main', invoiceNo: 'INV-1001' }
      ]
    },
    // Salem North (total clock 01:00 Hrs)
    {
      id: 'log-salem-north',
      gensetId: 'g-salem-north',
      monthKey: '2026-04',
      startMeter: '1260.0',
      endMeter: '1261.0',
      billNo: 'Eng/26-27/0028',
      billDate: '2026-05-01',
      entries: [
        { id: '1', startTime: '03:00', endTime: '03:50', durationMinutes: 50 },
        { id: '2', startTime: '11:10', endTime: '11:20', durationMinutes: 10 },
      ],
      fuelOpeningStock: 150,
      fuelClosingStock: 110,
      fuelPurchases: [
        { id: 'p-sal-1', date: '2026-04-10', quantity: 100, rate: 94.96, tank: 'Main', invoiceNo: 'INV-1002' }
      ]
    },
    // Rasipuram
    {
      id: 'log-rasipuram',
      gensetId: 'g-rasipuram',
      monthKey: '2026-04',
      startMeter: '3465.9',
      endMeter: '3467.2',
      billNo: 'Eng/26-27/0029',
      billDate: '2026-05-01',
      entries: [
        { id: '1', startTime: '03:00', endTime: '03:30', durationMinutes: 30 },
        { id: '2', startTime: '11:30', endTime: '12:00', durationMinutes: 30 },
        { id: '3', startTime: '16:40', endTime: '17:10', durationMinutes: 30 },
      ],
      fuelOpeningStock: 80,
      fuelClosingStock: 60,
      fuelPurchases: [
        { id: 'p-ras-1', date: '2026-04-12', quantity: 50, rate: 93.35, tank: 'Main', invoiceNo: 'INV-1003' }
      ]
    },
    // Velur (P.Velur) (total clock 09:30)
    {
      id: 'log-velur',
      gensetId: 'g-velur',
      monthKey: '2026-04',
      startMeter: '574.3',
      endMeter: '582.5',
      billNo: 'Eng/26-27/0030',
      billDate: '2026-05-01',
      entries: [
        { id: '1', startTime: '09:20', endTime: '09:35', durationMinutes: 15 },
        { id: '2', startTime: '05:50', endTime: '06:30', durationMinutes: 40 },
        { id: '3', startTime: '10:50', endTime: '11:25', durationMinutes: 35 },
        { id: '4', startTime: '10:05', endTime: '10:40', durationMinutes: 35 },
        { id: '5', startTime: '07:50', endTime: '08:10', durationMinutes: 20 },
        { id: '6', startTime: '09:35', endTime: '09:40', durationMinutes: 5 },
        { id: '7', startTime: '10:10', endTime: '11:25', durationMinutes: 75 },
        { id: '8', startTime: '02:30', endTime: '04:45', durationMinutes: 135 },
        { id: '9', startTime: '06:00', endTime: '06:15', durationMinutes: 15 },
        { id: '10', startTime: '05:15', endTime: '06:00', durationMinutes: 45 },
        { id: '11', startTime: '11:06', endTime: '11:20', durationMinutes: 14 },
        { id: '12', startTime: '05:15', endTime: '06:00', durationMinutes: 45 },
        { id: '13', startTime: '11:06', endTime: '11:30', durationMinutes: 24 },
        { id: '14', startTime: '11:06', endTime: '11:20', durationMinutes: 14 },
        { id: '15', startTime: '12:31', endTime: '12:51', durationMinutes: 20 },
        { id: '16', startTime: '05:30', endTime: '05:53', durationMinutes: 23 },
        { id: '17', startTime: '05:10', endTime: '05:20', durationMinutes: 10 },
      ],
      fuelOpeningStock: 200,
      fuelClosingStock: 150,
      fuelPurchases: [
        { id: 'p-vel-1', date: '2026-04-15', quantity: 120, rate: 93.35, tank: 'Main', invoiceNo: 'INV-1004' }
      ]
    },
    // Komarapalayam
    {
      id: 'log-komarapalayam',
      gensetId: 'g-komarapalayam',
      monthKey: '2026-04',
      startMeter: '900.3',
      endMeter: '902.0',
      billNo: 'Eng/26-27/0031',
      billDate: '2026-05-01',
      entries: [
        { id: '1', startTime: '02:35', endTime: '03:00', durationMinutes: 25 },
        { id: '2', startTime: '05:35', endTime: '05:40', durationMinutes: 5 },
        { id: '3', startTime: '11:20', endTime: '11:55', durationMinutes: 35 },
        { id: '4', startTime: '12:10', endTime: '12:35', durationMinutes: 25 },
      ],
    },
    // Salem CLIA
    {
      id: 'log-salem-clia',
      gensetId: 'g-salem-clia',
      monthKey: '2026-04',
      startMeter: '1218.4',
      endMeter: '1218.7',
      billNo: 'Eng/26-27/0032',
      billDate: '2026-05-01',
      entries: [
        { id: '1', startTime: '10:00', endTime: '10:15', durationMinutes: 15 },
      ],
    },

    // Thiruvella (total clock 08:50)
    {
      id: 'log-thiruvella',
      gensetId: 'g-thiruvella',
      monthKey: '2026-04',
      startMeter: '197:09',
      endMeter: '205:59',
      billNo: 'Eng/26-27/0033',
      billDate: '2026-05-01',
      entries: [
        { id: '1', startTime: '10:00', endTime: '17:43', durationMinutes: 463 },
        { id: '2', startTime: '11:00', endTime: '12:07', durationMinutes: 67 },
      ],
      fuelOpeningStock: 180,
      fuelClosingStock: 130,
      fuelPurchases: [
        { id: 'p-thi-1', date: '2026-04-18', quantity: 90, rate: 94.20, tank: 'Main', invoiceNo: 'INV-1005' }
      ]
    },
    // Changanachery (total clock 05:24)
    {
      id: 'log-changanachery',
      gensetId: 'g-changanachery',
      monthKey: '2026-04',
      startMeter: '194:03',
      endMeter: '199:27',
      billNo: 'Eng/26-27/0034',
      billDate: '2026-05-01',
      entries: [
        { id: '1', startTime: '02:30', endTime: '04:30', durationMinutes: 120 },
        { id: '2', startTime: '10:30', endTime: '12:23', durationMinutes: 113 },
        { id: '3', startTime: '03:00', endTime: '04:31', durationMinutes: 91 },
      ],
    },
    // Vandiperiyar (total clock 06:03)
    {
      id: 'log-vandiperiyar',
      gensetId: 'g-vandiperiyar',
      monthKey: '2026-04',
      startMeter: '376:13',
      endMeter: '382:16',
      billNo: 'Eng/26-27/0035',
      billDate: '2026-05-01',
      entries: [
        { id: '1', startTime: '04:10', endTime: '04:33', durationMinutes: 23 },
        { id: '2', startTime: '02:20', endTime: '02:30', durationMinutes: 10 },
        { id: '3', startTime: '11:33', endTime: '12:10', durationMinutes: 37 },
        { id: '4', startTime: '09:35', endTime: '13:07', durationMinutes: 212 },
        { id: '5', startTime: '02:30', endTime: '02:59', durationMinutes: 29 },
        { id: '6', startTime: '02:25', endTime: '03:17', durationMinutes: 52 },
      ],
    },
    // Charamoodu
    {
      id: 'log-charamoodu',
      gensetId: 'g-charamoodu',
      monthKey: '2026-04',
      startMeter: '422:09',
      endMeter: '424:52',
      billNo: 'Eng/26-27/0036',
      billDate: '2026-05-01',
      entries: [
        { id: '1', startTime: '11:39', endTime: '12:45', durationMinutes: 66 },
        { id: '2', startTime: '10:45', endTime: '11:43', durationMinutes: 58 },
        { id: '3', startTime: '09:50', endTime: '10:29', durationMinutes: 39 },
      ],
    },
    // Kozhenchery
    {
      id: 'log-kozhenchery',
      gensetId: 'g-kozhenchery',
      monthKey: '2026-04',
      startMeter: '239:57',
      endMeter: '243:19',
      billNo: 'Eng/26-27/0037',
      billDate: '2026-05-01',
      entries: [
        { id: '1', startTime: '03:48', endTime: '07:10', durationMinutes: 202 },
      ],
    },
    // Kadampanad
    {
      id: 'log-kadampanad',
      gensetId: 'g-kadampanad',
      monthKey: '2026-04',
      startMeter: '132:16',
      endMeter: '133:33',
      billNo: 'Eng/26-27/0038',
      billDate: '2026-05-01',
      entries: [
        { id: '1', startTime: '11:00', endTime: '11:30', durationMinutes: 30 },
        { id: '2', startTime: '01:00', endTime: '01:47', durationMinutes: 47 },
      ],
    },
    // Thiruvella CLIA
    {
      id: 'log-thiruvella-clia',
      gensetId: 'g-thiruvella-clia',
      monthKey: '2026-04',
      startMeter: '98:03',
      endMeter: '99:54',
      billNo: 'Eng/26-27/0039',
      billDate: '2026-05-01',
      entries: [
        { id: '1', startTime: '10:00', endTime: '10:01', durationMinutes: 1 },
        { id: '2', startTime: '11:00', endTime: '11:26', durationMinutes: 26 },
        { id: '3', startTime: '03:00', endTime: '03:53', durationMinutes: 53 },
        { id: '4', startTime: '04:02', endTime: '04:03', durationMinutes: 1 },
        { id: '5', startTime: '10:30', endTime: '11:00', durationMinutes: 30 },
      ],
    },
    // Mallapally
    {
      id: 'log-mallapally',
      gensetId: 'g-mallapally',
      monthKey: '2026-04',
      startMeter: '361:48',
      endMeter: '365:38',
      billNo: 'Eng/26-27/0040',
      billDate: '2026-05-01',
      entries: [
        { id: '1', startTime: '02:20', endTime: '02:40', durationMinutes: 20 },
        { id: '2', startTime: '04:33', endTime: '05:06', durationMinutes: 33 },
        { id: '3', startTime: '11:30', endTime: '12:25', durationMinutes: 55 },
        { id: '4', startTime: '03:33', endTime: '05:35', durationMinutes: 122 },
      ],
    },
    // Cheruthoni
    {
      id: 'log-cheruthoni',
      gensetId: 'g-cheruthoni',
      monthKey: '2026-04',
      startMeter: '344:15',
      endMeter: '344:15',
      billNo: 'Eng/26-27/0041',
      billDate: '2026-05-01',
      entries: [
        { id: '1', startTime: '04:00', endTime: '04:14', durationMinutes: 14 },
      ],
    },
    // Adimali
    {
      id: 'log-adimali',
      gensetId: 'g-adimali',
      monthKey: '2026-04',
      startMeter: '269:58',
      endMeter: '276:34',
      billNo: 'Eng/26-27/0042',
      billDate: '2026-05-01',
      entries: [
        { id: '1', startTime: '11:57', endTime: '12:35', durationMinutes: 38 },
        { id: '2', startTime: '03:15', endTime: '04:37', durationMinutes: 82 },
        { id: '3', startTime: '10:37', endTime: '11:25', durationMinutes: 48 },
        { id: '4', startTime: '12:16', endTime: '13:30', durationMinutes: 74 },
        { id: '5', startTime: '02:37', endTime: '03:40', durationMinutes: 63 },
        { id: '6', startTime: '03:40', endTime: '04:52', durationMinutes: 72 },
        { id: '7', startTime: '03:32', endTime: '03:51', durationMinutes: 19 },
      ],
    },
  ],
  departments: [
    { id: 'dept-eng', name: 'Engineering', description: 'Core engineers for site setup and inspections' },
    { id: 'dept-serv', name: 'Maintenance & Service', description: 'Genset servicing, running operations, and refuelling' },
    { id: 'dept-hr', name: 'Human Resources', description: 'Staffing, recruiting, and office environment' },
    { id: 'dept-admin', name: 'Administration', description: 'Office admin and operations' },
    { id: 'dept-fin', name: 'Finance & Billing', description: 'Client billing, invoices, payments, and bookkeeping' }
  ],
  designations: [
    { id: 'desg-mgr', name: 'Manager', description: 'Overall operations manager' },
    { id: 'desg-eng', name: 'Site Engineer', description: 'Designated Field Engineer' },
    { id: 'desg-tech-sr', name: 'Senior Technician', description: 'Lead generator electrician and mechanic' },
    { id: 'desg-tech', name: 'Technician', description: 'Field generator operator' },
    { id: 'desg-staff', name: 'Office Staff', description: 'Administrative or log clerical duties' }
  ],
  employees: [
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
      status: 'active',
      role: 'operator',
      assignedSiteId: 'site-namakkal',
      username: 'karthik',
      password: 'operator123'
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
      status: 'active',
      role: 'admin',
      username: 'meenakshi',
      password: 'admin123'
    }
  ],
  contracts: [
    {
      id: 'ct-rasipuram',
      siteId: 'g-rasipuram',
      siteName: 'Rasipuram LIC Branch Office',
      doName: 'Salem DO',
      gensetCapacity: '30 KVA',
      fuelType: 'with_fuel',
      startDate: '2025-08-01',
      endDate: '2028-07-31',
      monthlyRent: 7277,
      overtimeCharges: 150,
      dieselLitersPerHour: 5.8,
      operatorOtAllowance: 50,
      status: 'active',
      historicalRates: [
        { id: 'hr-rasi-1', fromDate: '2019-07-11', toDate: '2022-07-10', rent: 6300 },
        { id: 'hr-rasi-2', fromDate: '2022-08-02', toDate: '2025-08-01', rent: 6930 }
      ],
      notes: 'Standard lease contract for Rasipuram Branch generator.',
      createdAt: '2025-08-01T10:00:00Z'
    },
    {
      id: 'ct-salem-clia',
      siteId: 'g-salem-clia',
      siteName: 'Salem CLIA Office',
      doName: 'Salem DO',
      gensetCapacity: '20 KVA',
      fuelType: 'with_fuel',
      startDate: '2025-08-01',
      endDate: '2028-07-31',
      monthlyRent: 5775,
      overtimeCharges: 150,
      dieselLitersPerHour: 3.8,
      operatorOtAllowance: 50,
      status: 'active',
      historicalRates: [
        { id: 'hr-clia-1', fromDate: '2019-07-13', toDate: '2022-07-12', rent: 5000 },
        { id: 'hr-clia-2', fromDate: '2022-08-02', toDate: '2025-08-01', rent: 5500 }
      ],
      notes: 'Special CLIA center power backup contract terms.',
      createdAt: '2025-08-01T11:00:00Z'
    },
    {
      id: 'ct-salem-north',
      siteId: 'g-salem-north',
      siteName: 'Salem North Office',
      doName: 'Salem DO',
      gensetCapacity: '100 KVA',
      fuelType: 'with_fuel',
      startDate: '2025-08-01',
      endDate: '2028-07-31',
      monthlyRent: 13483,
      overtimeCharges: 150,
      dieselLitersPerHour: 16.9,
      operatorOtAllowance: 50,
      status: 'active',
      historicalRates: [
        { id: 'hr-snorth-1', fromDate: '2019-07-23', toDate: '2022-07-22', rent: 11900 },
        { id: 'hr-snorth-2', fromDate: '2022-08-02', toDate: '2025-08-01', rent: 13090 }
      ],
      notes: 'High capacity generator lease for Salem North zone.',
      createdAt: '2025-08-01T12:00:00Z'
    },
    {
      id: 'ct-komarapalayam',
      siteId: 'g-komarapalayam',
      siteName: 'Komarapalayam Branch',
      doName: 'Salem DO',
      gensetCapacity: '30 KVA',
      fuelType: 'with_fuel',
      startDate: '2025-08-01',
      endDate: '2028-07-31',
      monthlyRent: 7277,
      overtimeCharges: 150,
      dieselLitersPerHour: 5.8,
      operatorOtAllowance: 50,
      status: 'active',
      historicalRates: [
        { id: 'hr-kom-1', fromDate: '2019-08-02', toDate: '2022-08-01', rent: 6300 },
        { id: 'hr-kom-2', fromDate: '2022-08-02', toDate: '2025-08-01', rent: 6930 }
      ],
      notes: 'Standard lease contract for Komarapalayam Branch.',
      createdAt: '2025-08-01T13:00:00Z'
    },
    {
      id: 'ct-paramathi',
      siteId: 'g-paramathi',
      siteName: 'Paramathi Velur Office',
      doName: 'Salem DO',
      gensetCapacity: '30 KVA',
      fuelType: 'with_fuel',
      startDate: '2025-08-01',
      endDate: '2028-07-31',
      monthlyRent: 6930,
      overtimeCharges: 150,
      dieselLitersPerHour: 5.8,
      operatorOtAllowance: 50,
      status: 'active',
      historicalRates: [
        { id: 'hr-par-1', fromDate: '2019-08-09', toDate: '2022-08-08', rent: 6000 },
        { id: 'hr-par-2', fromDate: '2022-08-02', toDate: '2025-08-01', rent: 6605 }
      ],
      notes: 'Paramathi Velur rental parameters with operator oversight.',
      createdAt: '2025-08-01T14:00:00Z'
    },
    {
      id: 'ct-namakkal',
      siteId: 'g-namakkal',
      siteName: 'Namakkal BO Office',
      doName: 'Salem DO',
      gensetCapacity: '100 KVA',
      fuelType: 'with_fuel',
      startDate: '2025-11-01',
      endDate: '2028-10-30',
      monthlyRent: 14163,
      overtimeCharges: 150,
      dieselLitersPerHour: 16.9,
      operatorOtAllowance: 50,
      status: 'active',
      historicalRates: [
        { id: 'hr-nam-1', fromDate: '2019-10-20', toDate: '2022-10-19', rent: 12500 },
        { id: 'hr-nam-2', fromDate: '2022-10-02', toDate: '2025-10-01', rent: 13750 }
      ],
      notes: 'Standard lease contract for Namakkal BO generator.',
      createdAt: '2025-11-01T09:00:00Z'
    },
    {
      id: 'ct-thiruvella',
      siteId: 'g-thiruvella',
      siteName: 'Thiruvella LIC Branch Office',
      doName: 'Kottayam DO',
      gensetCapacity: '125 KVA',
      fuelType: 'with_fuel',
      startDate: '2024-01-29',
      endDate: '2027-01-28',
      monthlyRent: 14200,
      overtimeCharges: 250,
      dieselLitersPerHour: 21.4,
      operatorOtAllowance: 100,
      status: 'active',
      historicalRates: [
        { id: 'hr-thiru-1', fromDate: '2021-01-29', toDate: '2024-01-28', rent: 14200 }
      ],
      notes: 'High capacity generator lease for main Kottayam DO hub.',
      createdAt: '2024-01-29T09:00:00Z'
    },
    {
      id: 'ct-changanachery',
      siteId: 'g-changanachery',
      siteName: 'Changanachery Branch Office',
      doName: 'Kottayam DO',
      gensetCapacity: '30 KVA',
      fuelType: 'without_fuel',
      startDate: '2024-09-21',
      endDate: '2027-09-20',
      monthlyRent: 16780,
      overtimeCharges: 0,
      dieselLitersPerHour: 5.8,
      operatorOtAllowance: 0,
      status: 'active',
      historicalRates: [
        { id: 'hr-chang-1', fromDate: '2021-09-21', toDate: '2024-09-20', rent: 16780 }
      ],
      notes: 'No overtime or operator allowance provided for this client placement.',
      createdAt: '2024-09-21T09:30:00Z'
    },
    {
      id: 'ct-vandiperiyar',
      siteId: 'g-vandiperiyar',
      siteName: 'Vandiperiyar Office',
      doName: 'Kottayam DO',
      gensetCapacity: '30 KVA',
      fuelType: 'without_fuel',
      startDate: '2024-08-09',
      endDate: '2027-08-08',
      monthlyRent: 16790,
      overtimeCharges: 0,
      dieselLitersPerHour: 5.8,
      operatorOtAllowance: 0,
      status: 'active',
      historicalRates: [
        { id: 'hr-vandi-1', fromDate: '2021-08-09', toDate: '2024-08-08', rent: 16790 }
      ],
      notes: 'Standard lease contract for Vandiperiyar generator.',
      createdAt: '2024-08-09T10:00:00Z'
    },
    {
      id: 'ct-charumoodu',
      siteId: 'g-charumoodu',
      siteName: 'Charumoodu Branch',
      doName: 'Kottayam DO',
      gensetCapacity: '15 KVA',
      fuelType: 'without_fuel',
      startDate: '2024-08-12',
      endDate: '2027-08-11',
      monthlyRent: 12590,
      overtimeCharges: 0,
      dieselLitersPerHour: 3.0,
      operatorOtAllowance: 0,
      status: 'active',
      historicalRates: [
        { id: 'hr-charu-1', fromDate: '2021-08-12', toDate: '2024-08-11', rent: 12590 }
      ],
      notes: 'Lease contract for 15 KVA generator in Charumoodu.',
      createdAt: '2024-08-12T10:30:00Z'
    },
    {
      id: 'ct-kozhenchery',
      siteId: 'g-kozhenchery',
      siteName: 'Kozhenchery Branch',
      doName: 'Kottayam DO',
      gensetCapacity: '15 KVA',
      fuelType: 'without_fuel',
      startDate: '2024-09-10',
      endDate: '2027-09-09',
      monthlyRent: 12580,
      overtimeCharges: 0,
      dieselLitersPerHour: 3.0,
      operatorOtAllowance: 0,
      status: 'active',
      historicalRates: [
        { id: 'hr-kozh-1', fromDate: '2021-09-10', toDate: '2024-09-09', rent: 12580 }
      ],
      notes: 'Lease contract for Kozhenchery Branch.',
      createdAt: '2024-09-10T11:00:00Z'
    },
    {
      id: 'ct-mallapally',
      siteId: 'g-mallapally',
      siteName: 'Mallapally Branch',
      doName: 'Kottayam DO',
      gensetCapacity: '15 KVA',
      fuelType: 'without_fuel',
      startDate: '2024-11-17',
      endDate: '2027-11-17',
      monthlyRent: 12570,
      overtimeCharges: 0,
      dieselLitersPerHour: 3.0,
      operatorOtAllowance: 0,
      status: 'active',
      historicalRates: [
        { id: 'hr-mall-1', fromDate: '2021-11-17', toDate: '2024-11-17', rent: 12570 }
      ],
      notes: 'Standard lease contract for Mallapally Branch.',
      createdAt: '2024-11-17T11:30:00Z'
    },
    {
      id: 'ct-thiruvella-clia',
      siteId: 'g-thiruvella-clia',
      siteName: 'Thiruvella CLIA SO',
      doName: 'Kottayam DO',
      gensetCapacity: '15 KVA',
      fuelType: 'without_fuel',
      startDate: '2024-10-08',
      endDate: '2027-10-08',
      monthlyRent: 12560,
      overtimeCharges: 0,
      dieselLitersPerHour: 3.0,
      operatorOtAllowance: 0,
      status: 'active',
      historicalRates: [
        { id: 'hr-thcl-1', fromDate: '2021-10-08', toDate: '2024-10-08', rent: 12560 }
      ],
      notes: 'Special satellite office backup terms for Thiruvella CLIA.',
      createdAt: '2024-10-08T12:00:00Z'
    },
    {
      id: 'ct-kadampanad',
      siteId: 'g-kadampanad',
      siteName: 'Kadampanad Branch',
      doName: 'Kottayam DO',
      gensetCapacity: '15 KVA',
      fuelType: 'without_fuel',
      startDate: '2024-08-04',
      endDate: '2027-08-03',
      monthlyRent: 12550,
      overtimeCharges: 0,
      dieselLitersPerHour: 3.0,
      operatorOtAllowance: 0,
      status: 'active',
      historicalRates: [
        { id: 'hr-kada-1', fromDate: '2021-08-04', toDate: '2024-08-03', rent: 12550 }
      ],
      notes: 'Standard lease contract for Kadampanad Branch.',
      createdAt: '2024-08-04T12:30:00Z'
    },
    {
      id: 'ct-adimali',
      siteId: 'g-adimali',
      siteName: 'Adimali Branch',
      doName: 'Kottayam DO',
      gensetCapacity: '82.5 KVA',
      fuelType: 'without_fuel',
      startDate: '2024-12-20',
      endDate: '2027-12-19',
      monthlyRent: 19870,
      overtimeCharges: 0,
      dieselLitersPerHour: 13.8,
      operatorOtAllowance: 0,
      status: 'active',
      historicalRates: [
        { id: 'hr-adi-1', fromDate: '2021-12-20', toDate: '2024-12-19', rent: 19870 }
      ],
      notes: 'Medium capacity generator lease for Adimali.',
      createdAt: '2024-12-20T13:00:00Z'
    },
    {
      id: 'ct-cheruthoni',
      siteId: 'g-cheruthoni',
      siteName: 'Cheruthoni Branch',
      doName: 'Kottayam DO',
      gensetCapacity: '15 KVA',
      fuelType: 'without_fuel',
      startDate: '2024-12-21',
      endDate: '2027-12-20',
      monthlyRent: 12630,
      overtimeCharges: 0,
      dieselLitersPerHour: 3.0,
      operatorOtAllowance: 0,
      status: 'active',
      historicalRates: [
        { id: 'hr-cher-1', fromDate: '2021-12-21', toDate: '2024-12-20', rent: 12630 }
      ],
      notes: 'Standard lease contract for Cheruthoni Branch.',
      createdAt: '2024-12-21T13:30:00Z'
    },
    {
      id: 'ct-sivakasi',
      siteId: 'g-sivakasi',
      siteName: 'Sivakasi BO Office',
      doName: 'Madurai DO',
      gensetCapacity: '100 KVA',
      fuelType: 'without_fuel',
      startDate: '2025-05-20',
      endDate: '2027-05-19',
      monthlyRent: 19650,
      overtimeCharges: 0,
      dieselLitersPerHour: 16.9,
      operatorOtAllowance: 0,
      status: 'active',
      historicalRates: [
        { id: 'hr-siv-1', fromDate: '2022-06-13', toDate: '2025-06-12', rent: 19650 }
      ],
      notes: 'Standard lease contract for Sivakasi BO generator.',
      createdAt: '2025-05-20T09:00:00Z'
    },
    {
      id: 'ct-palani',
      siteId: 'g-palani',
      siteName: 'Palani SO Office',
      doName: 'Madurai DO',
      gensetCapacity: '40 KVA',
      fuelType: 'without_fuel',
      startDate: '2025-05-20',
      endDate: '2027-05-19',
      monthlyRent: 14450,
      overtimeCharges: 0,
      dieselLitersPerHour: 7.9,
      operatorOtAllowance: 0,
      status: 'active',
      historicalRates: [
        { id: 'hr-pal-1', fromDate: '2022-06-04', toDate: '2025-05-03', rent: 14450 }
      ],
      notes: 'Standard lease contract for Palani SO generator.',
      createdAt: '2025-05-20T09:30:00Z'
    },
    {
      id: 'ct-kalayarkovil',
      siteId: 'g-kalayarkovil',
      siteName: 'Kalayarkovil SO Office',
      doName: 'Madurai DO',
      gensetCapacity: '25 KVA',
      fuelType: 'without_fuel',
      startDate: '2025-05-20',
      endDate: '2027-05-19',
      monthlyRent: 12520,
      overtimeCharges: 0,
      dieselLitersPerHour: 5.0,
      operatorOtAllowance: 0,
      status: 'active',
      historicalRates: [
        { id: 'hr-kal-1', fromDate: '2022-05-24', toDate: '2025-05-23', rent: 12520 }
      ],
      notes: 'Standard lease contract for Kalayarkovil SO generator.',
      createdAt: '2025-05-20T10:00:00Z'
    },
    {
      id: 'ct-ilayankudi',
      siteId: 'g-ilayankudi',
      siteName: 'Ilayankudi SO Office',
      doName: 'Madurai DO',
      gensetCapacity: '10 KVA',
      fuelType: 'without_fuel',
      startDate: '2025-05-20',
      endDate: '2027-05-19',
      monthlyRent: 10200,
      overtimeCharges: 0,
      dieselLitersPerHour: 2.4,
      operatorOtAllowance: 0,
      status: 'active',
      historicalRates: [
        { id: 'hr-ila-1', fromDate: '2022-05-24', toDate: '2025-05-23', rent: 10200 }
      ],
      notes: 'Lease contract for low capacity 10 KVA generator in Ilayankudi.',
      createdAt: '2025-05-20T10:30:00Z'
    }
  ],
  groups: [
    { id: 'g-a', name: 'Group A' },
    { id: 'g-b', name: 'Group B' }
  ],
  serviceRecords: [
    {
      id: 'srv-001',
      gensetId: 'g-namakkal',
      serviceDate: '2026-05-10',
      serviceType: 'regular_service',
      meterReading: '920.0',
      technicianVendor: 'Kirloskar Authorised Service Engine',
      invoiceJobCardNo: 'JC-2026-104',
      workDescription: 'Standard B-Check maintenance. Replaced lube oil filter, fuel filter primary/secondary, drained & replaced engine oil 15W40, cleaned air cleaner filter element.',
      spares: [
        { id: 'sp-1', partName: 'Lube Oil Filter Element', partNumber: 'KOEL-LF-88', quantity: 1, unitPrice: 850, totalAmount: 850 },
        { id: 'sp-2', partName: 'Fuel Filter Element Primary', partNumber: 'KOEL-FF-12', quantity: 1, unitPrice: 950, totalAmount: 950 },
        { id: 'sp-3', partName: 'Engine Oil 15W40 (Liters)', partNumber: 'VALV-15W40', quantity: 12, unitPrice: 380, totalAmount: 4560 }
      ],
      sparesCost: 6360,
      laborCost: 1500,
      otherCost: 200,
      totalCost: 8060,
      nextServiceDueMeter: '1170.0',
      nextServiceDueDate: '2026-11-10',
      status: 'completed',
      notes: 'Oil pressure nominal at 4.2 bar. No leaks found.'
    },
    {
      id: 'srv-002',
      gensetId: 'g-namakkal',
      serviceDate: '2026-06-18',
      serviceType: 'battery_change',
      meterReading: '945.5',
      technicianVendor: 'Exide Battery Dealer Madurai',
      invoiceJobCardNo: 'INV-EX-882',
      workDescription: 'Starter battery failure reported. Replaced old weak battery with new Exide Express 12V 180Ah heavy-duty DG starter battery. Terminal grease applied.',
      spares: [
        { id: 'sp-4', partName: 'Exide Express 12V 180Ah Battery', partNumber: 'EXP-180AH', quantity: 1, unitPrice: 13500, totalAmount: 13500 }
      ],
      sparesCost: 13500,
      laborCost: 500,
      otherCost: 0,
      totalCost: 14000,
      nextServiceDueMeter: '1170.0',
      nextServiceDueDate: '2028-06-18',
      status: 'completed',
      notes: 'Charging voltage verified 14.2V from alternator.'
    },
    {
      id: 'srv-003',
      gensetId: 'g-salem-north',
      serviceDate: '2026-06-05',
      serviceType: 'breakdown',
      meterReading: '612.0',
      technicianVendor: 'Southern Power Field Engineer',
      invoiceJobCardNo: 'BD-2026-012',
      workDescription: 'Emergency breakdown call: Engine hunting and sudden shutdown under full load. Diagnosed faulty AVR (Automatic Voltage Regulator) board and loose fan belt. Replaced AVR and retightened V-belt tension.',
      spares: [
        { id: 'sp-5', partName: 'AVR Voltage Controller Board', partNumber: 'AVR-SX460', quantity: 1, unitPrice: 4200, totalAmount: 4200 },
        { id: 'sp-6', partName: 'Alternator V-Belt B-62', partNumber: 'BELT-B62', quantity: 1, unitPrice: 450, totalAmount: 450 }
      ],
      sparesCost: 4650,
      laborCost: 1800,
      otherCost: 300,
      totalCost: 6750,
      nextServiceDueMeter: '862.0',
      nextServiceDueDate: '2026-12-05',
      status: 'completed',
      notes: 'Load tested on site for 45 mins. Voltage stable at 415V 3-phase.'
    }
  ]
};
