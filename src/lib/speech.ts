// Trợ lý đọc bài dùng Web Speech API (tự nhận diện tiếng Việt vi-VN hoặc tiếng Anh en-US)

const VIETNAMESE_CHAR_REGEX =
  /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

export function isSpeechSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof SpeechSynthesisUtterance !== "undefined"
  );
}

// Loại bỏ ký hiệu LaTeX $...$ trước khi đọc thành tiếng
function cleanTextForSpeech(input: string): string {
  return input
    .replace(/\$\$/g, " ")
    .replace(/\$/g, " ")
    .replace(/\\[a-zA-Z]+/g, " ")
    .replace(/[{}]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function stopSpeaking(): void {
  if (!isSpeechSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Bỏ qua
  }
}

export function speakText(text: string): boolean {
  if (!isSpeechSupported()) return false;
  const cleaned = cleanTextForSpeech(text);
  if (!cleaned) return false;

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(cleaned);
    const isVietnamese = VIETNAMESE_CHAR_REGEX.test(cleaned);
    utterance.lang = isVietnamese ? "vi-VN" : "en-US";
    utterance.rate = 0.98;
    utterance.pitch = 1.0;

    // Ưu tiên chọn giọng khớp ngôn ngữ nếu trình duyệt đã nạp sẵn
    const voices = window.speechSynthesis.getVoices();
    const matched = voices.find((v) =>
      v.lang.toLowerCase().startsWith(isVietnamese ? "vi" : "en")
    );
    if (matched) {
      utterance.voice = matched;
    }

    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}
