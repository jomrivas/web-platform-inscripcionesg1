import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Solo desarrollo: permite abrir el servidor local desde otro equipo de
  // la red (p. ej. un teléfono). Sin esto, Next bloquea sus recursos de
  // desarrollo y la página carga sin JavaScript. No afecta producción.
  // 127.0.0.1: host de los enlaces de correo locales (site_url de Supabase).
  allowedDevOrigins: ['192.168.1.44', '127.0.0.1'],
};

export default nextConfig;
