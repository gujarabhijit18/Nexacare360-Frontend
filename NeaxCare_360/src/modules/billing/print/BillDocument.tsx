import { useState } from 'react';
import type { BillPrintModel } from './billPrintModel';
import { formatInr } from './billPrintModel';
import type { PaperSizeOption } from './paperSizes';

function Money({ value }: { value: number }) {
  return <span>{formatInr(value)}</span>;
}

function HospitalBlock({ model, compact }: { model: BillPrintModel; compact: boolean }) {
  const { hospital } = model;
  const [logoFailed, setLogoFailed] = useState(false);
  const contact = [hospital.phone, hospital.email].filter(Boolean).join(compact ? ' · ' : '  |  ');
  return (
    <header className={compact ? 'text-center' : 'flex items-start gap-4'}>
      {hospital.logoUrl && !logoFailed && (
        <img
          src={hospital.logoUrl}
          alt=""
          className={compact ? 'mx-auto mb-1 h-12 w-12 object-contain' : 'h-16 w-16 shrink-0 object-contain'}
          onError={() => setLogoFailed(true)}
        />
      )}
      <div className={compact ? '' : 'min-w-0 flex-1'}>
        <h1 className={`bill-hospital font-bold tracking-tight text-neutral-900 ${compact ? 'text-sm' : 'text-xl'}`}>
          {hospital.name || 'Hospital'}
        </h1>
        {hospital.address && (
          <p className={`text-neutral-600 ${compact ? 'mt-0.5 text-[10px]' : 'mt-1 text-xs'}`}>{hospital.address}</p>
        )}
        {contact && (
          <p className={`text-neutral-600 ${compact ? 'text-[10px]' : 'mt-0.5 text-xs'}`}>{contact}</p>
        )}
        {hospital.gstin && (
          <p className={`font-medium text-neutral-700 ${compact ? 'text-[10px]' : 'mt-0.5 text-xs'}`}>GSTIN: {hospital.gstin}</p>
        )}
      </div>
      {!compact && (
        <div className="text-right">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-indigo-700">Patient Bill</p>
          <p className="mt-1 font-mono text-sm font-semibold text-neutral-900">{model.invoiceNumber}</p>
        </div>
      )}
    </header>
  );
}

function SummaryRows({ model, compact }: { model: BillPrintModel; compact: boolean }) {
  return (
    <div className={`bill-summary space-y-1 ${compact ? 'text-[11px]' : 'text-sm'}`}>
      <div className="flex justify-between gap-3">
        <span>Subtotal</span>
        <span className="font-mono"><Money value={model.subtotal} /></span>
      </div>
      <div className="flex justify-between gap-3">
        <span>Discount{model.discountPercent > 0 ? ` (${model.discountPercent}%)` : ''}</span>
        <span className="font-mono">-{formatInr(model.discountAmount)}</span>
      </div>
      <div className="flex justify-between gap-3">
        <span>Tax / GST</span>
        <span className="font-mono">{formatInr(model.taxAmount)}</span>
      </div>
      <div className={`flex justify-between gap-3 border-t border-dashed border-neutral-400 pt-1 font-bold text-neutral-900 ${compact ? 'text-[13px]' : 'text-base'}`}>
        <span>Total payable</span>
        <span className="font-mono">{formatInr(model.payableAmount)}</span>
      </div>
      <div className="flex justify-between gap-3 pt-1 text-neutral-700">
        <span>Payment mode</span>
        <span className="text-right">{model.paymentMode || '—'}</span>
      </div>
      <div className="flex justify-between gap-3 text-neutral-700">
        <span>Payment status</span>
        <span className="text-right">{model.paymentStatus || 'Pending'}</span>
      </div>
      {model.notes && (
        <p className="pt-1 text-neutral-600">
          <span className="font-semibold text-neutral-800">Notes: </span>
          {model.notes}
        </p>
      )}
    </div>
  );
}

