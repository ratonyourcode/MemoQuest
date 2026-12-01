import type { ConceptItem, FactCheckItem } from "./schema";

export type LeitnerBoxNumber = 1 | 2 | 3;

export interface LeitnerCardState {
  conceptId: string;
  box: LeitnerBoxNumber;
  /** Ngày đến hạn ôn tiếp theo tính theo số ngày nguyên kể từ mốc Unix */
  dueDay: number;
  reviewCount: number;
}

export interface LeitnerDeckState {
  cards: Record<string, LeitnerCardState>;
  /** Số ngày tua nhanh dùng cho Chế độ Demo (+1 ngày) */
  demoOffsetDays: number;
}

// Chu kỳ ôn tập của 3 hộp Leitner: Hộp 1 = 1 ngày, Hộp 2 = 2 ngày, Hộp 3 = 4 ngày
export const LEITNER_INTERVAL_DAYS: Record<LeitnerBoxNumber, number> = {
  1: 1,
  2: 2,
  3: 4,
};

// Lấy chỉ số ngày hiện tại theo giờ địa phương (UTC+7 / thiết bị người dùng)
export function getTodayDayIndex(): number {
  const now = new Date();
  const localMidnight = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  );
  return Math.floor(localMidnight.getTime() / 86_400_000);
}

// Khởi tạo bộ thẻ Leitner từ danh sách khái niệm (mặc định tất cả ở Hộp 1 và cần ôn ngay)
export function createInitialLeitnerDeck(
  concepts: ConceptItem[]
): LeitnerDeckState {
  const today = getTodayDayIndex();
  const cards: Record<string, LeitnerCardState> = {};

  for (const concept of concepts) {
    cards[concept.id] = {
      conceptId: concept.id,
      box: 1,
      dueDay: today,
      reviewCount: 0,
    };
  }

  return {
    cards,
    demoOffsetDays: 0,
  };
}

/**
 * Cập nhật trạng thái một thẻ Leitner sau khi học sinh tự đánh giá:
 * - Nếu nhớ (remembered = true): tăng lên hộp kế tiếp (tối đa Hộp 3),
 *   đặt ngày ôn mới = ngày ảo hiện tại + chu kỳ của hộp mới (1, 2 hoặc 4 ngày).
 * - Nếu chưa nhớ (remembered = false): đưa về Hộp 1,
 *   đặt ngày ôn mới = ngày ảo hiện tại + 1 ngày.
 */
export function reviewLeitnerCard(
  deck: LeitnerDeckState,
  conceptId: string,
  remembered: boolean
): LeitnerDeckState {
  const virtualToday = getTodayDayIndex() + deck.demoOffsetDays;
  const current = deck.cards[conceptId] ?? {
    conceptId,
    box: 1 as LeitnerBoxNumber,
    dueDay: virtualToday,
    reviewCount: 0,
  };

  const nextBox: LeitnerBoxNumber = remembered
    ? ((Math.min(3, current.box + 1) as LeitnerBoxNumber))
    : 1;

  const interval = LEITNER_INTERVAL_DAYS[nextBox];

  return {
    ...deck,
    cards: {
      ...deck.cards,
      [conceptId]: {
        conceptId,
        box: nextBox,
        dueDay: virtualToday + interval,
        reviewCount: current.reviewCount + 1,
      },
    },
  };
}

// Lọc danh sách khái niệm đến hạn ôn trong ngày hiện tại (có cộng ngày giả lập Demo)
export function getDueConcepts(
  concepts: ConceptItem[],
  deck: LeitnerDeckState
): ConceptItem[] {
  const virtualToday = getTodayDayIndex() + deck.demoOffsetDays;
  return concepts.filter((c) => {
    const card = deck.cards[c.id];
    if (!card) return true;
    return card.dueDay <= virtualToday;
  });
}

// Đếm số lượng thẻ trong từng hộp (1, 2, 3)
export function countCardsByBox(
  concepts: ConceptItem[],
  deck: LeitnerDeckState
): Record<LeitnerBoxNumber, number> {
  const counts: Record<LeitnerBoxNumber, number> = { 1: 0, 2: 0, 3: 0 };
  for (const c of concepts) {
    const box = deck.cards[c.id]?.box ?? 1;
    counts[box] += 1;
  }
  return counts;
}

// Khởi tạo bộ thẻ Leitner 3 cấp độ (1-2-4 ngày) cho các hồ sơ Đúng/Sai của Trạm Soi Bẫy 3D
export function createInitialInspectDeck(
  factChecks: FactCheckItem[]
): LeitnerDeckState {
  const today = getTodayDayIndex();
  const cards: Record<string, LeitnerCardState> = {};

  for (const fc of factChecks) {
    cards[fc.id] = {
      conceptId: fc.id,
      box: 1,
      dueDay: today,
      reviewCount: 0,
    };
  }

  return {
    cards,
    demoOffsetDays: 0,
  };
}

// Lọc các hồ sơ Đúng/Sai đến hạn kiểm duyệt hôm nay (có cộng ngày giả lập Demo)
export function getDueFactChecks(
  factChecks: FactCheckItem[],
  deck: LeitnerDeckState
): FactCheckItem[] {
  const virtualToday = getTodayDayIndex() + deck.demoOffsetDays;
  return factChecks.filter((fc) => {
    const card = deck.cards[fc.id];
    if (!card) return true;
    return card.dueDay <= virtualToday;
  });
}

// Đếm số lượng hồ sơ Đúng/Sai trong từng cấp độ Leitner (1, 2, 3)
export function countFactChecksByBox(
  factChecks: FactCheckItem[],
  deck: LeitnerDeckState
): Record<LeitnerBoxNumber, number> {
  const counts: Record<LeitnerBoxNumber, number> = { 1: 0, 2: 0, 3: 0 };
  for (const fc of factChecks) {
    const box = deck.cards[fc.id]?.box ?? 1;
    counts[box] += 1;
  }
  return counts;
}
