"use client";

import * as React from "react";
import {
  ETIQUETAS_TIPO_DOCUMENTO,
  sanitizarNumeroDocumento,
  TIPOS_DOCUMENTO,
  type TipoDocumentoIdentidad,
} from "@/lib/surf/documentos";

export interface CampoDocumentoIdentidadProps {
  idPrefijo?: string;
  label?: string;
  tipo: TipoDocumentoIdentidad;
  numero: string;
  obligatorio?: boolean;
  deshabilitado?: boolean;
  alCambiarTipo: (tipo: TipoDocumentoIdentidad) => void;
  alCambiarNumero: (numero: string) => void;
}

/**
 * Selector unificado de documento de identidad (`V-`, `E-` o `PASAPORTE` para extranjeros
 * sin cédula nacional) compartido entre jurados y surfistas, forzado a MAYÚSCULAS.
 */
export function CampoDocumentoIdentidad({
  idPrefijo = "doc",
  label = "Documento de identidad (V-, E- o Pasaporte)",
  tipo,
  numero,
  obligatorio = false,
  deshabilitado = false,
  alCambiarTipo,
  alCambiarNumero,
}: CampoDocumentoIdentidadProps) {
  const placeholder =
    tipo === "V"
      ? "15949430"
      : tipo === "E"
        ? "81234567"
        : "AB1234567";

  return (
    <div className="space-y-1">
      <label
        htmlFor={`${idPrefijo}-numero`}
        className="block text-xs font-bold text-ocean"
      >
        {label}{" "}
        {obligatorio ? (
          <span className="text-coral" aria-hidden="true">
            *
          </span>
        ) : null}
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <select
          id={`${idPrefijo}-tipo`}
          aria-label="Tipo de documento"
          disabled={deshabilitado}
          value={tipo}
          onChange={(e) => {
            const nuevoTipo = e.target.value as TipoDocumentoIdentidad;
            alCambiarTipo(nuevoTipo);
            alCambiarNumero(sanitizarNumeroDocumento(nuevoTipo, numero));
          }}
          className="rounded-lg border border-foam-dark bg-white px-2.5 py-2 text-xs font-bold text-ocean sm:w-52"
        >
          {TIPOS_DOCUMENTO.map((t) => (
            <option key={t} value={t}>
              {ETIQUETAS_TIPO_DOCUMENTO[t]}
            </option>
          ))}
        </select>

        <div className="relative flex flex-1 items-center">
          <span className="pointer-events-none absolute left-3 font-mono text-xs font-extrabold text-ocean-light">
            {tipo === "PASAPORTE" ? "P-" : `${tipo}-`}
          </span>
          <input
            id={`${idPrefijo}-numero`}
            type="text"
            required={obligatorio}
            disabled={deshabilitado}
            value={numero}
            placeholder={placeholder}
            inputMode={tipo === "PASAPORTE" ? "text" : "numeric"}
            maxLength={24}
            onChange={(e) =>
              alCambiarNumero(sanitizarNumeroDocumento(tipo, e.target.value))
            }
            className="w-full rounded-lg border border-foam-dark bg-white py-2 pl-9 pr-3 font-mono text-sm font-semibold uppercase text-ocean placeholder:font-sans placeholder:normal-case placeholder:text-slate-400"
          />
        </div>
      </div>
      <p className="text-[11px] text-slate-500">
        {tipo === "PASAPORTE"
          ? "Para atletas o jueces extranjeros sin cédula nacional, se registrará con su número de pasaporte."
          : `Se guardará normalizado como ${tipo}-${numero || placeholder}.`}
      </p>
    </div>
  );
}
