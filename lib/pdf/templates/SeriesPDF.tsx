import { StyleSheet, Text, View } from "@react-pdf/renderer";
import { BaseLayout, type EventoPdfMeta } from "../layouts/BaseLayout";
import { ColorLycra } from "../components/ColorLycra";

/** Surfista sorteado dentro de una serie inicial de competición. */
export interface SurfistaSeriePdf {
  dorsal: string;
  nombre: string;
  club?: string | null;
  color: string;
  seed?: number | null;
}

/** Agrupación inicial sorteada para primera ronda. */
export interface SeriePdf {
  numero: number;
  nombre?: string | null;
  surfistas: SurfistaSeriePdf[];
}

/** Propiedades de la plantilla PDF de Series por categoría. */
export interface SeriesPDFProps {
  evento: EventoPdfMeta;
  categoriaNombre: string;
  series: SeriePdf[];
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
  tarjetaSerie: {
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#c5d8e0",
    borderRadius: 4,
    overflow: "hidden",
  },
  serieCabecera: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#0a1f3c",
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  serieTitulo: {
    fontFamily: "Helvetica-Bold",
    fontSize: 10,
    color: "#ffffff",
  },
  serieConteo: {
    fontFamily: "Helvetica-Bold",
    fontSize: 8,
    color: "#f5b942",
  },
  filaSurfista: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderTopWidth: 0.75,
    borderTopColor: "#e2e8f0",
    backgroundColor: "#ffffff",
  },
  filaAlterna: {
    backgroundColor: "#e8f1f5",
  },
  dorsal: {
    width: 34,
    fontFamily: "Helvetica-Bold",
    fontSize: 9,
    color: "#0a1f3c",
  },
  nombre: {
    flex: 1,
    fontFamily: "Helvetica-Bold",
    fontSize: 9,
    color: "#0a1f3c",
  },
  club: {
    width: 130,
    fontSize: 8.2,
    color: "#475569",
    textAlign: "right",
  },
  seed: {
    width: 48,
    fontSize: 7.8,
    color: "#1a3a5c",
    textAlign: "right",
    fontFamily: "Helvetica-Bold",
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
 * Plantilla PDF oficial para el listado de Series sorteadas de una categoría.
 */
export function SeriesPDF({
  evento,
  categoriaNombre,
  series,
}: SeriesPDFProps) {
  return (
    <BaseLayout evento={evento} tituloDocumento="Series">
      <View style={styles.encabezadoSeccion}>
        <Text style={styles.titulo}>
          Series — {categoriaNombre.toUpperCase()}
        </Text>
        <Text style={styles.subtitulo}>
          {evento.nombre} · Sorteo oficial de primera ronda
        </Text>
      </View>

      {series.length === 0 ? (
        <View style={styles.vacio}>
          <Text>
            Aún no hay series sorteadas para la categoría {categoriaNombre}.
          </Text>
        </View>
      ) : (
        series.map((serie) => (
          <View key={serie.numero} style={styles.tarjetaSerie} wrap={false}>
            <View style={styles.serieCabecera}>
              <Text style={styles.serieTitulo}>
                {serie.nombre || `Serie ${serie.numero}`}
              </Text>
              <Text style={styles.serieConteo}>
                {serie.surfistas.length} surfistas
              </Text>
            </View>

            {serie.surfistas.map((surfista, indice) => (
              <View
                key={`${serie.numero}-${surfista.dorsal}-${indice}`}
                style={
                  indice % 2 === 1
                    ? [styles.filaSurfista, styles.filaAlterna]
                    : styles.filaSurfista
                }
              >
                <ColorLycra color={surfista.color} />
                <Text style={styles.dorsal}>{surfista.dorsal}</Text>
                <Text style={styles.nombre}>{surfista.nombre}</Text>
                <Text style={styles.club}>{surfista.club || "Independiente"}</Text>
                <Text style={styles.seed}>
                  {surfista.seed ? `Seed ${surfista.seed}` : "-"}
                </Text>
              </View>
            ))}
          </View>
        ))
      )}
    </BaseLayout>
  );
}
