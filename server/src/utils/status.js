function effectiveConsentStatus(consent) {
  // DB status is ACTIVE/REVOKED/EXPIRED, but expiryDate can cause active consents to become expired.
  if (consent.status === 'REVOKED') return 'REVOKED';
  const isExpired = consent.expiryDate && new Date(consent.expiryDate).getTime() <= Date.now();
  if (isExpired) return 'EXPIRED';
  return consent.status;
}

module.exports = { effectiveConsentStatus };

