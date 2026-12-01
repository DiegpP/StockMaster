import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { getSessionUser, type SessionUser } from "@/lib/auth";
import type { Role } from "@/lib/constants";

export class AppError extends Error {
  status: number;
  details?: unknown;

  constructor(message: string, status = 400, details?: unknown) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.details = details;
  }
}

export function jsonOk<T>(data: T, status = 200): NextResponse {
  return NextResponse.json({ ok: true, data }, { status });
}

export function jsonError(
  message: string,
  status = 400,
  details?: unknown,
): NextResponse {
  return NextResponse.json({ ok: false, error: message, details }, { status });
}

export async function requireUser(roles?: Role[]): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) {
    throw new AppError("Debes iniciar sesión para continuar.", 401);
  }
  if (roles && !roles.includes(user.role)) {
    throw new AppError("No tienes permisos para realizar esta acción.", 403);
  }
  return user;
}

export function handleApiError(error: unknown): NextResponse {
  if (error instanceof AppError) {
    return jsonError(error.message, error.status, error.details);
  }

  if (error instanceof ZodError) {
    return jsonError("Los datos enviados no son válidos.", 422, error.flatten());
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return jsonError("Ya existe un registro con ese valor único (SKU, código de barras o correo).", 409, {
        target: error.meta?.target,
      });
    }
    if (error.code === "P2025") {
      return jsonError("El registro solicitado no existe.", 404);
    }
    if (error.code === "P2003") {
      return jsonError("El registro está relacionado con otros datos y no se puede modificar de esa forma.", 409);
    }
  }

  console.error("[API]", error);
  return jsonError("Ocurrió un error interno. Intenta nuevamente.", 500);
}

export function getSearchParam(url: string, name: string): string | null {
  return new URL(url).searchParams.get(name);
}
