import { NextRequest, NextResponse } from "next/server";
import { verifyTurnstileTokenServer } from "@/lib/turnstileServer";

// Endpoint xác thực chống bot Cloudflare Turnstile cho form Đăng ký (/auth)
export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => null)) as {
      turnstileToken?: unknown;
    } | null;

    const token =
      body && typeof body.turnstileToken === "string"
        ? body.turnstileToken
        : null;
    const ip =
      request.headers.get("cf-connecting-ip") ||
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      null;

    const result = await verifyTurnstileTokenServer(token, ip);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 403 });
    }

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: "Không thể xác minh bảo mật lúc này. Vui lòng thử lại." },
      { status: 500 }
    );
  }
}
