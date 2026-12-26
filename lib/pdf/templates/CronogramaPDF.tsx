import { StyleSheet, Text, View } from "@react-pdf/renderer";
import { BaseLayout, type EventoPdfMeta } from "../layouts/BaseLayout";

/** Fila horaria dentro del cronograma oficial del evento. */
export interface FilaCronogramaPdf {
  hora: string;
  heat: string;
  categoria: string;
  ronda: string;
  surfistas: string;
  playa?: string | null;
  estado?: string | null;
}

/** Propiedades de la plantilla PDF del Cronograma oficial. */
export interface CronogramaPDFProps {
  evento: EventoPdfMeta;
  fecha: string;
  filas: FilaCronogramaPdf[];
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
  filaHeader: {
    flexDirection: "row",
    backgroundColor: "#0a1f3c",
    paddingVertical: 7,
    paddingHorizontal: 6,
  },
  th: {
    fontFamily: "Helvetica-Bold",
    fontSize: 8,
    color: "#ffffff",
    paddingHorizontal: 3,
  },
  fila: {
    flexDirection: "row",
    paddingVertical: 6,
    paddingHorizontal: 6,
    borderTopWidth: 0.75,
    borderTopColor: "#c5d8e0",
    alignItems: "center",
  },
  filaAlterna: {
    backgroundColor: "#e8f1f5",
  },
  td: {
    fontSize: 8.2,
    color: "#0a1f3c",
    paddingHorizontal: 3,
  },
  tdBold: {
    fontFamily: "Helvetica-Bold",
  },
  colHora: { width: "13%" },
  colHeat: { width: "12%" },
  colCategoria: { width: "21%" },
  colRonda: { width: "14%" },
  colSurfistas: { flex: 1 },
  colPlaya: { width: "14%" },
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
 * Plantilla PDF oficial para el Cronograma diario de heats por hora y playa.
 */
export function CronogramaPDF({ evento, fecha, filas }: CronogramaPDFProps) {
  const mostrarPlaya = filas.some((f) => Boolean(f.playa));

  return (
    <BaseLayout evento={evento} tituloDocumento="Cronograma">
      <View style={styles.encabezadoSeccion}>
        <Text style={styles.titulo}>Cronograma Oficial — {fecha}</Text>
        <Text style={styles.subtitulo}>
          {evento.nombre}
          {evento.playa ? ` · Playa ${evento.playa}` : ""}
        </Text>
      </View>

      {filas.length === 0 ? (
        <View style={styles.vacio}>
          <Text>
            Aún no hay heats programados en el cronograma para la fecha {fecha}.
          </Text>
        </View>
      ) : (
        <View style={styles.tabla}>
          <View style={styles.filaHeader} fixed>
            <Text style={[styles.th, styles.colHora]}>Hora</Text>
            <Text style={[styles.th, styles.colHeat]}>Heat</Text>
            <Text style={[styles.th, styles.colCategoria]}>Categoría</Text>
            <Text style={[styles.th, styles.colRonda]}>Ronda</Text>
            <Text style={[styles.th, styles.colSurfistas]}>Surfistas</Text>
            {mostrarPlaya ? (
              <Text style={[styles.th, styles.colPlaya]}>Playa</Text>
            ) : null}
          </View>

          {filas.map((fila, indice) => (
            <View
              key={`${fila.hora}-${fila.heat}-${indice}`}
              style={
                indice % 2 === 1 ? [styles.fila, styles.filaAlterna] : styles.fila
              }
              wrap={false}
            >
              <Text style={[styles.td, styles.tdBold, styles.colHora]}>
                {fila.hora}
              </Text>
              <Text style={[styles.td, styles.tdBold, styles.colHeat]}>
                {fila.heat}
              </Text>
              <Text style={[styles.td, styles.colCategoria]}>
                {fila.categoria}
              </Text>
              <Text style={[styles.td, styles.colRonda]}>{fila.ronda}</Text>
              <Text style={[styles.td, styles.colSurfistas]}>
                {fila.surfistas}
              </Text>
              {mostrarPlaya ? (
                <Text style={[styles.td, styles.colPlaya]}>
                  {fila.playa || "-"}
                </Text>
              ) : null}
            </View>
          ))}
        </View>
      )}
    </BaseLayout>
  );
}
