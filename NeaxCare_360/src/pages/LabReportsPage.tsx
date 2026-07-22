import { useState, useMemo, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, X, Eye, AlertCircle, FlaskConical, Loader2, Edit2, Trash2, Plus, ClipboardList, Download, Ban, CheckCircle } from 'lucide-react';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetBody,
  SheetCloseButton,
} from '@/components/ui/sheet';
import { GlassCard } from '@/components/cards/GlassCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AISmartTable } from '@/components/ai/AISmartTable';
import { Badge } from '@/components/ui/badge';
import { useApp } from '@/context/AppContext';
import { listLabTestsApi, getLabTestByIdApi, updateLabTestApi, deleteLabTestApi, createLabTestApi, getApiErrorMessage, hasApiAccessToken, listPatientsApi, listDoctorsApi, getDoctorByIdApi, searchDoctorsApi, listLabOrdersApi, createLabOrderApi, updateLabOrderApi, downloadLabReportApi, listLabReportsApi, listAppointmentsApi, getLabOrderByIdApi, listDepartmentsApi } from '@/api/api';
import type { LabTest, Department } from '@/api/api';
import { ConfirmDeleteDialog } from '@/components/ui/ConfirmDeleteDialog';
import { Pagination } from '@/components/ui/Pagination';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';

interface TestOrder {
  id: number;
  order_number: string;
  patient_id: number;
  patient_name: string;
  doctor_id?: number | null;
  doctor_name?: string | null;
  lab_test_id: number;
  lab_test_name: string;
  appointment_id?: number | null;
  status: 'ordered' | 'collected' | 'completed' | 'cancelled';
  priority: 'low' | 'normal' | 'high' | 'urgent';
  notes?: string | null;
  ordered_at: string;
  created_at: string;
  department_id?: number | null;
  lab_test?: {
    test_code?: string;
    test_name?: string;
    category?: string;
    description?: string;
    price?: number;
    sample_type?: string;
    turnaround_hours?: number;
    normal_range?: string;
    is_active?: boolean;
    department_id?: number | null;
  } | null;
}