function ThermalBill({ model }: { model: BillPrintModel }) {
  return (
    <article className="bill-sheet text-neutral-900">
      <HospitalBlock model={model} compact />
      <hr className="bill-rule" />
      <p className="text-center text-[11px] font-bold uppercase tracking-[0.18em]">Patient Bill</p>
      <hr className="bill-rule" />
      <dl className="space-y-0.5 text-[11px]">
        <div className="flex justify-between gap-2"><dt>Invoice no.</dt><dd className="text-right font-semibold">{model.invoiceNumber}</dd></div>
        <div className="flex justify-between gap-2"><dt>Invoice date</dt><dd className="text-right">{model.invoiceDate || '—'}</dd></div>
        {model.dueDate && <div className="flex justify-between gap-2"><dt>Due date</dt><dd className="text-right">{model.dueDate}</dd></div>}
        <div className="flex justify-between gap-2"><dt>Patient</dt><dd className="bill-desc text-right font-semibold">{model.patientName}</dd></div>
        <div className="flex justify-between gap-2"><dt>Patient ID</dt><dd className="text-right">{model.patientId}</dd></div>
        {model.patientPhone && <div className="flex justify-between gap-2"><dt>Mobile</dt><dd className="text-right">{model.patientPhone}</dd></div>}
        {model.appointmentDetails && <div className="flex justify-between gap-2"><dt className="shrink-0">Appointment</dt><dd className="bill-desc text-right">{model.appointmentDetails}</dd></div>}
      </dl>
      <hr className="bill-rule" />
      <p className="mb-1 text-center text-[10px] font-bold uppercase tracking-wider">Item details</p>
      {model.items.length === 0 ? (
        <p className="py-2 text-center text-[11px] text-neutral-500">No billing items on this invoice.</p>
      ) : (
        <div>
          {model.items.map((item, index) => (
            <div key={`${item.description}-${index}`} className="bill-item border-b border-dashed border-neutral-200 py-1.5 text-[11px]">
              <p className="bill-desc font-semibold">{item.description}</p>
              <p className="text-[10px] text-neutral-500">{item.itemType}</p>
              <div className="mt-0.5 grid grid-cols-4 gap-1 text-[10px]">
                <span>Qty {item.quantity}</span>
                <span className="text-right">{formatInr(item.rate)}</span>
                <span className="text-right">Tax {item.taxPercent}%</span>
                <span className="text-right font-semibold">{formatInr(item.lineTotal)}</span>
              </div>
              <p className="text-right text-[10px] text-neutral-500">Tax amount {formatInr(item.taxAmount)}</p>
            </div>
          ))}
        </div>
      )}
      <hr className="bill-rule" />
      <SummaryRows model={model} compact />
      <footer className="bill-footer mt-3 text-center text-[11px] text-neutral-600">
        <p className="font-semibold text-neutral-800">Thank you</p>
        <p>Get well soon</p>
      </footer>
    </article>
  );
}

function StandardBill({ model }: { model: BillPrintModel }) {
  return (
    <article className="bill-sheet text-neutral-900">
      <HospitalBlock model={model} compact={false} />
      <hr className="my-4 border-neutral-200" />
      <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-xs">
        <p><span className="text-neutral-500">Invoice number</span><br /><span className="font-semibold">{model.invoiceNumber}</span></p>
        <p><span className="text-neutral-500">Invoice date</span><br /><span className="font-semibold">{model.invoiceDate || '—'}</span></p>
        <p><span className="text-neutral-500">Due date</span><br /><span className="font-semibold">{model.dueDate || '—'}</span></p>
        <p><span className="text-neutral-500">Patient</span><br /><span className="bill-desc font-semibold">{model.patientName}</span></p>
        <p><span className="text-neutral-500">Patient ID / UHID</span><br /><span className="font-semibold">{model.patientId}</span></p>
        <p><span className="text-neutral-500">Contact</span><br /><span className="font-semibold">{model.patientPhone || '—'}</span></p>
        {model.appointmentDetails && (
          <p className="col-span-2"><span className="text-neutral-500">Appointment</span><br /><span className="bill-desc font-semibold">{model.appointmentDetails}</span></p>
        )}
      </div>
      <h2 className="mb-2 mt-5 text-[11px] font-bold uppercase tracking-[0.16em] text-neutral-500">Billing items</h2>
      {model.items.length === 0 ? (
        <p className="rounded-lg border border-dashed border-neutral-300 px-3 py-6 text-center text-sm text-neutral-500">No billing items on this invoice.</p>
      ) : (
        <table className="bill-table text-xs">
          <thead>
            <tr className="border-b border-neutral-300 text-left text-[10px] uppercase tracking-wide text-neutral-500">
              <th className="w-[34%] py-2 pr-2 font-semibold">Description</th>
              <th className="w-[14%] py-2 pr-2 font-semibold">Type</th>
              <th className="w-[8%] py-2 pr-2 text-right font-semibold">Qty</th>
              <th className="w-[12%] py-2 pr-2 text-right font-semibold">Rate</th>
              <th className="w-[8%] py-2 pr-2 text-right font-semibold">Tax %</th>
              <th className="w-[12%] py-2 pr-2 text-right font-semibold">Tax</th>
              <th className="w-[12%] py-2 text-right font-semibold">Amount</th>
            </tr>
          </thead>
          <tbody>
            {model.items.map((item, index) => (
              <tr key={`${item.description}-${index}`} className="bill-item border-b border-neutral-100">
                <td className="bill-desc py-2 pr-2 font-medium">{item.description}</td>
                <td className="bill-desc py-2 pr-2 text-neutral-600">{item.itemType}</td>
                <td className="py-2 pr-2 text-right font-mono">{item.quantity}</td>
                <td className="py-2 pr-2 text-right font-mono">{formatInr(item.rate)}</td>
                <td className="py-2 pr-2 text-right font-mono">{item.taxPercent}</td>
                <td className="py-2 pr-2 text-right font-mono">{formatInr(item.taxAmount)}</td>
                <td className="py-2 text-right font-mono font-semibold">{formatInr(item.lineTotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <div className="mt-4 ml-auto w-full max-w-xs">
        <SummaryRows model={model} compact={false} />
      </div>
      <footer className="bill-footer mt-8 border-t border-neutral-200 pt-3 text-center text-xs text-neutral-500">
        <p className="font-semibold text-neutral-800">Thank you</p>
        <p>Get well soon</p>
      </footer>
    </article>
  );
}

export function BillDocument({ model, paper }: { model: BillPrintModel; paper: PaperSizeOption }) {
  if (paper.kind === 'thermal') return <ThermalBill model={model} />;
  return <StandardBill model={model} />;
}
