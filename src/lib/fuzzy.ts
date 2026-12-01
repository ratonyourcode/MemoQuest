// Chuẩn hóa văn bản tiếng Việt: Unicode NFC, chữ thường, bỏ dấu câu và khoảng trắng thừa
export function normalizeVietnameseText(input: string): string {
  return input
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Xác thực trích dẫn nguồn bằng thuật toán so khớp mờ (Fuzzy Match).
 * Chuẩn hóa Unicode NFC, tách từ và tính tỷ lệ trùng từ trong cửa sổ trượt
 * trên văn bản gốc. Trả về true nếu tỷ lệ trùng >= ngưỡng (mặc định 75%).
 */
export function verifySourceQuote(
  quote: string,
  sourceText: string,
  threshold = 0.75
): boolean {
  const normalizedQuote = normalizeVietnameseText(quote);
  const normalizedSource = normalizeVietnameseText(sourceText);

  if (!normalizedQuote || !normalizedSource) return false;

  // Khớp nguyên cụm nhanh sau khi chuẩn hóa
  if (normalizedSource.includes(normalizedQuote)) return true;

  const quoteWords = normalizedQuote.split(" ").filter(Boolean);
  const sourceWords = normalizedSource.split(" ").filter(Boolean);

  if (quoteWords.length === 0 || sourceWords.length === 0) return false;

  // Tạo tập tần suất từ cho câu trích dẫn
  const quoteFreq = new Map<string, number>();
  for (const w of quoteWords) {
    quoteFreq.set(w, (quoteFreq.get(w) ?? 0) + 1);
  }

  // Duyệt cửa sổ trượt có độ dài tương đương quote để tránh trùng ngẫu nhiên rải rác
  const windowSize = Math.min(
    sourceWords.length,
    Math.max(quoteWords.length, Math.ceil(quoteWords.length * 1.25))
  );

  let bestRatio = 0;
  for (let start = 0; start <= sourceWords.length - windowSize; start++) {
    const windowFreq = new Map<string, number>();
    for (let i = start; i < start + windowSize; i++) {
      const w = sourceWords[i];
      windowFreq.set(w, (windowFreq.get(w) ?? 0) + 1);
    }

    let matched = 0;
    for (const [word, count] of quoteFreq.entries()) {
      const inWindow = windowFreq.get(word) ?? 0;
      matched += Math.min(count, inWindow);
    }

    const ratio = matched / quoteWords.length;
    if (ratio >= threshold) return true;
    if (ratio > bestRatio) bestRatio = ratio;
  }

  return bestRatio >= threshold;
}

// So khớp đáp án gõ tay trong trò chơi Điền khuyết (bỏ qua hoa/thường & dấu câu thừa)
export function isClozeTypedAnswerCorrect(
  userInput: string,
  expectedAnswer: string
): boolean {
  const normUser = normalizeVietnameseText(userInput);
  const normExpected = normalizeVietnameseText(expectedAnswer);
  return normUser.length > 0 && normUser === normExpected;
}
