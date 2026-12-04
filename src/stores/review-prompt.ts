import { create } from 'zustand';

import type { PendingReview } from '@/lib/api/types';

interface ReviewPromptState {
  visible: boolean;
  /** kept after closing, so the sheet doesn't go blank while it animates out */
  target: PendingReview | null;
  /** changes on every open, so the form starts empty */
  openId: number;
  open(target: PendingReview): void;
  close(): void;
}

/** The rating popup. It opens by itself after a visit, or from the booking page / the notification. */
export const useReviewPrompt = create<ReviewPromptState>((set) => ({
  visible: false,
  target: null,
  openId: 0,
  open: (target) => set((s) => ({ visible: true, target, openId: s.openId + 1 })),
  close: () => set({ visible: false }),
}));
