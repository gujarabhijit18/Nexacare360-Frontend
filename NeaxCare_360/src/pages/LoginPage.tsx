import { useState, useEffect, useRef } from 'react';
import { useNavigate, Navigate, useLocation } from 'react-router-dom';
import { Mail, Eye, EyeOff, User, Phone, Calendar, Shield, ChevronDown, ArrowLeft } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { demoUsers } from '../data/users';
import { ROLE_LABELS } from '@/data/roles';
import type { UserRole } from '@/data/roles';
import { LoginVisualPanel } from '@/components/login/LoginVisualPanel';
import { LoginBrandHeader } from '@/components/login/LoginBrandHeader';
import {
  loginApi,
  sendOtpApi,
  activateAccountApi,
  getMeApi,
  forgotPasswordApi,
  resetPasswordApi,
  getRolesApi,
  registerApi,
} from '../api/api';

const LOGIN = {
  primary: '#5B2D6E',
  primaryHover: '#4A2458',
  focusRing: 'focus:ring-[#5B2D6E]/25 focus:border-[#5B2D6E]',
};

const inputClass = `w-full h-11 pl-4 pr-11 rounded-lg border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 outline-none ${LOGIN.focusRing}`;

type AuthView = 'signin' | 'forgot' | 'register';

function getApiErrorMessage(err: unknown): string {
  if (typeof err === 'string') return err;
  if (!err || typeof err !== 'object') return 'Something went wrong';

  if ('detail' in err) {
    const detail = (err as { detail: unknown }).detail;
    if (typeof detail === 'string') return detail;
    if (Array.isArray(detail)) {
      return detail
        .map((item) =>
          typeof item === 'object' && item && 'msg' in item
            ? String((item as { msg: unknown }).msg)
            : String(item)
        )
        .join(', ');
    }
  }

  if ('message' in err) {
    return String((err as { message: unknown }).message);
  }

  return 'Something went wrong';
}

function buildLoginPayload(
  email: string,
  password: string,
  otp: string,
  useOtpMode: boolean
) {
  const trimmedEmail = email.trim();
  const trimmedOtp = otp.trim();

  if (useOtpMode) {
    return {
      email: trimmedEmail,
      password,
      otp: trimmedOtp,
    };
  }

  const payload: { email: string; password: string; otp?: string } = {
    email: trimmedEmail,
    password,
  };

  if (trimmedOtp) payload.otp = trimmedOtp;

  return payload;
}

function isNotActivatedError(err: unknown): boolean {
  const message = getApiErrorMessage(err).toLowerCase();
  return message.includes('not activated') || message.includes('verify otp');
}

function mapApiRoleName(roleName: string): UserRole {
  const normalized = roleName.trim().toLowerCase().replace(/[\s_-]+/g, '');
  const aliasMap: Record<string, UserRole> = {
    admin: 'admin',
    hospitaladmin: 'admin',
    doctor: 'doctor',
    nurse: 'nurse',
    reception: 'reception',
    receptionist: 'reception',
    accountant: 'accountant',
    pharmacy: 'pharmacy',
    pharmacist: 'pharmacy',
    lab: 'lab',
    laboratory: 'lab',
    labtechnician: 'lab',
  };

  if (aliasMap[normalized]) return aliasMap[normalized];

  const roleEntry = Object.entries(ROLE_LABELS).find(
    ([, label]) => label.toLowerCase().replace(/\s+/g, '') === normalized
  );
  return (roleEntry?.[0] ?? 'admin') as UserRole;
}

