const { z } = require('zod');

const ConsentPurposeSchema = z.enum(['MARKETING', 'ANALYTICS', 'RESEARCH', 'MEDICAL', 'EDUCATIONAL']);

const DataTypeSchema = z.enum(['EMAIL', 'PHONE', 'LOCATION', 'HEALTH', 'FINANCIAL']);

const ConsentFormSchema = z.object({
  fullName: z.string().min(1).max(120),
  email: z.string().email().max(254),
  phone: z.string().min(3).max(30),
  organization: z.string().min(1).max(150),
  consentPurpose: ConsentPurposeSchema,
  marketing: z.boolean(),
  analytics: z.boolean(),
  research: z.boolean(),
  medical: z.boolean(),
  thirdPartySharing: z.boolean(),
  dataTypes: z.array(DataTypeSchema).min(1).max(5),
  expiryDate: z.string().refine((v) => !Number.isNaN(Date.parse(v)), { message: 'Invalid expiryDate' }),
  signature: z.string().min(1).max(200),
  termsAccepted: z.boolean(),
  location: z.boolean(),
  health: z.boolean(),
  financial: z.boolean()
});

function validateConsentForm(body) {
  return ConsentFormSchema.parse(body);
}

module.exports = { validateConsentForm, ConsentPurposeSchema, DataTypeSchema };

