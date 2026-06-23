import { useState } from 'react';
import { MessageSquare, Send, CheckCircle, Clock, Users } from 'lucide-react';
import { AIModulePageShell } from '@/components/ai/AIModulePageShell';
import { ChartCardShell } from '@/components/charts/ChartCardShell';
import { BarAnalyticsChart } from '@/components/charts/BarAnalyticsChart';
import { AIRecommendationPanel } from '@/components/ai/AIRecommendationPanel';
import { AIActivityFeed } from '@/components/ai/AIActivityFeed';

export function AIMessageReminderPage() {
  const [smsStatus, setSmsStatus] = useState(true);

  const smsKpis = [
    { title: 'SMS Sent', value: 487, trend: 'Today', icon: Send, color: 'indigo' as const },
    { title: 'Delivered', value: '99%', trend: 'Delivery rate', icon: CheckCircle, color: 'emerald' as const },
    { title: 'In Queue', value: 14, trend: 'Pending delivery', icon: Clock, color: 'amber' as const },
    { title: 'Patients Engaged', value: 124, trend: 'Active today', icon: Users, color: 'purple' as const },
  ];

  const smsTemplates = [
    { id: 'SMST-1', name: 'Standard Appointment Reminder', preview: 'Dear {name}, reminder: your appointment with Dr. {doctor} is scheduled for {date} at {time}. Reply YES to confirm or NO to reschedule.' },
    { id: 'SMST-2', name: 'Follow-up Check-in', preview: 'Hi {name}, how are you feeling after your recent appointment? If you need to book a follow-up, reply BOOK.' },
    { id: 'SMST-3', name: 'Pre-appointment Preparation', preview: 'Dear {name}, for your lab test tomorrow at {time}, please fast for 8 hours prior. Contact us for questions.' },
  ];

  const smsQueue = [
    { id: 'REM-SMS01', patientName: 'Peter Parker', phone: '+1 555-0104', status: 'Sent', time: '11:15 AM' },
    { id: 'REM-SMS02', patientName: 'Wanda Maximoff', phone: '+1 555-0105', status: 'Delivered', time: '11:05 AM' },
    { id: 'REM-SMS03', patientName: 'Steve Rogers', phone: '+1 555-0106', status: 'Pending', time: '11:30 AM' },
    { id: 'REM-SMS04', patientName: 'Natasha Romanoff', phone: '+1 555-0107', status: 'Confirmed', time: '10:50 AM' },
  ];

  const deliveryAnalytics = [
    { day: 'Mon', sent: 150, delivered: 148, read: 140 },
    { day: 'Tue', sent: 180, delivered: 179, read: 172 },
    { day: 'Wed', sent: 165, delivered: 164, read: 158 },
    { day: 'Thu', sent: 190, delivered: 188, read: 180 },
    { day: 'Fri', sent: 210, delivered: 209, read: 198 },
  ];

  const smsRecommendations = [
    { id: 'sms-r1', title: 'Optimize Send Times', action: 'Send reminders between 9:00 AM - 11:00 AM for 20% faster response rates.', priority: 'medium' as const },
    { id: 'sms-r2', title: 'Update Opt-out Flow', action: 'Ensure compliance by adding "Reply STOP to opt out" to all automated SMS templates.', priority: 'high' as const },
  ];

  const smsActivity = [
    { id: 'sms-act1', title: 'SMS Confirmed — Natasha Romanoff', time: '10 min ago', icon: MessageSquare, type: 'success' as const },
    { id: 'sms-act2', title: 'SMS Sent — Peter Parker', time: '15 min ago', icon: Send, type: 'info' as const },
    { id: 'sms-act3', title: 'SMS Queued — Steve Rogers', time: '20 min ago', icon: Clock, type: 'warning' as const },
  ];

  return (
    <AIModulePageShell
      title="AI Message Reminder"
      subtitle="Automated SMS and text messaging reminders for patients"
      icon={MessageSquare}
      lastUpdated={new Date().toLocaleString()}
      kpis={smsKpis}
      main={
        <>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 mb-4">Message Reminders Queue</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase text-slate-500 border-b">
                    <th className="pb-2">Patient</th>
                    <th className="pb-2">Phone</th>
                    <th className="pb-2">Status</th>
                    <th className="pb-2">Time</th>
                  </tr>
                </thead>
                <tbody>
                  {smsQueue.map((item) => (
                    <tr key={item.id} className="border-b border-slate-100">
                      <td className="py-3 font-medium text-slate-900">{item.patientName}</td>
                      <td className="py-3 text-slate-600">{item.phone}</td>
                      <td className="py-3">
                        <span className={`px-2 py-0.5 rounded text-xs font-bold ${
                          item.status === 'Sent' ? 'bg-indigo-50 text-indigo-700' :
                          item.status === 'Delivered' ? 'bg-blue-50 text-blue-700' :
                          item.status === 'Confirmed' ? 'bg-emerald-50 text-emerald-700' :
                          'bg-amber-50 text-amber-700'
                        }`}>
                          {item.status}
                        </span>
                      </td>
                      <td className="py-3 text-slate-500">{item.time}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 mb-4">SMS Templates</h3>
            <div className="space-y-3">
              {smsTemplates.map((t) => (
                <div key={t.id} className="p-3 rounded-xl border border-slate-100 bg-slate-50">
                  <div className="flex justify-between items-center mb-1">
                    <span className="font-bold text-xs text-slate-900">{t.name}</span>
                    <span className="text-[10px] text-slate-400 font-mono font-bold">{t.id}</span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1">{t.preview}</p>
                </div>
              ))}
            </div>
          </div>

          <ChartCardShell title="SMS Delivery Analytics" subtitle="Messages sent vs delivered vs confirmed" variant="light" isEmpty={deliveryAnalytics.length === 0}>
            <BarAnalyticsChart
              data={deliveryAnalytics}
              xKey="day"
              bars={[
                { dataKey: 'sent', name: 'Sent', color: '#6366f1' },
                { dataKey: 'delivered', name: 'Delivered', color: '#3b82f6' },
                { dataKey: 'read', name: 'Confirmed', color: '#10b981' },
              ]}
              variant="light"
            />
          </ChartCardShell>
        </>
      }
      sidebar={
        <>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 mb-4">SMS Settings</h3>
            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <span className="text-sm font-medium text-slate-700">Enable SMS Reminders</span>
              <input type="checkbox" checked={smsStatus} onChange={(e) => setSmsStatus(e.target.checked)} className="rounded text-indigo-600 focus:ring-indigo-500" />
            </label>
            <p className="text-xs text-slate-500 mt-3">Messages are scheduled and sent automatically 24 hours prior to booked appointments.</p>
          </div>
          <AIRecommendationPanel recommendations={smsRecommendations} />
          <AIActivityFeed items={smsActivity} />
        </>
      }
    />
  );
}