export function LoginPage() {
  const { login, loginWithApiUser, currentUser } = useApp();
  const navigate = useNavigate();
  const location = useLocation();

  const [authView, setAuthView] = useState<AuthView>('signin');
  const [forgotStep, setForgotStep] = useState<1 | 2>(1);

  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [loginMethod, setLoginMethod] = useState<'email-password' | 'email-otp' | 'phone-otp'>('email-password');
  const [otpSent, setOtpSent] = useState(false);

  const [forgotOtp, setForgotOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const otpInputsRef = useRef<HTMLInputElement[]>([]);
  const [otpArray, setOtpArray] = useState<string[]>(Array(6).fill(''));

  // Registration Form States
  const [regFullName, setRegFullName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regGender, setRegGender] = useState('Male');
  const [regDob, setRegDob] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regRoleName, setRegRoleName] = useState('Patient');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [rolesList, setRolesList] = useState<string[]>([]);

  useEffect(() => {
    const saved = localStorage.getItem('nexacare_remember_email');
    if (location.state && (location.state as { email?: string }).email) {
      const regEmail = (location.state as { email: string }).email;
      setEmail(regEmail);
      setSuccessMessage('Registration successful! Please sign in using your credentials.');
    } else if (saved) {
      setEmail(saved);
    }
  }, [location.state]);

  useEffect(() => {
    if (otpSent) {
      setOtpArray(Array(6).fill(''));
      setOtp('');
      setTimeout(() => {
        otpInputsRef.current[0]?.focus();
      }, 50);
    }
  }, [otpSent]);

  useEffect(() => {
    const loadRoles = async () => {
      try {
        const response = await getRolesApi();
        if (response && response.success && Array.isArray(response.data)) {
          setRolesList(response.data);
          if (response.data.length > 0) {
            if (response.data.includes('Patient')) {
              setRegRoleName('Patient');
            } else {
              setRegRoleName(response.data[0]);
            }
          }
        }
      } catch (err) {
        console.error('Failed to load roles', err);
        // Fallback roles
        setRolesList(['Patient', 'Doctor', 'Nurse', 'Reception', 'Accountant', 'Pharmacy', 'Lab']);
      }
    };
    loadRoles();
  }, []);

  const handleRegister = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setLoading(true);
    clearMessages();

    if (!regFullName.trim()) {
      setError('Please enter your full name.');
      setLoading(false);
      return;
    }
    if (!regEmail.trim()) {
      setError('Please enter your email.');
      setLoading(false);
      return;
    }
    if (!regPhone.trim()) {
      setError('Please enter your phone number.');
      setLoading(false);
      return;
    }
    if (!regDob) {
      setError('Please select your date of birth.');
      setLoading(false);
      return;
    }
    if (!regPassword.trim()) {
      setError('Please enter a password.');
      setLoading(false);
      return;
    }
    if (regPassword.length < 6) {
      setError('Password must be at least 6 characters.');
      setLoading(false);
      return;
    }

    try {
      const payload = {
        full_name: regFullName.trim(),
        email: regEmail.trim(),
        phone: regPhone.trim(),
        gender: regGender,
        date_of_birth: regDob,
        password: regPassword,
        role_name: regRoleName,
      };

      const response = await registerApi(payload);
      if (response && (response.success || response.id || response.email)) {
        setSuccessMessage(response.message || 'Registration successful! You can sign in now.');
        // Set email in login page for easy login
        setEmail(regEmail.trim());
        setAuthView('signin');
        // Clear reg form
        setRegFullName('');
        setRegEmail('');
        setRegPhone('');
        setRegDob('');
        setRegPassword('');
      } else {
        setError(response?.message || 'Registration failed');
      }
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  if (currentUser) {
    return <Navigate to={`/${currentUser.role}/dashboard`} replace />;
  }

  const clearMessages = () => {
    setError('');
    setSuccessMessage('');
  };

  const openForgotPassword = () => {
    setAuthView('forgot');
    setForgotStep(1);
    setOtpSent(false);
    setForgotOtp('');
    setNewPassword('');
    setConfirmPassword('');
    clearMessages();
  };

  const backToSignIn = () => {
    setAuthView('signin');
    setForgotStep(1);
    setForgotOtp('');
    setNewPassword('');
    setConfirmPassword('');
    clearMessages();
  };

  const sendLoginOtpEmail = async () => {
    const response = (await sendOtpApi({ email: email.trim() })) as {
      success?: boolean;
      message?: string;
      data?: { message?: string };
    };
    if (response?.success) {
      return true;
    }
    setError(response?.message || 'Failed to send OTP');
    return false;
  };

  const sendLoginOtpPhone = async () => {
    const response = (await sendOtpApi({ phone: phone.trim() })) as {
      success?: boolean;
      message?: string;
      data?: { message?: string };
    };
    if (response?.success) {
      return true;
    }
    setError(response?.message || 'Failed to send OTP');
    return false;
  };

  const handleResendOtp = async () => {
    clearMessages();
    setLoading(true);
    try {
      if (loginMethod === 'email-otp') {
        const sent = await sendLoginOtpEmail();
        if (sent) setSuccessMessage('OTP resent to your email.');
      } else if (loginMethod === 'phone-otp') {
        const sent = await sendLoginOtpPhone();
        if (sent) setSuccessMessage('OTP resent to your mobile number.');
      }
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSendOtp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!email.trim()) {
      setError('Please enter your email.');
      return;
    }
    try {
      setLoading(true);
      clearMessages();
      const response = (await forgotPasswordApi({ email: email.trim() })) as {
        success?: boolean;
        message?: string;
        data?: { message?: string };
      };
      if (response?.success) {
        setForgotStep(2);
        setSuccessMessage(
          response?.message ||
          response?.data?.message ||
          'If the email exists, an OTP has been sent'
        );
      } else {
        setError(response?.message || 'Failed to send reset OTP');
      }
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotResendOtp = async () => {
    await handleForgotSendOtp();
  };

  const handleResetPassword = async (e?: React.FormEvent) => {
    e?.preventDefault();
    clearMessages();

    if (!email.trim()) {
      setError('Please enter your email.');
      return;
    }
    if (!forgotOtp.trim()) {
      setError('Please enter the OTP.');
      return;
    }
    if (!newPassword.trim()) {
      setError('Please enter a new password.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    try {
      setLoading(true);
      const response = (await resetPasswordApi({
        email: email.trim(),
        otp: forgotOtp.trim(),
        new_password: newPassword,
        confirm_password: confirmPassword,
      })) as {
        success?: boolean;
        message?: string;
        data?: { message?: string };
      };
      if (response?.success) {
        setPassword(newPassword);
        setOtp('');
        setForgotOtp('');
        setNewPassword('');
        setConfirmPassword('');
        setAuthView('signin');
        setForgotStep(1);
        setSuccessMessage(
          response?.message ||
          response?.data?.message ||
          'Password reset successful. You can sign in now.'
        );
      } else {
        setError(response?.message || 'Password reset failed');
      }
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const performLogin = async () => {
    let payload: any = {};
    if (loginMethod === 'email-password') {
      payload = {
        email: email.trim(),
        password: password,
      };
    } else if (loginMethod === 'email-otp') {
      payload = {
        email: email.trim(),
        otp: otp.trim(),
      };
    } else if (loginMethod === 'phone-otp') {
      payload = {
        phone: phone.trim(),
        otp: otp.trim(),
      };
    }
    return await loginApi(payload);
  };

  const activateAccount = async () => {
    if (!otp.trim()) {
      setError('Please enter the OTP to activate your account.');
      return false;
    }
    const payload: any = {
      otp: otp.trim(),
    };
    if (loginMethod === 'phone-otp') {
      payload.phone = phone.trim();
    } else {
      payload.email = email.trim();
    }
    const response = (await activateAccountApi(payload)) as { success?: boolean; message?: string };
    if (response?.success) {
      return true;
    }
    setError(response?.message || 'Activation failed');
    return false;
  };

  const handleOtpBoxChange = (val: string, index: number) => {
    const cleanVal = val.replace(/\D/g, '');
    if (!cleanVal) return;

    const newOtp = [...otpArray];
    const char = cleanVal.slice(-1);
    newOtp[index] = char;
    setOtpArray(newOtp);

    const combinedOtp = newOtp.join('');
    setOtp(combinedOtp);

    if (index < 5 && char) {
      otpInputsRef.current[index + 1]?.focus();
    }

    if (combinedOtp.length === 6) {
      triggerAutoLogin(combinedOtp);
    }
  };

  const handleOtpKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, index: number) => {
    if (e.key === 'Backspace') {
      const newOtp = [...otpArray];
      if (newOtp[index]) {
        newOtp[index] = '';
        setOtpArray(newOtp);
        setOtp(newOtp.join(''));
      } else if (index > 0) {
        newOtp[index - 1] = '';
        setOtpArray(newOtp);
        setOtp(newOtp.join(''));
        otpInputsRef.current[index - 1]?.focus();
      }
      e.preventDefault();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasteData = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (pasteData.length === 0) return;

    const newOtp = [...otpArray];
    for (let i = 0; i < 6; i++) {
      if (pasteData[i]) {
        newOtp[i] = pasteData[i];
      }
    }
    setOtpArray(newOtp);
    const combinedOtp = newOtp.join('');
    setOtp(combinedOtp);

    const nextFocusIndex = Math.min(pasteData.length, 5);
    otpInputsRef.current[nextFocusIndex]?.focus();

    if (combinedOtp.length === 6) {
      triggerAutoLogin(combinedOtp);
    }
  };

  const triggerAutoLogin = async (targetOtp: string) => {
    setLoading(true);
    clearMessages();

    const trimmedEmail = email.trim();
    const trimmedPhone = phone.trim();

    try {
      let response;
      try {
        let payload: any = {};
        if (loginMethod === 'email-otp') {
          payload = {
            email: trimmedEmail,
            otp: targetOtp.trim(),
          };
        } else if (loginMethod === 'phone-otp') {
          payload = {
            phone: trimmedPhone,
            otp: targetOtp.trim(),
          };
        }
        response = await loginApi(payload);
      } catch (loginErr) {
        if (isNotActivatedError(loginErr)) {
          const payload: any = {
            otp: targetOtp.trim(),
          };
          if (loginMethod === 'phone-otp') {
            payload.phone = trimmedPhone;
          } else {
            payload.email = trimmedEmail;
          }
          const actResponse = (await activateAccountApi(payload)) as { success?: boolean; message?: string };
          if (actResponse?.success) {
            let retryPayload: any = {};
            if (loginMethod === 'email-otp') {
              retryPayload = {
                email: trimmedEmail,
                otp: targetOtp.trim(),
              };
            } else if (loginMethod === 'phone-otp') {
              retryPayload = {
                phone: trimmedPhone,
                otp: targetOtp.trim(),
              };
            }
            response = await loginApi(retryPayload);
          } else {
            setError(actResponse?.message || 'Activation failed');
            setLoading(false);
            return;
          }
        } else {
          throw loginErr;
        }
      }

      if (response?.success) {
        const accessToken = response?.data?.access_token;
        const refreshToken = response?.data?.refresh_token;

        if (accessToken) localStorage.setItem('access_token', accessToken);
        if (refreshToken) localStorage.setItem('refresh_token', refreshToken);

        setSuccessMessage(response?.message || 'Login successful');

        if (accessToken) {
          let profileResponse;
          try {
            profileResponse = await getMeApi(accessToken);
          } catch (profileErr) {
            console.warn('Failed to retrieve profile from API, using fallback:', profileErr);
            let userId = 'api-user';
            try {
              const base64Url = accessToken.split('.')[1];
              const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
              const jsonPayload = decodeURIComponent(
                window
                  .atob(base64)
                  .split('')
                  .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
                  .join('')
              );
              const decoded = JSON.parse(jsonPayload);
              if (decoded && decoded.sub) {
                userId = String(decoded.sub);
              }
            } catch (jwtErr) {
              console.error('Error decoding JWT token:', jwtErr);
            }

            const normEmail = trimmedEmail.toLowerCase();
            let guessedRole = 'Hospital Admin';

            let foundInStaff = false;
            try {
              const localStaffRaw = localStorage.getItem('nexacare_local_doctors_staff');
              if (localStaffRaw) {
                const staffList = JSON.parse(localStaffRaw);
                const matchingStaff = staffList.find(
                  (s: any) =>
                    (s.email && s.email.toLowerCase() === normEmail) ||
                    (s.phone && s.phone.replace(/\D/g, '') === trimmedPhone.replace(/\D/g, ''))
                );
                if (matchingStaff) {
                  guessedRole = matchingStaff.role;
                  foundInStaff = true;
                }
              }
            } catch (e) {
              console.warn('Error reading local staff directory:', e);
            }

            if (!foundInStaff) {
              if (normEmail.includes('hospitaladmin') || normEmail.includes('admin')) {
                guessedRole = 'Hospital Admin';
              } else if (normEmail.includes('doctor')) {
                guessedRole = 'Doctor';
              } else if (normEmail.includes('nurse') || normEmail === 'pranot.patil@gmail.com' || normEmail.includes('pranot.patil')) {
                guessedRole = 'Nurse';
              } else if (normEmail.includes('reception')) {
                guessedRole = 'Receptionist';
              } else if (normEmail.includes('accountant')) {
                guessedRole = 'Accountant';
              } else if (normEmail.includes('pharmacy') || normEmail.includes('pharmacist')) {
                guessedRole = 'Pharmacist';
              } else if (normEmail.includes('lab') || normEmail.includes('laboratory') || normEmail.includes('technician')) {
                guessedRole = 'Lab Technician';
              }
            }

            const localPart = trimmedEmail ? trimmedEmail.split('@')[0] : (trimmedPhone || 'User');
            const guessedName = trimmedEmail
              ? localPart
                .split(/[\._\-]+/)
                .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
                .join(' ')
              : `User ${trimmedPhone}`;

            profileResponse = {
              success: true,
              data: {
                id: userId,
                email: trimmedEmail || `${trimmedPhone}@example.com`,
                full_name: guessedName,
                role_name: guessedRole,
                profile_image: null,
              },
            };
          }

          if (profileResponse?.success && profileResponse?.data) {
            const sessionOk = loginWithApiUser(profileResponse.data);
            if (sessionOk) {
              if (rememberMe && trimmedEmail) {
                localStorage.setItem('nexacare_remember_email', trimmedEmail);
              }
              const role = mapApiRoleName(profileResponse.data.role_name);
              navigate(`/${role}/dashboard`);
              return;
            }
          } else {
            setError(profileResponse?.message || 'Failed to retrieve profile data.');
          }
        } else {
          setError('Access token was not provided.');
        }
      } else {
        setError(response?.message || 'Login failed.');
      }
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setLoading(true);
    clearMessages();

    const trimmedEmail = email.trim();
    const trimmedPhone = phone.trim();

    if (loginMethod === 'email-password') {
      if (!trimmedEmail) {
        setError('Please enter your email.');
        setLoading(false);
        return;
      }
      if (!password.trim()) {
        setError('Please enter your password.');
        setLoading(false);
        return;
      }
    } else if (loginMethod === 'email-otp') {
      if (!trimmedEmail) {
        setError('Please enter your email.');
        setLoading(false);
        return;
      }
      if (!otpSent) {
        try {
          const sent = await sendLoginOtpEmail();
          if (sent) {
            setOtpSent(true);
            setSuccessMessage('OTP sent to your email.');
          }
        } catch (err) {
          setError(getApiErrorMessage(err));
        } finally {
          setLoading(false);
        }
        return;
      }
      if (!otp.trim()) {
        setError('Please enter the OTP.');
        setLoading(false);
        return;
      }
    } else if (loginMethod === 'phone-otp') {
      if (!trimmedPhone) {
        setError('Please enter your mobile number.');
        setLoading(false);
        return;
      }
      if (!otpSent) {
        try {
          const sent = await sendLoginOtpPhone();
          if (sent) {
            setOtpSent(true);
            setSuccessMessage('OTP sent to your mobile number.');
          }
        } catch (err) {
          setError(getApiErrorMessage(err));
        } finally {
          setLoading(false);
        }
        return;
      }
      if (!otp.trim()) {
        setError('Please enter the OTP.');
        setLoading(false);
        return;
      }
    }

    try {
      let response;
      try {
        response = await performLogin();
      } catch (loginErr) {
        if (loginMethod === 'email-password') {
          const demoSuccess = login(trimmedEmail, password);
          if (demoSuccess) {
            setSuccessMessage('Logged in successfully (Demo Mode)');
            const matchingUser = demoUsers.find(u => u.email.toLowerCase() === trimmedEmail.toLowerCase());
            if (matchingUser) {
              const role = matchingUser.role;
              navigate(`/${role}/dashboard`);
            } else {
              navigate(`/admin/dashboard`);
            }
            setLoading(false);
            return;
          }
        }

        if (isNotActivatedError(loginErr)) {
          if (!otpSent && !otp.trim()) {
            setError(
              'Account not activated. Please use OTP verification.'
            );
            setOtpSent(true);
            if (loginMethod === 'email-password') {
              setLoginMethod('email-otp');
            }
            if (loginMethod === 'email-password' || loginMethod === 'email-otp') {
              await sendLoginOtpEmail();
            } else {
              await sendLoginOtpPhone();
            }
            setLoading(false);
            return;
          }
          const activated = await activateAccount();
          if (!activated) {
            setLoading(false);
            return;
          }
          response = await performLogin();
        } else {
          throw loginErr;
        }
      }

      if (response?.success) {
        const accessToken = response?.data?.access_token;
        const refreshToken = response?.data?.refresh_token;

        if (accessToken) localStorage.setItem('access_token', accessToken);
        if (refreshToken) localStorage.setItem('refresh_token', refreshToken);

        setSuccessMessage(response?.message || 'Login successful');

        if (accessToken) {
          let profileResponse;
          try {
            profileResponse = await getMeApi(accessToken);
          } catch (profileErr) {
            console.warn('Failed to retrieve profile from API, using fallback:', profileErr);
            let userId = 'api-user';
            try {
              const base64Url = accessToken.split('.')[1];
              const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
              const jsonPayload = decodeURIComponent(
                window
                  .atob(base64)
                  .split('')
                  .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
                  .join('')
              );
              const decoded = JSON.parse(jsonPayload);
              if (decoded && decoded.sub) {
                userId = String(decoded.sub);
              }
            } catch (jwtErr) {
              console.error('Error decoding JWT token:', jwtErr);
            }

            const normEmail = trimmedEmail.toLowerCase();
            let guessedRole = 'Hospital Admin';

            let foundInStaff = false;
            try {
              const localStaffRaw = localStorage.getItem('nexacare_local_doctors_staff');
              if (localStaffRaw) {
                const staffList = JSON.parse(localStaffRaw);
                const matchingStaff = staffList.find(
                  (s: any) =>
                    (s.email && s.email.toLowerCase() === normEmail) ||
                    (s.phone && s.phone.replace(/\D/g, '') === trimmedPhone.replace(/\D/g, ''))
                );
                if (matchingStaff) {
                  guessedRole = matchingStaff.role;
                  foundInStaff = true;
                }
              }
            } catch (e) {
              console.warn('Error reading local staff directory:', e);
            }

            if (!foundInStaff) {
              if (normEmail.includes('hospitaladmin') || normEmail.includes('admin')) {
                guessedRole = 'Hospital Admin';
              } else if (normEmail.includes('doctor')) {
                guessedRole = 'Doctor';
              } else if (normEmail.includes('nurse') || normEmail === 'pranot.patil@gmail.com' || normEmail.includes('pranot.patil')) {
                guessedRole = 'Nurse';
              } else if (normEmail.includes('reception')) {
                guessedRole = 'Receptionist';
              } else if (normEmail.includes('accountant')) {
                guessedRole = 'Accountant';
              } else if (normEmail.includes('pharmacy') || normEmail.includes('pharmacist')) {
                guessedRole = 'Pharmacist';
              } else if (normEmail.includes('lab') || normEmail.includes('laboratory') || normEmail.includes('technician')) {
                guessedRole = 'Lab Technician';
              }
            }

            const localPart = trimmedEmail ? trimmedEmail.split('@')[0] : (trimmedPhone || 'User');
            const guessedName = trimmedEmail
              ? localPart
                .split(/[\._\-]+/)
                .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
                .join(' ')
              : `User ${trimmedPhone}`;

            profileResponse = {
              success: true,
              data: {
                id: userId,
                email: trimmedEmail || `${trimmedPhone}@example.com`,
                full_name: guessedName,
                role_name: guessedRole,
                profile_image: null,
              },
            };
          }

          if (profileResponse?.success && profileResponse?.data) {
            const sessionOk = loginWithApiUser(profileResponse.data);
            if (sessionOk) {
              if (rememberMe && trimmedEmail) {
                localStorage.setItem('nexacare_remember_email', trimmedEmail);
              }
              const role = mapApiRoleName(profileResponse.data.role_name);
              navigate(`/${role}/dashboard`);
              return;
            }
          } else {
            setError(profileResponse?.message || 'Failed to retrieve profile data.');
          }
        } else {
          setError('Access token was not provided.');
        }
      } else {
        setError(response?.message || 'Login failed.');
      }
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-white">
      <LoginVisualPanel />

      <section className="flex-1 relative flex items-center justify-center px-6 py-10 lg:px-14 min-h-screen">
        <div
          className="absolute bottom-0 right-0 w-64 h-64 rounded-full bg-purple-100/70 translate-x-1/3 translate-y-1/3 pointer-events-none"
          aria-hidden
        />

        <div className="relative z-10 w-full max-w-md">
          <div className="lg:hidden mb-8 flex justify-center">
            <LoginBrandHeader />
          </div>

          <div className="hidden lg:block mb-10">
            <LoginBrandHeader />
          </div>

          {authView === 'signin' && (
            <>
              <h1 className="text-3xl font-bold text-slate-900">Sign In</h1>
              <p className="mt-2 text-sm text-slate-500 leading-relaxed">
                Welcome to <strong className="text-slate-700 font-semibold">NexaCare AI 360</strong>.
                Choose your preferred login method to access your dashboard.
              </p>

              {/* Login Method Tabs */}
              <div className="mt-6 flex p-1 bg-slate-100 rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    setLoginMethod('email-password');
                    clearMessages();
                    setOtpSent(false);
                    setOtp('');
                  }}
                  className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all ${loginMethod === 'email-password'
                      ? 'bg-white text-slate-800 shadow-sm'
                      : 'text-slate-500 hover:text-slate-800'
                    }`}
                >
                  Email & Password
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLoginMethod('email-otp');
                    clearMessages();
                    setOtpSent(false);
                    setOtp('');
                  }}
                  className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all ${loginMethod === 'email-otp'
                      ? 'bg-white text-slate-800 shadow-sm'
                      : 'text-slate-500 hover:text-slate-800'
                    }`}
                >
                  Email & OTP
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLoginMethod('phone-otp');
                    clearMessages();
                    setOtpSent(false);
                    setOtp('');
                  }}
                  className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all ${loginMethod === 'phone-otp'
                      ? 'bg-white text-slate-800 shadow-sm'
                      : 'text-slate-500 hover:text-slate-800'
                    }`}
                >
                  Mobile & OTP
                </button>
              </div>

              <form onSubmit={handleLogin} className="mt-4 space-y-4">
                {loginMethod !== 'phone-otp' ? (
                  <div>
                    <label htmlFor="email" className="text-sm font-medium text-slate-700 mb-1.5 block">
                      Email
                    </label>
                    <div className="relative">
                      <input
                        id="email"
                        type="email"
                        className={inputClass}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        required
                        autoComplete="email"
                      />
                      <Mail className="absolute right-3 top-3 h-5 w-5 text-slate-400 pointer-events-none" />
                    </div>
                  </div>
                ) : (
                  <div>
                    <label htmlFor="phone" className="text-sm font-medium text-slate-700 mb-1.5 block">
                      Mobile Number
                    </label>
                    <div className="relative">
                      <input
                        id="phone"
                        type="tel"
                        className={inputClass}
                        value={phone}
                        onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 15))}
                        placeholder="Enter mobile number"
                        required
                        autoComplete="tel"
                      />
                      <Phone className="absolute right-3 top-3 h-5 w-5 text-slate-400 pointer-events-none" />
                    </div>
                  </div>
                )}

                {loginMethod === 'email-password' && (
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label htmlFor="password" className="text-sm font-medium text-slate-700">
                        Password
                      </label>
                    </div>
                    <div className="relative">
                      <input
                        id="password"
                        type={showPassword ? 'text' : 'password'}
                        className={inputClass}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        required
                        autoComplete="current-password"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-3 text-slate-400 hover:text-[#5B2D6E]"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                      </button>
                    </div>
                  </div>
                )}

                 {loginMethod !== 'email-password' && otpSent && (
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-sm font-medium text-slate-700">
                        OTP Code
                      </label>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={handleResendOtp}
                          disabled={loading}
                          className="text-sm text-[#5B2D6E] hover:text-[#4A2458] font-medium disabled:opacity-60"
                        >
                          Resend OTP
                        </button>
                      </div>
                    </div>
                    
                    <div className="flex gap-2 justify-between mb-2">
                      {Array.from({ length: 6 }).map((_, index) => (
                        <input
                          key={index}
                          ref={(el) => {
                            if (el) otpInputsRef.current[index] = el;
                          }}
                          type="text"
                          inputMode="numeric"
                          maxLength={1}
                          className="w-12 h-12 text-center rounded-lg border border-slate-200 bg-white text-lg font-bold text-slate-900 outline-none focus:ring-2 focus:ring-[#5B2D6E]/25 focus:border-[#5B2D6E]"
                          value={otpArray[index] || ''}
                          onChange={(e) => handleOtpBoxChange(e.target.value, index)}
                          onKeyDown={(e) => handleOtpKeyDown(e, index)}
                          onPaste={handleOtpPaste}
                          placeholder="-"
                          required
                          autoComplete="one-time-code"
                        />
                      ))}
                    </div>
                    
                    <p className="mt-1.5 text-xs text-slate-500">
                      Enter the 6-digit OTP sent to your {loginMethod === 'email-otp' ? 'email' : 'mobile number'}.
                    </p>
                  </div>
                )}

                {loginMethod === 'email-password' && (
                  <div className="flex items-center justify-between text-sm pt-1">
                    <label className="flex items-center gap-2 text-slate-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="rounded border-slate-300 text-[#5B2D6E] focus:ring-[#5B2D6E]"
                      />
                      Keep me signed in
                    </label>
                    <button
                      type="button"
                      onClick={openForgotPassword}
                      className="text-[#5B2D6E] hover:text-[#4A2458] font-medium"
                    >
                      Forget Password?
                    </button>
                  </div>
                )}

                {successMessage && (
                  <p className="text-sm text-green-700 bg-green-50 border border-green-100 rounded-lg px-3 py-2">
                    {successMessage}
                  </p>
                )}

                {error && (
                  <p className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-11 rounded-lg bg-[#5B2D6E] text-white text-sm font-semibold hover:bg-[#4A2458] active:opacity-90 disabled:opacity-60 disabled:bg-slate-400"
                >
                  {loading
                    ? 'Loading...'
                    : loginMethod === 'email-password'
                      ? 'Sign In'
                      : otpSent
                        ? 'Sign In'
                        : 'Send OTP'}
                </button>
              </form>
            </>
          )}

          {authView === 'forgot' && (
            <>
              <h1 className="text-3xl font-bold text-slate-900">Reset Password</h1>
              <p className="mt-2 text-sm text-slate-500 leading-relaxed">
                {forgotStep === 1
                  ? 'Enter your email and we will send you an OTP to reset your password.'
                  : 'Enter the OTP and your new password below.'}
              </p>

              {forgotStep === 1 ? (
                <form onSubmit={handleForgotSendOtp} className="mt-6 space-y-4">
                  <div>
                    <label htmlFor="forgot-email" className="text-sm font-medium text-slate-700 mb-1.5 block">
                      Email
                    </label>
                    <div className="relative">
                      <input
                        id="forgot-email"
                        type="email"
                        className={inputClass}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        required
                        autoComplete="email"
                      />
                      <Mail className="absolute right-3 top-3 h-5 w-5 text-slate-400 pointer-events-none" />
                    </div>
                  </div>

                  {successMessage && (
                    <p className="text-sm text-green-700 bg-green-50 border border-green-100 rounded-lg px-3 py-2">
                      {successMessage}
                    </p>
                  )}

                  {error && (
                    <p className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-11 rounded-lg bg-[#5B2D6E] text-white text-sm font-semibold hover:bg-[#4A2458] active:opacity-90 disabled:opacity-60 disabled:bg-slate-400"
                  >
                    {loading ? 'Sending OTP…' : 'Send OTP'}
                  </button>

                  <button
                    type="button"
                    onClick={backToSignIn}
                    className="w-full text-sm text-[#5B2D6E] hover:text-[#4A2458] font-medium"
                  >
                    Back to Sign In
                  </button>
                </form>
              ) : (
                <form onSubmit={handleResetPassword} className="mt-6 space-y-4">
                  <div>
                    <label htmlFor="forgot-email-readonly" className="text-sm font-medium text-slate-700 mb-1.5 block">
                      Email
                    </label>
                    <input
                      id="forgot-email-readonly"
                      type="email"
                      className={`${inputClass} bg-slate-50`}
                      value={email}
                      readOnly
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label htmlFor="forgot-otp" className="text-sm font-medium text-slate-700">
                        OTP
                      </label>
                      <button
                        type="button"
                        onClick={handleForgotResendOtp}
                        disabled={loading}
                        className="text-sm text-[#5B2D6E] hover:text-[#4A2458] font-medium disabled:opacity-60"
                      >
                        Resend OTP
                      </button>
                    </div>
                    <input
                      id="forgot-otp"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      className={inputClass}
                      value={forgotOtp}
                      onChange={(e) => setForgotOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="Enter 6-digit OTP"
                      required
                      autoComplete="one-time-code"
                    />
                  </div>

                  <div>
                    <label htmlFor="new-password" className="text-sm font-medium text-slate-700 mb-1.5 block">
                      New Password
                    </label>
                    <div className="relative">
                      <input
                        id="new-password"
                        type={showNewPassword ? 'text' : 'password'}
                        className={inputClass}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="••••••••"
                        required
                        autoComplete="new-password"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword(!showNewPassword)}
                        className="absolute right-3 top-3 text-slate-400 hover:text-[#5B2D6E]"
                        aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                      >
                        {showNewPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="confirm-password" className="text-sm font-medium text-slate-700 mb-1.5 block">
                      Confirm Password
                    </label>
                    <div className="relative">
                      <input
                        id="confirm-password"
                        type={showConfirmPassword ? 'text' : 'password'}
                        className={inputClass}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="••••••••"
                        required
                        autoComplete="new-password"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        className="absolute right-3 top-3 text-slate-400 hover:text-[#5B2D6E]"
                        aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                      >
                        {showConfirmPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                      </button>
                    </div>
                  </div>

                  {successMessage && (
                    <p className="text-sm text-green-700 bg-green-50 border border-green-100 rounded-lg px-3 py-2">
                      {successMessage}
                    </p>
                  )}

                  {error && (
                    <p className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-11 rounded-lg bg-[#5B2D6E] text-white text-sm font-semibold hover:bg-[#4A2458] active:opacity-90 disabled:opacity-60 disabled:bg-slate-400"
                  >
                    {loading ? 'Resetting…' : 'Reset Password'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setForgotStep(1);
                      clearMessages();
                    }}
                    className="w-full text-sm text-slate-500 hover:text-slate-700"
                  >
                    Change email
                  </button>

                  <button
                    type="button"
                    onClick={backToSignIn}
                    className="w-full text-sm text-[#5B2D6E] hover:text-[#4A2458] font-medium"
                  >
                    Back to Sign In
                  </button>
                </form>
              )}
            </>
          )}

          {authView === 'signin' && (
            <p className="mt-6 text-center text-sm text-slate-500">
              Don&apos;t have an account? Contact Admin
            </p>
          )}

          <p className="text-center text-xs text-slate-400 mt-8">© NexaCare AI 360</p>
        </div>
      </section>
    </div>
  );
}
