
import { enviarCorreo } from "./utils/correo.ts";

try {
  await enviarCorreo(
    "pixelpyme2026@gmail.com",
    "Prueba de PixelPyme",
    "¡Hola! Este es un correo de prueba enviado desde el backend de PixelPyme."
  );

  console.log("La prueba terminó correctamente.");
} catch (error) {
  console.error("No se pudo enviar el correo:", error);
}
