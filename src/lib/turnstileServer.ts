// Xác thực token Cloudflare Turnstile phía server (Gracefully degrade nếu chưa đặt TURNSTILE_SECRET_KEY)

export async function verifyTurnstileTokenServer(
  token: string | null | undefined,
  remoteIp?: string | null
): Promise<{ ok: true } | { ok: false; error: string }> {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (!secret) {
    return { ok: true };
  }

  const trimmed = typeof token === "string" ? token.trim() : "";
  if (!trimmed) {
    return {
      ok: false,
      error: "Vui lòng hoàn tất xác minh bảo mật Cloudflare trước khi tiếp tục.",
    };
  }

  try {
    const form = new URLSearchParams();
    form.set("secret", secret);
    form.set("response", trimmed);
    if (remoteIp) form.set("remoteip", remoteIp);

    const res = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: form.toString(),
      }
    );

    if (!res.ok) {
      return {
        ok: false,
        error: "Không thể kết nối xác minh Cloudflare. Vui lòng thử lại.",
      };
    }

    const data = (await res.json()) as { success?: boolean };
    if (!data.success) {
      return {
        ok: false,
        error:
          "Xác minh bảo mật Cloudflare đã hết hạn hoặc không hợp lệ. Vui lòng xác minh lại.",
      };
    }

    return { ok: true };
  } catch {
    return {
      ok: false,
      error: "Lỗi kiểm tra bảo mật Cloudflare. Vui lòng thử lại sau ít giây.",
    };
  }
}
