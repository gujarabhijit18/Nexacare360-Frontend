import React, { createContext, useContext, useState, useEffect } from 'react';
import { TestOrder, Sample, TestResult, Report, ResultShareLog, CriticalAlert, TestRegistration, PatientInfo } from '../types';
import { mockTestOrders, mockSamples, mockTestResults, mockReports, mockResultShares, mockCriticalAlerts } from '../data/mockData';
import { useApp } from '@/context/AppContext';
import { listLabOrdersApi, createLabOrderApi, listPatientsApi, listLabTestsApi, createPatientApi, hasApiAccessToken, collectSampleApi } from '@/api/api';

const mapApiLabOrderToFrontend = (apiOrder: any, patientsList: any[]): TestOrder => {
  const patient = patientsList.find(p => String(p.id) === String(apiOrder.patient_id));
  let patientName = `Patient #${apiOrder.patient_id}`;
  if (patient) {
    const fName = patient.first_name || '';
    const lName = patient.last_name || '';
    patientName = `${fName} ${lName}`.trim() || patient.name || patientName;
  }

  const priorityRaw = String(apiOrder.priority).toLowerCase();
  const priority = priorityRaw === 'critical' ? 'Critical' : priorityRaw === 'urgent' ? 'Urgent' : 'Normal';

  const statusRaw = String(apiOrder.status).toLowerCase();
  const status = statusRaw === 'approved' ? 'Approved' : statusRaw === 'completed' ? 'Completed' : statusRaw === 'processing' ? 'In Progress' : 'Pending';

  return {
    id: apiOrder.order_number || String(apiOrder.id),
    dbId: apiOrder.id,
    patientId: String(apiOrder.patient_id),
    patientName,
    doctorName: apiOrder.doctor_id ? `Doctor #${apiOrder.doctor_id}` : 'Dr. Alexander Ross',
    testType: apiOrder.lab_test?.test_name || 'Lab Test',
    orderDate: String(apiOrder.ordered_at || apiOrder.created_at || new Date().toISOString()).split('T')[0],
    priority,
    notes: apiOrder.notes || '',
    status,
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
  ) => Promise<void>;
  
  updateSampleStatus: (sampleId: string, status: Sample['status']) => void;
  
  saveTestResult: (resultData: {
    orderId: string;
    testName: string;
    resultValue: string;
    unit: string;
    normalRange: string;
    abnormalFlag: 'Normal' | 'Abnormal' | 'Critical';
    remarks: string;
    processedBy: string;
    attachments?: Array<{ name: string; type: 'pdf' | 'image' | 'scan'; url: string }>;
  }) => void;

  submitForApproval: (orderId: string) => void;
  
  generateReport: (orderId: string, resultSummary: string) => void;
  approveReport: (reportId: string, approvedBy: string) => void;
  rejectReport: (reportId: string, rejectedBy: string, remarks?: string) => void;
  
  shareReport: (shareData: {
    reportId: string;
    recipientName: string;
    email?: string;
    mobileNumber?: string;
    method: 'Email' | 'SMS' | 'Patient Portal';
  }) => void;

  dismissAlert: (alertId: string) => void;
  refreshOrders: () => Promise<void>;
}

const LabContext = createContext<LabContextType | undefined>(undefined);

const LOCAL_STORAGE_PREFIX = 'nexacare_lab_';