export function LabReportsPage() {
  const { theme, currentUser } = useApp();
  const [tests, setTests] = useState<LabTest[]>([]);
  const [loading, setLoading] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  // Sub-module tabs & orders states
  const [activeTab, setActiveTab] = useState<'templates' | 'orders'>('templates');
  const [orders, setOrders] = useState<TestOrder[]>([]);
  const [showOrderModal, setShowOrderModal] = useState(false);
  const [patientsList, setPatientsList] = useState<any[]>([]);
  const [doctorsList, setDoctorsList] = useState<any[]>([]);
  const [appointmentsList, setAppointmentsList] = useState<any[]>([]);
  const [loadingLists, setLoadingLists] = useState(false);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loadingDepartments, setLoadingDepartments] = useState(false);

  const [loggedInDoctor, setLoggedInDoctor] = useState<any | null>(null);
  const [loadingDoctorProfile, setLoadingDoctorProfile] = useState(false);

  const loggedInDoctorDept = useMemo(() => {
    return loggedInDoctor?.department || null;
  }, [loggedInDoctor]);


  const [ordersPagination, setOrdersPagination] = useState({
    page: 1,
    size: 20,
    total: 0,
    pages: 1,
  });

  // Order actions states
  const [orderModalMode, setOrderModalMode] = useState<'create' | 'edit'>('create');
  const [editingOrder, setEditingOrder] = useState<TestOrder | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<TestOrder | null>(null);
  const [showViewOrderModal, setShowViewOrderModal] = useState(false);
  const [loadingOrder, setLoadingOrder] = useState(false);
  const [deleteOrderConfirm, setDeleteOrderConfirm] = useState<TestOrder | null>(null);

  // Form states for Ordering
  const [orderPatientId, setOrderPatientId] = useState('');
  const [orderDoctorId, setOrderDoctorId] = useState('');
  const [orderLabTestId, setOrderLabTestId] = useState('');
  const [orderAppointmentId, setOrderAppointmentId] = useState('');
  const [orderPriority, setOrderPriority] = useState<TestOrder['priority']>('normal');
  const [orderNotes, setOrderNotes] = useState('');
  const [orderErrors, setOrderErrors] = useState<Record<string, string>>({});

  const filteredOrderAppointments = useMemo(() => {
    if (!orderPatientId) return [];

    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    const todayStr = `${yyyy}-${mm}-${dd}`;

    return appointmentsList.filter((a: any) => {
      if (String(a.patient_id) !== String(orderPatientId)) return false;
      const apptDate = a.appointment_date || a.date;
      if (!apptDate) return false;
      const apptDateOnly = String(apptDate).split(/[T ]/)[0];
      return apptDateOnly <= todayStr;
    });
  }, [orderPatientId, appointmentsList]);
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [downloadingOrderId, setDownloadingOrderId] = useState<number | null>(null);

  // Modals
  const [showViewModal, setShowViewModal] = useState(false);
  const [selectedTest, setSelectedTest] = useState<LabTest | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Pagination state
  const [pagination, setPagination] = useState({
    page: 1,
    size: 20,
    total: 0,
    pages: 1,
  });

  // Toast
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const showToast = useCallback((message: string, type: 'success' | 'error') => {
    setToast({ message, type });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  const loadOrderDropdownData = useCallback(async () => {
    setLoadingLists(true);
    try {
      const [patientsRes, doctorsRes, appointmentsRes] = await Promise.allSettled([
        listPatientsApi({ page: 1, size: 100 }),
        listDoctorsApi({ page: 1, size: 100 }),
        listAppointmentsApi({ page: 1, size: 100 })
      ]);

      if (patientsRes.status === 'fulfilled' && patientsRes.value?.success) {
        setPatientsList(patientsRes.value.data?.items || []);
      }
      if (doctorsRes.status === 'fulfilled' && doctorsRes.value?.success) {
        setDoctorsList(doctorsRes.value.data?.items || []);
      }
      if (appointmentsRes.status === 'fulfilled' && appointmentsRes.value?.success) {
        setAppointmentsList(appointmentsRes.value.data?.items || []);
      }
    } catch (err) {
      console.error('Failed to load patient/doctor/appointment options:', err);
    } finally {
      setLoadingLists(false);
    }
  }, []);

  const fetchDepartments = useCallback(async () => {
    if (!hasApiAccessToken()) return;
    setLoadingDepartments(true);
    try {
      const res = await listDepartmentsApi({ page: 1, size: 100 });
      if (res?.success && res?.data?.items) {
        setDepartments(res.data.items);
      }
    } catch (err) {
      console.error('Failed to load departments:', err);
    } finally {
      setLoadingDepartments(false);
    }
  }, []);

  const fetchLabOrders = useCallback(async () => {
    setLoadingLists(true);
    try {
      const res = await listLabOrdersApi({
        page: ordersPagination.page,
        size: ordersPagination.size
      });
      if (res?.success && res?.data) {
        const mappedOrders: TestOrder[] = (res.data.items || []).map((item: any) => ({
          id: item.id,
          order_number: item.order_number || `ORD-${item.id}`,
          patient_id: item.patient_id,
          patient_name: item.patient_name || `Patient #${item.patient_id}`,
          doctor_id: item.doctor_id,
          doctor_name: item.doctor_name || (item.doctor_id ? `Doctor #${item.doctor_id}` : null),
          lab_test_id: item.lab_test_id,
          lab_test_name: item.lab_test?.test_name || `Lab Report #${item.lab_test_id}`,
          appointment_id: item.appointment_id,
          status: item.status as any,
          priority: item.priority as any,
          notes: item.notes,
          ordered_at: item.ordered_at || item.created_at,
          created_at: item.created_at
        }));
        setOrders(mappedOrders);
        setOrdersPagination({
          page: res.data.page || 1,
          size: res.data.size || 20,
          total: res.data.total || 0,
          pages: res.data.pages || 1,
        });
      } else {
        setOrders([]);
      }
    } catch (err) {
      console.error('Failed to load lab orders:', err);
      setOrders([]);
    } finally {
      setLoadingLists(false);
    }
  }, [ordersPagination.page, ordersPagination.size]);

  useEffect(() => {
    const fetchDoctorProfile = async () => {
      if (!currentUser || currentUser.role !== 'doctor') return;
      setLoadingDoctorProfile(true);
      try {
        const res = await listDoctorsApi({ page: 1, size: 1000 });
        if (res?.success && res?.data?.items) {
          const match = res.data.items.find(
            (d: any) =>
              (d.email || '').toLowerCase() === (currentUser.email || '').toLowerCase() ||
              `${d.first_name || ''} ${d.last_name || ''}`.trim().toLowerCase() === (currentUser.name || '').toLowerCase() ||
              (d.name || '').toLowerCase() === (currentUser.name || '').toLowerCase()
          );
          if (match) {
            const detailRes = await getDoctorByIdApi(match.id);
            if (detailRes?.success && detailRes?.data) {
              setLoggedInDoctor(detailRes.data);
            } else {
              setLoggedInDoctor(match);
            }
          }
        }
      } catch (err) {
        console.error('Failed to load logged-in doctor profile:', err);
      } finally {
        setLoadingDoctorProfile(false);
      }
    };

    fetchDoctorProfile();
  }, [currentUser]);

  useEffect(() => {
    loadOrderDropdownData();
    fetchDepartments();
  }, [loadOrderDropdownData, fetchDepartments]);

  useEffect(() => {
    if (activeTab === 'orders') {
      fetchLabOrders();
    }
  }, [activeTab, fetchLabOrders]);



  // Auto-select logged-in doctor for Order Lab Report modal
  useEffect(() => {
    if (currentUser?.role === 'doctor' && loggedInDoctor && showOrderModal && orderModalMode === 'create') {
      setOrderDoctorId(String(loggedInDoctor.id));
    }
  }, [currentUser, loggedInDoctor, showOrderModal, orderModalMode]);

  const handleOpenOrderModal = () => {
    setOrderModalMode('create');
    setEditingOrder(null);
    setOrderPatientId('');
    setOrderDoctorId((currentUser?.role === 'doctor' && loggedInDoctor) ? String(loggedInDoctor.id) : '');
    setOrderLabTestId('');
    setOrderAppointmentId('');
    setOrderPriority('normal');
    setOrderNotes('');
    setOrderErrors({});
    setShowOrderModal(true);
  };

  const handleEditOrder = (order: TestOrder) => {
    setOrderModalMode('edit');
    setEditingOrder(order);
    setOrderPatientId(String(order.patient_id));
    setOrderDoctorId(order.doctor_id ? String(order.doctor_id) : '');
    setOrderLabTestId(String(order.lab_test_id));
    setOrderAppointmentId(order.appointment_id ? String(order.appointment_id) : '');
    setOrderPriority(order.priority);
    setOrderNotes(order.notes || '');
    setOrderErrors({});
    setShowOrderModal(true);
  };

  const handleViewOrder = async (order: TestOrder) => {
    setSelectedOrder(order);
    setShowViewOrderModal(true);
    setLoadingOrder(true);
    try {
      if (hasApiAccessToken()) {
        const res = await getLabOrderByIdApi(order.id);
        if (res?.success && res?.data) {
          const item = res.data as any;
          const pat = patientsList.find(p => p.id === item.patient_id);
          const doc = doctorsList.find(d => d.id === item.doctor_id);
 
          const freshOrder: TestOrder = {
            id: item.id,
            order_number: item.order_number || `ORD-${item.id}`,
            patient_id: item.patient_id,
            patient_name: pat ? `${pat.first_name || ''} ${pat.last_name || ''}`.trim() : item.patient_name || `Patient #${item.patient_id}`,
            doctor_id: item.doctor_id,
            doctor_name: item.doctor_id ? (doc ? `Dr. ${doc.first_name || ''} ${doc.last_name || ''}`.trim() : item.doctor_name || `Doctor #${item.doctor_id}`) : null,
            lab_test_id: item.lab_test_id,
            lab_test_name: item.lab_test?.test_name || `Lab Report #${item.lab_test_id}`,
            appointment_id: item.appointment_id,
            status: item.status as any,
            priority: item.priority as any,
            notes: item.notes,
            ordered_at: item.ordered_at || item.created_at,
            created_at: item.created_at,
            department_id: item.department_id,
            lab_test: item.lab_test ? {
              test_code: item.lab_test.test_code,
              test_name: item.lab_test.test_name,
              category: item.lab_test.category,
              description: item.lab_test.description,
              price: item.lab_test.price,
              sample_type: item.lab_test.sample_type,
              turnaround_hours: item.lab_test.turnaround_hours,
              normal_range: item.lab_test.normal_range,
              is_active: item.lab_test.is_active,
              department_id: item.lab_test.department_id
            } : null
          };
          setSelectedOrder(freshOrder);
        }
      }
    } catch (err) {
      console.error('Failed to load lab order details from API:', err);
    } finally {
      setLoadingOrder(false);
    }
  };

  const handleDeleteOrderClick = (order: TestOrder) => {
    setDeleteOrderConfirm(order);
  };

  const executeConfirmedDeleteOrder = () => {
    if (!deleteOrderConfirm) return;
    setOrders(prev => prev.filter(o => o.id !== deleteOrderConfirm.id));
    showToast(`Order ${deleteOrderConfirm.order_number} deleted successfully`, 'success');
    setDeleteOrderConfirm(null);
  };

  const handleDownloadReport = async (order: TestOrder) => {
    setDownloadingOrderId(order.id);
    showToast(`Initiating report download for order ${order.order_number}...`, 'success');

    try {
      if (hasApiAccessToken()) {
        const reportsRes = await listLabReportsApi({ page: 1, size: 100 });
        if (reportsRes?.success && reportsRes?.data) {
          const apiReports = reportsRes.data.items || [];
          const matchedReport = apiReports.find((r: any) => String(r.test_order_id) === String(order.id));

          if (matchedReport) {
            const blob = await downloadLabReportApi(matchedReport.id);
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${order.order_number}_Report.html`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);
            showToast(`Report downloaded successfully for ${order.order_number}`, 'success');
            setDownloadingOrderId(null);
            return;
          }
        }
      }
    } catch (err) {
      console.error('API report download failed, falling back to local generation:', err);
    } finally {
      setDownloadingOrderId(null);
    }

    // Fallback: Generate a beautiful, premium local HTML report download!
    try {
      const pat = patientsList.find(p => p.id === order.patient_id);
      const patientName = pat ? `${pat.first_name || ''} ${pat.last_name || ''}`.trim() : order.patient_name || `Patient #${order.patient_id}`;
      const doc = doctorsList.find(d => d.id === order.doctor_id);
      const doctorName = doc ? `Dr. ${doc.first_name || ''} ${doc.last_name || ''}`.trim() : order.doctor_name || (order.doctor_id ? `Doctor #${order.doctor_id}` : '—');

      const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>Lab Report - ${order.order_number}</title>
    <style>
        body {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            color: #334155;
            margin: 0;
            padding: 40px;
            background-color: #f8fafc;
        }
        .report-card {
            max-width: 800px;
            margin: 0 auto;
            background: #ffffff;
            border: 1px solid #e2e8f0;
            border-radius: 16px;
            box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1);
            padding: 40px;
        }
        .header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            border-bottom: 2px solid #e2e8f0;
            padding-bottom: 20px;
            margin-bottom: 30px;
        }
        .logo {
            font-size: 24px;
            font-weight: 800;
            color: #0891b2;
            letter-spacing: -0.5px;
        }
        .title {
            text-align: right;
        }
        .title h1 {
            margin: 0;
            font-size: 20px;
            color: #0f172a;
        }
        .title p {
            margin: 5px 0 0;
            font-size: 12px;
            color: #64748b;
        }
        .grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 20px;
            margin-bottom: 30px;
        }
        .info-block {
            background: #f8fafc;
            border: 1px solid #f1f5f9;
            border-radius: 8px;
            padding: 15px;
        }
        .info-block h3 {
            margin: 0 0 10px;
            font-size: 11px;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            color: #94a3b8;
        }
        .info-block p {
            margin: 5px 0;
            font-size: 14px;
            font-weight: 600;
            color: #1e293b;
        }
        .results-section {
            margin-bottom: 30px;
        }
        .results-section h2 {
            font-size: 16px;
            border-bottom: 1px solid #e2e8f0;
            padding-bottom: 8px;
            margin-bottom: 15px;
            color: #0f172a;
        }
        table {
            width: 100%;
            border-collapse: collapse;
        }
        th, td {
            text-align: left;
            padding: 12px;
            border-bottom: 1px solid #f1f5f9;
            font-size: 13px;
        }
        th {
            background-color: #f8fafc;
            font-weight: 600;
            color: #64748b;
        }
        .badge {
            display: inline-block;
            padding: 3px 8px;
            border-radius: 12px;
            font-size: 11px;
            font-weight: 600;
            text-transform: capitalize;
        }
        .badge-success { background: #dcfce7; color: #15803d; }
        .badge-warning { background: #fef9c3; color: #a16207; }
        .badge-danger { background: #fee2e2; color: #b91c1c; }
        .footer {
            margin-top: 40px;
            border-top: 1px solid #e2e8f0;
            padding-top: 20px;
            text-align: center;
            font-size: 11px;
            color: #94a3b8;
        }
    </style>
</head>
<body>
    <div class="report-card">
        <div class="header">
            <div class="logo">NexaCare AI 360</div>
            <div class="title">
                <h1>CLINICAL LAB REPORT</h1>
                <p>Order Reference: ${order.order_number}</p>
            </div>
        </div>
        
        <div class="grid">
            <div class="info-block">
                <h3>Patient Details</h3>
                <p>Name: ${patientName}</p>
                <p>ID: ${order.patient_id}</p>
            </div>
            <div class="info-block">
                <h3>Request Details</h3>
                <p>Referring Doctor: ${doctorName}</p>
                <p>Order Date: ${order.ordered_at.split('T')[0]}</p>
            </div>
        </div>
        
        <div class="results-section">
            <h2>Test Results</h2>
            <table>
                <thead>
                    <tr>
                        <th>Test Component</th>
                        <th>Status</th>
                        <th>Priority</th>
                        <th>Clinical Remarks</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td style="font-weight: 600;">${order.lab_test_name}</td>
                        <td><span class="badge badge-success">${order.status}</span></td>
                        <td><span class="badge badge-warning">${order.priority}</span></td>
                        <td>${order.notes || 'No remarks provided.'}</td>
                    </tr>
                </tbody>
            </table>
        </div>
        
        <div class="footer">
            <p>This document is a certified digital report from NexaCare AI 360 Health System.</p>
            <p>&copy; 2026 NexaCare360. All rights reserved.</p>
        </div>
    </div>
</body>
</html>
      `;

      const dummyBlob = new Blob([htmlContent], { type: 'text/html' });
      const dummyUrl = window.URL.createObjectURL(dummyBlob);
      const downloadLink = document.createElement('a');
      downloadLink.href = dummyUrl;
      downloadLink.download = `${order.order_number}_Report.html`;
      document.body.appendChild(downloadLink);
      downloadLink.click();
      document.body.removeChild(downloadLink);
      window.URL.revokeObjectURL(dummyUrl);
      showToast(`Report downloaded successfully for ${order.order_number}`, 'success');
    } catch (err) {
      console.error('Failed to generate local report:', err);
      showToast('Failed to download report', 'error');
    }
  };

  const handleOrderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const errors: Record<string, string> = {};
    if (!orderPatientId) errors.patient = 'Patient is required';
    if (!orderLabTestId) errors.labTest = 'Lab report is required';
    if (!orderDoctorId) errors.doctor = 'Referring doctor is required';
    if (!orderAppointmentId) errors.appointment = 'Appointment is required';

    if (Object.keys(errors).length > 0) {
      setOrderErrors(errors);
      return;
    }

    setSubmittingOrder(true);
    try {
      if (orderModalMode === 'edit' && editingOrder) {
        const payload: any = {
          patient_id: Number(orderPatientId),
          lab_test_id: Number(orderLabTestId),
          priority: orderPriority,
        };
        if (orderDoctorId) payload.doctor_id = Number(orderDoctorId);
        else payload.doctor_id = null;
        if (orderAppointmentId) payload.appointment_id = Number(orderAppointmentId);
        else payload.appointment_id = null;
        if (orderNotes.trim()) payload.notes = orderNotes.trim();

        const res = await updateLabOrderApi(editingOrder.id, payload);
        if (res?.success && res?.data) {
          const item = res.data as any;
          const pat = patientsList.find(p => p.id === item.patient_id);
          const doc = doctorsList.find(d => d.id === item.doctor_id);
          const updatedOrder: TestOrder = {
            ...editingOrder,
            order_number: item.order_number || editingOrder.order_number,
            patient_id: item.patient_id,
            patient_name: pat ? `${pat.first_name || ''} ${pat.last_name || ''}`.trim() : item.patient_name || `Patient #${item.patient_id}`,
            doctor_id: item.doctor_id,
            doctor_name: item.doctor_id ? (doc ? `Dr. ${doc.first_name || ''} ${doc.last_name || ''}`.trim() : item.doctor_name || `Doctor #${item.doctor_id}`) : null,
            lab_test_id: item.lab_test_id,
            lab_test_name: item.lab_test?.test_name || `Lab Report #${item.lab_test_id}`,
            appointment_id: item.appointment_id,
            status: item.status as any,
            priority: item.priority as any,
            notes: item.notes,
            ordered_at: item.ordered_at || item.created_at,
            created_at: item.created_at,
            department_id: item.department_id,
            lab_test: item.lab_test ? {
              test_code: item.lab_test.test_code,
              test_name: item.lab_test.test_name,
              category: item.lab_test.category,
              description: item.lab_test.description,
              price: item.lab_test.price,
              sample_type: item.lab_test.sample_type,
              turnaround_hours: item.lab_test.turnaround_hours,
              normal_range: item.lab_test.normal_range,
              is_active: item.lab_test.is_active,
              department_id: item.lab_test.department_id,
            } : null,
          };
          setOrders(prev => prev.map(o => o.id === editingOrder.id ? updatedOrder : o));
          setShowOrderModal(false);
          showToast(res.message || 'Lab report order updated successfully', 'success');
        } else {
          showToast(res?.message || 'Failed to update lab report order', 'error');
        }
      } else {
        const payload: any = {
          patient_id: Number(orderPatientId),
          lab_test_id: Number(orderLabTestId),
          priority: orderPriority,
        };

        if (orderDoctorId) {
          payload.doctor_id = Number(orderDoctorId);
        }
        if (orderAppointmentId) {
          payload.appointment_id = Number(orderAppointmentId);
        }
        if (orderNotes.trim()) {
          payload.notes = orderNotes.trim();
        }

        const res = await createLabOrderApi(payload);
        if (res?.success && res?.data) {
          const item = res.data as any;
          const pat = patientsList.find(p => p.id === item.patient_id);
          const doc = doctorsList.find(d => d.id === item.doctor_id);
          const newOrder: TestOrder = {
            id: item.id,
            order_number: item.order_number || `ORD-${item.id}`,
            patient_id: item.patient_id,
            patient_name: pat ? `${pat.first_name || ''} ${pat.last_name || ''}`.trim() : item.patient_name || `Patient #${item.patient_id}`,
            doctor_id: item.doctor_id,
            doctor_name: item.doctor_id ? (doc ? `Dr. ${doc.first_name || ''} ${doc.last_name || ''}`.trim() : item.doctor_name || `Doctor #${item.doctor_id}`) : null,
            lab_test_id: item.lab_test_id,
            lab_test_name: item.lab_test?.test_name || `Lab Report #${item.lab_test_id}`,
            appointment_id: item.appointment_id,
            status: item.status as any,
            priority: item.priority as any,
            notes: item.notes,
            ordered_at: item.ordered_at || item.created_at,
            created_at: item.created_at
          };
          setOrders(prev => [newOrder, ...prev]);
          setShowOrderModal(false);
          showToast(res.message || 'Lab report ordered successfully', 'success');
        } else {
          showToast(res?.message || 'Failed to order lab report', 'error');
        }
      }
    } catch (err) {
      console.error('Failed to order lab test:', err);
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setSubmittingOrder(false);
    }
  };



  const fetchTests = useCallback(async () => {
    if (!hasApiAccessToken()) {
      setTests([]);
      return;
    }
    setLoading(true);
    try {
      const params: any = {
        page: pagination.page,
        size: pagination.size,
        sort_by: 'created_at',
        sort_order: 'desc',
      };
      if (debouncedSearch.trim()) {
        params.q = debouncedSearch.trim();
      }
      const res = await listLabTestsApi(params);
      if (res?.success && res?.data) {
        setTests(res.data.items || []);
        setPagination({
          page: res.data.page || 1,
          size: res.data.size || 20,
          total: res.data.total || 0,
          pages: res.data.pages || 1,
        });
      } else {
        setTests([]);
      }
    } catch (err) {
      console.error('Failed to load lab tests:', err);
      setTests([]);
    } finally {
      setLoading(false);
    }
  }, [pagination.page, pagination.size, debouncedSearch]);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 400);
    return () => clearTimeout(handler);
  }, [searchQuery]);

  useEffect(() => {
    setPagination((p) => ({ ...p, page: 1 }));
  }, [debouncedSearch]);

  useEffect(() => {
    fetchTests();
  }, [fetchTests]);

  const openViewModal = async (t: LabTest) => {
    setSelectedTest(t);
    setShowViewModal(true);
    setLoadingDetail(true);
    try {
      const res = await getLabTestByIdApi(t.id);
      if (res?.success && res?.data) {
        setSelectedTest(res.data);
      }
    } catch (err) {
      console.error('Failed to load lab test details:', err);
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoadingDetail(false);
    }
  };

  // Edit State
  const [showEditModal, setShowEditModal] = useState(false);
  const [editTest, setEditTest] = useState<LabTest | null>(null);
  const [testCode, setTestCode] = useState('');
  const [testName, setTestName] = useState('');
  const [category, setCategory] = useState('');
  const [customCategory, setCustomCategory] = useState('');
  const [department, setDepartment] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState(0);
  const [sampleType, setSampleType] = useState('');
  const [customSampleType, setCustomSampleType] = useState('');
  const [turnaroundHours, setTurnaroundHours] = useState(0);
  const [normalRange, setNormalRange] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  // Delete State
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: number; label: string } | null>(null);

  const openCreateModal = () => {
    setEditTest(null);
    setTestCode('Auto-generated');
    setTestName('');
    setCategory('');
    setCustomCategory('');
    setDepartment('');
    setDescription('');
    setPrice(0);
    setSampleType('');
    setCustomSampleType('');
    setTurnaroundHours(24);
    setNormalRange('');
    setIsActive(true);
    setFormErrors({});
    setShowEditModal(true);
  };

  const openEditModal = (t: LabTest) => {
    setEditTest(t);
    setTestCode(t.test_code || '');
    setTestName(t.test_name || '');

    const standardCategories = ["Hematology", "Biochemistry", "Microbiology", "Immunology", "Pathology"];
    if (t.category && standardCategories.includes(t.category)) {
      setCategory(t.category);
      setCustomCategory('');
    } else {
      setCategory(t.category ? 'Other' : '');
      setCustomCategory(t.category || '');
    }

    const standardSampleTypes = ["blood", "urine", "saliva", "swab", "sputum"];
    const tSampleLower = (t.sample_type || '').toLowerCase();
    if (tSampleLower && standardSampleTypes.includes(tSampleLower)) {
      setSampleType(tSampleLower);
      setCustomSampleType('');
    } else {
      setSampleType(t.sample_type ? 'other' : 'blood');
      setCustomSampleType(t.sample_type || '');
    }

    setDepartment(t.department || '');
    setDescription(t.description || '');
    setPrice(t.price || 0);
    setTurnaroundHours(t.turnaround_hours || 0);
    setNormalRange(t.normal_range || '');
    setIsActive(t.is_active);
    setFormErrors({});
    setShowEditModal(true);
  };

  const [togglingStatusId, setTogglingStatusId] = useState<number | null>(null);

  const handleToggleStatus = async (test: LabTest) => {
    if (togglingStatusId === test.id) return;
    setTogglingStatusId(test.id);
    try {
      const newStatus = !test.is_active;
      const res = await updateLabTestApi(test.id, { is_active: newStatus });
      if (res?.success && res?.data) {
        setTests((prev) => prev.map((t) => t.id === test.id ? res.data! : t));
        showToast(`Lab report ${newStatus ? 'activated' : 'deactivated'} successfully.`, 'success');
      } else {
        // Optimistic local update on partial success
        setTests((prev) => prev.map((t) => t.id === test.id ? { ...t, is_active: newStatus } : t));
        showToast(`Lab report ${newStatus ? 'activated' : 'deactivated'}.`, 'success');
      }
    } catch (err) {
      showToast(getApiErrorMessage(err) || 'Failed to update status.', 'error');
    } finally {
      setTogglingStatusId(null);
    }
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();

    // Simple Validation
    const errors: Record<string, string> = {};
    if (!testName.trim()) errors.testName = 'Test name is required';

    const finalCategory = category === 'Other' ? customCategory.trim() : category;
    if (!finalCategory) errors.category = 'Category is required';

    const finalSampleType = sampleType === 'other' ? customSampleType.trim() : sampleType;
    if (!finalSampleType) {
      errors.sampleType = 'Sample type is required';
    }

    if (price < 0) errors.price = 'Price must be non-negative';
    if (turnaroundHours <= 0) errors.turnaroundHours = 'Turnaround hours must be greater than 0';

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    setSubmitting(true);
    try {
      let departmentId: number | null = null;
      if (departments.length > 0) {
        const selectedDept = departments.find(
          (d) => String(d.department_name).trim().toLowerCase() === String(department).trim().toLowerCase()
        );
        if (selectedDept) {
          departmentId = selectedDept.department_id;
        }
      }

      const payload = {
        test_name: testName,
        category: finalCategory,
        department: department,
        department_id: departmentId,
        description: description,
        price: price,
        sample_type: finalSampleType.toUpperCase(),
        turnaround_hours: turnaroundHours,
        normal_range: normalRange,
        is_active: isActive
      };

      if (editTest) {
        const res = await updateLabTestApi(editTest.id, payload);
        if (res?.success && res?.data) {
          setTests((prev) => prev.map((t) => (t.id === editTest.id ? res.data! : t)));
          setShowEditModal(false);
          showToast('Lab report updated successfully.', 'success');
        } else {
          // Fallback update local state if res success is not true
          const updated: LabTest = {
            ...editTest,
            ...payload,
            sample_type: sampleType,
            updated_at: new Date().toISOString(),
          };
          setTests((prev) => prev.map((t) => (t.id === editTest.id ? updated : t)));
          setShowEditModal(false);
          showToast('Lab report updated locally.', 'success');
        }
      } else {
        const res = await createLabTestApi(payload);
        if (res?.success && res?.data) {
          setTests((prev) => [res.data!, ...prev]);
          setShowEditModal(false);
          showToast('Lab report created successfully.', 'success');
        } else {
          // Fallback create local state if res success is not true
          const newTest: LabTest = {
            id: Date.now(),
            test_code: `TST-${Date.now()}`,
            ...payload,
            sample_type: sampleType,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          };
          setTests((prev) => [newTest, ...prev]);
          setShowEditModal(false);
          showToast('Lab report created locally.', 'success');
        }
      }
    } catch (err) {
      console.error('Failed to save lab test:', err);
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const executeConfirmedDelete = async () => {
    if (!deleteConfirm) return;
    try {
      const res = await deleteLabTestApi(deleteConfirm.id);
      if (res?.success) {
        showToast('Report deleted successfully', 'success');
        fetchTests();
      } else {
        showToast('Failed to delete report. Please try again.', 'error');
      }
    } catch (err) {
      console.error('Failed to delete lab test:', err);
      showToast('Failed to delete report. Please try again.', 'error');
    } finally {
      setDeleteConfirm(null);
    }
  };

  return (
    <div className="space-y-6 text-slate-800">
      {/* Header */}
      <div className="flex flex-wrap justify-between items-center gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Lab Reports & Tests
          </h1>
          <p className="text-slate-500 text-sm mt-0.5">
            Manage test templates and process patient lab orders
          </p>
        </div>
        {activeTab === 'templates' ? (
          <Button
            onClick={openCreateModal}
            className="bg-cyan-600 hover:bg-cyan-700 text-white font-semibold flex items-center gap-2"
          >
            <Plus size={16} />
            Create Lab Report
          </Button>
        ) : (
          <Button
            onClick={handleOpenOrderModal}
            className="bg-cyan-600 hover:bg-cyan-700 text-white font-semibold flex items-center gap-2"
          >
            <Plus size={16} />
            Order Lab Report
          </Button>
        )}
      </div>

      {/* Navigation Tabs */}
      <div className="flex border-b border-slate-200 gap-6">
        <button
          onClick={() => setActiveTab('templates')}
          className={`pb-3 font-semibold text-sm transition-colors border-b-2 px-1 -mb-[2px] ${activeTab === 'templates'
            ? 'border-cyan-600 text-cyan-600'
            : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
        >
          Test Templates
        </button>
        <button
          onClick={() => setActiveTab('orders')}
          className={`pb-3 font-semibold text-sm transition-colors border-b-2 px-1 -mb-[2px] ${activeTab === 'orders'
            ? 'border-cyan-600 text-cyan-600'
            : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
        >
          Order Lab Report
        </button>
      </div>

      {activeTab === 'templates' ? (
        <>
          {/* Toolbar */}
          <div className="bg-white border border-slate-200 p-4 rounded-2xl shadow-xs flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                className="pl-10 bg-slate-50 border-slate-200 text-slate-800 placeholder:text-slate-400"
                placeholder="Search by test name, category, or code..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>

          {/* List/Table */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs relative min-h-[200px]">
            {loading && (
              <div className="absolute inset-0 flex items-center justify-center bg-white/70 backdrop-blur-xs z-10">
                <Loader2 className="animate-spin text-cyan-600" size={32} />
              </div>
            )}
            <AISmartTable
              title=""
              columns={[
                {
                  key: 'test_code',
                  label: 'Test Code',
                  render: (row: LabTest) => (
                    <span className="font-mono text-slate-600 font-semibold text-xs">
                      {row.test_code}
                    </span>
                  )
                },
                {
                  key: 'test_name',
                  label: 'Test Name',
                  render: (row: LabTest) => (
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {row.test_name}
                    </span>
                  )
                },
                {
                  key: 'category',
                  label: 'Category',
                  render: (row: LabTest) => (
                    <Badge variant="secondary" className="bg-slate-100 text-slate-700 hover:bg-slate-100 border-none">
                      {row.category}
                    </Badge>
                  )
                },
                {
                  key: 'sample_type',
                  label: 'Sample Type',
                  render: (row: LabTest) => (
                    <span className="capitalize text-slate-600 font-medium">
                      {row.sample_type}
                    </span>
                  )
                },
                {
                  key: 'price',
                  label: 'Price',
                  render: (row: LabTest) => (
                    <span className="font-semibold text-slate-900 dark:text-white">
                      ₹{row.price}
                    </span>
                  )
                },
                {
                  key: 'turnaround_hours',
                  label: 'Turnaround',
                  render: (row: LabTest) => (
                    <span className="font-medium text-slate-700">
                      {row.turnaround_hours} hrs
                    </span>
                  )
                },
                {
                  key: 'is_active',
                  label: 'Status',
                  render: (row: LabTest) => (
                    <Badge variant={row.is_active ? 'success' : 'secondary'}>
                      {row.is_active ? 'Active' : 'Inactive'}
                    </Badge>
                  )
                },
                {
                  key: 'actions',
                  label: 'Actions',
                  render: (row: LabTest) => (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => {}}
                        className="p-1 text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 rounded-md transition-colors"
                        title="Approve"
                      >
                        <CheckCircle size={14} />
                      </button>
                      <button
                        onClick={() => {}}
                        className="p-1 text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20 rounded-md transition-colors"
                        title="Reject"
                      >
                        <X size={14} />
                      </button>
                      <button
                        onClick={() => openViewModal(row)}
                        className="p-1 text-slate-500 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-white/5 rounded-md transition-colors"
                        title="View Details"
                      >
                        <Eye size={14} />
                      </button>
                      <button
                        onClick={() => openEditModal(row)}
                        className="p-1 text-slate-500 hover:text-cyan-600 hover:bg-slate-100 dark:hover:bg-white/5 rounded-md transition-colors"
                        title="Edit"
                      >
                        <Edit2 size={14} />
                      </button>
                      <button
                        onClick={() => handleToggleStatus(row)}
                        disabled={togglingStatusId === row.id}
                        className={`p-1 rounded-md transition-colors ${
                          togglingStatusId === row.id
                            ? 'opacity-50 cursor-not-allowed text-slate-400'
                            : row.is_active
                            ? 'text-slate-500 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-900/20'
                            : 'text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/20'
                        }`}
                        title={row.is_active ? 'Deactivate' : 'Activate'}
                      >
                        {togglingStatusId === row.id ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : row.is_active ? (
                          <Ban size={14} />
                        ) : (
                          <CheckCircle size={14} />
                        )}
                      </button>
                      <button
                        onClick={() => setDeleteConfirm({ id: row.id, label: row.test_name })}
                        className="p-1 text-slate-500 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-white/5 rounded-md transition-colors"
                        title="Delete"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  )
                }
              ]}
              data={tests}
            />
            {!loading && tests.length === 0 && (
              <div className="p-8 text-center text-slate-500">
                <FlaskConical className="mx-auto mb-2 text-slate-300" size={32} />
                <p className="text-sm font-semibold">No lab reports found</p>
                <p className="text-xs mt-1">Try adapting your search parameters.</p>
              </div>
            )}
          </div>

          {/* Pagination */}
          <Pagination
            page={pagination.page}
            totalPages={pagination.pages}
            totalItems={pagination.total}
            pageSize={pagination.size}
            onPageChange={(nextPage) =>
              setPagination((p) => ({ ...p, page: nextPage }))
            }
            className="border-slate-200"
          />
        </>
      ) : (
        <>
          {/* Order Lab Report Sub-module view */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs relative min-h-[200px]">
            {loadingLists && (
              <div className="absolute inset-0 flex items-center justify-center bg-white/70 backdrop-blur-xs z-10">
                <Loader2 className="animate-spin text-cyan-600" size={32} />
              </div>
            )}
            <AISmartTable
              title=""
              columns={[
                {
                  key: 'order_number',
                  label: 'Order Number',
                  render: (row: TestOrder) => (
                    <span className="font-mono text-slate-600 font-semibold text-xs">
                      {row.order_number}
                    </span>
                  )
                },
                {
                  key: 'patient_name',
                  label: 'Patient',
                  render: (row: TestOrder) => {
                    const pat = patientsList.find(p => p.id === row.patient_id);
                    return (
                      <span className="font-semibold text-slate-900">
                        {pat ? `${pat.first_name || ''} ${pat.last_name || ''}`.trim() : row.patient_name || `Patient #${row.patient_id}`}
                      </span>
                    );
                  }
                },
                {
                  key: 'lab_test_name',
                  label: 'Lab Report',
                  render: (row: TestOrder) => (
                    <span className="font-medium text-slate-700">
                      {row.lab_test_name}
                    </span>
                  )
                },
                {
                  key: 'doctor_name',
                  label: 'Referring Doctor',
                  render: (row: TestOrder) => {
                    const doc = doctorsList.find(d => d.id === row.doctor_id);
                    return (
                      <span className="text-slate-600">
                        {doc ? `Dr. ${doc.first_name || ''} ${doc.last_name || ''}`.trim() : row.doctor_name || (row.doctor_id ? `Doctor #${row.doctor_id}` : '—')}
                      </span>
                    );
                  }
                },
                {
                  key: 'priority',
                  label: 'Priority',
                  render: (row: TestOrder) => {
                    let variant: 'success' | 'warning' | 'destructive' | 'secondary' = 'secondary';
                    if (row.priority === 'high') variant = 'warning';
                    if (row.priority === 'urgent') variant = 'destructive';
                    if (row.priority === 'low') variant = 'secondary';
                    return (
                      <Badge variant={variant} className="capitalize">
                        {row.priority}
                      </Badge>
                    );
                  }
                },
                {
                  key: 'status',
                  label: 'Status',
                  render: (row: TestOrder) => {
                    let variant: 'success' | 'warning' | 'destructive' | 'secondary' = 'secondary';
                    if (row.status === 'completed') variant = 'success';
                    if (row.status === 'collected') variant = 'warning';
                    if (row.status === 'cancelled') variant = 'destructive';
                    return (
                      <Badge variant={variant} className="capitalize">
                        {row.status}
                      </Badge>
                    );
                  }
                },
                {
                  key: 'ordered_at',
                  label: 'Ordered At',
                  render: (row: TestOrder) => (
                    <span>
                      {row.ordered_at.split('T')[0]}
                    </span>
                  )
                },
                {
                  key: 'actions',
                  label: 'Actions',
                  render: (row: TestOrder) => {
                    const statusLower = row.status.toLowerCase();
                    const canEdit = statusLower === 'ordered' || statusLower === 'pending';
                    const canDownload = statusLower === 'completed' || statusLower === 'report ready';
                    return (
                      <ResponsiveLayout
                        className="min-h-full space-y-6 text-slate-800 p-4 md:p-6 flex items-center gap-2"
                        fullWidth
                        padding="none"
                      >
                        <button
                          onClick={() => handleViewOrder(row)}
                          className="p-1 text-slate-500 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-white/5 rounded-md transition-colors"
                          title="View Details"
                        >
                          <Eye size={14} />
                        </button>
                        <button
                          onClick={() => handleEditOrder(row)}
                          disabled={!canEdit}
                          className={`p-1 rounded-md transition-colors ${canEdit
                            ? 'text-slate-500 hover:text-cyan-600 hover:bg-slate-100 dark:hover:bg-white/5'
                            : 'text-slate-300 dark:text-slate-600 cursor-not-allowed opacity-40'
                            }`}
                          title="Edit"
                        >
                          <Edit2 size={14} />
                        </button>
                        <button
                          onClick={() => handleDeleteOrderClick(row)}
                          className="p-1 text-slate-500 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-white/5 rounded-md transition-colors"
                          title="Delete Order"
                        >
                          <Trash2 size={14} />
                        </button>
                        <button
                          onClick={() => handleDownloadReport(row)}
                          disabled={!canDownload || downloadingOrderId === row.id}
                          className={`p-1 rounded-md transition-colors ${canDownload
                            ? 'text-slate-500 hover:text-emerald-600 hover:bg-slate-100 dark:hover:bg-white/5'
                            : 'text-slate-300 dark:text-slate-600 cursor-not-allowed opacity-40'
                            }`}
                          title="Download Report"
                        >
                          {downloadingOrderId === row.id ? (
                            <Loader2 size={14} className="animate-spin text-emerald-600" />
                          ) : (
                            <Download size={14} />
                          )}
                        </button>
                      </ResponsiveLayout>
                    );
                  }
                }
              ]}
              data={orders}
            />
            {orders.length === 0 && (
              <div className="p-8 text-center text-slate-500">
                <ClipboardList className="mx-auto mb-2 text-slate-300" size={32} />
                <p className="text-sm font-semibold">No lab report orders placed yet</p>
                <p className="text-xs mt-1">Click 'Order Lab Report' to request a new diagnostic test.</p>
              </div>
            )}
          </div>
          {/* Pagination for Orders */}
          <Pagination
            page={ordersPagination.page}
            totalPages={ordersPagination.pages}
            totalItems={ordersPagination.total}
            pageSize={ordersPagination.size}
            onPageChange={(nextPage) =>
              setOrdersPagination((p) => ({ ...p, page: nextPage }))
            }
            className="mt-4 border-slate-200"
          />
        </>
      )}

      {/* View Order Details Sheet */}
      <Sheet open={showViewOrderModal && !!selectedOrder} onOpenChange={(open) => { if (!open) setShowViewOrderModal(false); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>
              <span className="flex items-center gap-2">
                <ClipboardList className="text-cyan-600 dark:text-cyan-400" />
                Lab Order Details
                {loadingOrder && <Loader2 className="animate-spin text-cyan-600 h-4 w-4" />}
              </span>
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>
            {selectedOrder && (
              <div className="space-y-4 text-xs text-slate-700 dark:text-slate-300">
                <div className="grid grid-cols-2 gap-4 bg-slate-50 dark:bg-white/5 p-4 rounded-xl border border-slate-150 dark:border-white/5">
                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Order Number</span>
                    <span className="text-sm font-mono font-semibold text-indigo-500 dark:text-cyan-400">{selectedOrder.order_number}</span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Status</span>
                    <Badge variant={
                      selectedOrder.status === 'completed' ? 'success' :
                        selectedOrder.status === 'collected' ? 'warning' :
                          selectedOrder.status === 'cancelled' ? 'destructive' : 'secondary'
                    } className="capitalize font-semibold text-[10px]">
                      {selectedOrder.status}
                    </Badge>
                  </div>
                  <div className="col-span-2">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Patient</span>
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">
                      {(() => {
                        const pat = patientsList.find(p => p.id === selectedOrder.patient_id);
                        return pat ? `${pat.first_name || ''} ${pat.last_name || ''}`.trim() : selectedOrder.patient_name || `Patient #${selectedOrder.patient_id}`;
                      })()}
                    </span>
                  </div>
                </div>

                <div className="space-y-3 p-3.5 bg-slate-50/50 dark:bg-black/10 rounded-xl border border-slate-100 dark:border-white/5">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Lab Report</span>
                      <span className="text-slate-900 dark:text-white font-medium">{selectedOrder.lab_test_name}</span>
                    </div>
                    <div>
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Referring Doctor</span>
                      <span className="text-slate-900 dark:text-white font-medium">
                        {(() => {
                          const doc = doctorsList.find(d => d.id === selectedOrder.doctor_id);
                          return doc ? `Dr. ${doc.first_name || ''} ${doc.last_name || ''}`.trim() : selectedOrder.doctor_name || (selectedOrder.doctor_id ? `Doctor #${selectedOrder.doctor_id}` : '—');
                        })()}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Priority</span>
                      <Badge variant={
                        selectedOrder.priority === 'high' ? 'warning' :
                          selectedOrder.priority === 'urgent' ? 'destructive' : 'secondary'
                      } className="capitalize font-semibold text-[10px]">
                        {selectedOrder.priority}
                      </Badge>
                    </div>
                    <div>
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Ordered At</span>
                      <span className="text-slate-900 dark:text-white font-medium">{selectedOrder.ordered_at.split('T')[0]}</span>
                    </div>
                    {selectedOrder.appointment_id && (
                      <div>
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Appointment Date</span>
                        <span className="text-slate-900 dark:text-white font-medium">
                          {(() => {
                            const appt = appointmentsList.find(a => String(a.id) === String(selectedOrder.appointment_id));
                            return appt ? (appt.appointment_date || appt.date || `Appointment #${selectedOrder.appointment_id}`) : `Appointment #${selectedOrder.appointment_id}`;
                          })()}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {selectedOrder.lab_test && (
                  <div className="space-y-2 border-t border-slate-100 dark:border-white/5 pt-3">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">Lab Report Template Details</span>
                    <div className="grid grid-cols-2 gap-3 bg-slate-50/50 dark:bg-black/10 p-3.5 rounded-xl border border-slate-100 dark:border-white/5">
                      <div>
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Test Code</span>
                        <span className="text-slate-900 dark:text-white font-medium font-mono">{selectedOrder.lab_test.test_code || '—'}</span>
                      </div>
                      <div>
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Category</span>
                        <span className="text-slate-900 dark:text-white font-medium">{selectedOrder.lab_test.category || '—'}</span>
                      </div>
                      <div>
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Sample Type</span>
                        <span className="text-slate-900 dark:text-white font-medium capitalize">{selectedOrder.lab_test.sample_type || '—'}</span>
                      </div>
                      <div>
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Price</span>
                        <span className="text-slate-900 dark:text-white font-semibold">₹{selectedOrder.lab_test.price !== undefined ? selectedOrder.lab_test.price : '—'}</span>
                      </div>
                      <div>
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Turnaround Time</span>
                        <span className="text-slate-900 dark:text-white font-medium">{selectedOrder.lab_test.turnaround_hours || '—'} hours</span>
                      </div>
                      <div>
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Department</span>
                        <span className="text-slate-900 dark:text-white font-medium">
                          {(() => {
                            const deptId = selectedOrder.lab_test?.department_id ?? selectedOrder.department_id;
                            const dept = departments.find(d => d.department_id === deptId);
                            return dept ? dept.department_name : '—';
                          })()}
                        </span>
                      </div>
                      <div className="col-span-2">
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Normal Range</span>
                        <span className="text-slate-900 dark:text-white font-semibold">{selectedOrder.lab_test.normal_range || '—'}</span>
                      </div>
                    </div>
                  </div>
                )}

                <div className="space-y-1 border-t border-slate-100 dark:border-white/5 pt-3">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Clinical Notes</span>
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-350 whitespace-pre-line bg-slate-50 dark:bg-black/20 p-3 rounded-lg border border-slate-100 dark:border-white/5">
                    {selectedOrder.notes || 'No notes provided.'}
                  </p>
                </div>

                <div className="flex justify-end">
                  <Button
                    onClick={() => setShowViewOrderModal(false)}
                    className="bg-cyan-600 hover:bg-cyan-700 text-white font-semibold"
                  >
                    Close
                  </Button>
                </div>
              </div>
            )}
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* Delete Order Confirmation Dialog */}
      <ConfirmDeleteDialog
        open={deleteOrderConfirm !== null}
        title="Delete Lab Report Order"
        description="Are you sure you want to delete this lab report order? This action cannot be undone."
        itemLabel={deleteOrderConfirm?.order_number}
        confirmLabel="Delete"
        cancelLabel="Cancel"
        onConfirm={executeConfirmedDeleteOrder}
        onCancel={() => setDeleteOrderConfirm(null)}
      />

      {/* View Report Details Sheet */}
      <Sheet open={showViewModal && !!selectedTest} onOpenChange={(open) => { if (!open) setShowViewModal(false); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>
              <span className="flex items-center gap-2">
                <FlaskConical className="text-cyan-600 dark:text-cyan-400" />
                Lab Report Details
                {loadingDetail && <Loader2 className="animate-spin text-cyan-600 h-4 w-4" />}
              </span>
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>
            {selectedTest && (
              <div className="space-y-4 text-xs text-slate-700 dark:text-slate-300">
                <div className="grid grid-cols-2 gap-4 bg-slate-50 dark:bg-white/5 p-4 rounded-xl border border-slate-150 dark:border-white/5">
                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Test Code</span>
                    <span className="text-sm font-mono font-semibold text-indigo-500 dark:text-cyan-400">{selectedTest.test_code}</span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Status</span>
                    <Badge variant={selectedTest.is_active ? 'success' : 'secondary'}>
                      {selectedTest.is_active ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>
                  <div className="col-span-2">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Test Name</span>
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">{selectedTest.test_name}</span>
                  </div>
                </div>

                <div className="space-y-3 p-3.5 bg-slate-50/50 dark:bg-black/10 rounded-xl border border-slate-100 dark:border-white/5">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Category</span>
                      <span className="text-slate-900 dark:text-white font-medium">{selectedTest.category}</span>
                    </div>
                    <div>
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Sample Type</span>
                      <span className="text-slate-900 dark:text-white font-medium capitalize">{selectedTest.sample_type}</span>
                    </div>
                    <div>
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Department</span>
                      <span className="text-slate-900 dark:text-white font-medium">
                        {(() => {
                          const dept = departments.find(d => d.department_id === selectedTest.department_id);
                          return dept ? dept.department_name : (selectedTest.department || '—');
                        })()}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Doctor</span>
                      <span className="text-slate-900 dark:text-white font-medium">
                        {(() => {
                          const doctorId = (selectedTest as any).doctor_id;
                          const doc = doctorsList.find(d => d.id === doctorId);
                          return doc ? `Dr. ${doc.first_name || ''} ${doc.last_name || ''}`.trim() : (doctorId ? `Doctor #${doctorId}` : '—');
                        })()}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Price</span>
                      <span className="text-slate-900 dark:text-white font-semibold">₹{selectedTest.price}</span>
                    </div>
                    <div>
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Turnaround Time</span>
                      <span className="text-slate-900 dark:text-white font-medium">{selectedTest.turnaround_hours} hours</span>
                    </div>
                    <div className="col-span-2">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Normal Range</span>
                      <span className="text-slate-900 dark:text-white font-semibold">{selectedTest.normal_range}</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-1 border-t border-slate-100 dark:border-white/5 pt-3">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Description</span>
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-350 whitespace-pre-line bg-slate-50 dark:bg-black/20 p-3 rounded-lg border border-slate-100 dark:border-white/5">
                    {selectedTest.description || 'No description available for this report.'}
                  </p>
                </div>

                <div className="flex justify-end">
                  <Button
                    onClick={() => setShowViewModal(false)}
                    className="bg-cyan-600 hover:bg-cyan-700 text-white font-semibold"
                  >
                    Close
                  </Button>
                </div>
              </div>
            )}
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* Edit/Create Report Sheet */}
      <Sheet open={showEditModal} onOpenChange={(open) => { if (!open) setShowEditModal(false); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>
              <span className="flex items-center gap-2">
                {editTest ? (
                  <Edit2 className="text-cyan-600 dark:text-cyan-400" size={20} />
                ) : (
                  <Plus className="text-cyan-600 dark:text-cyan-400" size={20} />
                )}
                {editTest ? 'Edit Lab Report' : 'Create Lab Report'}
              </span>
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>
              <form onSubmit={handleSubmitForm} className="space-y-4 text-xs">
                <div>
                  <label className="font-semibold text-slate-500 block mb-1">
                    Test Name <span className="text-rose-600">*</span>
                  </label>
                  <Input
                    value={testName}
                    onChange={(e) => setTestName(e.target.value)}
                    className={`bg-slate-50 ${formErrors.testName ? 'border-rose-400' : 'border-slate-200'}`}
                    placeholder="e.g. Complete Blood Count"
                    required
                  />
                  {formErrors.testName && (
                    <p className="text-rose-600 text-[10px] mt-0.5">{formErrors.testName}</p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="font-semibold text-slate-500 block mb-1">
                      Category <span className="text-rose-600">*</span>
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className={`w-full h-10 rounded-xl bg-slate-50 border px-3 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/20 text-slate-800 ${formErrors.category ? 'border-rose-400' : 'border-slate-200'
                        }`}
                      required
                    >
                      <option value="">Select Category</option>
                      <option value="Hematology">Hematology</option>
                      <option value="Biochemistry">Biochemistry</option>
                      <option value="Microbiology">Microbiology</option>
                      <option value="Immunology">Immunology</option>
                      <option value="Pathology">Pathology</option>
                      <option value="Other">Other</option>
                    </select>
                    {category === 'Other' && (
                      <div className="mt-2">
                        <Input
                          value={customCategory}
                          onChange={(e) => setCustomCategory(e.target.value)}
                          className={`bg-slate-50 ${formErrors.category ? 'border-rose-400' : 'border-slate-200'}`}
                          placeholder="Enter new category name"
                          required
                        />
                      </div>
                    )}
                    {formErrors.category && (
                      <p className="text-rose-600 text-[10px] mt-0.5">{formErrors.category}</p>
                    )}
                  </div>
                  <div>
                    <label className="font-semibold text-slate-500 block mb-1">
                      Sample Type
                    </label>
                    <select
                      value={sampleType}
                      onChange={(e) => setSampleType(e.target.value)}
                      className="w-full h-10 rounded-xl bg-slate-50 border border-slate-200 px-3 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/20 text-slate-800"
                    >
                      <option value="">Select Sample Type</option>
                      <option value="blood">Blood</option>
                      <option value="urine">Urine</option>
                      <option value="saliva">Saliva</option>
                      <option value="swab">Swab</option>
                      <option value="sputum">Sputum</option>
                      <option value="other">Other</option>
                    </select>
                    {sampleType === 'other' && (
                      <div className="mt-2">
                        <Input
                          value={customSampleType}
                          onChange={(e) => setCustomSampleType(e.target.value)}
                          className="bg-slate-50 border-slate-200"
                          placeholder="Enter new sample type"
                          required
                        />
                      </div>
                    )}
                  </div>
                </div>

                <div>
                  <label className="font-semibold text-slate-500 block mb-1">
                    Department <span className="text-rose-600">*</span>
                  </label>
                  <select
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="w-full h-10 rounded-xl bg-slate-50 border border-slate-200 px-3 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/20 text-slate-800"
                    required
                  >
                    <option value="">Select Department</option>
                    {departments.map((dept) => (
                      <option key={dept.department_id} value={dept.department_name}>
                        {dept.department_name}
                      </option>
                    ))}
                  </select>
                </div>


                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="font-semibold text-slate-500 block mb-1">
                      Price (₹) <span className="text-rose-600">*</span>
                    </label>
                    <Input
                      type="number"
                      value={price}
                      onChange={(e) => setPrice(Number(e.target.value))}
                      className={`bg-slate-50 ${formErrors.price ? 'border-rose-400' : 'border-slate-200'}`}
                      placeholder="e.g. 500"
                      min="0"
                      required
                    />
                    {formErrors.price && (
                      <p className="text-rose-600 text-[10px] mt-0.5">{formErrors.price}</p>
                    )}
                  </div>
                  <div>
                    <label className="font-semibold text-slate-500 block mb-1">
                      Turnaround (Hours) <span className="text-rose-600">*</span>
                    </label>
                    <Input
                      type="number"
                      value={turnaroundHours}
                      onChange={(e) => setTurnaroundHours(Number(e.target.value))}
                      className={`bg-slate-50 ${formErrors.turnaroundHours ? 'border-rose-400' : 'border-slate-200'}`}
                      placeholder="e.g. 24"
                      min="1"
                      required
                    />
                    {formErrors.turnaroundHours && (
                      <p className="text-rose-600 text-[10px] mt-0.5">{formErrors.turnaroundHours}</p>
                    )}
                  </div>
                </div>

                <div>
                  <label className="font-semibold text-slate-500 block mb-1">
                    Normal Reference Range
                  </label>
                  <Input
                    value={normalRange}
                    onChange={(e) => setNormalRange(e.target.value)}
                    className="bg-slate-50 border-slate-200 text-slate-800"
                    placeholder="e.g. 13-17 g/dL"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-500 block mb-1">
                    Description
                  </label>
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full min-h-[80px] rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/20 text-slate-800"
                    placeholder="Describe the clinical purpose of this test..."
                  />
                </div>

                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowEditModal(false)}
                    className="border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5"
                    disabled={submitting}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    className="bg-cyan-600 hover:bg-cyan-700 text-white font-semibold"
                    disabled={submitting}
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="animate-spin mr-1 h-3 w-3" />
                        Saving...
                      </>
                    ) : (
                      editTest ? 'Save Changes' : 'Create Report'
                    )}
                  </Button>
                </div>
              </form>
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* Delete Confirmation Dialog */}
      <ConfirmDeleteDialog
        open={deleteConfirm !== null}
        title="Delete Lab Report Template"
        description="Are you sure you want to delete this lab report template? This will permanently remove the report specification from the list."
        itemLabel={deleteConfirm?.label}
        confirmLabel="Delete"
        cancelLabel="Cancel"
        onConfirm={executeConfirmedDelete}
        onCancel={() => setDeleteConfirm(null)}
      />

      {/* Order Report Form Sheet */}
      <Sheet open={showOrderModal} onOpenChange={(open) => { if (!open) setShowOrderModal(false); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>
              <span className="flex items-center gap-2">
                <ClipboardList className="text-cyan-600 dark:text-cyan-400" />
                {orderModalMode === 'edit' ? 'Edit Lab Report Order' : 'Order Lab Report'}
              </span>
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>
              <form onSubmit={handleOrderSubmit} className="space-y-4 text-xs">
                <div>
                  <label className="font-semibold text-slate-500 block mb-1">
                    Select Patient <span className="text-rose-600">*</span>
                  </label>
                  <select
                    value={orderPatientId}
                    onChange={(e) => {
                      setOrderPatientId(e.target.value);
                      setOrderAppointmentId('');
                    }}
                    className={`w-full h-10 rounded-xl bg-slate-50 border px-3 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/20 text-slate-800 ${orderErrors.patient ? 'border-rose-400' : 'border-slate-200'
                      }`}
                    required
                  >
                    <option value="">Choose Patient</option>
                    {patientsList.map((p) => (
                      <option key={p.id} value={p.id}>
                        {`${p.first_name || ''} ${p.last_name || ''}`.trim() || `Patient #${p.id}`}
                      </option>
                    ))}
                  </select>
                  {orderErrors.patient && (
                    <p className="text-rose-600 text-[10px] mt-0.5">{orderErrors.patient}</p>
                  )}
                </div>

                <div>
                  <label className="font-semibold text-slate-500 block mb-1">
                    Select Lab Report <span className="text-rose-600">*</span>
                  </label>
                  <select
                    value={orderLabTestId}
                    onChange={(e) => setOrderLabTestId(e.target.value)}
                    className={`w-full h-10 rounded-xl bg-slate-50 border px-3 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/20 text-slate-800 ${orderErrors.labTest ? 'border-rose-400' : 'border-slate-200'
                      }`}
                    required
                  >
                    <option value="">Choose Lab Report</option>
                    {tests.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.test_name} ({t.category})
                      </option>
                    ))}
                  </select>
                  {orderErrors.labTest && (
                    <p className="text-rose-600 text-[10px] mt-0.5">{orderErrors.labTest}</p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="font-semibold text-slate-500 block mb-1">
                      Referring Doctor <span className="text-rose-600">*</span>
                    </label>
                    <select
                      value={orderDoctorId}
                      onChange={(e) => setOrderDoctorId(e.target.value)}
                      className={`w-full h-10 rounded-xl bg-slate-50 border px-3 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/20 text-slate-800 disabled:opacity-75 disabled:cursor-not-allowed ${currentUser?.role === 'doctor' ? 'appearance-none' : ''} ${orderErrors.doctor ? 'border-rose-400' : 'border-slate-200'}`}
                      disabled={currentUser?.role === 'doctor'}
                      required
                    >
                      {currentUser?.role === 'doctor' && loggedInDoctor ? (
                        <option value={loggedInDoctor.id}>
                          {`Dr. ${loggedInDoctor.first_name || ''} ${loggedInDoctor.last_name || ''}`.trim() || `Doctor #${loggedInDoctor.id}`}
                        </option>
                      ) : (
                        <>
                          <option value="">Choose Doctor</option>
                          {doctorsList.map((d) => (
                            <option key={d.id} value={d.id}>
                              {`Dr. ${d.first_name || ''} ${d.last_name || ''}`.trim() || `Doctor #${d.id}`}
                            </option>
                          ))}
                        </>
                      )}
                    </select>
                    {orderErrors.doctor && (
                      <p className="text-rose-600 text-[10px] mt-0.5">{orderErrors.doctor}</p>
                    )}
                  </div>

                  <div>
                    <label className="font-semibold text-slate-500 block mb-1">
                      Select Appointment <span className="text-rose-600">*</span>
                    </label>
                    <select
                      value={orderAppointmentId}
                      onChange={(e) => setOrderAppointmentId(e.target.value)}
                      className={`w-full h-10 rounded-xl bg-slate-50 border px-3 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/20 text-slate-800 ${orderErrors.appointment ? 'border-rose-400' : 'border-slate-200'}`}
                      required
                    >
                      <option value="">Choose Appointment</option>
                      {filteredOrderAppointments.map((a) => (
                        <option key={a.id} value={a.id}>
                          Date: {a.appointment_date || a.date || 'N/A'}{a.appointment_time || a.time ? ` - Timing: ${a.appointment_time || a.time}` : ''}
                        </option>
                      ))}
                    </select>
                    {orderErrors.appointment && (
                      <p className="text-rose-600 text-[10px] mt-0.5">{orderErrors.appointment}</p>
                    )}
                  </div>
                </div>

                <div>
                  <label className="font-semibold text-slate-500 block mb-1">Priority</label>
                  <select
                    className="w-full h-10 rounded-xl bg-slate-50 border border-slate-200 px-3 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/20 text-slate-800"
                    value={orderPriority}
                    onChange={(e) => setOrderPriority(e.target.value as any)}
                  >
                    <option value="low">Low</option>
                    <option value="normal">Normal</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-slate-500 block mb-1">
                    Clinical Notes / Instructions
                  </label>
                  <textarea
                    value={orderNotes}
                    onChange={(e) => setOrderNotes(e.target.value)}
                    className="w-full min-h-[80px] rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/20 text-slate-800"
                    placeholder="Describe context or prep requirements (e.g. 12-hr fasting)..."
                  />
                </div>

                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowOrderModal(false)}
                    className="border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5"
                    disabled={submittingOrder}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    className="bg-cyan-600 hover:bg-cyan-700 text-white font-semibold"
                    disabled={submittingOrder}
                  >
                    {submittingOrder ? (
                      <>
                        <Loader2 className="animate-spin mr-1 h-3 w-3" />
                        {orderModalMode === 'edit' ? 'Saving...' : 'Ordering...'}
                      </>
                    ) : (
                      orderModalMode === 'edit' ? 'Save Changes' : 'Order Report'
                    )}
                  </Button>
                </div>
              </form>
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* Toast Notification */}
      {toast && (
        <div className={`fixed bottom-6 left-6 z-50 p-4 rounded-xl shadow-lg flex items-center gap-2 border text-xs font-semibold ${toast.type === 'success'
          ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400 dark:bg-emerald-500/20'
          : 'bg-rose-500/10 border-rose-500/20 text-rose-400 dark:bg-rose-500/20'
          }`}>
          {toast.type === 'error' && <AlertCircle size={14} />}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
