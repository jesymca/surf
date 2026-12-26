import type { Metadata } from "next";
import { ResetPasswordForm } from "./ResetPasswordForm";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Restablecer contraseña",
  description:
    "Define una nueva contraseña segura mediante enlace temporal en SISTEMAS JH — Puerto Surf.",
  robots: { index: false, follow: false },
};

/**
 * Página de restablecimiento de contraseña mediante parámetro `?token=`.
 */
export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token = "" } = await searchParams;
  return <ResetPasswordForm token={token.trim()} />;
}
