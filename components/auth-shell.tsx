import type { ReactNode } from "react";
import { ArrowLeft, CalendarCheck, CheckCircle2, ShieldCheck, Wallet } from "lucide-react";
import { Link } from "@/lib/router";
import { Brand } from "@/components/brand";

function Benefit({ icon: Icon, title, text }: { icon: typeof CalendarCheck; title: string; text: string }) {
  return (
    <div className="flex gap-3">
      <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-white/10 text-[#C3D96F]">
        <Icon className="size-4" />
      </span>
      <div>
        <p className="text-sm font-bold text-white">{title}</p>
        <p className="text-xs leading-relaxed text-[#AFC2B8]">{text}</p>
      </div>
    </div>
  );
}

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_0.95fr]">
      <aside className="pt-hero hidden flex-col justify-between p-10 lg:flex">
        <div className="flex items-center justify-between">
          <Link to="/"><Brand tone="light" /></Link>
          <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C9D6CF] hover:text-white">
            <ArrowLeft className="size-3.5" /> Volver al sitio
          </Link>
        </div>
        <div className="max-w-md">
          <p className="text-[0.65rem] font-bold uppercase tracking-[0.18em] text-[#C3D96F]">Pitalito · Huila</p>
          <h2 className="pt-display mt-3 text-4xl text-white">
            Tu escenario,
            <br />
            tu horario,
            <br />
            <span className="text-[#C3D96F]">tu juego.</span>
          </h2>
          <div className="mt-8 space-y-5">
            <Benefit icon={CalendarCheck} title="Agenda en tiempo real" text="Bloquea el horario exacto y evita choques de reserva." />
            <Benefit icon={Wallet} title="Pago simulado" text="Tarjeta, PSE, Nequi y Daviplata en un entorno de demostración." />
            <Benefit icon={ShieldCheck} title="Acceso por roles" text="Clientes, empleados, propietarios y administradores con permisos separados." />
          </div>
        </div>
        <p className="text-[0.68rem] text-[#8FAA9E]">
          PLAYTIME · Reservas deportivas
        </p>
      </aside>

      <main className="flex flex-col bg-[#F7F8F5]">
        <div className="flex items-center justify-between border-b border-[#D8DBD1] px-5 py-4 lg:hidden">
          <Link to="/"><Brand /></Link>
          <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#173F35]">
            <ArrowLeft className="size-3.5" /> Inicio
          </Link>
        </div>
        <div className="flex flex-1 items-center justify-center px-5 py-10 md:px-10">
          <div className="w-full max-w-md">
            <div className="hidden lg:block">
              <Link to="/" className="mb-8 inline-block"><Brand /></Link>
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-[#173F35]">{title}</h1>
            <p className="mt-1.5 text-sm text-[#64706A]">{subtitle}</p>
            <div className="mt-6">{children}</div>
            {footer && <div className="mt-6 border-t border-[#D8DBD1] pt-4 text-sm text-[#64706A]">{footer}</div>}
            <p className="mt-6 flex items-center gap-1.5 text-[0.66rem] text-[#8A948F]">
              <CheckCircle2 className="size-3.5 text-[#23866B]" />
              Plataforma de demostración. No ingreses datos financieros reales.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
