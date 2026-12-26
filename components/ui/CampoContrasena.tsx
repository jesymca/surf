"use client";

import * as React from "react";
import { Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Propiedades del campo de contraseña accesible con botón de ojo obligatorio.
 */
export interface CampoContrasenaProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> {
  /** Etiqueta visible opcional asociada al campo. */
  label?: string;
  /** Mensaje de error de validación para mostrar debajo del campo. */
  error?: string;
  /** Texto de ayuda complementario mostrado cuando no hay error. */
  hint?: string;
  /** Clases adicionales para el contenedor externo completo. */
  contenedorClassName?: string;
}

/**
 * Campo reutilizable para TODO `<input type="password">` del portal.
 * Garantiza alternancia real entre `password` y `text`, área táctil ≥ 40px,
 * `type="button"` en el disparador y `pr-12` para evitar saltos de layout.
 */
export const CampoContrasena = React.forwardRef<
  HTMLInputElement,
  CampoContrasenaProps
>(function CampoContrasena(
  {
    id,
    label,
    error,
    hint,
    className,
    contenedorClassName,
    disabled,
    required,
    ...props
  },
  ref
) {
  const [visible, setVisible] = React.useState(false);
  const idGenerado = React.useId();
  const inputId = id || idGenerado;
  const errorId = `${inputId}-error`;
  const hintId = `${inputId}-hint`;

  const describedBy =
    [error ? errorId : null, hint && !error ? hintId : null]
      .filter(Boolean)
      .join(" ") || undefined;

  return (
    <div className={cn("w-full space-y-1.5", contenedorClassName)}>
      {label ? (
        <label
          htmlFor={inputId}
          className="block text-sm font-semibold text-ocean"
        >
          {label}
          {required ? (
            <span className="ml-1 text-coral" aria-hidden="true">
              *
            </span>
          ) : null}
        </label>
      ) : null}

      <div className="campo-contrasena relative flex w-full items-center">
        <input
          ref={ref}
          id={inputId}
          type={visible ? "text" : "password"}
          disabled={disabled}
          required={required}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={describedBy}
          className={cn(
            "campo-contrasena__input w-full rounded-lg border border-foam-dark bg-white px-3.5 py-2.5 pr-12 text-sm text-ocean placeholder:text-slate-400 transition-colors duration-150 focus-visible:border-ocean focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun/80 disabled:cursor-not-allowed disabled:bg-foam/60 disabled:opacity-65",
            error &&
              "border-coral focus-visible:border-coral focus-visible:ring-coral/40",
            className
          )}
          {...props}
        />

        <button
          type="button"
          data-toggle-contrasena="true"
          disabled={disabled}
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
          aria-pressed={visible}
          title={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
          className="campo-contrasena__toggle boton-tactil inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-md text-slate-600 hover:bg-foam hover:text-ocean focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun disabled:cursor-not-allowed disabled:opacity-50"
        >
          {visible ? (
            <EyeOff className="size-5" aria-hidden="true" />
          ) : (
            <Eye className="size-5" aria-hidden="true" />
          )}
        </button>
      </div>

      {error ? (
        <p id={errorId} role="alert" className="text-xs font-medium text-coral">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="text-xs text-slate-600">
          {hint}
        </p>
      ) : null}
    </div>
  );
});
