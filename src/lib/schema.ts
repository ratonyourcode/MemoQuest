import { z } from "zod";
import { Type, type Schema } from "@google/genai";

export const SUBJECT_OPTIONS = [
  "Toán",
  "Vật lí",
  "Hóa học",
  "Sinh học",
  "Lịch sử",
  "Địa lí",
  "Ngữ văn",
  "Tiếng Anh",
  "GD KT&PL",
  "Khác",
] as const;

export type SubjectName = (typeof SUBJECT_OPTIONS)[number];

// Schema cho từng khái niệm trọng tâm
export const ConceptSchema = z.object({
  id: z.string().min(1),
  term: z.string().min(1),
  definition: z.string().min(1),
  example: z.string().default(""),
  source_quote: z.string().default(""),
  source_verified: z.boolean().nullable().optional(),
});

// Schema cho câu hỏi Điền khuyết (Cloze)
export const ClozeSchema = z.object({
  id: z.string().min(1),
  concept_id: z.string().optional(),
  sentence_with_blank: z.string().min(1),
  answer: z.string().min(1),
  options: z.array(z.string().min(1)).length(4),
  hint: z.string().min(1),
  explanation: z.string().min(1),
  source_quote: z.string().min(1),
  source_verified: z.boolean().nullable().optional(),
});

// Schema cặp ghép (giữ tùy chọn để tương thích ngược dữ liệu cũ)
export const PairSchema = z.object({
  id: z.string().min(1),
  left: z.string().min(1),
  right: z.string().min(1),
  explanation: z.string().default(""),
  source_quote: z.string().default(""),
});

// Schema cho chuỗi trình tự logic (Đoàn Tàu Thứ Tự 3D - dùng cho mọi môn học THPT)
export const SequenceSchema = z.object({
  id: z.string().min(1),
  concept_id: z.string().min(1),
  title: z.string().min(1),
  steps: z.array(z.string().min(1)).length(4),
  explanation: z.string().min(1),
  source_quote: z.string().min(1),
});

// Schema cho phát biểu Đúng/Sai gài bẫy chuẩn đề GDPT 2018 (Trạm Soi Bẫy 3D)
export const FactCheckSchema = z.object({
  id: z.string().min(1),
  concept_id: z.string().min(1),
  statement: z.string().min(1),
  is_true: z.boolean(),
  trap_explanation: z.string().min(1),
  source_quote: z.string().min(1),
  source_verified: z.boolean().nullable().optional(),
});

// Schema cho câu hỏi Trắc nghiệm Đấu trùm (Boss Battle)
export const McqSchema = z.object({
  id: z.string().min(1),
  concept_id: z.string().optional(),
  question: z.string().min(1),
  options: z.array(z.string().min(1)).length(4),
  correct_index: z.number().int().min(0).max(3),
  explanation: z.string().min(1),
  source_quote: z.string().min(1),
  source_verified: z.boolean().nullable().optional(),
});

// Schema tổng cho toàn bộ dữ liệu bài học MemoQuest
export const LessonDataSchema = z
  .object({
    is_valid_study_material: z.boolean(),
    error_message: z.string().nullable().default(null),
    title: z.string().default(""),
    summary: z.string().default(""),
    mindmap_code: z.string().optional(),
    concepts: z.array(ConceptSchema).default([]),
    cloze: z.array(ClozeSchema).default([]),
    pairs: z.array(PairSchema).optional().default([]),
    sequences: z.array(SequenceSchema).default([]),
    fact_checks: z.array(FactCheckSchema).default([]),
    mcq: z.array(McqSchema).default([]),
  })
  .superRefine((data, ctx) => {
    if (!data.is_valid_study_material) {
      return;
    }
    if (!data.title.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["title"],
        message: "Thiếu tiêu đề bài học",
      });
    }
    if (data.concepts.length < 6 || data.concepts.length > 10) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["concepts"],
        message: "Số lượng khái niệm (concepts) phải từ 6 đến 10",
      });
    }
    if (data.cloze.length < 8 || data.cloze.length > 10) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["cloze"],
        message: "Số lượng câu điền khuyết (cloze) phải từ 8 đến 10",
      });
    }
    if (data.sequences.length < 3 || data.sequences.length > 5) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["sequences"],
        message: "Số lượng chuỗi trình tự (sequences) phải từ 3 đến 5",
      });
    }
    if (data.fact_checks.length < 8 || data.fact_checks.length > 10) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["fact_checks"],
        message: "Số lượng phát biểu Đúng/Sai (fact_checks) phải từ 8 đến 10",
      });
    }
    if (data.mcq.length < 8 || data.mcq.length > 10) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["mcq"],
        message: "Số lượng câu trắc nghiệm (mcq) phải từ 8 đến 10",
      });
    }
  });

