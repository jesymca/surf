import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = [
  {
    ignores: [
      ".next/**",
      "node_modules/**",
      "sistemas-jh/**",
      "InstruccionesWeb/**",
      "capturas-qa/**",
      "playwright-report/**",
      "test-results/**",
      "scripts/**",
    ],
  },
  ...nextVitals,
  ...nextTs,
];

export default eslintConfig;
