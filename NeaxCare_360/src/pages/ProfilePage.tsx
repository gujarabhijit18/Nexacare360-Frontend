import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { ROLE_LABELS } from '../data/roles';
import { motion } from 'framer-motion';
import { 
  User, 
  Mail, 
  Phone, 
  MapPin, 
  Shield, 
  Hospital, 
  Clock, 
  Camera, 
  Check, 
  Edit3,
  Award,
  Fingerprint
} from 'lucide-react';

export const ProfilePage: React.FC = () => {
  const { theme, currentUser, activeRole } = useApp();
  const [isEditing, setIsEditing] = useState(false);
  const [displayName, setDisplayName] = useState(currentUser?.name || '');
  const [displayEmail, setDisplayEmail] = useState(currentUser?.email || '');
  const [phone, setPhone] = useState('+1 (555) 302-9844');
  const [address, setAddress] = useState('42 Clinical Drive, New York, NY 10001');
  const [bio, setBio] = useState('Board-certified physician specializing in advanced diagnostic medicine. 12+ years of clinical experience across multi-tenant healthcare networks.');
  const [showSaved, setShowSaved] = useState(false);

  const handleSave = () => {
    setIsEditing(false);
    setShowSaved(true);
    setTimeout(() => setShowSaved(false), 3000);
  };

  const getRoleLabel = (role: string) =>
    ROLE_LABELS[role as keyof typeof ROLE_LABELS] ?? role.charAt(0).toUpperCase() + role.slice(1);

  return (
    <div className="space-y-8 text-left max-w-4xl">
      
      {/* Profile Header Card */}
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="p-8 rounded-2xl border bg-[#0b0f19]/70 border-white/5 relative overflow-hidden"
      >
        <div className="absolute top-0 left-0 right-0 h-32 bg-gradient-to-r from-indigo-600/20 via-purple-600/20 to-emerald-600/20" />
        
        <div className="relative flex flex-col sm:flex-row items-start sm:items-end gap-6 pt-16">
          <div className="relative group">
            <img 
              src={currentUser?.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde'} 
              alt="Profile" 
              className="h-24 w-24 rounded-2xl object-cover ring-4 ring-[#0b0f19] shadow-2xl"
            />
            <div className="absolute inset-0 bg-black/50 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center cursor-pointer">
              <Camera size={20} className="text-white" />
            </div>
            <span className="absolute bottom-1 right-1 h-4 w-4 rounded-full bg-emerald-500 ring-2 ring-[#0b0f19] animate-pulse" />
          </div>

          <div className="flex-1">
            <h2 className="text-2xl font-heading font-extrabold text-white tracking-tight">{currentUser?.name || 'Dr. Guest'}</h2>
            <div className="flex flex-wrap items-center gap-3 mt-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-[10px] font-bold uppercase tracking-wider">
                <Shield size={12} />
                {getRoleLabel(activeRole)}
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[10px] font-bold uppercase tracking-wider">
                <Hospital size={12} />
                {currentUser?.hospitalName || 'NexaCare Network'}
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-500/10 border border-purple-500/20 text-purple-400 text-[10px] font-bold uppercase tracking-wider">
                <Award size={12} />
                Verified Professional
              </span>
            </div>
          </div>

          <button
            onClick={() => isEditing ? handleSave() : setIsEditing(true)}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2
              ${isEditing 
                ? 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-500/20' 
                : 'bg-white/5 border border-white/10 text-slate-300 hover:bg-white/10'}`}
          >
            {isEditing ? <><Check size={14} /> Save Changes</> : <><Edit3 size={14} /> Edit Profile</>}
          </button>
        </div>
      </motion.div>

      {showSaved && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[11px] font-semibold flex items-center gap-2"
        >
          <Check size={14} />
          <span>Profile updated. Changes saved to secure EHR network cluster.</span>
        </motion.div>
      )}

      {/* Profile Details Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* Personal Information */}
        <div className="p-6 rounded-2xl border bg-[#0b0f19]/70 border-white/5 space-y-5">
          <h4 className="font-bold text-sm uppercase tracking-wider text-white">Personal Information</h4>
          
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-[9px] uppercase font-bold text-slate-400 flex items-center gap-1.5"><User size={10} /> Full Name</label>
              {isEditing ? (
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full bg-[#030712] border border-white/5 rounded-xl px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-indigo-500"
                />
              ) : (
                <p className="text-sm font-semibold text-white">{displayName}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-[9px] uppercase font-bold text-slate-400 flex items-center gap-1.5"><Mail size={10} /> Email Address</label>
              {isEditing ? (
                <input
                  type="email"
                  value={displayEmail}
                  onChange={(e) => setDisplayEmail(e.target.value)}
                  className="w-full bg-[#030712] border border-white/5 rounded-xl px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-indigo-500"
                />
              ) : (
                <p className="text-sm text-slate-300">{displayEmail}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-[9px] uppercase font-bold text-slate-400 flex items-center gap-1.5"><Phone size={10} /> Phone Number</label>
              {isEditing ? (
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full bg-[#030712] border border-white/5 rounded-xl px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-indigo-500"
                />
              ) : (
                <p className="text-sm text-slate-300">{phone}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-[9px] uppercase font-bold text-slate-400 flex items-center gap-1.5"><MapPin size={10} /> Office Address</label>
              {isEditing ? (
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full bg-[#030712] border border-white/5 rounded-xl px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-indigo-500"
                />
              ) : (
                <p className="text-sm text-slate-300">{address}</p>
              )}
            </div>
          </div>
        </div>

        {/* Bio & Credentials */}
        <div className="space-y-6">
          <div className="p-6 rounded-2xl border bg-[#0b0f19]/70 border-white/5 space-y-4">
            <h4 className="font-bold text-sm uppercase tracking-wider text-white">Professional Biography</h4>
            {isEditing ? (
              <textarea
                rows={4}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full bg-[#030712] border border-white/5 rounded-xl p-3 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
              />
            ) : (
              <p className="text-xs text-slate-400 leading-relaxed">{bio}</p>
            )}
          </div>

          <div className="p-6 rounded-2xl border bg-[#0b0f19]/70 border-white/5 space-y-4">
            <h4 className="font-bold text-sm uppercase tracking-wider text-white">Access Credentials</h4>
            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-black/20 border border-white/5 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Fingerprint size={16} className="text-indigo-400" />
                  <div>
                    <span className="text-xs font-bold text-white block">Security Clearance</span>
                    <span className="text-[9px] text-slate-400 font-mono">Level 5 — Full EHR Access</span>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[9px] font-bold">Active</span>
              </div>

              <div className="p-3 rounded-xl bg-black/20 border border-white/5 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Clock size={16} className="text-indigo-400" />
                  <div>
                    <span className="text-xs font-bold text-white block">Session Duration</span>
                    <span className="text-[9px] text-slate-400 font-mono">Active since 07:00 AM Today</span>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-[9px] font-bold">Online</span>
              </div>
              
              <div className="p-3 rounded-xl bg-black/20 border border-white/5 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Shield size={16} className="text-indigo-400" />
                  <div>
                    <span className="text-xs font-bold text-white block">Two-Factor Auth</span>
                    <span className="text-[9px] text-slate-400 font-mono">TOTP via Authenticator App</span>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[9px] font-bold">Enabled</span>
              </div>
            </div>
          </div>
        </div>
      </div>

    </div>
  );
};
