import { StyleSheet, Text, View } from "@react-pdf/renderer";

/** Propiedades del indicador visual de color de lycra en el agua. */
export interface ColorLycraProps {
  /** Nombre o código del color asignado (ROJO, AZUL, VERDE, AMARILLO, BLANCO, NEGRO). */
  color: string;
  /** Muestra el nombre legible del color junto al cuadro cromático. */
  mostrarNombre?: boolean;
}

interface ConfigLycra {
  hex: string;
  borde: string;
  nombre: string;
}

const MAPA_LYCRAS: Record<string, ConfigLycra> = {
  ROJO: { hex: "#dc2626", borde: "#991b1b", nombre: "Rojo" },
  AZUL: { hex: "#2563eb", borde: "#1e40af", nombre: "Azul" },
  VERDE: { hex: "#16a34a", borde: "#166534", nombre: "Verde" },
  AMARILLO: { hex: "#eab308", borde: "#a16207", nombre: "Amarillo" },
  BLANCO: { hex: "#f8fafc", borde: "#64748b", nombre: "Blanco" },
  NEGRO: { hex: "#0f172a", borde: "#020617", nombre: "Negro" },
};

const styles = StyleSheet.create({
  contenedor: {
    flexDirection: "row",
    alignItems: "center",
    marginRight: 6,
  },
  cuadro: {
    width: 10,
    height: 10,
    borderRadius: 2,
    borderWidth: 1,
  },
  etiqueta: {
    fontSize: 7.5,
    color: "#334155",
    marginLeft: 4,
    fontFamily: "Helvetica-Bold",
  },
});

/**
 * Renderiza el cuadro identificativo del color de lycra del surfista dentro de documentos PDF.
 */
export function ColorLycra({ color, mostrarNombre = false }: ColorLycraProps) {
  const clave = color.trim().toUpperCase();
  const config = MAPA_LYCRAS[clave] ?? {
    hex: clave.startsWith("#") ? clave : "#64748b",
    borde: "#334155",
    nombre: color,
  };

  return (
    <View style={styles.contenedor}>
      <View
        style={[
          styles.cuadro,
          { backgroundColor: config.hex, borderColor: config.borde },
        ]}
      />
      {mostrarNombre ? <Text style={styles.etiqueta}>{config.nombre}</Text> : null}
    </View>
  );
}
