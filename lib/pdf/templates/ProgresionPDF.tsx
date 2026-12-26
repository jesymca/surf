import { StyleSheet, Text, View } from "@react-pdf/renderer";
import { BaseLayout, type EventoPdfMeta } from "../layouts/BaseLayout";
import { Bracket, type NodoBracketPdf } from "../components/Bracket";

/** Posición final del podio consolidado de una categoría. */
export interface PodioItemPdf {
  lugar: number;
  nombre: string;
  club?: string | null;
  total: number | null;
}

/** Propiedades de la plantilla PDF del Cuadro de Progresión eliminatorio. */
export interface ProgresionPDFProps {
  evento: EventoPdfMeta;
  categoriaNombre: string;
  nodos: NodoBracketPdf[];
  podio: PodioItemPdf[];
}

const styles = StyleSheet.create({
  encabezadoSeccion: {
    marginBottom: 12,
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
  cuadro: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  columnaRonda: {
    flex: 1,
    marginRight: 8,
  },
  columnaUltima: {
    marginRight: 0,
  },
  tituloRonda: {
    fontFamily: "Helvetica-Bold",
    fontSize: 8.5,
    color: "#0a1f3c",
    backgroundColor: "#e8f1f5",
    borderWidth: 0.75,
    borderColor: "#c5d8e0",
    borderRadius: 3,
    paddingVertical: 4,
    paddingHorizontal: 6,
    textAlign: "center",
    marginBottom: 8,
  },
  podioCaja: {
    marginTop: 14,
    borderWidth: 1,
    borderColor: "#d99a2b",
    borderRadius: 4,
    overflow: "hidden",
  },
  podioHeader: {
    backgroundColor: "#0a1f3c",
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  podioHeaderTexto: {
    fontFamily: "Helvetica-Bold",
    fontSize: 9.5,
    color: "#f5b942",
  },
  podioFila: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderTopWidth: 0.75,
    borderTopColor: "#e2e8f0",
    backgroundColor: "#ffffff",
  },
  podioPrimero: {
    backgroundColor: "#f4e9d4",
  },
  podioLugar: {
    width: 36,
    fontFamily: "Helvetica-Bold",
    fontSize: 9.5,
    color: "#0a1f3c",
  },
  podioNombre: {
    flex: 1,
    fontFamily: "Helvetica-Bold",
    fontSize: 9.5,
    color: "#0a1f3c",
  },
  podioClub: {
    width: 140,
    fontSize: 8.5,
    color: "#475569",
    textAlign: "right",
    paddingRight: 10,
  },
  podioTotal: {
    width: 54,
    fontFamily: "Helvetica-Bold",
    fontSize: 9.5,
    color: "#0a1f3c",
    textAlign: "right",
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

function nombreRonda(ronda: number, totalRondas: number): string {
  const faltantes = totalRondas - ronda;
  if (faltantes === 0) return "Final";
  if (faltantes === 1) return "Semifinal";
  if (faltantes === 2) return "Cuartos";
  if (faltantes === 3) return "Octavos";
  return `Ronda ${ronda}`;
}

/**
 * Plantilla PDF oficial para el Cuadro de Progresión eliminatorio y el Podio final.
 */
export function ProgresionPDF({
  evento,
  categoriaNombre,
  nodos,
  podio,
}: ProgresionPDFProps) {
  const rondasMapa = new Map<number, NodoBracketPdf[]>();
  for (const nodo of nodos) {
    const lista = rondasMapa.get(nodo.ronda) ?? [];
    lista.push(nodo);
    rondasMapa.set(nodo.ronda, lista);
  }

  const rondasOrdenadas = Array.from(rondasMapa.entries()).sort(
    ([a], [b]) => a - b
  );
  const totalRondas = rondasOrdenadas.length;

  return (
    <BaseLayout
      evento={evento}
      tituloDocumento="Progresión"
      orientation={totalRondas >= 3 ? "landscape" : "portrait"}
    >
      <View style={styles.encabezadoSeccion}>
        <Text style={styles.titulo}>
          Progresión — {categoriaNombre.toUpperCase()}
        </Text>
        <Text style={styles.subtitulo}>
          {evento.nombre} · Cuadro eliminatorio oficial
        </Text>
      </View>

      {rondasOrdenadas.length === 0 ? (
        <View style={styles.vacio}>
          <Text>
            Aún no hay rondas generadas para la categoría {categoriaNombre}.
          </Text>
        </View>
      ) : (
        <View style={styles.cuadro}>
          {rondasOrdenadas.map(([ronda, listaNodos], indice) => {
            const esUltima = indice === rondasOrdenadas.length - 1;
            const nodosOrdenados = [...listaNodos].sort(
              (a, b) => a.numeroHeat - b.numeroHeat
            );

            return (
              <View
                key={ronda}
                style={
                  esUltima
                    ? [styles.columnaRonda, styles.columnaUltima]
                    : styles.columnaRonda
                }
              >
                <Text style={styles.tituloRonda}>
                  {nombreRonda(ronda, totalRondas)}
                </Text>
                {nodosOrdenados.map((nodo) => (
                  <Bracket
                    key={`${ronda}-${nodo.numeroHeat}`}
                    nodo={nodo}
                  />
                ))}
              </View>
            );
          })}
        </View>
      )}

      {podio.length > 0 ? (
        <View style={styles.podioCaja} wrap={false}>
          <View style={styles.podioHeader}>
            <Text style={styles.podioHeaderTexto}>
              PODIO FINAL — {categoriaNombre.toUpperCase()}
            </Text>
          </View>
          {[...podio]
            .sort((a, b) => a.lugar - b.lugar)
            .map((p) => (
              <View
                key={p.lugar}
                style={
                  p.lugar === 1
                    ? [styles.podioFila, styles.podioPrimero]
                    : styles.podioFila
                }
              >
                <Text style={styles.podioLugar}>{p.lugar}.º</Text>
                <Text style={styles.podioNombre}>{p.nombre}</Text>
                <Text style={styles.podioClub}>{p.club || ""}</Text>
                <Text style={styles.podioTotal}>
                  {p.total !== null && p.total !== undefined
                    ? `${p.total.toFixed(2)} pts`
                    : "--"}
                </Text>
              </View>
            ))}
        </View>
      ) : null}
    </BaseLayout>
  );
}
