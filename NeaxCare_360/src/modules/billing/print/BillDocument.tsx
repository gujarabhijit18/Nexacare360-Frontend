import { useMemo, useState } from 'react';
import type { BillPrintModel } from './billPrintModel';
import { formatInr } from './billPrintModel';
import type { PaperSizeOption } from './paperSizes';
import { buildQrMatrix } from './qrMatrix';

function QrSvg({ payload, className }: { payload: string; className: string }) {
  const matrix = useMemo(() => buildQrMatrix(payload), [payload]);
  if (!matrix) return null;
  return (
    <svg
      className={className}
      viewBox={`0 0 ${matrix.size} ${matrix.size}`}
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Patient Invoice QR Code"
    >
      <rect width={matrix.size} height={matrix.size} fill="#ffffff" />
      {matrix.cells.map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill="#111111" />
      ))}
    </svg>
  );
}

function isPaidStatus(status: string): boolean {
  return status.trim().toLowerCase() === 'paid';
}

function ThermalInvoice({ model, compact58 }: { model: BillPrintModel; compact58: boolean }) {
  const { hospital, doctor } = model;
  const [logoFailed, setLogoFailed] = useState(false);
  const contactParts = [hospital.phone, hospital.email].filter(Boolean);
  const hasDoctor = Boolean(
    doctor.name || doctor.designation || doctor.qualification || doctor.registrationNumber,
  );
  const patientIdentity = [model.patientHeaderName || model.patientName, model.patientAge, model.patientGender]
    .filter(Boolean)
    .join(', ');

  return (
    <article className={`bill-sheet ${compact58 ? 'bill-sheet--58' : 'bill-sheet--80'}`}>
      <header className="th-header">
        {hospital.logoUrl && !logoFailed && (
          <img
            src={hospital.logoUrl}
            alt="Hospital Logo"
            className="th-logo"
            onError={() => setLogoFailed(true)}
          />
        )}
        <h1 className="th-hospital">{hospital.name || 'Hospital'}</h1>
        {hospital.address && <p className="th-subline">{hospital.address}</p>}
        {contactParts.length > 0 && <p className="th-subline">{contactParts.join(' · ')}</p>}
        {hospital.gstin && <p className="th-subline">GSTIN: {hospital.gstin}</p>}
      </header>

      <hr className="bill-rule" />
      <div className="th-title-band">
        <p className="th-title">TAX INVOICE</p>
        <p className="th-title-sub">Original for Recipient</p>
      </div>
      <hr className="bill-rule" />

      {hasDoctor && (
        <>
          <dl className="th-kv-list">
            {doctor.name && (
              <div className="th-kv-row">
                <dt className="th-kv-label">Doctor</dt>
                <dd className="th-kv-val">{doctor.name}</dd>
              </div>
            )}
            {doctor.designation && (
              <div className="th-kv-row">
                <dt className="th-kv-label">Dept / Spec.</dt>
                <dd className="th-kv-val">{doctor.designation}</dd>
              </div>
            )}
            {doctor.qualification && (
              <div className="th-kv-row">
                <dt className="th-kv-label">Qualification</dt>
                <dd className="th-kv-val">{doctor.qualification}</dd>
              </div>
            )}
            {doctor.registrationNumber && (
              <div className="th-kv-row">
                <dt className="th-kv-label">Reg. No.</dt>
                <dd className="th-kv-val">{doctor.registrationNumber}</dd>
              </div>
            )}
          </dl>
          <hr className="bill-rule" />
        </>
      )}

      <dl className="th-kv-list">
        <div className="th-kv-row">
          <dt className="th-kv-label">Invoice No.</dt>
          <dd className="th-kv-val bill-mono">{model.invoiceNumber}</dd>
        </div>
        <div className="th-kv-row">
          <dt className="th-kv-label">Date</dt>
          <dd className="th-kv-val">{model.invoiceDateTime || model.invoiceDate || '—'}</dd>
        </div>
        {model.dueDate && (
          <div className="th-kv-row">
            <dt className="th-kv-label">Due Date</dt>
            <dd className="th-kv-val">{model.dueDate}</dd>
          </div>
        )}
        <div className="th-kv-row">
          <dt className="th-kv-label">Patient</dt>
          <dd className="th-kv-val">{patientIdentity || model.patientName}</dd>
        </div>
        <div className="th-kv-row">
          <dt className="th-kv-label">Patient ID</dt>
          <dd className="th-kv-val bill-mono">{model.patientId}</dd>
        </div>
        {model.patientPhone && (
          <div className="th-kv-row">
            <dt className="th-kv-label">Mobile</dt>
            <dd className="th-kv-val">{model.patientPhone}</dd>
          </div>
        )}
        {model.patientEmail && (
          <div className="th-kv-row">
            <dt className="th-kv-label">Email</dt>
            <dd className="th-kv-val">{model.patientEmail}</dd>
          </div>
        )}
        {model.patientAddress && (
          <div className="th-kv-row">
            <dt className="th-kv-label">Address</dt>
            <dd className="th-kv-val">{model.patientAddress}</dd>
          </div>
        )}
        {model.consultationDateTime && (
          <div className="th-kv-row">
            <dt className="th-kv-label">Consult</dt>
            <dd className="th-kv-val">{model.consultationDateTime}</dd>
          </div>
        )}
        <div className="th-kv-row">
          <dt className="th-kv-label">Status</dt>
          <dd className={`th-kv-val ${isPaidStatus(model.paymentStatus) ? 'inv-status-paid' : 'inv-status-unpaid'}`}>
            {model.paymentStatus}
          </dd>
        </div>
      </dl>

      <hr className="bill-rule" />
      <p className="th-section-label">Billed Items</p>
      {model.items.length === 0 ? (
        <p className="th-empty">No billing items on this invoice.</p>
      ) : (
        <div>
          {model.items.map((item, index) => (
            <div key={`${item.description}-${index}`} className="bill-item th-item">
              <p className="th-item-title">
                {index + 1}. {item.description}
              </p>
              <p className="th-item-type">{item.itemType}</p>
              <div className="th-item-nums bill-mono">
                <span>
                  {item.quantity} × {formatInr(item.rate)}
                </span>
                <span>Tax {item.taxPercent}%</span>
                <strong>{formatInr(item.lineTotal)}</strong>
              </div>
              {item.taxAmount > 0 && (
                <p className="th-item-tax bill-mono">Tax Amt: {formatInr(item.taxAmount)}</p>
              )}
            </div>
          ))}
        </div>
      )}

      <hr className="bill-rule" />
      <div className="bill-summary">
        <div className="th-summary-row">
          <span>Subtotal</span>
          <span className="bill-mono">{formatInr(model.subtotal)}</span>
        </div>
        <div className="th-summary-row">
          <span>Discount{model.discountPercent > 0 ? ` (${model.discountPercent}%)` : ''}</span>
          <span className="bill-mono">-{formatInr(model.discountAmount)}</span>
        </div>
        <div className="th-summary-row">
          <span>GST / Tax{model.gstRate > 0 ? ` (${model.gstRate}%)` : ''}</span>
          <span className="bill-mono">{formatInr(model.gstAmount)}</span>
        </div>
        {model.otherTaxAmount > 0 && (
          <div className="th-summary-row">
            <span>Other Tax</span>
            <span className="bill-mono">{formatInr(model.otherTaxAmount)}</span>
          </div>
        )}
        <div className="th-summary-grand">
          <span>Grand Total</span>
          <span className="bill-mono">{formatInr(model.payableAmount)}</span>
        </div>
        <div className="th-summary-row">
          <span>Amount Paid</span>
          <span className="bill-mono">{formatInr(model.paidAmount)}</span>
        </div>
        <div className="th-summary-row inv-total-row--bold">
          <span>Balance Due</span>
          <span className="bill-mono">{formatInr(model.balanceAmount)}</span>
        </div>
        {model.paymentMode && (
          <div className="th-summary-row">
            <span>Payment Mode</span>
            <span>{model.paymentMode}</span>
          </div>
        )}
        {model.notes && (
          <div className="th-notes">
            <strong>Notes: </strong>
            {model.notes}
          </div>
        )}
      </div>

      {model.qrPayload && (
        <div className="th-qr-block">
          <QrSvg payload={model.qrPayload} className="th-qr-svg" />
        </div>
      )}

      <footer className="bill-footer">
        <p className="bill-footer-thanks">
          Thank you for choosing {hospital.name || 'our hospital'}! Wish you good health!
        </p>
        <p className="bill-footer-disclaimer">
          This is a computer-generated invoice and does not require a physical signature.
        </p>
      </footer>
    </article>
  );
}

