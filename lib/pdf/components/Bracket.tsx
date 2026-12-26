import { StyleSheet, Text, View } from "@react-pdf/renderer";

/** Surfista participante dentro de un nodo del cuadro de progresión. */
export interface SurfistaBracketPdf {
  nombre: string;
  dorsal?: string | null;
  total: number | null;
  avanzo: boolean;
}

/** Nodo individual de heat dentro del cuadro eliminatorio PDF. */
export interface NodoBracketPdf {
  ronda: number;
  numeroHeat: number;
  nombre: string;
  estado?: string | null;
  surfistas: SurfistaBracketPdf[];
}

const styles = StyleSheet.create({
  tarjeta: {
    borderWidth: 1,
    borderColor: "#c5d8e0",
    borderRadius: 4,
    marginBottom: 8,
    overflow: "hidden",
    backgroundColor: "#ffffff",
  },
  cabecera: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#0a1f3c",
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  cabeceraTitulo: {
    fontFamily: "Helvetica-Bold",
    fontSize: 7.5,
    color: "#ffffff",
  },
  cabeceraEstado: {
    fontFamily: "Helvetica-Bold",
    fontSize: 6.5,
    color: "#f5b942",
  },
  fila: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 4,
    paddingHorizontal: 6,
    borderTopWidth: 0.75,
    borderTopColor: "#e2e8f0",
  },
  filaAvanza: {
    backgroundColor: "#f4e9d4",
  },
  nombreContenedor: {
    flex: 1,
    paddingRight: 4,
  },
  nombre: {
    fontSize: 7.5,
    color: "#0a1f3c",
  },
  nombreAvanza: {
    fontFamily: "Helvetica-Bold",
  },
  marcaAvanza: {
    fontFamily: "Helvetica-Bold",
    fontSize: 6,
    color: "#061429",
    backgroundColor: "#f5b942",
    paddingHorizontal: 3,
    paddingVertical: 1,
    borderRadius: 2,
    marginRight: 4,
  },
  puntaje: {
    fontFamily: "Helvetica-Bold",
    fontSize: 7.5,
    color: "#0a1f3c",
    width: 28,
    textAlign: "right",
  },
  vacio: {
    padding: 6,
    fontSize: 7,
    color: "#64748b",
  },
});

/**
 * Tarjeta compacta de heat para el cuadro eliminatorio de progresión en PDF.
 */
export function Bracket({ nodo }: { nodo: NodoBracketPdf }) {
  return (
    <View style={styles.tarjeta} wrap={false}>
      <View style={styles.cabecera}>
        <Text style={styles.cabeceraTitulo}>
          {nodo.nombre || `Heat ${nodo.numeroHeat}`}
        </Text>
        <Text style={styles.cabeceraEstado}>#{nodo.numeroHeat}</Text>
      </View>

      {nodo.surfistas.length === 0 ? (
        <Text style={styles.vacio}>Por definir</Text>
      ) : (
        nodo.surfistas.map((surfista, indice) => (
          <View
            key={`${nodo.numeroHeat}-${indice}`}
            style={surfista.avanzo ? [styles.fila, styles.filaAvanza] : styles.fila}
          >
            <View style={styles.nombreContenedor}>
              <Text
                style={
                  surfista.avanzo
                    ? [styles.nombre, styles.nombreAvanza]
                    : styles.nombre
                }
              >
                {surfista.dorsal ? `#${surfista.dorsal} ` : ""}
                {surfista.nombre}
              </Text>
            </View>
            {surfista.avanzo ? (
              <Text style={styles.marcaAvanza}>AVANZA</Text>
            ) : null}
            <Text style={styles.puntaje}>
              {surfista.total !== null && surfista.total !== undefined
                ? surfista.total.toFixed(2)
                : "--"}
            </Text>
          </View>
        ))
      )}
    </View>
  );
}
