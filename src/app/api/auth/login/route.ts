import { NextRequest, NextResponse } from "next/server";
import { handleApiError, jsonError, jsonOk } from "@/lib/api";
import { setSessionCookie } from "@/lib/auth";
import { verifyPassword } from "@/lib/password";
import { prisma } from "@/lib/prisma";
import { clientIp, clearRateLimit, consumeRateLimit } from "@/lib/rate-limit";
import { loginSchema } from "@/lib/validators";

const IP_LIMIT = 30;
const IP_WINDOW_MS = 10 * 60_000;
const EMAIL_LIMIT = 5;
const EMAIL_WINDOW_MS = 15 * 60_000;

function tooManyAttempts(retryAfter: number) {
  return NextResponse.json(
    {
      ok: false,
      error: "Demasiados intentos de acceso. Espera unos minutos e intenta de nuevo.",
    },
    {
      status: 429,
      headers: {
        "Retry-After": String(retryAfter),
        "Cache-Control": "no-store",
      },
    },
  );
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, password } = loginSchema.parse(body);

    const ipKey = `login:ip:${clientIp(request)}`;
    const emailKey = `login:email:${email.toLocaleLowerCase("es")}`;

    const ipGate = consumeRateLimit(ipKey, IP_LIMIT, IP_WINDOW_MS);
    const emailGate = consumeRateLimit(emailKey, EMAIL_LIMIT, EMAIL_WINDOW_MS);

    if (!ipGate.allowed || !emailGate.allowed) {
      return tooManyAttempts(Math.max(ipGate.retryAfter, emailGate.retryAfter));
    }

    const user = await prisma.user.findUnique({ where: { email } });

    if (!user || !user.active || !verifyPassword(password, user.passwordHash)) {
      return jsonError("Correo o contraseña incorrectos.", 401);
    }

    // Un acceso correcto libera el cupo de esa cuenta y de la IP.
    clearRateLimit(emailKey);
    clearRateLimit(ipKey);

    await setSessionCookie(user.id);

    return jsonOk({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role === "ADMIN" ? "ADMIN" : "VENDEDOR",
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export const dynamic = "force-dynamic";
