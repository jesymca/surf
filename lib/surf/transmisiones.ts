export type PlataformaTransmision = "YOUTUBE" | "INSTAGRAM" | "TIKTOK" | "OTRA";

export interface TransmisionNormalizada {
  plataforma: PlataformaTransmision;
  embedUrl: string | null;
  externalUrl: string | null;
}

/**
 * Detecta la plataforma de transmisión en vivo a partir de su URL HTTPS.
 */
export function detectarPlataformaUrl(urlCruda: string): PlataformaTransmision {
  const lower = urlCruda.trim().toLowerCase();
  if (lower.includes("youtube.com") || lower.includes("youtu.be")) {
    return "YOUTUBE";
  }
  if (lower.includes("instagram.com")) {
    return "INSTAGRAM";
  }
  if (lower.includes("tiktok.com")) {
    return "TIKTOK";
  }
  return "OTRA";
}

/**
 * Valida y normaliza una URL de transmisión en vivo (YouTube, Instagram, TikTok o Vimeo)
 * para incrustación segura en iframe (`https:`) y enlace externo de respaldo.
 */
export function normalizarUrlTransmision(
  urlCruda: string | null | undefined,
  plataformaDeclarada?: PlataformaTransmision | null
): TransmisionNormalizada {
  if (!urlCruda || !urlCruda.trim()) {
    return { plataforma: plataformaDeclarada ?? "OTRA", embedUrl: null, externalUrl: null };
  }

  let parsed: URL;
  try {
    parsed = new URL(urlCruda.trim());
  } catch {
    return { plataforma: plataformaDeclarada ?? "OTRA", embedUrl: null, externalUrl: null };
  }

  if (parsed.protocol !== "https:") {
    return { plataforma: plataformaDeclarada ?? "OTRA", embedUrl: null, externalUrl: null };
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, "").replace(/^m\./, "");
  const plataforma = plataformaDeclarada ?? detectarPlataformaUrl(parsed.toString());

  // YouTube
  if (host === "youtu.be") {
    const videoId = parsed.pathname.replace(/^\/+/, "").split("/")[0];
    if (videoId) {
      return {
        plataforma: "YOUTUBE",
        embedUrl: `https://www.youtube.com/embed/${encodeURIComponent(videoId)}`,
        externalUrl: parsed.toString(),
      };
    }
  }

  if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (parsed.pathname.startsWith("/embed/")) {
      return { plataforma: "YOUTUBE", embedUrl: parsed.toString(), externalUrl: parsed.toString() };
    }
    const partes = parsed.pathname.split("/").filter(Boolean);
    const videoId =
      parsed.searchParams.get("v") ||
      (partes[0] === "live" || partes[0] === "shorts" ? partes[1] : null);
    if (videoId) {
      return {
        plataforma: "YOUTUBE",
        embedUrl: `https://www.youtube.com/embed/${encodeURIComponent(videoId)}`,
        externalUrl: parsed.toString(),
      };
    }
  }

  // Vimeo
  if (host === "player.vimeo.com" && parsed.pathname.startsWith("/video/")) {
    return { plataforma: "OTRA", embedUrl: parsed.toString(), externalUrl: parsed.toString() };
  }
  if (host === "vimeo.com") {
    const videoId = parsed.pathname.replace(/^\/+/, "").split("/")[0];
    if (videoId && /^\d+$/.test(videoId)) {
      return {
        plataforma: "OTRA",
        embedUrl: `https://player.vimeo.com/video/${videoId}`,
        externalUrl: parsed.toString(),
      };
    }
  }

  // Instagram (posts, reels y IGTV; los directos de perfil enlazan directo si Instagram bloquea embed)
  if (host === "instagram.com") {
    const partes = parsed.pathname.split("/").filter(Boolean);
    if (partes.length >= 2 && ["p", "reel", "reels", "tv"].includes(partes[0])) {
      const tipoRuta = partes[0] === "reels" ? "reel" : partes[0];
      return {
        plataforma: "INSTAGRAM",
        embedUrl: `https://www.instagram.com/${tipoRuta}/${encodeURIComponent(partes[1])}/embed`,
        externalUrl: parsed.toString(),
      };
    }
    return {
      plataforma: "INSTAGRAM",
      embedUrl: null,
      externalUrl: parsed.toString(),
    };
  }

  // TikTok (videos y embeds; links directos live enlazan a la app si TikTok restringe iframe)
  if (host === "tiktok.com" || host === "vm.tiktok.com" || host === "vt.tiktok.com") {
    if (parsed.pathname.startsWith("/embed/v2/")) {
      return {
        plataforma: "TIKTOK",
        embedUrl: parsed.toString(),
        externalUrl: parsed.toString(),
      };
    }
    const videoMatch = /\/video\/(\d+)/.exec(parsed.pathname);
    if (videoMatch?.[1]) {
      return {
        plataforma: "TIKTOK",
        embedUrl: `https://www.tiktok.com/embed/v2/${videoMatch[1]}`,
        externalUrl: parsed.toString(),
      };
    }
    return {
      plataforma: "TIKTOK",
      embedUrl: null,
      externalUrl: parsed.toString(),
    };
  }

  return { plataforma, embedUrl: null, externalUrl: parsed.toString() };
}