export type ConceptItem = z.infer<typeof ConceptSchema>;
export type ClozeItem = z.infer<typeof ClozeSchema>;
export type PairItem = z.infer<typeof PairSchema>;
export type SequenceItem = z.infer<typeof SequenceSchema>;
export type FactCheckItem = z.infer<typeof FactCheckSchema>;
export type McqItem = z.infer<typeof McqSchema>;
export type LessonData = z.infer<typeof LessonDataSchema>;

// Response Schema gửi cho Google Gemini (Structured Output JSON)
export const geminiLessonResponseSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    is_valid_study_material: {
      type: Type.BOOLEAN,
      description:
        "True nếu tài liệu là nội dung học tập hợp lệ; False nếu vô nghĩa, spam hoặc quá ngắn không đủ kiến thức.",
    },
    error_message: {
      type: Type.STRING,
      nullable: true,
      description:
        "Thông báo lỗi tiếng Việt rõ ràng nếu is_valid_study_material là false; null nếu hợp lệ.",
    },
    title: {
      type: Type.STRING,
      description: "Tiêu đề ngắn gọn, rõ ràng của bài học.",
    },
    summary: {
      type: Type.STRING,
      description: "Tóm tắt trọng tâm bài học trong 2-4 câu ngắn gọn.",
    },
    mindmap_code: {
      type: Type.STRING,
      description:
        "Mã cú pháp Mermaid mindmap tối đa 3 cấp nhánh ngắn gọn, KHÔNG dùng ký tự đặc biệt như (), [], {}, dấu ngoặc kép gây lỗi parser.",
    },
    concepts: {
      type: Type.ARRAY,
      description: "Danh sách 6 đến 10 khái niệm cốt lõi từ tài liệu.",
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          term: { type: Type.STRING },
          definition: { type: Type.STRING },
          example: { type: Type.STRING },
          source_quote: { type: Type.STRING },
        },
        required: ["id", "term", "definition", "example", "source_quote"],
      },
    },
    cloze: {
      type: Type.ARRAY,
      description:
        "Danh sách 8 đến 10 câu điền khuyết dùng chỗ trống '_____' và 4 phương án.",
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          concept_id: { type: Type.STRING },
          sentence_with_blank: { type: Type.STRING },
          answer: { type: Type.STRING },
          options: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          hint: { type: Type.STRING },
          explanation: { type: Type.STRING },
          source_quote: { type: Type.STRING },
        },
        required: [
          "id",
          "sentence_with_blank",
          "answer",
          "options",
          "hint",
          "explanation",
          "source_quote",
        ],
      },
    },
    sequences: {
      type: Type.ARRAY,
      description:
        "Danh sách 3 đến 5 chuỗi trình tự logic (bước giải/chứng minh, tiến trình sinh/hóa, dòng thời gian lịch sử hoặc chuỗi nhân quả), mỗi chuỗi gồm đúng 4 bước theo thứ tự chuẩn.",
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          concept_id: { type: Type.STRING },
          title: { type: Type.STRING },
          steps: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          explanation: { type: Type.STRING },
          source_quote: { type: Type.STRING },
        },
        required: [
          "id",
          "concept_id",
          "title",
          "steps",
          "explanation",
          "source_quote",
        ],
      },
    },
    fact_checks: {
      type: Type.ARRAY,
      description:
        "Danh sách 8 đến 10 phát biểu Đúng/Sai gài bẫy bản chất chuẩn đề thi GDPT 2018 (cân bằng giữa phát biểu đúng và phát biểu sai).",
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          concept_id: { type: Type.STRING },
          statement: { type: Type.STRING },
          is_true: { type: Type.BOOLEAN },
          trap_explanation: { type: Type.STRING },
          source_quote: { type: Type.STRING },
        },
        required: [
          "id",
          "concept_id",
          "statement",
          "is_true",
          "trap_explanation",
          "source_quote",
        ],
      },
    },
    mcq: {
      type: Type.ARRAY,
      description: "Danh sách 8 đến 10 câu trắc nghiệm 4 đáp án.",
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          concept_id: { type: Type.STRING },
          question: { type: Type.STRING },
          options: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          correct_index: { type: Type.INTEGER },
          explanation: { type: Type.STRING },
          source_quote: { type: Type.STRING },
        },
        required: [
          "id",
          "question",
          "options",
          "correct_index",
          "explanation",
          "source_quote",
        ],
      },
    },
  },
  required: [
    "is_valid_study_material",
    "error_message",
    "title",
    "summary",
    "concepts",
    "cloze",
    "sequences",
    "fact_checks",
    "mcq",
  ],
};
