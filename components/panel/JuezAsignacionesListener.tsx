"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Radio } from "lucide-react";

/**
 * Suscriptor SSE liviano para la Mesa de Juez (`/panel/juez`):
 * actualiza automáticamente la lista cuando un organizador asigna este jurado a un evento.
 */
export function JuezAsignacionesListener() {
  const router = useRouter();
  const [conectado, setConectado] = React.useState(false);

  React.useEffect(() => {
    const es = new EventSource("/api/jurados/mis-asignaciones/stream");
    es.onopen = () => setConectado(true);
    es.onmessage = () => {
      router.refresh();
    };
    es.onerror = () => setConectado(false);
    return () => es.close();
  }, [router]);

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold text-white">
      <Radio
        className={conectado ? "size-3 text-sun" : "size-3 text-foam-dark"}
        aria-hidden="true"
      />
      <span>
        {conectado
          ? "Conectado en vivo para nuevas asignaciones"
          : "Sincronizando canal de asignaciones..."}
      </span>
    </span>
  );
}