export const LabProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { addPatient, patients } = useApp();

  const [testOrders, setTestOrders] = useState<TestOrder[]>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_PREFIX}orders`);
    return saved ? JSON.parse(saved) : mockTestOrders;
  });

  const [samples, setSamples] = useState<Sample[]>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_PREFIX}samples`);
    return saved ? JSON.parse(saved) : mockSamples;
  });

  const [testResults, setTestResults] = useState<TestResult[]>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_PREFIX}results`);
    return saved ? JSON.parse(saved) : mockTestResults;
  });

  const [reports, setReports] = useState<Report[]>(() => {
    const saved = localStorage.getItem(`${LOCAL_STORAGE_PREFIX}reports`);
    return saved ? JSON.parse(saved) : mockReports;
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

  useEffect(() => {
    const loadBackendData = async () => {
      if (!hasApiAccessToken()) {
        console.log('No API token found. Skipping live backend load.');
        return;
      }
      try {
        const [patientsRes, testsRes] = await Promise.all([
          listPatientsApi({ page: 1, size: 500 }),
          listLabTestsApi({ page: 1, size: 500 })
        ]);
        const loadedPatients = patientsRes?.data?.items || [];
        const loadedTests = testsRes?.data?.items || [];
        setApiPatients(loadedPatients);
        setApiTests(loadedTests);
        
        const ordersRes = await listLabOrdersApi({ page: 1, size: 200 });
        const loadedOrders = ordersRes?.data?.items || [];
        
        if (loadedOrders.length > 0) {
          const mapped = loadedOrders.map((item: any) => mapApiLabOrderToFrontend(item, loadedPatients));
          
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

          // Auto-generate missing sample collection entries for loaded backend orders
          setSamples(prev => {
            const merged = [...prev];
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
        }
      } catch (err) {
        console.error('Failed to load initial backend lab data:', err);
      }
    };
    
    loadBackendData();
  }, []);

  // Sync to localStorage
  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_PREFIX}orders`, JSON.stringify(testOrders));
  }, [testOrders]);

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_PREFIX}samples`, JSON.stringify(samples));
  }, [samples]);

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_PREFIX}results`, JSON.stringify(testResults));
  }, [testResults]);

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_PREFIX}reports`, JSON.stringify(reports));
  }, [reports]);

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_PREFIX}shares`, JSON.stringify(resultShares));
  }, [resultShares]);

  useEffect(() => {
    localStorage.setItem(`${LOCAL_STORAGE_PREFIX}alerts`, JSON.stringify(alerts));
  }, [alerts]);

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
      referredDoctor: string;
      priority: 'Normal' | 'Urgent' | 'Critical';
      remarks: string;
    }
  ) => {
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
          status: 'active'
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

      const matchTest = apiTests.find(
        t => t.test_name.toLowerCase() === registrationData.testType.toLowerCase()
      );
      const backendTestId = matchTest ? Number(matchTest.id) : 1;

      const orderPayload = {
        patient_id: backendPatientId,
        lab_test_id: backendTestId,
        priority: registrationData.priority.toLowerCase(),
        notes: registrationData.remarks
      };

      const res = await createLabOrderApi(orderPayload);
      if (res?.success && res?.data) {
        const mappedOrder = mapApiLabOrderToFrontend(res.data, apiPatients);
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
      const payload = {
        patient_id: Number(backendPatientId),
        lab_test_id: Number(backendTestId),
        priority: orderData.priority.toLowerCase(),
        notes: orderData.notes
      };

      const res = await createLabOrderApi(payload);
      if (res?.success && res?.data) {
        const mappedOrder = mapApiLabOrderToFrontend(res.data, apiPatients);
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
  ) => {
    const todayStr = new Date().toISOString().split('T')[0];
    const timeStr = new Date().toTimeString().split(' ')[0].substring(0, 5);

    const sampleObj = samples.find(s => s.id === sampleId);
    if (sampleObj && hasApiAccessToken()) {
      const matchedOrder = testOrders.find(o => o.id === sampleObj.orderId);
      const dbOrderId = matchedOrder?.dbId;
      if (dbOrderId && !isNaN(Number(dbOrderId))) {
        try {
          const payload = {
            test_order_id: Number(dbOrderId),
            sample_type: sampleType,
            notes: `Collected by: ${collectedBy}, Quantity: ${quantity}, Condition: ${condition}`
          };
          const res = await collectSampleApi(payload);
          if (res?.success && res?.data) {
            console.log('Sample successfully registered on backend:', res.data);
          }
        } catch (err) {
          console.error('Failed to register sample collection on backend:', err);
        }
      }
    }

    setSamples(prev =>
      prev.map(s =>
        s.id === sampleId
          ? {
              ...s,
              collectedBy,
              quantity,
              condition,
              sampleType,
              collectionDate: todayStr,
              collectionTime: timeStr,
              status: 'Collected',
            }
          : s
      )
    );

    // Also update order status to In Progress
    if (sampleObj) {
      updateOrderStatus(sampleObj.orderId, 'In Progress');
    }
  };

  const updateSampleStatus = (sampleId: string, status: Sample['status']) => {
    setSamples(prev =>
      prev.map(s => (s.id === sampleId ? { ...s, status } : s))
    );

    const sample = samples.find(s => s.id === sampleId);
    if (sample && status === 'Processing') {
      updateOrderStatus(sample.orderId, 'In Progress');
    }
  };

  const saveTestResult = (resultData: {
    orderId: string;
    testName: string;
    resultValue: string;
    unit: string;
    normalRange: string;
    abnormalFlag: 'Normal' | 'Abnormal' | 'Critical';
    remarks: string;
    processedBy: string;
    attachments?: Array<{ name: string; type: 'pdf' | 'image' | 'scan'; url: string }>;
  }) => {
    const todayStr = new Date().toISOString().split('T')[0];
    const resultId = `RES-${3000 + testResults.length + 1}`;

    const newResult: TestResult = {
      id: resultId,
      orderId: resultData.orderId,
      testId: `T-${100 + testResults.length + 1}`,
      testName: resultData.testName,
      resultValue: resultData.resultValue,
      unit: resultData.unit,
      normalRange: resultData.normalRange,
      abnormalFlag: resultData.abnormalFlag,
      remarks: resultData.remarks,
      processedBy: resultData.processedBy,
      processedDate: todayStr,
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
  };

  const submitForApproval = (orderId: string) => {
    const order = testOrders.find(o => o.id === orderId);
    const result = testResults.find(r => r.orderId === orderId);
    const patientObj = patients.find(p => p.id === (order?.patientId || ''));

    if (!order) return;

    updateOrderStatus(orderId, 'Completed');

    // Create Report Draft
    const reportId = `REP-${4000 + reports.length + 1}`;
    const todayStr = new Date().toISOString().split('T')[0];

    const newReport: Report = {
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

    setReports(prev => [newReport, ...prev]);
  };

  const generateReport = (orderId: string, resultSummary: string) => {
    const order = testOrders.find(o => o.id === orderId);
    const patientObj = patients.find(p => p.id === (order?.patientId || ''));
    if (!order) return;

    const reportId = `REP-${4000 + reports.length + 1}`;
    const todayStr = new Date().toISOString().split('T')[0];

    const newReport: Report = {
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

    setReports(prev => [newReport, ...prev]);
  };

  const approveReport = (reportId: string, approvedBy: string) => {
    const todayStr = new Date().toISOString().split('T')[0];

    setReports(prev =>
      prev.map(r => {
        if (r.id === reportId) {
          const updatedHistory = r.approvalHistory ? [...r.approvalHistory] : [];
          updatedHistory.push({
            status: 'Approved',
            actionBy: approvedBy,
            actionDate: new Date().toLocaleString(),
            remarks: 'Approved after review.'
          });

          // Update corresponding test order to Approved
          updateOrderStatus(r.orderId, 'Approved');

          return {
            ...r,
            status: 'Approved',
            approvedBy,
            approvalDate: todayStr,
            approvalHistory: updatedHistory,
          };
        }
        return r;
      })
    );
  };

  const rejectReport = (reportId: string, rejectedBy: string, remarks?: string) => {
    setReports(prev =>
      prev.map(r => {
        if (r.id === reportId) {
          const updatedHistory = r.approvalHistory ? [...r.approvalHistory] : [];
          updatedHistory.push({
            status: 'Rejected',
            actionBy: rejectedBy,
            actionDate: new Date().toLocaleString(),
            remarks: remarks || 'Rejected during review.'
          });

          // Pushes a critical alert for the rejected report
          const newAlert: CriticalAlert = {
            id: `ALT-${Date.now()}`,
            type: 'Rejected Report',
            message: `Report ${r.id} for ${r.patientName} was rejected by ${rejectedBy}: ${remarks}`,
            date: new Date().toLocaleString(),
            isRead: false,
          };
          setAlerts(prevAlerts => [newAlert, ...prevAlerts]);

          return {
            ...r,
            status: 'Rejected',
            approvalHistory: updatedHistory,
          };
        }
        return r;
      })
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
    try {
      const ordersRes = await listLabOrdersApi({ page: 1, size: 200 });
      const loadedOrders = ordersRes?.data?.items || [];
      if (loadedOrders.length > 0) {
        const mapped = loadedOrders.map((item: any) => mapApiLabOrderToFrontend(item, apiPatients));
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

        // Auto-generate missing sample collection entries for loaded backend orders
        setSamples(prev => {
          const merged = [...prev];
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
      }
    } catch (err) {
      console.error('Failed to refresh orders from API:', err);
    }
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
        shareReport,
        dismissAlert,
        refreshOrders,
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
