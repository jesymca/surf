import { StyleSheet, Text, View } from "@react-pdf/renderer";
import { BaseLayout, type EventoPdfMeta } from "../layouts/BaseLayout";
import { ColorLycra } from "../components/ColorLycra";

/** Ola individual puntuada por los jueces dentro de un heat. */
export interface OlaPuntajePdf {
  numero: number;
  puntaje: number;
  contabiliza: boolean;
  interferencia?: boolean;
}

/** Resultados detallados de un surfista dentro de un heat. */
export interface SurfistaPuntajePdf {
  dorsal: string;
  nombre: string;
  club?: string | null;
  color: string;
  olas: OlaPuntajePdf[];
  total: number;
  lugar: number;
  avanzo: boolean;
}

/** Propiedades de la plantilla PDF de Puntajes por Heat. */
export interface PuntajesHeatPDFProps {
  evento: EventoPdfMeta;
  categoriaNombre: string;
  heatNombre: string;
  surfistas: SurfistaPuntajePdf[];
}

const styles = StyleSheet.create({
  encabezadoSeccion: {
    marginBottom: 14,
  },
  titulo: {
    fontFamily: "Helvetica-Bold",
    fontSize: 15,
    color: "#0a1f3c",
  },
  subtitulo: {
    fontSize: 9.5,
    color: "#475569",
    marginTop: 3,
  },
  tabla: {
    width: "100%",
    borderWidth: 1,
    borderColor: "#c5d8e0",
    borderRadius: 4,
    overflow: "hidden",
  },
  tablaHeader: {
    flexDirection: "row",
    backgroundColor: "#0a1f3c",
    paddingVertical: 7,
    paddingHorizontal: 6,
    alignItems: "center",
  },
  thSurfista: {
    flex: 2.2,
    fontFamily: "Helvetica-Bold",
    fontSize: 8,
    color: "#ffffff",
  },
  thOla: {
    flex: 0.65,
    fontFamily: "Helvetica-Bold",
    fontSize: 7.5,
    color: "#ffffff",
    textAlign: "center",
  },
  thTotal: {
    flex: 0.85,
    fontFamily: "Helvetica-Bold",
    fontSize: 8,
    color: "#f5b942",
    textAlign: "right",
  },
  thLugar: {
    flex: 0.7,
    fontFamily: "Helvetica-Bold",
    fontSize: 8,
    color: "#ffffff",
    textAlign: "center",
  },
  fila: {
    flexDirection: "row",
    borderTopWidth: 0.75,
    borderTopColor: "#c5d8e0",
    paddingVertical: 7,
    paddingHorizontal: 6,
    alignItems: "center",
    backgroundColor: "#ffffff",
  },
  filaAvanzado: {
    backgroundColor: "#f4e9d4",
  },
  colSurfista: {
    flex: 2.2,
    flexDirection: "row",
    alignItems: "center",
    paddingRight: 4,
  },
  surfistaNombre: {
    fontFamily: "Helvetica-Bold",
    fontSize: 8.5,
    color: "#0a1f3c",
  },
  surfistaClub: {
    fontSize: 7.2,
    color: "#475569",
    marginTop: 1,
  },
  colOla: {
    flex: 0.65,
    fontSize: 8,
    color: "#0a1f3c",
    textAlign: "center",
  },
  olaContabiliza: {
    fontFamily: "Helvetica-Bold",
  },
  olaDescartada: {
    color: "#94a3b8",
  },
  colTotal: {
    flex: 0.85,
    fontFamily: "Helvetica-Bold",
    fontSize: 9.5,
    color: "#0a1f3c",
    textAlign: "right",
  },
  colLugar: {
    flex: 0.7,
    fontFamily: "Helvetica-Bold",
    fontSize: 9,
    color: "#0a1f3c",
    textAlign: "center",
  },
  etiquetaAvanza: {
    marginTop: 2,
    fontFamily: "Helvetica-Bold",
    fontSize: 6.5,
    color: "#15803d",
  },
  notaPie: {
    marginTop: 10,
    padding: 8,
    borderRadius: 4,
    backgroundColor: "#e8f1f5",
    fontSize: 7.8,
    color: "#1a3a5c",
  },
  vacio: {
    padding: 16,
    borderWidth: 1,
    borderColor: "#c5d8e0",
    borderRadius: 4,
    backgroundColor: "#f4e9d4",
    fontSize: 9,
    color: "#0a1f3c",
  },
});

