import * as React from "react";
import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";

/** Metadatos del campeonato requeridos por la cabecera y pie de cada PDF. */
export interface EventoPdfMeta {
  nombre: string;
  clienteNombre?: string | null;
  playa?: string | null;
  mejoresOlas?: number | null;
}

/** Propiedades de la plantilla base A4 de documentos oficiales. */
export interface BaseLayoutProps {
  evento: EventoPdfMeta;
  tituloDocumento?: string;
  orientation?: "portrait" | "landscape";
  children: React.ReactNode;
}

const styles = StyleSheet.create({
  page: {
    paddingTop: 74,
    paddingBottom: 52,
    paddingHorizontal: 32,
    fontFamily: "Helvetica",
    fontSize: 9.5,
    color: "#0a1f3c",
    backgroundColor: "#ffffff",
  },
  header: {
    position: "absolute",
    top: 22,
    left: 32,
    right: 32,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 2,
    borderBottomColor: "#0a1f3c",
    paddingBottom: 8,
  },
  headerIzq: {
    flexDirection: "row",
    alignItems: "center",
    flexShrink: 1,
    paddingRight: 12,
  },
  insigniaJh: {
    width: 28,
    height: 28,
    borderRadius: 5,
    backgroundColor: "#0a1f3c",
    borderWidth: 1.5,
    borderColor: "#f5b942",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 9,
  },
  insigniaJhTexto: {
    fontFamily: "Helvetica-Bold",
    fontSize: 10,
    color: "#e8f1f5",
  },
  eventoNombre: {
    fontFamily: "Helvetica-Bold",
    fontSize: 11.5,
    color: "#0a1f3c",
  },
  eventoSub: {
    fontSize: 8,
    color: "#475569",
    marginTop: 1.5,
  },
  headerDer: {
    alignItems: "flex-end",
  },
  marcaTexto: {
    fontFamily: "Helvetica-Bold",
    fontSize: 8.5,
    color: "#0a1f3c",
  },
  clienteTexto: {
    fontSize: 7.5,
    color: "#475569",
    marginTop: 1.5,
  },
  tipoDocChip: {
    marginTop: 3,
    backgroundColor: "#f4e9d4",
    borderWidth: 0.75,
    borderColor: "#d99a2b",
    borderRadius: 3,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    fontFamily: "Helvetica-Bold",
    fontSize: 7,
    color: "#061429",
  },
  footer: {
    position: "absolute",
    bottom: 20,
    left: 32,
    right: 32,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: "#c5d8e0",
    paddingTop: 6,
    fontSize: 7.5,
    color: "#475569",
  },
  footerMarca: {
    fontFamily: "Helvetica-Bold",
    color: "#0a1f3c",
  },
});

function formatearFechaHoraEmision(): string {
  try {
    return new Intl.DateTimeFormat("es-VE", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "America/Caracas",
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 16).replace("T", " ");
  }
}

/**
 * Plantilla base A4 con raíz `<Document>` y cabecera/pie corporativos fijos
 * para todos los documentos PDF generados por SISTEMAS JH — Puerto Surf.
 * Utiliza exclusivamente la fuente integrada Helvetica sin emojis ni red externa.
 */
export function BaseLayout({
  evento,
  tituloDocumento,
  orientation = "portrait",
  children,
}: BaseLayoutProps) {
  const fechaEmision = formatearFechaHoraEmision();
  const tituloMeta = tituloDocumento
    ? `${tituloDocumento} — ${evento.nombre}`
    : evento.nombre;

  return (
    <Document
      title={tituloMeta}
      author="SISTEMAS JH — Puerto Surf"
      creator="SISTEMAS JH de Emprendimiento José Herrera"
      language="es"
    >
      <Page size="A4" orientation={orientation} style={styles.page}>
        <View style={styles.header} fixed>
          <View style={styles.headerIzq}>
            <View style={styles.insigniaJh}>
              <Text style={styles.insigniaJhTexto}>JH</Text>
            </View>
            <View>
              <Text style={styles.eventoNombre}>{evento.nombre}</Text>
              <Text style={styles.eventoSub}>
                {evento.playa ? `Playa: ${evento.playa}` : "Campeonato oficial de surf"}
              </Text>
            </View>
          </View>

          <View style={styles.headerDer}>
            <Text style={styles.marcaTexto}>SISTEMAS JH — Puerto Surf</Text>
            <Text style={styles.clienteTexto}>
              {evento.clienteNombre || "Organización oficial"}
            </Text>
            {tituloDocumento ? (
              <Text style={styles.tipoDocChip}>{tituloDocumento.toUpperCase()}</Text>
            ) : null}
          </View>
        </View>

        {children}

        <View style={styles.footer} fixed>
          <Text>
            <Text style={styles.footerMarca}>SISTEMAS JH — Puerto Surf</Text>
            {` · Emisión: ${fechaEmision}`}
          </Text>
          <Text
            render={({ pageNumber, totalPages }) =>
              `Página ${pageNumber} de ${totalPages}`
            }
          />
        </View>
      </Page>
    </Document>
  );
}
