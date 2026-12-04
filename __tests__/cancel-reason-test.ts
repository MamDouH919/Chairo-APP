import { cancelReasonText } from '@/lib/format';

const text = (cancelReason: string | null, status = 'CANCELLED') => cancelReasonText({ status, cancelReason });

describe('cancelReasonText', () => {
  it('shows what the person wrote', () => {
    expect(text(' عندي ظرف ')).toBe('عندي ظرف');
  });

  it('translates the reasons the API writes', () => {
    expect(text('barber on leave')).toBe('الحلاق في إجازة');
    expect(text('barber left the shop')).toBe('الحلاق ساب المحل');
  });

  it('hides empty and internal reasons, and bookings that are not cancelled', () => {
    for (const r of [null, '  ', 'action-link', 'whatsapp', 'account deleted', 'account banned: spam'])
      expect(text(r)).toBeNull();
    expect(text('عندي ظرف', 'DONE')).toBeNull();
  });
});
