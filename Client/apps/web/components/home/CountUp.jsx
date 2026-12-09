'use client';
import { usePreferences } from '@/components/providers/PreferencesProvider';

export default function CountUp({ value, unit }) {
  const { lang } = usePreferences();
  const safe = Number.isFinite(Number(value)) ? Number(value) : 0;
  const text = new Intl.NumberFormat(lang === 'ar' ? 'ar-EG' : 'en-US').format(safe);
  return (
    <strong>
      {text}
      {unit && <span>{unit}</span>}
    </strong>
  );
}
