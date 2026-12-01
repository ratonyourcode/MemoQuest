// Kho Meme nổi tiếng theo từng thời điểm (văn minh, hài hước, không văn tục)

export interface MemeLine {
  quote: string;
  memeName: string;
  era: string;
}

export const MEMES = {
  bossStart: [
    {
      quote: "Để xem hôm nay bạn 'let him cook' hay bị nướng cháy khét nha!",
      memeName: "Let Him Cook",
      era: "2023",
    },
    {
      quote: "Học vẹt là thua chắc đó nha. Vào việc thôi!",
      memeName: "Vào Việc Thôi",
      era: "2022",
    },
    {
      quote: "Tự tin vào bài chưa? Đừng để tui nói 'ảo thật đấy' nha!",
      memeName: "Ảo Thật Đấy",
      era: "2021",
    },
  ],
  bossHit: [
    {
      quote: "Ủa gì dzợ?! Sao câu khó thế này mà vẫn nhớ?!",
      memeName: "Ủa Gì Dzợ",
      era: "2021",
    },
    {
      quote: "Ái chà, flex nhẹ kiến thức ghê ha!",
      memeName: "Flex Nhẹ",
      era: "2023",
    },
    {
      quote: "Bất ngờ chưa ông cháu? Đau phết đấy nha!",
      memeName: "Bất Ngờ Chưa",
      era: "2022",
    },
  ],
  bossCrit: [
    {
      quote: "Đỉnh nóc, kịch trần, bay phấp phới! Combo thủ khoa à?!",
      memeName: "Đỉnh Nóc Kịch Trần",
      era: "2024",
    },
    {
      quote: "Khoan đã, đang bật chế độ 'Let Him Cook' max ping à?!",
      memeName: "Let Him Cook",
      era: "2023",
    },
  ],
  bossAttack: [
    {
      quote: "Hụt rồi! Quả này hơi bị 'overthinking' nha!",
      memeName: "Overthinking",
      era: "2023",
    },
    {
      quote: "Haha, bẫy kinh điển mà vẫn dính! Nhìn kỹ lại đi bạn ơi!",
      memeName: "Bẫy Kinh Điển",
      era: "2022",
    },
    {
      quote: "Ơ kìa, 'check var' lại kiến thức ngay đi nào!",
      memeName: "Check VAR",
      era: "2023",
    },
  ],
  bossLowHp: [
    {
      quote: "Sắp hết cứu rồi... nhưng mấy câu cuối chưa chắc qua nổi tui đâu!",
      memeName: "Hết Cứu",
      era: "2023",
    },
  ],
  bossDefeated: [
    {
      quote: "Hơn cả tuyệt vời! Tui thua tâm phục khẩu phục, xứng danh thủ khoa!",
      memeName: "Hơn Cả Tuyệt Vời",
      era: "2024",
    },
  ],
  bossLaughWin: [
    {
      quote: "Hahaha! Hết cứu thật rồi! Chuẩn bị ăn quả nổ bay về sảnh nha!",
      memeName: "Hết Cứu",
      era: "2023",
    },
    {
      quote: "Hahaha! Ảo thật đấy, học lại Hộp thẻ Leitner rồi quay lại phục thù nha!",
      memeName: "Ảo Thật Đấy",
      era: "2021",
    },
    {
      quote: "Hahaha! Skill issue nhẹ thôi! Bay về sảnh chính ôn bài đi nào!",
      memeName: "Skill Issue",
      era: "2024",
    },
  ],
  clozeCorrect: [
    {
      quote: "Lấp lỗ hổng mượt luôn! Đỉnh nóc kịch trần!",
      memeName: "Đỉnh Nóc Kịch Trần",
      era: "2024",
    },
    {
      quote: "Qua cầu êm ru! Flex nhẹ cái trí nhớ siêu phàm!",
      memeName: "Flex Nhẹ",
      era: "2023",
    },
    {
      quote: "Chuẩn cơm mẹ nấu! Hơn cả tuyệt vời!",
      memeName: "Hơn Cả Tuyệt Vời",
      era: "2024",
    },
  ],
  clozeWrongAnnoyed: [
    {
      quote: "Ủa gì dzợ?! Mới học xong mà quên lẹ vậy?!",
      memeName: "Ủa Gì Dzợ",
      era: "2021",
    },
    {
      quote: "Trời ơi là trời! Suýt rớt xuống hố rồi đó nha, tập trung lên!",
      memeName: "Bất Ổn Thật Sự",
      era: "2022",
    },
    {
      quote: "Check VAR lại giùm tui cái! Đỏ hết cả mặt vì tức rồi nè!",
      memeName: "Check VAR",
      era: "2023",
    },
    {
      quote: "Hết cứu nổi nữa rồi! Sai thêm là nổ luôn cây cầu bây giờ!",
      memeName: "Hết Cứu",
      era: "2023",
    },
  ],
  clozeExplode: [
    {
      quote: "BÙM!! Dưới 50% rồi! Cầu nổ tung, tui bay thẳng vào mặt bạn luôn nè!",
      memeName: "Bất Ổn Cực Độ",
      era: "2024",
    },
    {
      quote: "HẾT CỨU!! Nổ cầu rồi, đập tường thứ 4 về sảnh ôn bài ngay!",
      memeName: "Hết Cứu",
      era: "2023",
    },
  ],
  clozeHint: [
    {
      quote: "Bật bóng đèn ý tưởng lên rồi, lần này đừng sai nữa nha!",
      memeName: "Bật Đèn Sáng Tạo",
      era: "2022",
    },
  ],
  leitnerPromote: [
    {
      quote: "Bay vèo lên hộp mới! Đúng chuẩn phong độ thủ khoa!",
      memeName: "Flex Nhẹ",
      era: "2023",
    },
    {
      quote: "Nhớ chắc như đinh đóng cột! Đỉnh nóc kịch trần!",
      memeName: "Đỉnh Nóc Kịch Trần",
      era: "2024",
    },
  ],
  leitnerDemote: [
    {
      quote: "Về lại Hộp 1 tu luyện nha! Không sao, 'check var' lại là nhớ!",
      memeName: "Check VAR",
      era: "2023",
    },
  ],
  matchingCorrect: [
    {
      quote: "Khớp lệnh! Chuẩn không cần chỉnh!",
      memeName: "Khớp Lệnh",
      era: "2022",
    },
    {
      quote: "Hơn cả tuyệt vời! Một pha ghép cặp cực mượt!",
      memeName: "Hơn Cả Tuyệt Vời",
      era: "2024",
    },
  ],
  matchingWrong: [
    {
      quote: "Bốp! Đụng nhầm hàng xóm rồi! Ủa gì dzợ?!",
      memeName: "Ủa Gì Dzợ",
      era: "2021",
    },
    {
      quote: "Bốp! Nhầm cặp rồi, đừng overthinking quá nha!",
      memeName: "Overthinking",
      era: "2023",
    },
  ],
  trainCorrect: [
    {
      quote: "Mượt quá bạn ơi! Lên tàu thẳng tiến 10 điểm!",
      memeName: "Đỉnh Nóc Kịch Trần",
      era: "2024",
    },
    {
      quote: "Chuẩn không lệch một li nào! Flex nhẹ cái tư duy logic!",
      memeName: "Flex Nhẹ",
      era: "2023",
    },
  ],
  trainWrong: [
    {
      quote: "Ủa alo?! Lắp ngược toa rồi chạy kiểu gì trời?!",
      memeName: "Ủa Gì Dzợ",
      era: "2021",
    },
    {
      quote: "Trật ray tới nơi rồi đọc kỹ lại đi bạn ơi!",
      memeName: "Check VAR",
      era: "2023",
    },
    {
      quote: "Ống khói xịt khói đen thui rồi kìa! Sai nữa là nổ tàu nha!",
      memeName: "Hết Cứu",
      era: "2023",
    },
  ],
  trainExplode: [
    {
      quote: "BÙM!! Tàu trật ray nổ tung rồi, bác lái tàu bay thẳng vào mặt bạn nè!",
      memeName: "Bất Ổn Cực Độ",
      era: "2024",
    },
  ],
  boothCorrect: [
    {
      quote: "Mắt cú vọ! Bẫy tinh vi vậy mà vẫn soi ra!",
      memeName: "Check VAR",
      era: "2023",
    },
    {
      quote: "Uy tín luôn, cho qua cửa ải! Hơn cả tuyệt vời!",
      memeName: "Hơn Cả Tuyệt Vời",
      era: "2024",
    },
  ],
  boothWrong: [
    {
      quote: "Duyệt ẩu rồi bạn ơi, sập trạm bây giờ!",
      memeName: "Bất Ổn Thật Sự",
      era: "2022",
    },
    {
      quote: "Cú lừa kinh điển vậy mà vẫn đóng dấu à?!",
      memeName: "Ảo Thật Đấy",
      era: "2021",
    },
    {
      quote: "Kính lệch hết rồi nè! Sai thêm là bay màu cả trạm kiểm duyệt đó!",
      memeName: "Hết Cứu",
      era: "2023",
    },
  ],
  boothExplode: [
    {
      quote: "BÙM!! Sập trạm kiểm duyệt rồi! Cán bộ bay thẳng vào bức tường thứ 4!",
      memeName: "Hết Cứu",
      era: "2023",
    },
  ],
} as const;

export function pickMeme(pool: readonly MemeLine[], excludeQuote?: string): MemeLine {
  const candidates =
    excludeQuote && pool.length > 1
      ? pool.filter((m) => m.quote !== excludeQuote)
      : pool;
  return candidates[Math.floor(Math.random() * candidates.length)] ?? pool[0];
}
