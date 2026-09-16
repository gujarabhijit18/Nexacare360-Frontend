const fs = require('fs');
const file = '/home/abhi18/Desktop/NexacareGitHub/Nexacare360-Frontend/NeaxCare_360/src/pages/PatientsPage.tsx';
let content = fs.readFileSync(file, 'utf8');

// Add import
content = content.replace(
  "import { GlassCard } from '@/components/cards/GlassCard';",
  "import { GlassCard } from '@/components/cards/GlassCard';\nimport { StatCard } from '@/components/cards/StatCard';"
);

// Find BentoGrid start and end
const startIdx = content.indexOf('<BentoGrid className="!grid auto-grid-160 gap-2 sm:gap-2.5 lg:gap-3">');
const endIdx = content.indexOf('</BentoGrid>', startIdx) + '</BentoGrid>'.length;

const replacement = `<BentoGrid className="!grid auto-grid-160 gap-2 sm:gap-2.5 lg:gap-3">
        {/* 1. Total Patients */}
        <BentoCell>
          <StatCard
            title={t('patientsPage.summaryCards.totalPatients')}
            value={totalPatients}
            icon={Users}
            color="blue"
            className={\`cursor-pointer transition-all duration-200 h-full hover:scale-[1.02] \${filters.status === 'All' && (!filters.category || filters.category === 'All') && !appliedFromDate && !appliedToDate ? 'ring-2 ring-blue-500/50 border-blue-500 dark:bg-blue-900/20 bg-blue-50/50' : ''}\`}
            role="button"
            tabIndex={0}
            onClick={() => {
              setFromDate('');
              setToDate('');
              setAppliedFromDate('');
              setAppliedToDate('');
              setFilters((f) => ({ ...f, status: 'All', category: 'All' }));
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setFromDate('');
                setToDate('');
                setAppliedFromDate('');
                setAppliedToDate('');
                setFilters((f) => ({ ...f, status: 'All', category: 'All' }));
              }
            }}
          />
        </BentoCell>

        {/* 2. Active */}
        <BentoCell>
          <StatCard
            title={t('patientsPage.summaryCards.active')}
            value={activeCount}
            icon={UserCheck}
            color="emerald"
            className={\`cursor-pointer transition-all duration-200 h-full hover:scale-[1.02] \${filters.status === 'active' && (!filters.category || filters.category === 'All') ? 'ring-2 ring-emerald-500/50 border-emerald-500 dark:bg-emerald-900/20 bg-emerald-50/50' : ''}\`}
            role="button"
            tabIndex={0}
            onClick={() => setFilters((f) => ({ ...f, status: 'active', category: 'All' }))}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setFilters((f) => ({ ...f, status: 'active', category: 'All' }));
              }
            }}
          />
        </BentoCell>

        {/* 3. Inactive */}
        <BentoCell>
          <StatCard
            title={t('patientsPage.summaryCards.inactive')}
            value={inactiveCount}
            icon={ShieldAlert}
            color="amber"
            className={\`cursor-pointer transition-all duration-200 h-full hover:scale-[1.02] \${filters.status === 'inactive' && (!filters.category || filters.category === 'All') ? 'ring-2 ring-amber-500/50 border-amber-500 dark:bg-amber-900/20 bg-amber-50/50' : ''}\`}
            role="button"
            tabIndex={0}
            onClick={() => setFilters((f) => ({ ...f, status: 'inactive', category: 'All' }))}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setFilters((f) => ({ ...f, status: 'inactive', category: 'All' }));
              }
            }}
          />
        </BentoCell>

        {/* 4. This Month */}
        <BentoCell>
          <StatCard
            title={t('patientsPage.summaryCards.thisMonth')}
            value={thisMonthCount}
            icon={Calendar}
            color="purple"
            className={\`cursor-pointer transition-all duration-200 h-full hover:scale-[1.02] \${filters.category === 'this_month' ? 'ring-2 ring-purple-500/50 border-purple-500 dark:bg-purple-900/20 bg-purple-50/50' : ''}\`}
            role="button"
            tabIndex={0}
            onClick={() => {
              const now = new Date();
              const startStr = \`\${now.getFullYear()}-\${String(now.getMonth() + 1).padStart(2, '0')}-01\`;
              const todayDateStr = now.toISOString().split('T')[0];
              setFromDate(startStr);
              setToDate(todayDateStr);
              setAppliedFromDate(startStr);
              setAppliedToDate(todayDateStr);
              setFilters((f) => ({ ...f, status: 'All', category: 'this_month' }));
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                const now = new Date();
                const startStr = \`\${now.getFullYear()}-\${String(now.getMonth() + 1).padStart(2, '0')}-01\`;
                const todayDateStr = now.toISOString().split('T')[0];
                setFromDate(startStr);
                setToDate(todayDateStr);
                setAppliedFromDate(startStr);
                setAppliedToDate(todayDateStr);
                setFilters((f) => ({ ...f, status: 'All', category: 'this_month' }));
              }
            }}
          />
        </BentoCell>

        {/* 5. Today Discharge */}
        <BentoCell>
          <StatCard
            title={t('patientsPage.summaryCards.todayDischarge')}
            value={todayDischargeCount}
            icon={LogOut}
            color="rose"
            className={\`cursor-pointer transition-all duration-200 h-full hover:scale-[1.02] \${filters.category === 'today_discharge' ? 'ring-2 ring-rose-500/50 border-rose-500 dark:bg-rose-900/20 bg-rose-50/50' : ''}\`}
            role="button"
            tabIndex={0}
            onClick={() => setFilters((f) => ({ ...f, category: 'today_discharge' }))}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setFilters((f) => ({ ...f, category: 'today_discharge' }));
              }
            }}
          />
        </BentoCell>

        {/* 6. IPD */}
        <BentoCell>
          <StatCard
            title={t('patientsPage.summaryCards.ipd')}
            value={ipdCount}
            icon={Bed}
            color="indigo"
            className={\`cursor-pointer transition-all duration-200 h-full hover:scale-[1.02] \${filters.category === 'ipd' ? 'ring-2 ring-indigo-500/50 border-indigo-500 dark:bg-indigo-900/20 bg-indigo-50/50' : ''}\`}
            role="button"
            tabIndex={0}
            onClick={() => setFilters((f) => ({ ...f, category: 'ipd' }))}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setFilters((f) => ({ ...f, category: 'ipd' }));
              }
            }}
          />
        </BentoCell>

        {/* 7. OPD */}
        <BentoCell>
          <StatCard
            title={t('patientsPage.summaryCards.opd')}
            value={opdCount}
            icon={Stethoscope}
            color="cyan"
            className={\`cursor-pointer transition-all duration-200 h-full hover:scale-[1.02] \${filters.category === 'opd' ? 'ring-2 ring-cyan-500/50 border-cyan-500 dark:bg-cyan-900/20 bg-cyan-50/50' : ''}\`}
            role="button"
            tabIndex={0}
            onClick={() => setFilters((f) => ({ ...f, category: 'opd' }))}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setFilters((f) => ({ ...f, category: 'opd' }));
              }
            }}
          />
        </BentoCell>

        {/* 8. New Today */}
        <BentoCell>
          <StatCard
            title={t('patientsPage.summaryCards.newToday')}
            value={newTodayCount}
            icon={UserPlus}
            color="teal"
            className={\`cursor-pointer transition-all duration-200 h-full hover:scale-[1.02] \${filters.category === 'new_today' ? 'ring-2 ring-teal-500/50 border-teal-500 dark:bg-teal-900/20 bg-teal-50/50' : ''}\`}
            role="button"
            tabIndex={0}
            onClick={() => {
              const todayDateStr = new Date().toISOString().split('T')[0];
              setFromDate(todayDateStr);
              setToDate(todayDateStr);
              setAppliedFromDate(todayDateStr);
              setAppliedToDate(todayDateStr);
              setFilters((f) => ({ ...f, status: 'All', category: 'new_today' }));
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                const todayDateStr = new Date().toISOString().split('T')[0];
                setFromDate(todayDateStr);
                setToDate(todayDateStr);
                setAppliedFromDate(todayDateStr);
                setAppliedToDate(todayDateStr);
                setFilters((f) => ({ ...f, status: 'All', category: 'new_today' }));
              }
            }}
          />
        </BentoCell>
      </BentoGrid>`;

if (startIdx > -1) {
  content = content.substring(0, startIdx) + replacement + content.substring(endIdx);
  fs.writeFileSync(file, content);
  console.log("Successfully replaced cards in PatientsPage.tsx");
} else {
  console.error("Could not find BentoGrid");
}
