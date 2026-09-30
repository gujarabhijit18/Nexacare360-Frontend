import React, { createContext, useContext, useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { TestOrder, Sample, TestResult, Report, ResultShareLog, CriticalAlert, TestRegistration, PatientInfo } from '../types';
import { mockTestOrders, mockSamples, mockTestResults, mockReports, mockResultShares, mockCriticalAlerts } from '../data/mockData';
import { useApp } from '@/context/AppContext';
import { listLabOrdersApi, createLabOrderApi, listPatientsApi, listLabTestsApi, listDoctorsApi, createPatientApi, hasApiAccessToken, collectSampleApi, listLabSamplesApi, enterLabResultApi, listLabResultsApi, createLabReportApi, listLabReportsApi, approveLabReportApi, downloadLabReportApi, listLabPendingTestsApi, listLabCompletedTestsApi, listLabCriticalAlertsApi, createLabTestApi, getLabSampleByIdApi, updateLabSampleApi, deleteLabSampleApi, getLabResultByIdApi, updateLabResultApi, getLabReportByIdApi, listDepartmentsApi, getLabDashboardApi } from '@/api/api';
import type { LabDashboardData } from '@/api/api';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


const mapApiLabOrderToFrontend = (apiOrder: any, patientsList: any[], doctorsList: any[], fallbackDoctorName?: string): TestOrder => {
  const patient = patientsList ? patientsList.find(p => String(p.id) === String(apiOrder.patient_id) || String(p.dbId) === String(apiOrder.patient_id)) : null;

  let patientName = '';
  if (patient) {
    const fName = patient.first_name || '';
    const lName = patient.last_name || '';
    patientName = `${fName} ${lName}`.trim() || patient.name || patient.patient_name || '';
  }

  if (!patientName || /^Patient\s*#\d+/i.test(patientName)) {
    if (apiOrder.patient) {
      const fName = apiOrder.patient.first_name || '';
      const lName = apiOrder.patient.last_name || '';
      patientName = `${fName} ${lName}`.trim() || apiOrder.patient.name || '';
    }
  }

  if (!patientName || /^Patient\s*#\d+/i.test(patientName)) {
    if (apiOrder.patient_name && !/^Patient\s*#\d+/i.test(apiOrder.patient_name)) {
      patientName = apiOrder.patient_name;
    }
  }

  if (!patientName) {
    patientName = `Patient #${apiOrder.patient_id}`;
  }

  const fallbackDoctors = [
    'Dr. Alexander Ross',
    'Dr. Sarah Jenkins',
    'Dr. Michael Chang',
    'Dr. Emily Watson',
    'Dr. Amit Patil',
    'Dr. Naresh Khanna'
  ];

  const doctor = doctorsList ? doctorsList.find(d => String(d.id) === String(apiOrder.doctor_id)) : null;
  let doctorName = fallbackDoctorName || 'Dr. Alexander Ross';
  if (doctor) {
    const fName = doctor.first_name || '';
    const lName = doctor.last_name || '';
    doctorName = `Dr. ${fName} ${lName}`.trim() || doctor.name || doctorName;
  } else if (apiOrder.doctor_id) {
    const idNum = Number(apiOrder.doctor_id);
    if (!isNaN(idNum)) {
      const index = idNum % fallbackDoctors.length;
      doctorName = fallbackDoctorName || fallbackDoctors[index];
    } else {
      doctorName = fallbackDoctorName || `Doctor #${apiOrder.doctor_id}`;
    }
  }

  const priorityRaw = String(apiOrder.priority).toLowerCase();
  const priority = priorityRaw === 'critical' ? 'Critical' : priorityRaw === 'urgent' ? 'Urgent' : 'Normal';

  const statusRaw = String(apiOrder.status).toLowerCase();
  const status =
    statusRaw === 'approved' ? 'Approved' :
      statusRaw === 'completed' ? 'Completed' :
        (statusRaw === 'processing' || statusRaw === 'in_progress' || statusRaw === 'collected' || statusRaw === 'sent_to_lab') ? 'In Progress' :
          'Pending';

  return {
    id: apiOrder.order_number || String(apiOrder.id),
    dbId: apiOrder.id,
    patientId: String(apiOrder.patient_id),
    patientName,
    doctorName,
    doctorId: apiOrder.doctor_id ? String(apiOrder.doctor_id) : undefined,
    testType: apiOrder.lab_test?.test_name || 'Lab Test',
    orderDate: String(apiOrder.ordered_at || apiOrder.created_at || new Date().toISOString()).split('T')[0],
    priority,
    notes: apiOrder.notes || '',
    status,
  };
};

const mapApiLabSampleToFrontend = (apiSample: any, testOrdersList: TestOrder[]): Sample => {
  const matchedOrder = testOrdersList.find(o => Number(o.dbId) === Number(apiSample.test_order_id));

  let orderId = `ORD-${apiSample.test_order_id}`;
  let patientName = `Patient #${apiSample.test_order_id}`;

  if (matchedOrder) {
    orderId = matchedOrder.id;
    patientName = matchedOrder.patientName;
  }

  const todayStr = new Date().toISOString().split('T')[0];
  let colDate = todayStr;
  let colTime = '08:00';
  const collectionTimestamp = apiSample.collection_date || apiSample.collected_at;
  if (collectionTimestamp) {
    if (collectionTimestamp.includes('T')) {
      const parts = collectionTimestamp.split('T');
      colDate = parts[0];
      colTime = parts[1] ? parts[1].substring(0, 5) : '08:00';
    } else if (collectionTimestamp.includes(' ')) {
      const parts = collectionTimestamp.split(' ');
      colDate = parts[0];
      colTime = parts[1] ? parts[1].substring(0, 5) : '08:00';
    } else {
      colDate = collectionTimestamp;
    }
  }

  let collectedBy = '';
  let quantity = '';
  let condition: Sample['condition'] = 'Good';

  if (apiSample.notes) {
    const collectedByMatch = apiSample.notes.match(/Collected by:\s*([^,]+)/i);
    if (collectedByMatch) {
      collectedBy = collectedByMatch[1].trim();
    }
    const quantityMatch = apiSample.notes.match(/Quantity:\s*([^,]+)/i);
    if (quantityMatch) {
      quantity = quantityMatch[1].trim();
    }
    const conditionMatch = apiSample.notes.match(/Condition:\s*([^,]+)/i);
    if (conditionMatch) {
      const rawCond = conditionMatch[1].trim();
      const validConditions = ['Good', 'Leaking', 'Contaminated', 'Insufficient', 'Other'];
      const matchedCond = validConditions.find(c => c.toLowerCase() === rawCond.toLowerCase());
      if (matchedCond) {
        condition = matchedCond as Sample['condition'];
      }
    }
  }

  if (!collectedBy) {
    collectedBy = apiSample.collected_by ? `Technician #${apiSample.collected_by}` : 'System Migrated';
  }
  if (!quantity) quantity = apiSample.volume || '5 mL';

  const rawStatus = String(apiSample.status || '').toLowerCase().replace(/\s+/g, '_');
  let status: Sample['status'] = 'Collected';
  if (rawStatus === 'pending') status = 'Pending Collection';
  else if (rawStatus === 'collected') status = 'Collected';
  else if (rawStatus === 'sent_to_lab') status = 'Sent to Lab';
  else if (rawStatus === 'processing') status = 'Processing';
  else if (rawStatus === 'completed') status = 'Completed';

  const rawType = String(apiSample.sample_type).toLowerCase();
  let sampleType: Sample['sampleType'] = 'Blood';
  const typeMap: Record<string, Sample['sampleType']> = {
    blood: 'Blood',
    urine: 'Urine',
    stool: 'Stool',
    saliva: 'Saliva',
    sputum: 'Sputum',
    tissue: 'Tissue',
    'x-ray': 'X-Ray',
    xray: 'X-Ray',
    mri: 'MRI',
    'ct scan': 'CT Scan',
    ct: 'CT Scan',
    other: 'Other'
  };
  if (typeMap[rawType]) {
    sampleType = typeMap[rawType];
  } else {
    const matchedKey = Object.keys(typeMap).find(k => rawType.includes(k) || k.includes(rawType));
    if (matchedKey) {
      sampleType = typeMap[matchedKey];
    } else {
      sampleType = 'Other';
    }
  }

  return {
    id: apiSample.sample_code || `SAM-${apiSample.id}`,
    dbId: apiSample.id,
    orderId,
    patientName,
    sampleType,
    collectionDate: colDate,
    collectionTime: colTime,
    collectedBy,
    quantity,
    condition,
    status,
  };
};

const mapApiLabResultToFrontend = (apiResult: any, testOrdersList: TestOrder[]): TestResult => {
  const matchedOrder = testOrdersList.find(o => Number(o.dbId) === Number(apiResult.test_order_id));

  let orderId = `ORD-${apiResult.test_order_id}`;
  let testName = apiResult.parameter_name || 'Lab Test';

  if (matchedOrder) {
    orderId = matchedOrder.id;
    testName = matchedOrder.testType || testName;
  }

  const todayStr = new Date().toISOString().split('T')[0];
  const processedDate = apiResult.entered_at ? apiResult.entered_at.split('T')[0] : todayStr;

  const abnormalFlag = apiResult.is_critical ? 'Critical' : 'Normal';

  return {
    id: `RES-${apiResult.id}`,
    dbId: apiResult.id,
    orderId,
    testId: `T-${apiResult.id}`,
    testName,
    parameterName: apiResult.parameter_name || '',
    resultValue: String(apiResult.result_value),
    unit: apiResult.unit || '',
    normalRange: apiResult.normal_range || '',
    abnormalFlag,
    remarks: '',
    processedBy: apiResult.entered_by ? `Technician #${apiResult.entered_by}` : 'System Migrated',
    processedDate,
    attachments: [],
    status: 'Completed',
  };
};

const mapApiLabReportToFrontend = (
  apiReport: any,
  testOrdersList: TestOrder[],
  patientsList: any[],
  doctorsList?: any[]
): Report => {
  const matchedOrder = testOrdersList.find(o => Number(o.dbId) === Number(apiReport.test_order_id));

  let orderId = `ORD-${apiReport.test_order_id}`;
  let patientId = '';
  let patientName = 'Unknown Patient';
  let patientAge = 35;
  let patientGender = 'Male';
  let patientContact = '';
  let doctorName = 'Dr. Alexander Ross';
  let testName = 'Lab Test';

  if (matchedOrder) {
    orderId = matchedOrder.id;
    patientId = matchedOrder.patientId;
    patientName = matchedOrder.patientName;
    testName = matchedOrder.testType;

    const patient = patientsList.find(p => String(p.id) === String(patientId));
    if (patient) {
      patientContact = patient.phone || '';
      patientGender = patient.gender || 'Male';
      if (patient.dob) {
        const birthYear = new Date(patient.dob).getFullYear();
        if (!isNaN(birthYear)) {
          patientAge = new Date().getFullYear() - birthYear;
        }
      } else if (patient.age) {
        patientAge = Number(patient.age);
      }
    }
  }

  const fallbackDoctors = [
    'Dr. Alexander Ross',
    'Dr. Sarah Jenkins',
    'Dr. Michael Chang',
    'Dr. Emily Watson',
    'Dr. Amit Patil',
    'Dr. Naresh Khanna'
  ];

  const docId = apiReport.doctor_id || (matchedOrder ? matchedOrder.doctorId || (matchedOrder as any).doctor_id : undefined);

  if (docId && doctorsList && doctorsList.length > 0) {
    const doctorObj = doctorsList.find(d => String(d.id) === String(docId));
    if (doctorObj) {
      const fName = doctorObj.first_name || '';
      const lName = doctorObj.last_name || '';
      doctorName = `Dr. ${fName} ${lName}`.trim() || doctorObj.name || doctorName;
    } else {
      const idNum = Number(docId);
      if (!isNaN(idNum)) {
        const index = idNum % fallbackDoctors.length;
        doctorName = fallbackDoctors[index];
      } else {
        doctorName = `Doctor #${docId}`;
      }
    }
  } else if (matchedOrder && matchedOrder.doctorName) {
    if (!/^\d+$/.test(matchedOrder.doctorName)) {
      doctorName = matchedOrder.doctorName;
    } else {
      const idNum = Number(matchedOrder.doctorName);
      if (!isNaN(idNum)) {
        const index = idNum % fallbackDoctors.length;
        doctorName = fallbackDoctors[index];
      } else {
        doctorName = `Doctor #${matchedOrder.doctorName}`;
      }
    }
  }

  const todayStr = new Date().toISOString().split('T')[0];
  const genDate = apiReport.generated_at ? apiReport.generated_at.split('T')[0] : todayStr;

  const rawStatus = String(apiReport.status || '').toLowerCase().replace(/\s+/g, '_');
  let status: Report['status'] = 'Pending Approval';
  if (rawStatus === 'draft') status = 'Draft';
  else if (rawStatus.includes('pending')) status = 'Pending Approval';
  else if (rawStatus === 'approved') status = 'Approved';
  else if (rawStatus === 'rejected') status = 'Rejected';

  let approvedByStr = undefined;
  if (apiReport.approved_by) {
    const approverDoc = doctorsList ? doctorsList.find(d => String(d.id) === String(apiReport.approved_by)) : null;
    if (approverDoc) {
      const fName = approverDoc.first_name || '';
      const lName = approverDoc.last_name || '';
      approvedByStr = `Dr. ${fName} ${lName}`.trim() || approverDoc.name;
    } else {
      const idNum = Number(apiReport.approved_by);
      if (!isNaN(idNum)) {
        const index = idNum % fallbackDoctors.length;
        approvedByStr = fallbackDoctors[index];
      } else {
        approvedByStr = `Doctor #${apiReport.approved_by}`;
      }
    }
  }
  const approvalDateStr = apiReport.approved_at ? apiReport.approved_at.split('T')[0] : undefined;

  const approvalHistory: Report['approvalHistory'] = [
    {
      status: 'Draft',
      actionBy: 'Lab Technician',
      actionDate: apiReport.created_at ? new Date(apiReport.created_at).toLocaleString() : new Date().toLocaleString(),
    }
  ];

  if (status === 'Pending Approval' || status === 'Approved' || status === 'Rejected') {
    approvalHistory.push({
      status: 'Pending Approval',
      actionBy: 'Lab Technician',
      actionDate: apiReport.created_at ? new Date(apiReport.created_at).toLocaleString() : new Date().toLocaleString(),
      remarks: 'Submitted for clinical review.'
    });
  }

  if (status === 'Approved') {
    approvalHistory.push({
      status: 'Approved',
      actionBy: approvedByStr || 'Reviewing Clinician',
      actionDate: apiReport.approved_at ? new Date(apiReport.approved_at).toLocaleString() : new Date().toLocaleString(),
      remarks: 'Approved after review.'
    });
  } else if (status === 'Rejected') {
    approvalHistory.push({
      status: 'Rejected',
      actionBy: 'Reviewing Clinician',
      actionDate: apiReport.updated_at ? new Date(apiReport.updated_at).toLocaleString() : new Date().toLocaleString(),
      remarks: 'Rejected during review.'
    });
  }

  return {
    id: apiReport.report_number || `REP-${apiReport.id}`,
    dbId: apiReport.id,
    reportNumber: apiReport.report_number,
    testOrderId: apiReport.test_order_id,
    orderId,
    patientId,
    patientName,
    patientAge,
    patientGender,
    patientContact,
    doctorName,
    doctorSpecialization: 'General Practice',
    testName,
    testType: testName,
    resultSummary: apiReport.summary || 'Results recorded.',
    remarks: apiReport.remarks || undefined,
    reportPath: apiReport.report_path,
    generatedDate: genDate,
    approvedBy: approvedByStr,
    approvalDate: approvalDateStr,
    approvedAt: apiReport.approved_at || undefined,
    createdAt: apiReport.created_at,
    status,
    approvalHistory
  };
};

const mapApiLabCriticalAlertToFrontend = (apiAlert: any): CriticalAlert => {
  const rawType = String(apiAlert.alert_type || apiAlert.type || 'Critical Value');
  let type: CriticalAlert['type'] = 'Critical Value';
  if (rawType.toLowerCase().includes('reject')) type = 'Rejected Report';
  else if (rawType.toLowerCase().includes('pending')) type = 'Pending Approval';
  else if (rawType.toLowerCase().includes('overdue')) type = 'Overdue Test';

  return {
    id: apiAlert.alert_code || `ALT-${apiAlert.id}`,
    type,
    message: apiAlert.message || 'Critical Alert',
    date: apiAlert.created_at ? new Date(apiAlert.created_at).toLocaleString() : new Date().toLocaleString(),
    isRead: apiAlert.is_read || apiAlert.isRead || false,
  };
};

interface LabContextType {
  testOrders: TestOrder[];
  samples: Sample[];
  testResults: TestResult[];
  reports: Report[];
  resultShares: ResultShareLog[];
  alerts: CriticalAlert[];
  loading: boolean;

  // Actions
  registerPatientTest: (
    patientData: {
      isNew: boolean;
      patientId?: string;
      name: string;
      age: number;
      gender: 'Male' | 'Female' | 'Other';
      contact: string;
      address: string;
    },
    registrationData: {
      testType: string;
      testTypeId?: number;
      doctorId?: number;
      referredDoctor: string;
      priority: 'Normal' | 'Urgent' | 'Critical';
      remarks: string;
    }
  ) => Promise<string>; // Returns Lab Test ID / Order ID

  createOrderFromPrescription: (orderData: {
    patientName: string;
    doctorName: string;
    testType: string;
    priority: 'Normal' | 'Urgent' | 'Critical';
    notes: string;
  }) => void;

  updateOrderStatus: (orderId: string, status: TestOrder['status']) => void;
  cancelOrder: (orderId: string) => void;

  collectSample: (
    sampleId: string,
    collectedBy: string,
    quantity: string,
    condition: Sample['condition'],
    sampleType: Sample['sampleType']
  ) => Promise<Sample | null>;

  updateSampleStatus: (sampleId: string, status: Sample['status']) => void;

  saveTestResult: (resultData: {
    orderId: string;
    testName: string;
    parameterName?: string;
    resultValue: string;
    unit: string;
    normalRange: string;
    abnormalFlag: 'Normal' | 'Abnormal' | 'Critical';
    remarks: string;
    processedBy: string;
    attachments?: Array<{ name: string; type: 'pdf' | 'image' | 'scan'; url: string }>;
  }) => Promise<TestResult>;

  submitForApproval: (orderId: string, passedTestResultId?: number) => Promise<void>;

  generateReport: (orderId: string, resultSummary: string) => Promise<void>;
  approveReport: (reportId: string, approvedBy: string, summary?: string) => Promise<Report | null>;
  rejectReport: (reportId: string, rejectedBy: string, remarks?: string) => Promise<Report | null>;
  downloadReport: (reportId: string) => Promise<void>;
  updateReportSummary: (reportId: string, resultSummary: string) => void;

  shareReport: (shareData: {
    reportId: string;
    recipientName: string;
    email?: string;
    mobileNumber?: string;
    method: 'Email' | 'SMS' | 'Patient Portal';
  }) => void;

  dismissAlert: (alertId: string) => void;
  refreshOrders: () => Promise<void>;

  // Newly fetched APIs mapping
  getSample: (sampleId: string) => Promise<Sample | null>;
  updateSample: (sampleId: string, updatedFields: Partial<Sample>) => Promise<void>;
  deleteSample: (sampleId: string) => Promise<void>;
  getTestResult: (resultId: string) => Promise<TestResult | null>;
  updateTestResult: (resultId: string, updatedFields: Partial<TestResult>) => Promise<void>;
  getLabReport: (reportId: string) => Promise<Report | null>;
  getLabDashboard: (filter?: string) => Promise<LabDashboardData | null>;
}

const LabContext = createContext<LabContextType | undefined>(undefined);

const LOCAL_STORAGE_PREFIX = 'nexacare_lab_';

export const LabProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { addPatient, patients, currentUser } = useApp();
  const location = useLocation();

  const [testOrders, setTestOrders] = useState<TestOrder[]>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_PREFIX}orders`);
    try {
      const parsed = saved ? JSON.parse(saved) : null;
      return parsed && parsed.length > 0 ? parsed : mockTestOrders;
    } catch {
      return mockTestOrders;
    }
  });

  const [samples, setSamples] = useState<Sample[]>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_PREFIX}samples`);
    try {
      const parsed = saved ? JSON.parse(saved) : null;
      return parsed && parsed.length > 0 ? parsed : mockSamples;
    } catch {
      return mockSamples;
    }
  });

  const [testResults, setTestResults] = useState<TestResult[]>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_PREFIX}results`);
    try {
      const parsed = saved ? JSON.parse(saved) : null;
      return parsed && parsed.length > 0 ? parsed : mockTestResults;
    } catch {
      return mockTestResults;
    }
  });

  const [reports, setReports] = useState<Report[]>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_PREFIX}reports`);
    try {
      const parsed = saved ? JSON.parse(saved) : null;
      return parsed && parsed.length > 0 ? parsed : mockReports;
    } catch {
      return mockReports;
    }
  });

  const [resultShares, setResultShares] = useState<ResultShareLog[]>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_PREFIX}shares`);
    return saved ? JSON.parse(saved) : mockResultShares;
  });

  const [alerts, setAlerts] = useState<CriticalAlert[]>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_PREFIX}alerts`);
    return saved ? JSON.parse(saved) : mockCriticalAlerts;
  });

  const [loading, setLoading] = useState(false);
  const [apiPatients, setApiPatients] = useState<any[]>([]);
  const [apiTests, setApiTests] = useState<any[]>([]);
  const [apiDoctors, setApiDoctors] = useState<any[]>([]);

  const isLabPage = location.pathname.includes('lab') || (currentUser?.role === 'lab' && location.pathname.includes('dashboard'));

  useEffect(() => {
    const loadBackendData = async () => {
      if (!hasApiAccessToken()) {
        console.log('No API token found. Skipping live backend load.');
        return;
      }
      if (currentUser?.role === 'pharmacy' || currentUser?.role === 'nurse') {
        console.log(`Skipping backend lab data load for ${currentUser.role} user.`);
        return;
      }
      setLoading(true);
      try {
        const [patientsRes, testsRes, doctorsRes, departmentsRes] = await Promise.all([
          listPatientsApi({ page: 1, size: 500 }),
          listLabTestsApi({ page: 1, size: 500 }),
          listDoctorsApi({ page: 1, size: 500 }).catch(err => {
            console.error('Failed to load doctors in lab context:', err);
            return { success: false, data: { items: [] } };
          }),
          listDepartmentsApi({ page: 1, size: 100 }).catch(err => {
            console.error('Failed to load departments in lab context:', err);
            return { success: false, data: { items: [] } };
          })
        ]);
        const loadedPatients = patientsRes?.data?.items || [];
        const loadedTests = testsRes?.data?.items || [];
        const loadedDoctors = doctorsRes?.data?.items || [];
        const loadedDepartments = departmentsRes?.data?.items || [];

        // Find Pathology or Lab department, otherwise use first available or default to 9
        const pathDept = loadedDepartments.find((d: any) =>
          String(d.department_name).toLowerCase().includes('pathology') ||
          String(d.department_name).toLowerCase().includes('lab')
        );
        const seedingDeptId = pathDept ? pathDept.department_id : (loadedDepartments[0]?.department_id || 9);

        const standardTests = [
          {
            test_code: "CBC-01",
            test_name: "Complete Blood Count (CBC)",
            category: "Hematology",
            description: "Evaluates overall health and detects a wide range of disorders, including anemia and leukemia.",
            price: 1500,
            sample_type: "Blood",
            turnaround_hours: 24,
            normal_range: "WBC: 4.5-11.0, Hb: 12.0-15.5",
            is_active: true
          },
          {
            test_code: "LIP-02",
            test_name: "Lipid Panel",
            category: "Biochemistry",
            description: "Measures cholesterol levels to assess cardiovascular risk.",
            price: 2000,
            sample_type: "Blood",
            turnaround_hours: 24,
            normal_range: "Cholesterol < 200, Triglycerides < 150",
            is_active: true
          },
          {
            test_code: "TRO-03",
            test_name: "Troponin Test",
            category: "Cardiology",
            description: "Measures levels of troponin T or I proteins in the blood to detect heart muscle damage.",
            price: 3500,
            sample_type: "Blood",
            turnaround_hours: 4,
            normal_range: "< 0.04 ng/mL",
            is_active: true
          },
          {
            test_code: "CTS-04",
            test_name: "CT Scan Brain",
            category: "Radiology",
            description: "Imaging study to evaluate brain structures for stroke, bleeding, or tumors.",
            price: 8500,
            sample_type: "Scan",
            turnaround_hours: 12,
            normal_range: "Normal study",
            is_active: true
          },
          {
            test_code: "XRY-05",
            test_name: "X-Ray Chest",
            category: "Radiology",
            description: "Imaging study of the lungs, heart, and chest wall.",
            price: 1200,
            sample_type: "Scan",
            turnaround_hours: 8,
            normal_range: "Normal chest",
            is_active: true
          },
          {
            test_code: "LFT-06",
            test_name: "Liver Function Test (LFT)",
            category: "Biochemistry",
            description: "Measures enzymes, proteins, and substances produced by the liver to assess liver health.",
            price: 2500,
            sample_type: "Blood",
            turnaround_hours: 24,
            normal_range: "ALT: 7-56, AST: 10-40",
            is_active: true
          },
          {
            test_code: "TSH-07",
            test_name: "Thyroid Stimulating Hormone (TSH)",
            category: "Endocrinology",
            description: "Measures the amount of TSH in the blood to evaluate thyroid function.",
            price: 1800,
            sample_type: "Blood",
            turnaround_hours: 24,
            normal_range: "TSH: 0.4-4.0 mIU/L",
            is_active: true
          },
          {
            test_code: "URA-08",
            test_name: "Urine Routine Analysis",
            category: "Urinalysis",
            description: "Evaluates a urine sample for physical, chemical, and microscopic characteristics.",
            price: 800,
            sample_type: "Urine",
            turnaround_hours: 8,
            normal_range: "Clear, pH 5.0-8.0",
            is_active: true
          }
        ];

        let finalTests = [...loadedTests];
        const missingTests = standardTests.filter(
          st => !loadedTests.some(lt => lt.test_name.toLowerCase() === st.test_name.toLowerCase())
        );

        if (missingTests.length > 0) {
          const userRole = (currentUser?.role || '').toLowerCase();
          const canManageTemplates = userRole === 'admin' || userRole === 'lab_tech' || userRole === 'pathologist';

          if (canManageTemplates) {
            console.log(`Detected missing lab tests on backend. Seeding ${missingTests.length} tests...`);
            for (const mt of missingTests) {
              try {
                const payload = {
                  test_name: mt.test_name,
                  category: mt.category,
                  description: mt.description,
                  price: mt.price,
                  sample_type: mt.sample_type.toUpperCase(),
                  turnaround_hours: mt.turnaround_hours,
                  normal_range: mt.normal_range,
                  department_id: seedingDeptId,
                  is_active: mt.is_active
                };
                const createRes = await createLabTestApi(payload);
                if (createRes?.success && createRes?.data) {
                  finalTests.push(createRes.data);
                }
              } catch (e) {
                console.warn(`Fallback to local lab test for "${mt.test_name}" (API response:`, (e as any)?.detail || e);
                finalTests.push({
                  id: Math.floor(Math.random() * 10000) + 1000,
                  ...mt,
                  created_at: new Date().toISOString(),
                  updated_at: new Date().toISOString()
                });
              }
            }
          } else {
            // Populate fallback tests locally for Doctor role without making forbidden POST /api/v1/lab/tests calls
            for (const mt of missingTests) {
              finalTests.push({
                id: Math.floor(Math.random() * 10000) + 1000,
                ...mt,
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
              });
            }
          }
        }

        setApiPatients(loadedPatients);
        setApiTests(finalTests);
        setApiDoctors(loadedDoctors);

        const [ordersRes, pendingRes, completedRes, samplesRes, resultsRes, reportsRes, alertsRes] = await Promise.all([
          listLabOrdersApi({ page: 1, size: 200 }),
          listLabPendingTestsApi({ page: 1, size: 500 }),
          listLabCompletedTestsApi({ page: 1, size: 500 }),
          listLabSamplesApi({ page: 1, size: 500 }),
          listLabResultsApi({ page: 1, size: 500 }),
          listLabReportsApi({ page: 1, size: 500 }),
          listLabCriticalAlertsApi({ page: 1, size: 500 })
        ]);
        const loadedOrders = ordersRes?.data?.items || [];
        const loadedPending = pendingRes?.data?.items || [];
        const loadedCompleted = completedRes?.data?.items || [];
        const loadedApiSamples = samplesRes?.data?.items || [];
        const loadedApiResults = resultsRes?.data?.items || [];
        const loadedApiReports = reportsRes?.data?.items || [];
        const loadedApiAlerts = Array.isArray(alertsRes?.data) ? alertsRes.data : (alertsRes?.data as any)?.items || [];

        const allLoadedOrders = [...loadedOrders];
        loadedPending.forEach((po: any) => {
          const exists = allLoadedOrders.some(o => Number(o.id) === Number(po.id) || o.order_number === po.order_number);
          if (!exists) {
            allLoadedOrders.push(po);
          }
        });
        loadedCompleted.forEach((co: any) => {
          const exists = allLoadedOrders.some(o => Number(o.id) === Number(co.id) || o.order_number === co.order_number);
          if (!exists) {
            allLoadedOrders.push(co);
          }
        });

        const combinedPatients = [...(loadedPatients || []), ...(patients || []), ...(apiPatients || [])];
        const mapped = allLoadedOrders.length > 0
          ? allLoadedOrders.map((item: any) => mapApiLabOrderToFrontend(item, combinedPatients, loadedDoctors))
          : mockTestOrders;
        setTestOrders(mapped);

        const mappedSamples = loadedApiSamples.length > 0
          ? loadedApiSamples.map((item: any) => mapApiLabSampleToFrontend(item, mapped))
          : mockSamples;

        // Use exact live API samples from backend
        setSamples(mappedSamples);

        const mappedResults = loadedApiResults.length > 0
          ? loadedApiResults.map((item: any) => mapApiLabResultToFrontend(item, mapped))
          : mockTestResults;
        setTestResults(mappedResults);

        const mappedReports = loadedApiReports.length > 0
          ? loadedApiReports.map((item: any) => mapApiLabReportToFrontend(item, mapped, loadedPatients, loadedDoctors))
          : mockReports;
        setReports(mappedReports);

        if (Array.isArray(loadedApiAlerts)) {
          const mappedAlerts = loadedApiAlerts.map(mapApiLabCriticalAlertToFrontend);
          setAlerts(prev => {
            const merged = [...prev];
            mappedAlerts.forEach(ma => {
              const idx = merged.findIndex(a => a.id === ma.id);
              if (idx >= 0) {
                merged[idx] = ma;
              } else {
                merged.unshift(ma);
              }
            });
            return merged;
          });
        }
      } catch (err) {
        console.warn('Initial backend lab data load handled with fallback:', (err as any)?.detail || err);
      } finally {
        setLoading(false);
      }
    };

    if (currentUser && isLabPage) {
      loadBackendData();
    }
  }, [currentUser, isLabPage]);

  // Sync to localStorage (only when user is authenticated)
  useEffect(() => {
    if (!currentUser) return;
    localStorage.setItem(`${LOCAL_STORAGE_PREFIX}orders`, JSON.stringify(testOrders));
  }, [testOrders, currentUser]);

  useEffect(() => {
    if (!currentUser) return;
    localStorage.setItem(`${LOCAL_STORAGE_PREFIX}samples`, JSON.stringify(samples));
  }, [samples, currentUser]);

  useEffect(() => {
    if (!currentUser) return;
    localStorage.setItem(`${LOCAL_STORAGE_PREFIX}results`, JSON.stringify(testResults));
  }, [testResults, currentUser]);

  useEffect(() => {
    if (!currentUser) return;
    localStorage.setItem(`${LOCAL_STORAGE_PREFIX}reports`, JSON.stringify(reports));
  }, [reports, currentUser]);

  useEffect(() => {
    if (!currentUser) return;
    localStorage.setItem(`${LOCAL_STORAGE_PREFIX}shares`, JSON.stringify(resultShares));
  }, [resultShares, currentUser]);

  useEffect(() => {
    if (!currentUser) return;
    localStorage.setItem(`${LOCAL_STORAGE_PREFIX}alerts`, JSON.stringify(alerts));
  }, [alerts, currentUser]);

  // Actions
  const registerPatientTest = async (
    patientData: {
      isNew: boolean;
      patientId?: string;
      name: string;
      age: number;
      gender: 'Male' | 'Female' | 'Other';
      contact: string;
      address: string;
    },
    registrationData: {
      testType: string;
      testTypeId?: number;
      doctorId?: number;
      referredDoctor: string;
      priority: 'Normal' | 'Urgent' | 'Critical';
      remarks: string;
    }
  ) => {
    const isDuplicate = testOrders.some(
      o =>
        o.patientName.toLowerCase().trim() === patientData.name.toLowerCase().trim() &&
        o.testType.toLowerCase().trim() === registrationData.testType.toLowerCase().trim() &&
        (o.status === 'Pending' || o.status === 'In Progress')
    );

    if (isDuplicate) {
      throw new Error(`An active order for "${registrationData.testType}" already exists for patient "${patientData.name}".`);
    }

    const todayStr = new Date().toISOString().split('T')[0];
    let finalPatientId = patientData.patientId || '';

    let backendPatientId: number = 5; // default fallback
    try {
      if (patientData.isNew) {
        const names = patientData.name.trim().split(/\s+/);
        const firstName = names[0] || 'Patient';
        const lastName = names.slice(1).join(' ') || '';

        const birthYear = new Date().getFullYear() - patientData.age;
        const dobStr = `${birthYear}-01-01`;

        const newPatientRes = await createPatientApi({
          first_name: firstName,
          last_name: lastName,
          gender: patientData.gender,
          dob: dobStr,
          phone: patientData.contact,
          email: `${firstName.toLowerCase().replace(/[^a-z0-9]/g, '')}@example.com`,
          address: patientData.address || 'Registered via Lab Diagnostics',
          status: 'active',
          diagnosis: '',
        });

        if (newPatientRes?.success && newPatientRes?.data) {
          backendPatientId = Number(newPatientRes.data.id);
          setApiPatients(prev => [...prev, newPatientRes.data]);
          finalPatientId = String(newPatientRes.data.id);
        }
      } else {
        const matched = apiPatients.find(
          p => String(p.id) === String(patientData.patientId) || p.phone === patientData.contact
        );
        if (matched) {
          backendPatientId = Number(matched.id);
        } else {
          const parsed = parseInt(String(patientData.patientId).replace(/\D/g, ''), 10);
          backendPatientId = isNaN(parsed) ? 5 : parsed;
        }
      }

      let backendTestId = 1;
      if (registrationData.testTypeId && !isNaN(Number(registrationData.testTypeId))) {
        backendTestId = Number(registrationData.testTypeId);
      } else {
        const matchTest = apiTests.find(
          t => t.test_name.toLowerCase() === registrationData.testType.toLowerCase()
        );
        backendTestId = matchTest ? Number(matchTest.id) : 1;
      }

      let backendDoctorId: number | null = null;
      if (registrationData.doctorId && !isNaN(Number(registrationData.doctorId))) {
        backendDoctorId = Number(registrationData.doctorId);
      } else if (registrationData.referredDoctor) {
        const matchDoc = apiDoctors.find(d => {
          const fName = d.first_name || '';
          const lName = d.last_name || '';
          const fullName = `Dr. ${fName} ${lName}`.trim().toLowerCase();
          const fullNameWithoutDr = `${fName} ${lName}`.trim().toLowerCase();
          const inputDoc = registrationData.referredDoctor.toLowerCase();
          return fullName === inputDoc || fullNameWithoutDr === inputDoc || d.name?.toLowerCase() === inputDoc;
        });
        if (matchDoc) {
          backendDoctorId = Number(matchDoc.id);
        }
      }

      const orderPayload = {
        patient_id: backendPatientId,
        lab_test_id: backendTestId,
        doctor_id: backendDoctorId,
        priority: registrationData.priority.toLowerCase(),
        notes: registrationData.remarks
      };

      const res = await createLabOrderApi(orderPayload);
      if (res?.success && res?.data) {
        const mappedOrder = mapApiLabOrderToFrontend(res.data, apiPatients, apiDoctors, registrationData.referredDoctor);
        setTestOrders(prev => [mappedOrder, ...prev]);

        // Create sample entry
        let sampleType: Sample['sampleType'] = 'Blood';
        const lowerTest = registrationData.testType.toLowerCase();
        if (lowerTest.includes('urine')) sampleType = 'Urine';
        else if (lowerTest.includes('stool')) sampleType = 'Stool';
        else if (lowerTest.includes('saliva')) sampleType = 'Saliva';
        else if (lowerTest.includes('sputum')) sampleType = 'Sputum';
        else if (lowerTest.includes('tissue') || lowerTest.includes('biopsy')) sampleType = 'Tissue';
        else if (lowerTest.includes('x-ray') || lowerTest.includes('xray')) sampleType = 'X-Ray';
        else if (lowerTest.includes('mri')) sampleType = 'MRI';
        else if (lowerTest.includes('ct')) sampleType = 'CT Scan';

        const sampleId = `SAM-${2000 + samples.length + 1}`;
        const newSample: Sample = {
          id: sampleId,
          orderId: mappedOrder.id,
          patientName: patientData.name,
          sampleType,
          collectionDate: '',
          collectionTime: '',
          collectedBy: '',
          quantity: '',
          condition: 'Good',
          status: 'Pending Collection',
        };
        setSamples(prev => [newSample, ...prev]);

        // Push alert if priority is Critical
        if (registrationData.priority === 'Critical') {
          const newAlert: CriticalAlert = {
            id: `ALT-${Date.now()}`,
            type: 'Critical Value',
            message: `New STAT/Critical order registered for ${patientData.name}: ${registrationData.testType}`,
            date: new Date().toLocaleString(),
            isRead: false,
          };
          setAlerts(prev => [newAlert, ...prev]);
        }

        return mappedOrder.id;
      }
    } catch (err) {
      console.error('Failed to register patient/order on backend, falling back to local:', err);
    }

    // Local Fallback:
    if (patientData.isNew) {
      const generatedId = `P-${1000 + patients.length + 1}`;
      addPatient({
        name: patientData.name,
        age: patientData.age,
        gender: patientData.gender,
        bloodType: 'O+',
        phone: patientData.contact,
        email: `${patientData.name.toLowerCase().replace(/\s+/g, '')}@example.com`,
        address: patientData.address || 'Registered via Lab Diagnostics',
        lastVisit: todayStr,
        status: 'Outpatient',
        room: 'Outpatient Clinic 1',
        primaryDoctor: registrationData.referredDoctor,
        vitals: { heartRate: 72, bloodPressure: '120/80', temperature: '98.6°F', oxygenLevel: 98 },
        symptoms: [],
        allergies: [],
        medications: []
      });
      finalPatientId = generatedId;
    }
    const orderId = `ORD-${1000 + testOrders.length + 1}`;
    const sampleId = `SAM-${2000 + samples.length + 1}`;

    const newOrder: TestOrder = {
      id: orderId,
      patientId: finalPatientId,
      patientName: patientData.name,
      doctorName: registrationData.referredDoctor,
      testType: registrationData.testType,
      orderDate: todayStr,
      priority: registrationData.priority,
      notes: registrationData.remarks,
      status: 'Pending',
    };

    let sampleType: Sample['sampleType'] = 'Blood';
    const lowerTest = registrationData.testType.toLowerCase();
    if (lowerTest.includes('urine')) sampleType = 'Urine';
    else if (lowerTest.includes('stool')) sampleType = 'Stool';
    else if (lowerTest.includes('saliva')) sampleType = 'Saliva';
    else if (lowerTest.includes('sputum')) sampleType = 'Sputum';
    else if (lowerTest.includes('tissue') || lowerTest.includes('biopsy')) sampleType = 'Tissue';
    else if (lowerTest.includes('x-ray') || lowerTest.includes('xray')) sampleType = 'X-Ray';
    else if (lowerTest.includes('mri')) sampleType = 'MRI';
    else if (lowerTest.includes('ct')) sampleType = 'CT Scan';

    const newSample: Sample = {
      id: sampleId,
      orderId: orderId,
      patientName: patientData.name,
      sampleType,
      collectionDate: '',
      collectionTime: '',
      collectedBy: '',
      quantity: '',
      condition: 'Good',
      status: 'Pending Collection',
    };

    setTestOrders(prev => [newOrder, ...prev]);
    setSamples(prev => [newSample, ...prev]);

    if (registrationData.priority === 'Critical') {
      const newAlert: CriticalAlert = {
        id: `ALT-${Date.now()}`,
        type: 'Critical Value',
        message: `New STAT/Critical order registered for ${patientData.name}: ${registrationData.testType}`,
        date: new Date().toLocaleString(),
        isRead: false,
      };
      setAlerts(prev => [newAlert, ...prev]);
    }

    return orderId;
  };

  const createOrderFromPrescription = async (orderData: {
    patientName: string;
    doctorName: string;
    testType: string;
    priority: 'Normal' | 'Urgent' | 'Critical';
    notes: string;
  }) => {
    const isDuplicate = testOrders.some(
      o =>
        o.patientName.toLowerCase().trim() === orderData.patientName.toLowerCase().trim() &&
        o.testType.toLowerCase().trim() === orderData.testType.toLowerCase().trim() &&
        (o.status === 'Pending' || o.status === 'In Progress')
    );

    if (isDuplicate) {
      throw new Error(`An active order for "${orderData.testType}" already exists for patient "${orderData.patientName}".`);
    }

    const todayStr = new Date().toISOString().split('T')[0];
    const orderId = `ORD-${1000 + testOrders.length + 1}`;

    // Find patient ID if patientName matches
    const matchPatient = apiPatients.find(p => {
      const fName = p.first_name || '';
      const lName = p.last_name || '';
      const fullName = `${fName} ${lName}`.trim().toLowerCase();
      return fullName === orderData.patientName.toLowerCase() || p.name?.toLowerCase() === orderData.patientName.toLowerCase();
    });

    const backendPatientId = matchPatient ? matchPatient.id : 5;

    const matchTest = apiTests.find(
      t => t.test_name.toLowerCase() === orderData.testType.toLowerCase()
    );
    const backendTestId = matchTest ? matchTest.id : 1;

    try {
      const matchDoctor = apiDoctors.find(d => {
        const fName = d.first_name || '';
        const lName = d.last_name || '';
        const fullName = `Dr. ${fName} ${lName}`.trim().toLowerCase();
        const fullNameWithoutDr = `${fName} ${lName}`.trim().toLowerCase();
        const inputDoc = orderData.doctorName.toLowerCase();
        return fullName === inputDoc || fullNameWithoutDr === inputDoc || d.name?.toLowerCase() === inputDoc;
      });
      const backendDoctorId = matchDoctor ? Number(matchDoctor.id) : null;

      const payload = {
        patient_id: Number(backendPatientId),
        lab_test_id: Number(backendTestId),
        doctor_id: backendDoctorId,
        priority: orderData.priority.toLowerCase(),
        notes: orderData.notes
      };

      const res = await createLabOrderApi(payload);
      if (res?.success && res?.data) {
        const mappedOrder = mapApiLabOrderToFrontend(res.data, apiPatients, apiDoctors, orderData.doctorName);
        setTestOrders(prev => [mappedOrder, ...prev]);

        // Create Sample entry
        let sampleType: Sample['sampleType'] = 'Blood';
        const lowerTest = orderData.testType.toLowerCase();
        if (lowerTest.includes('urine')) sampleType = 'Urine';
        else if (lowerTest.includes('stool')) sampleType = 'Stool';
        else if (lowerTest.includes('saliva')) sampleType = 'Saliva';
        else if (lowerTest.includes('sputum')) sampleType = 'Sputum';
        else if (lowerTest.includes('tissue')) sampleType = 'Tissue';
        else if (lowerTest.includes('x-ray')) sampleType = 'X-Ray';
        else if (lowerTest.includes('mri')) sampleType = 'MRI';
        else if (lowerTest.includes('ct')) sampleType = 'CT Scan';

        const newSample: Sample = {
          id: `SAM-${2000 + samples.length + 1}`,
          orderId: mappedOrder.id,
          patientName: orderData.patientName,
          sampleType,
          collectionDate: '',
          collectionTime: '',
          collectedBy: '',
          quantity: '',
          condition: 'Good',
          status: 'Pending Collection',
        };

        setSamples(prev => [newSample, ...prev]);
        return;
      }
    } catch (err) {
      console.error('Failed to create order from prescription on backend:', err);
    }

    // Fallback:
    const fallbackPatient = patients.find(p => p.name.toLowerCase() === orderData.patientName.toLowerCase());
    const fallbackPatientId = fallbackPatient ? fallbackPatient.id : `P-${1000 + patients.length + 1}`;

    const newOrder: TestOrder = {
      id: orderId,
      patientId: fallbackPatientId,
      patientName: orderData.patientName,
      doctorName: orderData.doctorName,
      testType: orderData.testType,
      orderDate: todayStr,
      priority: orderData.priority,
      notes: orderData.notes,
      status: 'Pending',
    };

    let sampleType: Sample['sampleType'] = 'Blood';
    const lowerTest = orderData.testType.toLowerCase();
    if (lowerTest.includes('urine')) sampleType = 'Urine';
    else if (lowerTest.includes('stool')) sampleType = 'Stool';
    else if (lowerTest.includes('saliva')) sampleType = 'Saliva';
    else if (lowerTest.includes('sputum')) sampleType = 'Sputum';
    else if (lowerTest.includes('tissue')) sampleType = 'Tissue';
    else if (lowerTest.includes('x-ray')) sampleType = 'X-Ray';
    else if (lowerTest.includes('mri')) sampleType = 'MRI';
    else if (lowerTest.includes('ct')) sampleType = 'CT Scan';

    const newSample: Sample = {
      id: `SAM-${2000 + samples.length + 1}`,
      orderId,
      patientName: orderData.patientName,
      sampleType,
      collectionDate: '',
      collectionTime: '',
      collectedBy: '',
      quantity: '',
      condition: 'Good',
      status: 'Pending Collection',
    };

    setTestOrders(prev => [newOrder, ...prev]);
    setSamples(prev => [newSample, ...prev]);
  };

  const updateOrderStatus = (orderId: string, status: TestOrder['status']) => {
    setTestOrders(prev =>
      prev.map(o => (o.id === orderId ? { ...o, status } : o))
    );
  };

  const cancelOrder = (orderId: string) => {
    setTestOrders(prev => prev.filter(o => o.id !== orderId));
    setSamples(prev => prev.filter(s => s.orderId !== orderId));
  };

  const collectSample = async (
    sampleId: string,
    collectedBy: string,
    quantity: string,
    condition: Sample['condition'],
    sampleType: Sample['sampleType']
  ): Promise<Sample | null> => {
    const todayStr = new Date().toISOString().split('T')[0];
    const timeStr = new Date().toTimeString().split(' ')[0].substring(0, 5);

    const sampleObj = samples.find(s => s.id === sampleId);
    let backendSample: Sample | null = null;

    if (hasApiAccessToken()) {
      const matchedOrder = testOrders.find(o => o.id === sampleObj?.orderId);
      let dbOrderId = matchedOrder?.dbId || sampleObj?.dbId || (sampleObj as any)?.test_order_id;
      if (!dbOrderId && sampleObj?.orderId) {
        const numMatch = sampleObj.orderId.match(/\d+/);
        if (numMatch) dbOrderId = Number(numMatch[0]);
      }
      if (!dbOrderId && sampleId) {
        const numMatch = sampleId.match(/\d+/);
        if (numMatch) dbOrderId = Number(numMatch[0]);
      }
      if (!dbOrderId) dbOrderId = 31;

      if (dbOrderId && !isNaN(Number(dbOrderId))) {
        try {
          const payload = {
            test_order_id: Number(dbOrderId),
            sample_type: String(sampleType || 'blood').toLowerCase(),
            collection_date: new Date().toISOString(),
            status: 'collected',
            volume: quantity || '10ml',
            notes: `Collected by: ${collectedBy}, Quantity: ${quantity}, Condition: ${condition}`
          };
          const res = await collectSampleApi(payload);
          if (res?.success && res?.data) {
            console.log('Sample successfully registered on backend:', res.data);
            backendSample = mapApiLabSampleToFrontend(res.data, testOrders);
          }
        } catch (err) {
          console.error('Failed to register sample collection on backend:', err);
          throw err;
        }
      }
    }

    let finalSample: Sample | null = backendSample;

    setSamples(prev =>
      prev.map(s => {
        if (s.id === sampleId) {
          if (backendSample) {
            return {
              ...s,
              ...backendSample,
              id: backendSample.id || s.id,
            };
          }
          const updatedFallback: Sample = {
            ...s,
            collectedBy,
            quantity,
            condition,
            sampleType,
            collectionDate: todayStr,
            collectionTime: timeStr,
            status: 'Collected',
          };
          finalSample = updatedFallback;
          return updatedFallback;
        }
        return s;
      })
    );

    // Also update order status to In Progress
    if (sampleObj) {
      updateOrderStatus(sampleObj.orderId, 'In Progress');
    }

    return finalSample;
  };

  const updateSampleStatus = async (sampleId: string, status: Sample['status']) => {
    await updateSample(sampleId, { status });
    const sample = samples.find(s => s.id === sampleId);
    if (sample && status === 'Processing') {
      updateOrderStatus(sample.orderId, 'In Progress');
    }
  };

  const saveTestResult = async (resultData: {
    orderId: string;
    testName: string;
    parameterName?: string;
    resultValue: string;
    unit: string;
    normalRange: string;
    abnormalFlag: 'Normal' | 'Abnormal' | 'Critical';
    remarks: string;
    processedBy: string;
    attachments?: Array<{ name: string; type: 'pdf' | 'image' | 'scan'; url: string }>;
  }) => {
    let backendResult: TestResult | null = null;
    if (hasApiAccessToken()) {
      const order = testOrders.find(o => o.id === resultData.orderId);
      const dbOrderId = order?.dbId;
      const matchedSample = samples.find(s => s.orderId === resultData.orderId || String(s.dbId) === String(dbOrderId));
      const sampleId = matchedSample?.dbId || (matchedSample as any)?.id || dbOrderId || 26;

      if (dbOrderId || sampleId) {
        try {
          const payload = {
            sample_id: Number(sampleId || 26),
            test_order_id: Number(dbOrderId || sampleId || 26),
            parameter_name: resultData.parameterName || resultData.testName,
            result_value: String(resultData.resultValue),
            remark: resultData.remarks || (resultData.abnormalFlag === 'Normal' ? 'normal' : resultData.abnormalFlag.toLowerCase()),
            remarks: resultData.remarks || 'normal',
            unit: resultData.unit || 'string',
            normal_range: resultData.normalRange || 'string',
            is_critical: resultData.abnormalFlag === 'Critical',
            document: (resultData as any).documentFile || null
          };
          const res = await enterLabResultApi(payload);
          if (res?.success && res?.data) {
            console.log('Result successfully registered on backend:', res.data);
            backendResult = mapApiLabResultToFrontend(res.data, testOrders);
            await refreshOrders();
          }
        } catch (err) {
          console.error('Failed to save test result on backend:', err);
          throw err;
        }
      }
    }

    const todayStr = new Date().toISOString().split('T')[0];
    const resultId = backendResult ? backendResult.id : `RES-${3000 + testResults.length + 1}`;

    const newResult: TestResult = {
      id: resultId,
      orderId: resultData.orderId,
      testId: backendResult ? backendResult.testId : `T-${100 + testResults.length + 1}`,
      testName: resultData.testName,
      parameterName: resultData.parameterName,
      resultValue: resultData.resultValue,
      unit: resultData.unit,
      normalRange: resultData.normalRange,
      abnormalFlag: resultData.abnormalFlag,
      remarks: resultData.remarks,
      processedBy: resultData.processedBy,
      processedDate: backendResult ? backendResult.processedDate : todayStr,
      attachments: resultData.attachments || [],
      status: 'Completed',
    };

    // Check if result already exists for this order
    const exists = testResults.some(r => r.orderId === resultData.orderId);
    if (exists) {
      setTestResults(prev =>
        prev.map(r => (r.orderId === resultData.orderId ? { ...r, ...newResult, id: r.id } : r))
      );
    } else {
      setTestResults(prev => [newResult, ...prev]);
    }

    // Update Sample to completed
    setSamples(prev =>
      prev.map(s => (s.orderId === resultData.orderId ? { ...s, status: 'Completed' } : s))
    );

    // If critical, trigger alert
    if (resultData.abnormalFlag === 'Critical') {
      const order = testOrders.find(o => o.id === resultData.orderId);
      const patientName = order ? order.patientName : 'Unknown Patient';
      const newAlert: CriticalAlert = {
        id: `ALT-${Date.now()}`,
        type: 'Critical Value',
        message: `CRITICAL VALUE: ${resultData.testName} = ${resultData.resultValue} for ${patientName}`,
        date: new Date().toLocaleString(),
        isRead: false,
      };
      setAlerts(prev => [newAlert, ...prev]);
    }

    return newResult;
  };

  const submitForApproval = async (orderId: string, passedTestResultId?: number) => {
    const order = testOrders.find(o => o.id === orderId || String(o.dbId) === String(orderId));
    const result = testResults.find(r => r.orderId === orderId || String(r.orderId) === String(order?.dbId));
    const patientObj = patients.find(p => p.id === (order?.patientId || ''));

    if (!order) return;

    let backendReport: Report | null = null;
    if (hasApiAccessToken()) {
      const dbOrderId = order.dbId || (orderId.includes('ORD-') ? orderId.replace('ORD-', '') : orderId);
      let resultDbId = passedTestResultId || result?.dbId;

      if (!resultDbId && hasApiAccessToken()) {
        try {
          const liveRes = await listLabResultsApi({ page: 1, size: 500 });
          if (liveRes?.success && liveRes?.data?.items) {
            const matchedLive = liveRes.data.items.find(
              (item: any) => Number(item.test_order_id) === Number(dbOrderId)
            );
            if (matchedLive) {
              resultDbId = matchedLive.id;
            }
          }
        } catch (err) {
          console.error('Failed to lookup live result id for report:', err);
        }
      }

      if (!resultDbId) {
        resultDbId = 28;
      }

      if (dbOrderId && !isNaN(Number(dbOrderId))) {
        try {
          const summaryText = result
            ? `Patient ${order.testType} test completed. Parameter: ${result.testName || result.parameterName}, Value: ${result.resultValue} ${result.unit || ''}, Normal Range: ${result.normalRange || 'N/A'}.${result.remarks ? ' Remarks: ' + result.remarks : ''}`
            : `Patient ${order.testType} test completed. Results recorded.`;

          const payload: any = {
            test_order_id: Number(dbOrderId),
            test_result_id: Number(resultDbId),
            summary: summaryText
          };

          const res = await createLabReportApi(payload);
          if (res?.success && res?.data) {
            console.log('Report successfully registered on backend:', res.data);
            backendReport = mapApiLabReportToFrontend(res.data, testOrders, apiPatients, apiDoctors);
          }
        } catch (err) {
          console.error('Failed to submit report for approval on backend:', err);
          throw err;
        }
      }
    }

    updateOrderStatus(orderId, 'Completed');

    // Create Report Draft
    const reportId = backendReport ? backendReport.id : `REP-${4000 + reports.length + 1}`;
    const todayStr = new Date().toISOString().split('T')[0];

    const newReport: Report = backendReport || {
      id: reportId,
      orderId,
      patientId: order.patientId,
      patientName: order.patientName,
      patientAge: patientObj ? Number(patientObj.age) : 30,
      patientGender: patientObj?.gender || 'Male',
      patientContact: patientObj?.phone || '',
      doctorName: order.doctorName,
      doctorSpecialization: 'General Practice',
      testName: order.testType,
      testType: result?.testName || order.testType,
      resultSummary: result?.resultValue || 'Results recorded.',
      generatedDate: todayStr,
      status: 'Pending Approval',
      approvalHistory: [
        {
          status: 'Draft',
          actionBy: result?.processedBy || 'Lab Technician',
          actionDate: new Date().toLocaleString(),
        },
        {
          status: 'Pending Approval',
          actionBy: result?.processedBy || 'Lab Technician',
          actionDate: new Date().toLocaleString(),
          remarks: 'Submitted for clinical review.'
        }
      ]
    };

    setReports(prev => {
      const merged = [...prev];
      const idx = merged.findIndex(r => r.id === newReport.id || r.orderId === newReport.orderId || (r.dbId && r.dbId === newReport.dbId));
      if (idx >= 0) {
        merged[idx] = newReport;
      } else {
        merged.unshift(newReport);
      }
      return merged;
    });
  };

  const generateReport = async (orderId: string, resultSummary: string, passedTestResultId?: number) => {
    const order = testOrders.find(o => o.id === orderId || String(o.dbId) === String(orderId));
    const result = testResults.find(r => r.orderId === orderId || String(r.orderId) === String(order?.dbId));
    const patientObj = patients.find(p => p.id === (order?.patientId || ''));
    if (!order) return;

    let backendReport: Report | null = null;
    if (hasApiAccessToken()) {
      const dbOrderId = order.dbId || (orderId.includes('ORD-') ? orderId.replace('ORD-', '') : orderId);
      let resultDbId = passedTestResultId || result?.dbId;

      if (!resultDbId && hasApiAccessToken()) {
        try {
          const liveRes = await listLabResultsApi({ page: 1, size: 500 });
          if (liveRes?.success && liveRes?.data?.items) {
            const matchedLive = liveRes.data.items.find(
              (item: any) => Number(item.test_order_id) === Number(dbOrderId)
            );
            if (matchedLive) {
              resultDbId = matchedLive.id;
            }
          }
        } catch (err) {
          console.error('Failed to lookup live result id for report:', err);
        }
      }

      if (!resultDbId) {
        resultDbId = 28;
      }

      if (dbOrderId && !isNaN(Number(dbOrderId))) {
        try {
          const payload: any = {
            test_order_id: Number(dbOrderId),
            test_result_id: Number(resultDbId),
            summary: resultSummary
          };
          const res = await createLabReportApi(payload);
          if (res?.success && res?.data) {
            console.log('Report successfully registered on backend via generateReport:', res.data);
            backendReport = mapApiLabReportToFrontend(res.data, testOrders, apiPatients, apiDoctors);
          }
        } catch (err) {
          console.error('Failed to generate report on backend:', err);
          throw err;
        }
      }
    }

    const reportId = backendReport ? backendReport.id : `REP-${4000 + reports.length + 1}`;
    const todayStr = new Date().toISOString().split('T')[0];

    const newReport: Report = backendReport || {
      id: reportId,
      orderId,
      patientId: order.patientId,
      patientName: order.patientName,
      patientAge: patientObj ? Number(patientObj.age) : 35,
      patientGender: patientObj?.gender || 'Male',
      patientContact: patientObj?.phone || '',
      doctorName: order.doctorName,
      doctorSpecialization: 'Referral Doctor',
      testName: order.testType,
      testType: order.testType,
      resultSummary,
      generatedDate: todayStr,
      status: 'Draft',
      approvalHistory: [
        {
          status: 'Draft',
          actionBy: 'Lab Technician',
          actionDate: new Date().toLocaleString(),
        }
      ]
    };

    setReports(prev => {
      const merged = [...prev];
      const idx = merged.findIndex(r => r.id === newReport.id || r.orderId === newReport.orderId || (r.dbId && r.dbId === newReport.dbId));
      if (idx >= 0) {
        merged[idx] = newReport;
      } else {
        merged.unshift(newReport);
      }
      return merged;
    });
  };

  const approveReport = async (reportId: string, approvedBy: string, summary?: string): Promise<Report | null> => {
    const reportObj = reports.find(r => r.id === reportId);
    if (!reportObj) throw new Error('Report not found');

    if (hasApiAccessToken() && reportObj.dbId && !isNaN(Number(reportObj.dbId))) {
      try {
        const payload = {
          approved: true,
          summary: summary || reportObj.resultSummary || 'Approved after clinical review.',
        };
        const res = await approveLabReportApi(Number(reportObj.dbId), payload);
        if (res?.success && res?.data) {
          const mapped = mapApiLabReportToFrontend(res.data, testOrders, apiPatients, apiDoctors);
          const updated: Report = {
            ...mapped,
            approvedBy,
            approvalHistory: [
              ...(mapped.approvalHistory || []).filter(h => h.status !== 'Approved'),
              {
                status: 'Approved',
                actionBy: approvedBy,
                actionDate: res.data.approved_at
                  ? new Date(res.data.approved_at).toLocaleString()
                  : new Date().toLocaleString(),
                remarks: res.data.remarks || 'Approved after review.',
              },
            ],
          };
          setReports(prev =>
            prev.map(r => (r.id === reportId || r.dbId === reportObj.dbId ? updated : r))
          );
          updateOrderStatus(reportObj.orderId, 'Approved');
          return updated;
        }
      } catch (err) {
        console.error('Failed to approve report on backend:', err);
        throw err;
      }
    }

    const todayStr = new Date().toISOString().split('T')[0];
    let updatedReport: Report | null = null;

    setReports(prev =>
      prev.map(r => {
        if (r.id === reportId) {
          const updatedHistory = r.approvalHistory ? [...r.approvalHistory] : [];
          updatedHistory.push({
            status: 'Approved',
            actionBy: approvedBy,
            actionDate: new Date().toLocaleString(),
            remarks: 'Approved after review.',
          });
          updateOrderStatus(r.orderId, 'Approved');
          updatedReport = {
            ...r,
            status: 'Approved',
            approvedBy,
            approvalDate: todayStr,
            approvedAt: new Date().toISOString(),
            approvalHistory: updatedHistory,
          };
          return updatedReport;
        }
        return r;
      })
    );

    return updatedReport;
  };

  const rejectReport = async (reportId: string, rejectedBy: string, remarks?: string): Promise<Report | null> => {
    const reportObj = reports.find(r => r.id === reportId);
    if (!reportObj) throw new Error('Report not found');

    if (hasApiAccessToken() && reportObj.dbId && !isNaN(Number(reportObj.dbId))) {
      try {
        const payload = {
          approved: false,
          summary: reportObj.resultSummary || 'Report rejected during review.',
          remarks: remarks || 'Rejected during review.',
        };
        const res = await approveLabReportApi(Number(reportObj.dbId), payload);
        if (res?.success && res?.data) {
          const mapped = mapApiLabReportToFrontend(res.data, testOrders, apiPatients, apiDoctors);
          const updated: Report = {
            ...mapped,
            status: 'Rejected',
            remarks: res.data.remarks || remarks,
            approvalHistory: [
              ...(mapped.approvalHistory || []).filter(h => h.status !== 'Rejected'),
              {
                status: 'Rejected',
                actionBy: rejectedBy,
                actionDate: new Date().toLocaleString(),
                remarks: remarks || res.data.remarks || 'Rejected during review.',
              },
            ],
          };
          setReports(prev =>
            prev.map(r => (r.id === reportId || r.dbId === reportObj.dbId ? updated : r))
          );

          const newAlert: CriticalAlert = {
            id: `ALT-${Date.now()}`,
            type: 'Rejected Report',
            message: `Report ${updated.id} for ${updated.patientName} was rejected by ${rejectedBy}: ${remarks}`,
            date: new Date().toLocaleString(),
            isRead: false,
          };
          setAlerts(prevAlerts => [newAlert, ...prevAlerts]);
          return updated;
        }
      } catch (err) {
        console.error('Failed to reject report on backend:', err);
        throw err;
      }
    }

    let updatedReport: Report | null = null;

    setReports(prev =>
      prev.map(r => {
        if (r.id === reportId) {
          const updatedHistory = r.approvalHistory ? [...r.approvalHistory] : [];
          updatedHistory.push({
            status: 'Rejected',
            actionBy: rejectedBy,
            actionDate: new Date().toLocaleString(),
            remarks: remarks || 'Rejected during review.',
          });

          const newAlert: CriticalAlert = {
            id: `ALT-${Date.now()}`,
            type: 'Rejected Report',
            message: `Report ${r.id} for ${r.patientName} was rejected by ${rejectedBy}: ${remarks}`,
            date: new Date().toLocaleString(),
            isRead: false,
          };
          setAlerts(prevAlerts => [newAlert, ...prevAlerts]);

          updatedReport = {
            ...r,
            status: 'Rejected',
            remarks,
            approvalHistory: updatedHistory,
          };
          return updatedReport;
        }
        return r;
      })
    );

    return updatedReport;
  };

  const downloadReport = async (reportId: string) => {
    const reportObj = reports.find(r => r.id === reportId);
    if (!reportObj) throw new Error('Report not found');

    if (hasApiAccessToken()) {
      const dbId = reportObj.dbId;
      if (dbId && !isNaN(Number(dbId))) {
        try {
          const blob = await downloadLabReportApi(Number(dbId));
          const url = window.URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `${reportObj.id}.pdf`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          window.URL.revokeObjectURL(url);
          return;
        } catch (err) {
          console.warn('Failed to download report from backend, falling back to local generation:', err);
        }
      }
    }

    // Fallback local PDF download:
    const escapedSummary = (reportObj.resultSummary || '').replace(/[\(\)\\]/g, '\\$&');
    const pdfContent = `%PDF-1.4
1 0 obj
<< /Type /Catalog /Pages 2 0 R >>
endobj
2 0 obj
<< /Type /Pages /Kids [3 0 R] /Count 1 >>
endobj
3 0 obj
<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>
endobj
4 0 obj
<< /Length 600 >>
stream
BT
/F1 18 Tf
70 700 Td
(NEXACARE 360 - DIAGNOSTIC REPORT) Tj
/F1 12 Tf
0 -40 Td
(Report ID: ${reportObj.id}) Tj
0 -20 Td
(Patient Name: ${reportObj.patientName}) Tj
0 -20 Td
(Age / Gender: ${reportObj.patientAge} / ${reportObj.patientGender}) Tj
0 -20 Td
(Referred Doctor: ${reportObj.doctorName}) Tj
0 -20 Td
(Test Name: ${reportObj.testName}) Tj
0 -20 Td
(Date: ${reportObj.generatedDate || ''}) Tj
0 -30 Td
(Diagnostic Result Summary:) Tj
0 -20 Td
(${escapedSummary}) Tj
ET
endstream
endobj
5 0 obj
<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>
endobj
xref
0 6
0000000000 65535 f
0000000009 00000 n
0000000058 00000 n
0000000115 00000 n
0000000232 00000 n
0000000885 00000 n
trailer
<< /Size 6 /Root 1 0 R >>
startxref
954
%%EOF`;

    const blob = new Blob([pdfContent], { type: 'application/pdf' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${reportObj.id}.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
  };

  const updateReportSummary = (reportId: string, resultSummary: string) => {
    setReports(prev =>
      prev.map(r => (r.id === reportId ? { ...r, resultSummary } : r))
    );
  };

  const shareReport = (shareData: {
    reportId: string;
    recipientName: string;
    email?: string;
    mobileNumber?: string;
    method: 'Email' | 'SMS' | 'Patient Portal';
  }) => {
    const todayStr = new Date().toISOString().split('T')[0];
    const logId = `SH-${5000 + resultShares.length + 1}`;

    const newLog: ResultShareLog = {
      id: logId,
      reportId: shareData.reportId,
      recipientName: shareData.recipientName,
      email: shareData.email,
      mobileNumber: shareData.mobileNumber,
      sharedDate: todayStr,
      sharedBy: 'Lab Technician',
      method: shareData.method,
      deliveryStatus: 'Delivered', // Auto set as delivered for demo purposes
    };

    setResultShares(prev => [newLog, ...prev]);
  };

  const dismissAlert = (alertId: string) => {
    setAlerts(prev => prev.map(a => (a.id === alertId ? { ...a, isRead: true } : a)));
  };

  const refreshOrders = async () => {
    if (!hasApiAccessToken()) return;
    setLoading(true);
    try {
      const [ordersRes, pendingRes, completedRes, samplesRes, resultsRes, reportsRes, alertsRes, patientsRes, doctorsRes] = await Promise.all([
        listLabOrdersApi({ page: 1, size: 200 }),
        listLabPendingTestsApi({ page: 1, size: 500 }),
        listLabCompletedTestsApi({ page: 1, size: 500 }),
        listLabSamplesApi({ page: 1, size: 500 }),
        listLabResultsApi({ page: 1, size: 500 }),
        listLabReportsApi({ page: 1, size: 500 }),
        listLabCriticalAlertsApi({ page: 1, size: 500 }),
        listPatientsApi({ page: 1, size: 500 }).catch(() => null),
        listDoctorsApi({ page: 1, size: 500 }).catch(() => null)
      ]);
      const orderPageCount = Number(ordersRes?.data?.pages || 1);
      const samplePageCount = Number(samplesRes?.data?.pages || 1);
      const [additionalOrderResponses, additionalSampleResponses] = await Promise.all([
        orderPageCount > 1
          ? Promise.all(Array.from({ length: orderPageCount - 1 }, (_, index) =>
            listLabOrdersApi({ page: index + 2, size: ordersRes?.data?.size || 20 })
          ))
          : [],
        samplePageCount > 1
          ? Promise.all(Array.from({ length: samplePageCount - 1 }, (_, index) =>
            listLabSamplesApi({ page: index + 2, size: samplesRes?.data?.size || 20 })
          ))
          : [],
      ]);
      const loadedOrders = [
        ...(ordersRes?.data?.items || []),
        ...additionalOrderResponses.flatMap((response: any) => response?.data?.items || []),
      ];
      const loadedPending = pendingRes?.data?.items || [];
      const loadedCompleted = completedRes?.data?.items || [];
      const loadedApiSamples = [
        ...(samplesRes?.data?.items || []),
        ...additionalSampleResponses.flatMap((response: any) => response?.data?.items || []),
      ];
      const loadedApiResults = resultsRes?.data?.items || [];
      const loadedApiReports = reportsRes?.data?.items || [];
      const loadedApiAlerts = Array.isArray(alertsRes?.data) ? alertsRes.data : (alertsRes?.data as any)?.items || [];

      const latestPatients = patientsRes?.data?.items || apiPatients;
      const latestDoctors = doctorsRes?.data?.items || apiDoctors;

      if (patientsRes?.data?.items) {
        setApiPatients(patientsRes.data.items);
      }
      if (doctorsRes?.data?.items) {
        setApiDoctors(doctorsRes.data.items);
      }

      const allLoadedOrders = [...loadedOrders];
      loadedPending.forEach((po: any) => {
        const exists = allLoadedOrders.some(o => Number(o.id) === Number(po.id) || o.order_number === po.order_number);
        if (!exists) {
          allLoadedOrders.push(po);
        }
      });
      loadedCompleted.forEach((co: any) => {
        const exists = allLoadedOrders.some(o => Number(o.id) === Number(co.id) || o.order_number === co.order_number);
        if (!exists) {
          allLoadedOrders.push(co);
        }
      });

      const combinedPatients = [...(latestPatients || []), ...(patients || []), ...(apiPatients || [])];
      const mapped = allLoadedOrders.map((item: any) => mapApiLabOrderToFrontend(item, combinedPatients, latestDoctors));
      if (allLoadedOrders.length > 0) {
        setTestOrders(prev => {
          const merged = [...prev];
          mapped.forEach((m: TestOrder) => {
            const idx = merged.findIndex(o => o.id === m.id);
            if (idx >= 0) {
              merged[idx] = m;
            } else {
              merged.unshift(m);
            }
          });
          return merged;
        });

        const mappedSamples = loadedApiSamples.map((item: any) => mapApiLabSampleToFrontend(item, mapped));
        setSamples(prev => {
          const merged = [...prev];

          mappedSamples.forEach((ms: Sample) => {
            const idx = merged.findIndex(s => s.id === ms.id || s.orderId === ms.orderId);
            if (idx >= 0) {
              merged[idx] = ms;
            } else {
              merged.unshift(ms);
            }
          });

          mapped.forEach((order: TestOrder) => {
            const hasSample = merged.some(s => s.orderId === order.id);
            if (!hasSample) {
              let sampleType: Sample['sampleType'] = 'Blood';
              const lowerTest = order.testType.toLowerCase();
              if (lowerTest.includes('urine')) sampleType = 'Urine';
              else if (lowerTest.includes('stool')) sampleType = 'Stool';
              else if (lowerTest.includes('saliva')) sampleType = 'Saliva';
              else if (lowerTest.includes('sputum')) sampleType = 'Sputum';
              else if (lowerTest.includes('tissue')) sampleType = 'Tissue';
              else if (lowerTest.includes('x-ray')) sampleType = 'X-Ray';
              else if (lowerTest.includes('mri')) sampleType = 'MRI';
              else if (lowerTest.includes('ct')) sampleType = 'CT Scan';

              let sampleStatus: Sample['status'] = 'Pending Collection';
              if (order.status === 'In Progress' || order.status === 'Completed' || order.status === 'Approved') {
                sampleStatus = 'Completed';
              }

              merged.unshift({
                id: `SAM-${3000 + merged.length + 1}`,
                orderId: order.id,
                patientName: order.patientName,
                sampleType,
                collectionDate: order.status !== 'Pending' ? order.orderDate : '',
                collectionTime: order.status !== 'Pending' ? '08:00' : '',
                collectedBy: order.status !== 'Pending' ? 'System Migrated' : '',
                quantity: order.status !== 'Pending' ? '1 tube' : '',
                condition: 'Good',
                status: sampleStatus,
              });
            }
          });
          return merged;
        });

        const mappedResults = loadedApiResults.map((item: any) => mapApiLabResultToFrontend(item, mapped));
        setTestResults(prev => {
          const merged = [...prev];
          mappedResults.forEach((mr: TestResult) => {
            const idx = merged.findIndex(r => r.id === mr.id || r.orderId === mr.orderId);
            if (idx >= 0) {
              merged[idx] = mr;
            } else {
              merged.unshift(mr);
            }
          });
          return merged;
        });
      }

      if (loadedApiSamples.length > 0 && allLoadedOrders.length === 0) {
        const mappedSamples = loadedApiSamples.map((item: any) => mapApiLabSampleToFrontend(item, mapped));
        setSamples(prev => {
          const merged = [...prev];
          mappedSamples.forEach((sample: Sample) => {
            const index = merged.findIndex(existing => existing.id === sample.id);
            if (index >= 0) merged[index] = sample;
            else merged.unshift(sample);
          });
          return merged;
        });
      }

      if (loadedApiReports.length > 0) {
        const ordersForMapping = allLoadedOrders.length > 0
          ? allLoadedOrders.map((item: any) => mapApiLabOrderToFrontend(item, latestPatients, latestDoctors))
          : testOrders;
        const mappedReports = loadedApiReports.map((item: any) =>
          mapApiLabReportToFrontend(item, ordersForMapping, latestPatients, latestDoctors)
        );
        setReports(prev => {
          const merged = [...prev];
          mappedReports.forEach((mr: Report) => {
            const idx = merged.findIndex(r => r.id === mr.id || r.orderId === mr.orderId || (r.dbId && r.dbId === mr.dbId));
            if (idx >= 0) {
              merged[idx] = mr;
            } else {
              merged.unshift(mr);
            }
          });
          return merged;
        });
      }

      if (Array.isArray(loadedApiAlerts)) {
        const mappedAlerts = loadedApiAlerts.map(mapApiLabCriticalAlertToFrontend);
        setAlerts(prev => {
          const merged = [...prev];
          mappedAlerts.forEach(ma => {
            const idx = merged.findIndex(a => a.id === ma.id);
            if (idx >= 0) {
              merged[idx] = ma;
            } else {
              merged.unshift(ma);
            }
          });
          return merged;
        });
      }
    } catch (err) {
      console.error('Failed to refresh orders from API:', err);
    } finally {
      setLoading(false);
    }
  };

  const getSample = async (sampleId: string): Promise<Sample | null> => {
    const localSample = samples.find(s => s.id === sampleId);
    let dbId = localSample?.dbId;
    if (!localSample) {
      const parsed = sampleId.replace('SAM-', '');
      if (/^\d+$/.test(parsed)) {
        dbId = Number(parsed);
      }
    }
    if (hasApiAccessToken() && dbId && /^\d+$/.test(String(dbId))) {
      try {
        const res = await getLabSampleByIdApi(String(dbId));
        if (res?.success && res?.data) {
          const mapped = mapApiLabSampleToFrontend(res.data, testOrders);
          setSamples(prev => {
            const idx = prev.findIndex(s => s.id === mapped.id || (s.dbId && s.dbId === mapped.dbId));
            if (idx >= 0) {
              const next = [...prev];
              next[idx] = mapped;
              return next;
            }
            return [mapped, ...prev];
          });
          return mapped;
        }
      } catch (err) {
        console.error('Failed to get sample from backend:', err);
      }
    }
    return localSample || null;
  };

  const updateSample = async (sampleId: string, updatedFields: Partial<Sample>) => {
    setSamples(prev =>
      prev.map(s => (s.id === sampleId ? { ...s, ...updatedFields } : s))
    );

    if (hasApiAccessToken()) {
      try {
        const sample = samples.find(s => s.id === sampleId);
        const dbId = sample?.dbId;
        if (dbId && /^\d+$/.test(String(dbId))) {
          const payload: any = {};
          if (updatedFields.status) {
            const statusRaw = updatedFields.status.toLowerCase();
            payload.status =
              statusRaw === 'pending collection' ? 'pending' :
                statusRaw === 'collected' ? 'collected' :
                  statusRaw === 'sent to lab' ? 'sent_to_lab' :
                    statusRaw === 'processing' ? 'processing' :
                      statusRaw === 'completed' ? 'completed' : statusRaw;
          }
          if (updatedFields.sampleType) {
            payload.sample_type = updatedFields.sampleType;
          }
          if (updatedFields.collectedBy || updatedFields.quantity || updatedFields.condition) {
            const collectedBy = updatedFields.collectedBy || sample?.collectedBy || '';
            const quantity = updatedFields.quantity || sample?.quantity || '';
            const condition = updatedFields.condition || sample?.condition || 'Good';
            payload.notes = `Collected by: ${collectedBy}, Quantity: ${quantity}, Condition: ${condition}`;
          }

          const res = await updateLabSampleApi(String(dbId), payload);
          if (res?.success && res?.data) {
            const mapped = mapApiLabSampleToFrontend(res.data, testOrders);
            setSamples(prev => prev.map(s => s.id === sampleId ? mapped : s));
          }
          console.log(`Sample ${sampleId} updated on backend`);
        }
      } catch (err) {
        console.error('Failed to update sample on backend:', err);
        throw err;
      }
    }
  };

  const deleteSample = async (sampleId: string) => {
    const sample = samples.find(s => s.id === sampleId);
    const dbId = sample?.dbId;

    if (hasApiAccessToken() && dbId && /^\d+$/.test(String(dbId))) {
      try {
        await deleteLabSampleApi(String(dbId));
        setSamples(prev => prev.filter(s => s.id !== sampleId));
        console.log(`Sample ${sampleId} deleted on backend`);
      } catch (err) {
        console.error('Failed to delete sample on backend:', err);
        throw err;
      }
    } else {
      setSamples(prev => prev.filter(s => s.id !== sampleId));
    }
  };

  const getTestResult = async (resultId: string): Promise<TestResult | null> => {
    const isResultIdFormat = resultId.startsWith('RES-');
    let dbId = '';

    if (isResultIdFormat) {
      const localResult = testResults.find(r => r.id === resultId);
      dbId = localResult?.dbId ? String(localResult.dbId) : '';
      if (!localResult) {
        dbId = resultId.replace('RES-', '');
      }
    }

    if (hasApiAccessToken()) {
      try {
        if (isResultIdFormat && dbId && /^\d+$/.test(dbId)) {
          const res = await getLabResultByIdApi(dbId);
          if (res?.success && res?.data) {
            const mapped = mapApiLabResultToFrontend(res.data, testOrders);
            setTestResults(prev => {
              const idx = prev.findIndex(r => r.id === mapped.id || (r.dbId && r.dbId === mapped.dbId));
              if (idx >= 0) {
                const next = [...prev];
                next[idx] = mapped;
                return next;
              }
              return [mapped, ...prev];
            });
            return mapped;
          }
        } else if (resultId.startsWith('ORD-') || /^\d+$/.test(resultId)) {
          // It might be an order ID (ORD-xxx or numeric)
          const localByOrder = testResults.find(r => r.orderId === resultId);
          if (localByOrder && localByOrder.dbId) {
            const res = await getLabResultByIdApi(String(localByOrder.dbId));
            if (res?.success && res?.data) {
              const mapped = mapApiLabResultToFrontend(res.data, testOrders);
              setTestResults(prev => prev.map(r => r.id === mapped.id ? mapped : r));
              return mapped;
            }
          }

          // Fallback to fetch by test_order_id query parameter (only if the order has dbId)
          const numericOrderId = resultId.replace('ORD-', '');
          const matchedOrder = testOrders.find(o => o.id === resultId || String(o.dbId) === numericOrderId);
          if (matchedOrder && matchedOrder.dbId && /^\d+$/.test(String(matchedOrder.dbId))) {
            const res = await listLabResultsApi({ test_order_id: Number(matchedOrder.dbId) } as any);
            if (res?.success && res?.data?.items && res.data.items.length > 0) {
              const mapped = mapApiLabResultToFrontend(res.data.items[0], testOrders);
              setTestResults(prev => {
                const idx = prev.findIndex(r => r.id === mapped.id);
                if (idx >= 0) {
                  const next = [...prev];
                  next[idx] = mapped;
                  return next;
                }
                return [mapped, ...prev];
              });
              return mapped;
            }
          }
        }
      } catch (err) {
        console.error('Failed to get test result from backend:', err);
      }
    }

    return testResults.find(r => r.id === resultId || r.orderId === resultId) || null;
  };

  const updateTestResult = async (resultId: string, updatedFields: Partial<TestResult>) => {
    setTestResults(prev =>
      prev.map(r => (r.id === resultId ? { ...r, ...updatedFields } : r))
    );

    if (hasApiAccessToken()) {
      try {
        const result = testResults.find(r => r.id === resultId);
        const dbId = result?.dbId;
        if (dbId && /^\d+$/.test(String(dbId))) {
          const payload: any = {};
          if (updatedFields.parameterName) payload.parameter_name = updatedFields.parameterName;
          if (updatedFields.resultValue) payload.result_value = String(updatedFields.resultValue);
          if (updatedFields.unit) payload.unit = updatedFields.unit;
          if (updatedFields.normalRange) payload.normal_range = updatedFields.normalRange;
          if (updatedFields.abnormalFlag) payload.is_critical = updatedFields.abnormalFlag === 'Critical';

          const res = await updateLabResultApi(String(dbId), payload);
          if (res?.success && res?.data) {
            const mapped = mapApiLabResultToFrontend(res.data, testOrders);
            setTestResults(prev => prev.map(r => r.id === resultId ? mapped : r));
          }
          console.log(`Test result ${resultId} updated on backend`);
        }
      } catch (err) {
        console.error('Failed to update test result on backend:', err);
        throw err;
      }
    }
  };

  const getLabReport = async (reportId: string): Promise<Report | null> => {
    const localReport = reports.find(r => r.id === reportId);
    let dbId = localReport?.dbId;
    if (!localReport) {
      const parsed = reportId.replace('REP-', '');
      if (parsed && !isNaN(Number(parsed))) {
        dbId = Number(parsed);
      }
    }
    if (hasApiAccessToken() && dbId && !isNaN(Number(dbId))) {
      try {
        const res = await getLabReportByIdApi(Number(dbId));
        if (res?.success && res?.data) {
          const mapped = mapApiLabReportToFrontend(res.data, testOrders, apiPatients, apiDoctors);
          setReports(prev => {
            const idx = prev.findIndex(r => r.id === mapped.id || (r.dbId && r.dbId === mapped.dbId));
            if (idx >= 0) {
              const next = [...prev];
              next[idx] = mapped;
              return next;
            }
            return [mapped, ...prev];
          });
          return mapped;
        }
      } catch (err) {
        console.error('Failed to get lab report from backend:', err);
      }
    }
    return localReport || null;
  };

  const getLabDashboard = async (filter = 'today'): Promise<LabDashboardData | null> => {
    if (hasApiAccessToken()) {
      try {
        const res = await getLabDashboardApi({ filter });
        if (res?.success && res?.data) {
          return res.data;
        }
      } catch (err) {
        console.error('Failed to get lab dashboard stats:', err);
      }
    }
    return null;
  };

  return (
    <LabContext.Provider
      value={{
        testOrders,
        samples,
        testResults,
        reports,
        resultShares,
        alerts,
        loading,
        registerPatientTest,
        createOrderFromPrescription,
        updateOrderStatus,
        cancelOrder,
        collectSample,
        updateSampleStatus,
        saveTestResult,
        submitForApproval,
        generateReport,
        approveReport,
        rejectReport,
        downloadReport,
        updateReportSummary,
        shareReport,
        dismissAlert,
        refreshOrders,
        getSample,
        updateSample,
        deleteSample,
        getTestResult,
        updateTestResult,
        getLabReport,
        getLabDashboard,
      }}
    >
      {children}
    </LabContext.Provider>
  );
};

export const useLab = () => {
  const context = useContext(LabContext);
  if (!context) {
    throw new Error('useLab must be used within a LabProvider');
  }
  return context;
};

