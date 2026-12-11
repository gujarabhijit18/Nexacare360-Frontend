import { useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useHidBarcodeScanner } from '@/hooks/useHidBarcodeScanner';

/**
 * When a USB barcode scanner is plugged into this PC/laptop, a patient
 * barcode scan opens that patient's view — no Scan button needed.
 */
export function HidPatientBarcodeListener() {
  const navigate = useNavigate();
  const location = useLocation();
  const lastScanRef = useRef({ value: '', at: 0 });

  useHidBarcodeScanner((barcode) => {
    const now = Date.now();
    if (lastScanRef.current.value === barcode && now - lastScanRef.current.at < 2000) return;
    lastScanRef.current = { value: barcode, at: now };

    const role = location.pathname.split('/').filter(Boolean)[0];
    if (!role || role === 'patient' || role === 'login') return;

    const search = new URLSearchParams({ barcode, t: String(now) }).toString();
    const targetPath = `/${role}/patients`;
    navigate(
      { pathname: targetPath, search: `?${search}` },
      { replace: location.pathname === targetPath || location.pathname === `${targetPath}/` },
    );
  });

  return null;
}