function StandardTaxInvoice({ model, isA5 }: { model: BillPrintModel; isA5: boolean }) {
  const { hospital, doctor } = model;
  const [logoFailed, setLogoFailed] = useState(false);
  const [nabhFailed, setNabhFailed] = useState(false);
  const hasDoctor = Boolean(
    doctor.name || doctor.designation || doctor.qualification || doctor.registrationNumber,
  );
  const paid = isPaidStatus(model.paymentStatus);

  return (
    <article className={`bill-sheet ${isA5 ? 'bill-sheet--a5' : 'bill-sheet--standard'}`}>
      {/* Top Branding Row */}
      <header className="inv-brand-row">
        <div className="inv-brand-left">
          {hospital.logoUrl && !logoFailed && (
            <img
              src={hospital.logoUrl}
              alt="Hospital Logo"
              className="inv-logo"
              onError={() => setLogoFailed(true)}
            />
          )}
          <h1 className="inv-hospital-name">{hospital.name || 'Hospital'}</h1>
        </div>
        <div className="inv-brand-right">
          <div>
            <div className="inv-tax-heading">TAX INVOICE</div>
            <div className="inv-tax-sub">Original for Recipient</div>
          </div>
          {hospital.isNabhAccredited && hospital.accreditationLogoUrl && !nabhFailed && (
            <img
              src={hospital.accreditationLogoUrl}
              alt="NABH Accreditation"
              className="inv-nabh-logo"
              onError={() => setNabhFailed(true)}
            />
          )}
        </div>
      </header>

      {/* Two-column Doctor Information & Hospital Information */}
      <section className="bill-info-grid inv-doc-hosp-box">
        <div className="inv-doc-col">
          <div className="inv-col-heading">Doctor Information</div>
          {hasDoctor ? (
            <>
              {doctor.name && <div className="inv-doc-name">{doctor.name}</div>}
              {doctor.designation && <div className="inv-doc-role">{doctor.designation}</div>}
              {doctor.qualification && <div className="inv-meta-line">{doctor.qualification}</div>}
              {doctor.registrationNumber && (
                <div className="inv-meta-line">
                  <strong>Medical Registration No :</strong> {doctor.registrationNumber}
                </div>
              )}
            </>
          ) : (
            <div className="inv-meta-line" style={{ color: '#64748b' }}>—</div>
          )}
        </div>
        <div className="inv-hosp-col">
          <div className="inv-col-heading">Hospital Information</div>
          {hospital.name && (
            <div className="inv-meta-line">
              <strong>Hospital :</strong> <span style={{ textTransform: 'uppercase' }}>{hospital.name}</span>
            </div>
          )}
          {hospital.address && (
            <div className="inv-meta-line">
              <strong>Address :</strong> {hospital.address}
            </div>
          )}
          {hospital.phone && (
            <div className="inv-meta-line">
              <strong>Phone :</strong> {hospital.phone}
            </div>
          )}
          {hospital.email && (
            <div className="inv-meta-line">
              <strong>Email :</strong> {hospital.email}
            </div>
          )}
          {hospital.gstin && (
            <div className="inv-meta-line">
              <strong>GSTIN :</strong> {hospital.gstin}
            </div>
          )}
        </div>
      </section>

      {/* Patient & Invoice Bordered Box with QR */}
      <section className="bill-patient-box">
        <div className="inv-patient-grid">
          {model.qrPayload && (
            <div className="inv-qr-wrap">
              <QrSvg payload={model.qrPayload} className="inv-qr-svg" />
            </div>
          )}
          <div className="inv-pat-cols">
            <div className="inv-pat-col">
              <div className="inv-meta-line">
                <strong>Patient :</strong> <strong>{model.patientHeaderName || model.patientName}</strong>
                {(model.patientAge || model.patientGender) && (
                  <span>
                    {' '}
                    &nbsp; {[model.patientAge, model.patientGender].filter(Boolean).join(', ')}
                  </span>
                )}
              </div>
              <div className="inv-meta-line">
                <strong>UHID / Patient ID :</strong> <span className="bill-mono">{model.patientId}</span>
                {model.patientPhone && (
                  <>
                    {' '}
                    &nbsp;|&nbsp; <strong>Mobile :</strong> {model.patientPhone}
                  </>
                )}
              </div>
              {model.patientEmail && (
                <div className="inv-meta-line">
                  <strong>Email :</strong> {model.patientEmail}
                </div>
              )}
              {model.consultationDateTime && (
                <div className="inv-meta-line">
                  <strong>Consult Date / Time :</strong> {model.consultationDateTime}
                </div>
              )}
            </div>
            <div className="inv-pat-col">
              {model.patientAddress && (
                <div className="inv-meta-line">
                  <strong>Address :</strong> {model.patientAddress}
                </div>
              )}
              <div className="inv-meta-line">
                <strong>Invoice No :</strong> <strong className="bill-mono">{model.invoiceNumber}</strong>
              </div>
              <div className="inv-meta-line">
                <strong>Date / Time :</strong> {model.invoiceDateTime || model.invoiceDate || '—'}
              </div>
              {model.dueDate && (
                <div className="inv-meta-line">
                  <strong>Due Date :</strong> {model.dueDate}
                </div>
              )}
              <div className="inv-meta-line">
                <strong>Payment Status :</strong>{' '}
                <span className={paid ? 'inv-status-paid' : 'inv-status-unpaid'}>{model.paymentStatus}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Billed Items Table */}
      <h2 className="inv-section-heading">Billed Items</h2>
      {model.items.length === 0 ? (
        <p className="th-empty" style={{ border: '1px dashed #cbd5e1', borderRadius: 6 }}>
          No billing items on this invoice.
        </p>
      ) : (
        <table className="bill-table">
          <thead>
            <tr>
              <th className="ctr" style={{ width: '7%' }}>Sr.</th>
              <th style={{ width: '37%' }}>Description</th>
              <th className="num" style={{ width: '8%' }}>Qty</th>
              <th className="num" style={{ width: '16%' }}>Unit Price</th>
              <th className="num" style={{ width: '15%' }}>GST / Tax</th>
              <th className="num" style={{ width: '17%' }}>Total (Rs.)</th>
            </tr>
          </thead>
          <tbody>
            {model.items.map((item, index) => (
              <tr key={`${item.description}-${index}`} className="bill-item">
                <td className="ctr bill-mono">{index + 1}</td>
                <td>
                  <div className="bill-desc" style={{ fontWeight: 600 }}>{item.description}</div>
                  {item.itemType && <div className="inv-item-sub">{item.itemType}</div>}
                </td>
                <td className="num bill-mono">{item.quantity}</td>
                <td className="num bill-mono">{formatInr(item.rate)}</td>
                <td className="num bill-mono">
                  {item.taxPercent}%
                  {item.taxAmount > 0 ? ` (${formatInr(item.taxAmount)})` : ''}
                </td>
                <td className="num bill-mono" style={{ fontWeight: 700 }}>{formatInr(item.lineTotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {/* Notes & Totals Summary */}
      <section className="bill-summary">
        <div>
          {model.notes && (
            <>
              <div className="inv-notes-title">Notes &amp; Comments:</div>
              <div className="inv-notes-box">{model.notes}</div>
            </>
          )}
          <div className="inv-pay-meta">
            <div>
              <strong>Payment Mode :</strong> {model.paymentMode || '—'}
            </div>
            <div>
              <strong>Payment Status :</strong>{' '}
              <span className={paid ? 'inv-status-paid' : 'inv-status-unpaid'}>{model.paymentStatus}</span>
            </div>
          </div>
        </div>

        <div className="inv-totals-box">
          <div className="inv-total-row">
            <span>Subtotal:</span>
            <span className="bill-mono">{formatInr(model.subtotal)}</span>
          </div>
          <div className="inv-total-row">
            <span>Discount{model.discountPercent > 0 ? ` (${model.discountPercent}%)` : ''}:</span>
            <span className="bill-mono">-{formatInr(model.discountAmount)}</span>
          </div>
          <div className="inv-total-row">
            <span>GST{model.gstRate > 0 ? ` (${model.gstRate}%)` : ''}:</span>
            <span className="bill-mono">{formatInr(model.gstAmount)}</span>
          </div>
          {model.otherTaxAmount > 0 && (
            <div className="inv-total-row">
              <span>Other Tax:</span>
              <span className="bill-mono">{formatInr(model.otherTaxAmount)}</span>
            </div>
          )}
          <div className="inv-total-row inv-total-row--grand">
            <span>Grand Total:</span>
            <span className="bill-mono">{formatInr(model.payableAmount)}</span>
          </div>
          <div className="inv-total-row">
            <span>Amount Paid:</span>
            <span className="bill-mono">{formatInr(model.paidAmount)}</span>
          </div>
          <div className="inv-total-row inv-total-row--bold">
            <span>Balance Due:</span>
            <span className="bill-mono">{formatInr(model.balanceAmount)}</span>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bill-footer">
        <div className="bill-footer-thanks">
          Thank you for choosing {hospital.name || 'our hospital'}! Wish you good health!
        </div>
        <div className="bill-footer-disclaimer">
          This is a computer-generated invoice and does not require a physical signature.
        </div>
      </footer>
    </article>
  );
}

export function BillDocument({ model, paper }: { model: BillPrintModel; paper: PaperSizeOption }) {
  if (paper.kind === 'thermal') {
    return <ThermalInvoice model={model} compact58={paper.id === '58mm'} />;
  }
  return <StandardTaxInvoice model={model} isA5={paper.id === 'a5'} />;
}
