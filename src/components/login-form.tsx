"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  PackageSearch,
  ShoppingCart,
} from "lucide-react";
import { Button, Input, Label } from "@/components/ui";
import { invalidateApiCache } from "@/lib/api-cache";

const demoAccounts = [
  {
    label: "Administrador",
    email: "admin@stockMaster.app",
    password: "admin123",
    hint: "Inventario, costos, anulaciones y reportes",
  },
  {
    label: "Vendedor",
    email: "vendedor@stockMaster.app",
    password: "vendedor123",
    hint: "POS y consulta de existencias",
  },
];

const capabilities = [
  {
    icon: <ShoppingCart className="h-4 w-4" />,
    title: "Cobro sin fricción",
    text: "Búsqueda, atajos, descuento y cambio en una sola pantalla.",
  },
  {
    icon: <PackageSearch className="h-4 w-4" />,
    title: "Stock que no miente",
    text: "Cada venta descuenta inventario de forma atómica.",
  },
  {
    icon: <BarChart3 className="h-4 w-4" />,
    title: "Cierre con evidencia",
    text: "Ventas, anulaciones, margen y productos más vendidos.",
  },
];

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const payload = await response.json().catch(() => null);

      if (!response.ok || !payload?.ok) {
        setError(payload?.error ?? "No se pudo iniciar sesión.");
        return;
      }

      invalidateApiCache();
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("No se pudo conectar con el servidor.");
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (account: (typeof demoAccounts)[number]) => {
    setEmail(account.email);
    setPassword(account.password);
    setError(null);
  };

  return (
    <div className="grid min-h-dvh bg-white lg:grid-cols-[minmax(0,1.05fr)_minmax(420px,0.95fr)]">
      <section className="relative hidden bg-slate-950 p-10 lg:flex lg:flex-col lg:justify-between xl:p-14">
        <div>
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-white p-1">
              <img
                src="/stockmaster-mark.png"
                alt=""
                className="h-full w-full object-contain"
              />
            </span>
            <div>
              <p className="text-[15px] font-semibold tracking-tight text-white">StockMaster</p>
              <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-slate-400">
                Inventario y caja
              </p>
            </div>
          </div>

          <div className="mt-20 max-w-lg">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-teal-400">
              Operación de tienda
            </p>
            <h1 className="mt-3 text-[36px] font-semibold leading-[1.12] tracking-[-0.025em] text-white">
              Cobra rápido.
              <br />
              Controla el stock.
              <br />
              Cierra con datos.
            </h1>
            <p className="mt-4 max-w-md text-[14px] leading-relaxed text-slate-400">
              Un solo lugar para vender, reponer y revisar lo que pasó en caja.
              Sin hojas de cálculo paralelas.
            </p>
          </div>

          <div className="mt-12 max-w-lg border-t border-slate-800">
            {capabilities.map((item) => (
              <div
                key={item.title}
                className="flex items-start gap-3 border-b border-slate-800 py-4"
              >
                <span className="mt-0.5 text-teal-400">{item.icon}</span>
                <div>
                  <p className="text-[13px] font-medium text-slate-100">{item.title}</p>
                  <p className="mt-0.5 text-[12px] leading-relaxed text-slate-500">{item.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <p className="text-[11px] text-slate-500">
          StockMaster · Demo local con SQLite
        </p>
      </section>

      <section className="flex items-center justify-center bg-slate-50 px-4 py-10 sm:px-8 lg:border-l lg:border-slate-200 lg:bg-white">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <img
              src="/stockmaster-mark.png"
              alt=""
              className="h-9 w-9 object-contain"
            />
            <div>
              <p className="text-[13px] font-semibold text-slate-900">StockMaster</p>
              <p className="text-[9px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                Inventario y caja
              </p>
            </div>
          </div>

          <div className="mb-7">
            <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-slate-500">
              Acceso
            </p>
            <h2 className="mt-1.5 text-[22px] font-semibold tracking-tight text-slate-900">
              Iniciar sesión
            </h2>
            <p className="mt-1 text-[13px] text-slate-500">
              Usa tu cuenta para entrar a la operación.
            </p>
          </div>

          {error ? (
            <div className="mb-5 rounded-md border border-rose-200 bg-rose-50/60 px-3.5 py-2.5 text-[13px] text-rose-800">
              {error}
            </div>
          ) : null}

          <form onSubmit={submit} className="space-y-4">
            <div>
              <Label htmlFor="email">Correo electrónico</Label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="tu@correo.com"
                  className="pl-9"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="password">Contraseña</Label>
              <div className="relative">
                <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="••••••••"
                  className="px-9"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((current) => !current)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-600"
                  aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <Button type="submit" size="lg" loading={loading} className="w-full">
              Entrar
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          <div className="mt-7 border-t border-slate-200 pt-5">
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-slate-500">
              Cuentas de demostración
            </p>
            <div className="space-y-1.5">
              {demoAccounts.map((account) => (
                <button
                  key={account.email}
                  type="button"
                  onClick={() => fillDemo(account)}
                  className="flex w-full items-center gap-2.5 rounded-md border border-slate-200 bg-white px-3 py-2.5 text-left transition-colors hover:border-slate-300 hover:bg-slate-50"
                >
                  <span className="text-slate-400">
                    <CheckCircle2 className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[12px] font-medium text-slate-800">{account.label}</p>
                    <p className="truncate text-[11px] text-slate-500">{account.hint}</p>
                  </div>
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-teal-700">
                    Usar
                  </span>
                </button>
              ))}
            </div>
          </div>

          <p className="mt-6 text-center text-[11px] text-slate-400">
            Demo local · Datos en SQLite
          </p>
        </div>
      </section>
    </div>
  );
}
