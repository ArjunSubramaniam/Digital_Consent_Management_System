import React, { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import DashboardLayout from '../components/layout/DashboardLayout.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';
import { consentFormSchema } from '../validators/consentSchema.js';
import { useAuthStore } from '../stores/useAuth.js';

function dateToInputValue(v) {
  if (!v) return '';
  const d = new Date(v);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

const dataTypeOptions = [
  { key: 'EMAIL', label: 'Email' },
  { key: 'PHONE', label: 'Phone' },
  { key: 'LOCATION', label: 'Location' },
  { key: 'HEALTH', label: 'Health' },
  { key: 'FINANCIAL', label: 'Financial' }
];

export default function ConsentFormPage({ mode }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = mode === 'edit';
  const { user } = useAuthStore();

  const [loading, setLoading] = useState(isEdit);
  const [serverConsent, setServerConsent] = useState(null);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting }
  } = useForm({
    resolver: zodResolver(consentFormSchema),
    defaultValues: {
      fullName: '',
      email: '',
      phone: '',
      organization: '',
      consentPurpose: 'MARKETING',
      marketing: true,
      analytics: false,
      research: false,
      medical: false,
      thirdPartySharing: false,
      dataTypes: ['EMAIL', 'PHONE'],
      expiryDate: '',
      signature: '',
      termsAccepted: false,
      location: false,
      health: false,
      financial: false
    }
  });

  const selectedDataTypes = watch('dataTypes');

  useEffect(() => {
    const location = (selectedDataTypes || []).includes('LOCATION');
    const health = (selectedDataTypes || []).includes('HEALTH');
    const financial = (selectedDataTypes || []).includes('FINANCIAL');
    setValue('location', location);
    setValue('health', health);
    setValue('financial', financial);
  }, [selectedDataTypes, setValue]);

  useEffect(() => {
    const run = async () => {
      if (!isEdit) return;
      try {
        setLoading(true);
        const res = await api.get(`/consents/${id}`);
        setServerConsent(res.data);
        const c = res.data;
        const details = c.details || {};

        setValue('fullName', details.fullName || '');
        setValue('email', details.email || '');
        setValue('phone', details.phone || '');
        setValue('organization', details.organization || '');
        setValue('consentPurpose', c.purpose);

        setValue('marketing', Boolean(details.marketing));
        setValue('analytics', Boolean(details.analytics));
        setValue('research', Boolean(details.research));
        setValue('medical', Boolean(details.medical));
        setValue('thirdPartySharing', Boolean(details.thirdPartySharing));
        setValue('dataTypes', c.dataTypes || ['EMAIL', 'PHONE']);

        setValue('expiryDate', dateToInputValue(c.expiryDate));
        setValue('signature', c.signature || '');
        setValue('termsAccepted', Boolean(details.termsAccepted));
      } catch (e) {
        toast.error('Failed to load consent');
        navigate('/consents');
      } finally {
        setLoading(false);
      }
    };
    run();
  }, [id, isEdit, navigate, setValue]);

  const onSubmit = async (values) => {
    try {
      if (!values.termsAccepted) {
        toast.error('You must accept the terms');
        return;
      }

      // backend expects expiryDate as parseable string
      const expiryISO = values.expiryDate;
      const payload = {
        ...values,
        expiryDate: expiryISO,
        // derived booleans already synced
        signature: values.signature,
        consentPurpose: values.consentPurpose
      };

      if (isEdit) {
        await api.put(`/consents/${id}`, payload);
        toast.success('Consent updated');
      } else {
        await api.post('/consents', payload);
        toast.success('Consent submitted');
      }
      navigate(user?.role === 'ADMIN' ? '/admin' : '/dashboard');
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Save failed');
    }
  };

  const revokeCurrent = async () => {
    try {
      await api.post(`/consents/${id}/revoke`);
      toast.success('Consent revoked');
      navigate(user?.role === 'ADMIN' ? '/admin' : '/dashboard');
      window.location.reload();
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Revoke failed');
    }
  };

  const deleteCurrent = async () => {
    try {
      if (!confirm('Delete this consent?')) return;
      await api.delete(`/consents/${id}`);
      toast.success('Consent deleted');
      navigate(user?.role === 'ADMIN' ? '/admin' : '/dashboard');
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Delete failed');
    }
  };

  const exportPdf = async () => {
    try {
      const res = await api.get(`/consents/${id}/export/pdf`, { responseType: 'blob' });
      const blob = new Blob([res.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `consent_${id}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success('PDF exported');
    } catch (e) {
      toast.error('PDF export failed');
    }
  };

  return (
    <DashboardLayout role={user?.role || 'USER'} title={isEdit ? 'Edit Consent' : 'Give Consent'}>
      <div className="max-w-3xl mx-auto space-y-4">
        {isEdit && serverConsent && (
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="font-semibold">Status</div>
              <StatusBadge status={serverConsent.effectiveStatus || serverConsent.status} />
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={exportPdf}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                Export PDF
              </button>
              <button
                type="button"
                onClick={revokeCurrent}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white hover:bg-rose-700 transition disabled:opacity-50"
                disabled={serverConsent.effectiveStatus === 'REVOKED'}
              >
                Revoke
              </button>
              <button
                type="button"
                onClick={deleteCurrent}
                className="px-4 py-2 rounded-xl bg-slate-800 text-white hover:bg-slate-700 transition"
              >
                Delete
              </button>
            </div>
          </div>
        )}

        {loading ? (
          <div className="p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl">
            Loading...
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-semibold">Full Name</label>
                <input {...register('fullName')} className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 outline-none" />
                {errors.fullName && <div className="text-xs text-rose-600 mt-1">{errors.fullName.message}</div>}
              </div>
              <div>
                <label className="text-sm font-semibold">Email</label>
                <input {...register('email')} className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 outline-none" />
                {errors.email && <div className="text-xs text-rose-600 mt-1">{errors.email.message}</div>}
              </div>
              <div>
                <label className="text-sm font-semibold">Phone</label>
                <input {...register('phone')} className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 outline-none" />
                {errors.phone && <div className="text-xs text-rose-600 mt-1">{errors.phone.message}</div>}
              </div>
              <div>
                <label className="text-sm font-semibold">Organization</label>
                <input {...register('organization')} className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 outline-none" />
                {errors.organization && <div className="text-xs text-rose-600 mt-1">{errors.organization.message}</div>}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-semibold">Consent Purpose</label>
                <select {...register('consentPurpose')} className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 outline-none">
                  <option value="MARKETING">Marketing</option>
                  <option value="ANALYTICS">Analytics</option>
                  <option value="RESEARCH">Research</option>
                  <option value="MEDICAL">Medical</option>
                  <option value="EDUCATIONAL">Educational</option>
                </select>
              </div>
              <div>
                <label className="text-sm font-semibold">Consent Expiry Date</label>
                <input type="date" {...register('expiryDate')} className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 outline-none" />
                {errors.expiryDate && <div className="text-xs text-rose-600 mt-1">{errors.expiryDate.message}</div>}
              </div>
            </div>

            <div>
              <div className="text-sm font-semibold">Processing Categories</div>
              <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
                {[
                  ['marketing', 'Marketing'],
                  ['analytics', 'Analytics'],
                  ['research', 'Research'],
                  ['medical', 'Medical']
                ].map(([key, label]) => (
                  <label key={key} className="flex items-center gap-2 p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40">
                    <input type="checkbox" {...register(key)} />
                    <span className="text-sm">{label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <div className="text-sm font-semibold">Third-Party Sharing</div>
              <label className="mt-2 flex items-center gap-2 p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40">
                <input type="checkbox" {...register('thirdPartySharing')} />
                <span className="text-sm">Allow third-party sharing</span>
              </label>
            </div>

            <div>
              <div className="text-sm font-semibold">Data Types (Multi Select)</div>
              <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
                {dataTypeOptions.map((opt) => {
                  const checked = (selectedDataTypes || []).includes(opt.key);
                  return (
                    <label
                      key={opt.key}
                      className="flex items-center gap-2 p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          const current = new Set(selectedDataTypes || []);
                          if (e.target.checked) current.add(opt.key);
                          else current.delete(opt.key);
                          setValue('dataTypes', Array.from(current));
                        }}
                      />
                      <span className="text-sm">{opt.label}</span>
                    </label>
                  );
                })}
              </div>
              {errors.dataTypes && <div className="text-xs text-rose-600 mt-2">{errors.dataTypes.message}</div>}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-semibold">Digital Signature (typed)</label>
                <input {...register('signature')} className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 outline-none" />
                {errors.signature && <div className="text-xs text-rose-600 mt-1">{errors.signature.message}</div>}
              </div>
              <div className="flex items-end">
                <label className="flex items-center gap-2 p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 w-full">
                  <input type="checkbox" {...register('termsAccepted')} />
                  <span className="text-sm">I agree to the terms</span>
                </label>
              </div>
            </div>

            {/* Hidden fields synced from dataTypes */}
            <input type="hidden" {...register('location')} />
            <input type="hidden" {...register('health')} />
            <input type="hidden" {...register('financial')} />

            <div className="flex gap-3 flex-wrap">
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-5 py-2 rounded-xl bg-blue-600 text-white font-semibold hover:bg-blue-700 transition disabled:opacity-60"
              >
                {isEdit ? 'Update Consent' : 'Submit Consent'}
              </button>
              <button
                type="button"
                onClick={() => navigate('/consents')}
                className="px-5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>
    </DashboardLayout>
  );
}

