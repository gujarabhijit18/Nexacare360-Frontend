import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Heart, Stethoscope, Shield } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { usePatientPortal } from '../context/PatientPortalContext';
import { LanguageSwitcher } from '../components/LanguageSwitcher';

const lightInputClass =
  'flex h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-300';

export function PatientLoginPage() {
  const navigate = useNavigate();
  const { isLoggedIn, isGuest, authStep, setAuthStep, sendOtp, login, continueAsGuest, showToast, t, authError, otpHint } = usePatientPortal();
  const [phone, setPhone] = useState('9876543210');
  const [otp, setOtp] = useState('');
  const [privacyOpen, setPrivacyOpen] = useState(false);

  useEffect(() => {
    if (isLoggedIn || isGuest) navigate('/patient/dashboard', { replace: true });
  }, [isLoggedIn, isGuest, navigate]);

  const handleSendOtp = () => sendOtp(phone);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    login(phone, otp);
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-white text-slate-900">
      {/* Left panel — soft light branding */}
      <div className="lg:w-1/2 bg-gradient-to-br from-indigo-50 via-slate-50 to-cyan-50 border-b lg:border-b-0 lg:border-r border-slate-200 p-8 lg:p-12 flex flex-col justify-center relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-100/40 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-72 h-72 bg-cyan-100/40 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 max-w-md mx-auto lg:mx-0">
          <div className="flex items-center gap-3 mb-8">
            <div className="h-12 w-12 rounded-2xl bg-indigo-600 flex items-center justify-center shadow-md shadow-indigo-200">
              <Heart size={22} className="text-white" />
            </div>
            <div>
              <p className="font-bold text-xl text-slate-900">NexaCare</p>
              <p className="text-xs text-slate-500 uppercase tracking-wider">Patient Portal</p>
            </div>
          </div>

          <div className="hidden lg:flex items-center justify-center my-10">
            <div className="relative h-32 w-32 rounded-3xl bg-white border border-slate-200 shadow-sm flex items-center justify-center">
              <Stethoscope size={64} className="text-indigo-300" />
              <div className="absolute -bottom-2 -right-2 h-10 w-10 rounded-xl bg-emerald-500 flex items-center justify-center shadow-md">
                <Shield size={20} className="text-white" />
              </div>
            </div>
          </div>

          <h1 className="text-2xl lg:text-3xl font-bold leading-tight text-slate-900">{t.welcomeTitle}</h1>
          <p className="text-slate-600 mt-3 text-sm lg:text-base">{t.welcomeSubtitle}</p>
        </div>
      </div>

      {/* Right panel — clean white form */}
      <div className="flex-1 flex items-center justify-center p-6 lg:p-12 bg-white">
        <div className="w-full max-w-md">
          <div className="flex justify-end mb-6">
            <LanguageSwitcher />
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
            <AnimatePresence mode="wait">
              {authStep === 'phone' ? (
                <motion.div
                  key="phone"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  className="space-y-6"
                >
                  <div>
                    <h2 className="text-2xl font-bold text-slate-900">{t.login}</h2>
                    <p className="text-sm text-slate-500 mt-1">Enter your mobile number to continue</p>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-600 mb-1.5 block">{t.phoneLabel}</label>
                    <div className="flex gap-2">
                      <span className="flex items-center px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm font-medium text-slate-700">
                        +91
                      </span>
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                        placeholder="9876543210"
                        className={`${lightInputClass} flex-1`}
                      />
                    </div>
                    {authError && <p className="text-xs text-rose-600 mt-1.5">{authError}</p>}
                  </div>

                  <Button
                    className="w-full h-11 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm shadow-indigo-200"
                    onClick={handleSendOtp}
                  >
                    {t.sendOtp}
                  </Button>

                  <div className="text-center space-y-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => showToast('Registration coming soon')}
                      className="block w-full text-sm text-indigo-600 font-medium hover:text-indigo-700"
                    >
                      {t.register}
                    </button>
                    <button
                      type="button"
                      onClick={continueAsGuest}
                      className="block w-full text-sm text-slate-500 hover:text-slate-700"
                    >
                      {t.continueAsGuest}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPrivacyOpen(true)}
                      className="block w-full text-xs text-slate-400 hover:text-slate-600"
                    >
                      {t.privacyPolicy}
                    </button>
                  </div>
                </motion.div>
              ) : (
                <motion.form
                  key="otp"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  onSubmit={handleLogin}
                  className="space-y-6"
                >
                  <div>
                    <h2 className="text-2xl font-bold text-slate-900">{t.otpLabel}</h2>
                    <p className="text-sm text-slate-500 mt-1">OTP sent to +91 {phone}</p>
                    {otpHint && (
                      <p className="text-xs text-indigo-600 mt-2 font-mono bg-indigo-50 px-2 py-1 rounded-lg inline-block">
                        {otpHint}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-600 mb-1.5 block">{t.otpLabel}</label>
                    <input
                      type="text"
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="123456"
                      maxLength={6}
                      className={`${lightInputClass} text-center text-lg tracking-[0.3em] font-semibold`}
                    />
                    {authError && <p className="text-xs text-rose-600 mt-1.5">{authError}</p>}
                  </div>

                  <Button
                    type="submit"
                    className="w-full h-11 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm shadow-indigo-200"
                  >
                    {t.login}
                  </Button>

                  <button
                    type="button"
                    onClick={() => setAuthStep('phone')}
                    className="text-sm text-slate-500 hover:text-indigo-600 w-full text-center"
                  >
                    Change phone number
                  </button>
                </motion.form>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      <Dialog open={privacyOpen} onOpenChange={setPrivacyOpen}>
        <DialogContent className="bg-white text-slate-900 border-slate-200">
          <DialogHeader>
            <DialogTitle className="text-slate-900">Privacy Policy</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-slate-600">
            NexaCare is committed to protecting your health data. All information is encrypted and stored securely.
            We never share your medical records without your explicit consent. This is a demo portal with mock data only.
          </p>
        </DialogContent>
      </Dialog>
    </div>
  );
}
