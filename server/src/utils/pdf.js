const PDFDocument = require('pdfkit');

function exportConsentPdf(res, consent) {
  const safeEmail = (consent.user?.email || consent.userEmail || 'user').replace(/[^a-z0-9@._-]/gi, '_');
  const title = `Consent_${consent.id}_${safeEmail}.pdf`;

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${title}"`);

  const doc = new PDFDocument({ margin: 40, size: 'A4' });
  doc.pipe(res);

  doc.fontSize(18).text('Digital Consent Management Platform', { align: 'center' });
  doc.moveDown(0.5);
  doc.fontSize(14).text('Consent Record', { align: 'center' });
  doc.moveDown();

  const putKV = (k, v) => {
    doc.fontSize(11).fillColor('#111827').text(`${k}:`, { continued: false });
    doc.fontSize(11).fillColor('#374151').text(String(v ?? '-'));
    doc.moveDown(0.2);
  };

  doc.fontSize(12).fillColor('#111827').text(`Consent ID: ${consent.id}`);
  doc.moveDown(0.5);

  putKV('Purpose', consent.purpose);
  putKV('Data Types', (consent.dataTypes || []).join(', '));
  putKV('Status', consent.status);
  putKV('Expiry Date', consent.expiryDate?.toISOString?.() ? consent.expiryDate.toISOString() : String(consent.expiryDate));
  putKV('Signature', consent.signature);
  putKV('Given At', consent.givenAt?.toISOString?.() ? consent.givenAt.toISOString() : String(consent.givenAt));
  putKV('Revoked At', consent.revokedAt?.toISOString?.() ? consent.revokedAt.toISOString() : String(consent.revokedAt ?? '-'));

  doc.moveDown();
  doc.fontSize(12).fillColor('#111827').text('Structured Consent Details');
  doc.moveDown(0.2);

  const details = consent.details || {};
  Object.keys(details).forEach((key) => {
    putKV(key, typeof details[key] === 'object' ? JSON.stringify(details[key]) : details[key]);
  });

  doc.end();
}

module.exports = { exportConsentPdf };

