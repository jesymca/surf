import * as React from "react";

/**
 * Botón accesible reutilizable para iniciar o registrarse con Google OAuth.
 */
export function BotonGoogleOAuth({
  etiqueta,
  action,
}: {
  etiqueta: string;
  action: (formData: FormData) => Promise<void>;
}) {
  return (
    <form action={action} className="w-full">
      <button
        type="submit"
        className="boton-tactil inline-flex min-h-[46px] w-full items-center justify-center gap-3 rounded-xl border border-foam-dark bg-white px-4 py-2.5 text-sm font-semibold text-ocean shadow-xs hover:bg-foam/60"
      >
        <svg
          viewBox="0 0 24 24"
          className="size-5 shrink-0"
          aria-hidden="true"
        >
          <path
            fill="#4285F4"
            d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3.01h3.87c2.26-2.08 3.56-5.15 3.56-8.66z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3.01c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.96H1.28v3.1A11.99 11.99 0 0 0 12 24z"
          />
          <path
            fill="#FBBC05"
            d="M5.28 14.27A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.55.38-2.27v-3.1H1.28A11.99 11.99 0 0 0 0 12c0 1.93.46 3.76 1.28 5.37l4-3.1z"
          />
          <path
            fill="#EA4335"
            d="M12 4.77c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0 7.31 0 3.25 2.69 1.28 6.63l4 3.1c.95-2.85 3.6-4.96 6.72-4.96z"
          />
        </svg>
        <span>{etiqueta}</span>
      </button>
    </form>
  );
}
