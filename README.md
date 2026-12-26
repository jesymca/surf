# SISTEMAS JH — Puerto Surf

Plataforma SaaS multi-cliente de gestión integral de campeonatos de surf (**SISTEMAS JH de Emprendimiento José Herrera**).

## Características principales

- **Portal público en vivo:** Podio en tiempo real (SSE), cronograma por día y playa, series sorteadas, cuadro visual de progresión, puntajes por heat y buscador global de surfistas, clubes y eventos.
- **Generación de PDFs oficiales:** Descarga instantánea de Cronograma, Series, Progresión y Puntajes por Heat.
- **Autenticación multi-rol:** Acceso mediante correo/contraseña y Google OAuth, más entorno de demostración aislado de solo lectura (`demo` / `demo`).
- **Control por temporadas para federaciones:** Consulta gratuita para federaciones registradas y activación de licencias **Anual** o **3 Años** desde modal de pagos con **Pago Móvil** (cálculo automático a tasa oficial del BCV) y **USDT (Ethereum ERC-20)**.
- **Panel de Súper Administración y Auditoría:** Gestión total (CRUD) sobre clientes, usuarios, eventos, surfistas, puntajes, pagos y parámetros globales con registro auditable antes/después.
- **Interfaz de Jueces en playa:** Captura rápida móvil de olas (0.00–10.00), prioridad, interferencia y avance automático del cuadro.

## Configuración local

1. Copia `.env.example` hacia `.env.local` y completa tus credenciales.
2. Instala dependencias: `npm install`.
3. Aplica el esquema a la base de datos: `npm run db:push`.
4. Ejecuta la semilla inicial: `npm run db:seed`.
5. Inicia el servidor de desarrollo: `npm run dev`.