/**
 * Plantilla PDF oficial para la hoja de Puntajes por Heat con desglose de olas.
 */
export function PuntajesHeatPDF({
  evento,
  categoriaNombre,
  heatNombre,
  surfistas,
}: PuntajesHeatPDFProps) {
  const ordenados = [...surfistas].sort((a, b) => a.lugar - b.lugar);
  const maxOlas = Math.max(
    ...ordenados.map((surfista) => surfista.olas.length),
    0
  );
  const mejoresOlas = evento.mejoresOlas ?? 2;

  return (
    <BaseLayout evento={evento} tituloDocumento="Puntajes por Heat">
      <View style={styles.encabezadoSeccion}>
        <Text style={styles.titulo}>{heatNombre} — Puntajes Oficiales</Text>
        <Text style={styles.subtitulo}>
          {categoriaNombre.toUpperCase()} · {evento.nombre}
        </Text>
      </View>

      {ordenados.length === 0 ? (
        <View style={styles.vacio}>
          <Text>
            Aún no se registran surfistas o puntajes oficiales para {heatNombre}.
          </Text>
        </View>
      ) : (
        <>
          <View style={styles.tabla}>
            <View style={styles.tablaHeader} fixed>
              <Text style={styles.thSurfista}>Surfista</Text>
              {Array.from({ length: maxOlas }).map((_, i) => (
                <Text key={i} style={styles.thOla}>
                  Ola {i + 1}
                </Text>
              ))}
              <Text style={styles.thTotal}>Total</Text>
              <Text style={styles.thLugar}>Lugar</Text>
            </View>

            {ordenados.map((surfista, indice) => (
              <View
                key={`${surfista.dorsal}-${indice}`}
                style={
                  surfista.avanzo
                    ? [styles.fila, styles.filaAvanzado]
                    : styles.fila
                }
                wrap={false}
              >
                <View style={styles.colSurfista}>
                  <ColorLycra color={surfista.color} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.surfistaNombre}>
                      {surfista.dorsal} {surfista.nombre}
                    </Text>
                    <Text style={styles.surfistaClub}>
                      {surfista.club || "Independiente"}
                    </Text>
                    {surfista.avanzo ? (
                      <Text style={styles.etiquetaAvanza}>AVANZA DE RONDA</Text>
                    ) : null}
                  </View>
                </View>

                {Array.from({ length: maxOlas }).map((_, j) => {
                  const ola = surfista.olas[j];
                  if (!ola) {
                    return (
                      <Text key={j} style={styles.colOla}>
                        --
                      </Text>
                    );
                  }
                  return (
                    <Text
                      key={j}
                      style={[
                        styles.colOla,
                        ola.contabiliza
                          ? styles.olaContabiliza
                          : styles.olaDescartada,
                      ]}
                    >
                      {ola.puntaje.toFixed(2)}
                      {ola.interferencia ? "*" : ""}
                    </Text>
                  );
                })}

                <Text style={styles.colTotal}>{surfista.total.toFixed(2)}</Text>
                <Text style={styles.colLugar}>{surfista.lugar}.º</Text>
              </View>
            ))}
          </View>

          <Text style={styles.notaPie}>
            * Ola penalizada por interferencia. Las olas atenuadas no contabilizan
            (se suman las {mejoresOlas} mejores olas válidas del heat). Los
            surfistas resaltados en arena avanzan a la siguiente ronda.
          </Text>
        </>
      )}
    </BaseLayout>
  );
}
