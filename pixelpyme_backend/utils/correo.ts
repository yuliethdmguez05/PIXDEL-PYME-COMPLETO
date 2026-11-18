
import nodemailer from "npm:nodemailer";

export async function enviarCorreo(
  destinatario: string,
  asunto: string,
  mensaje: string
) {
  const usuario = Deno.env.get("GMAIL_USER");
  const contraseña = Deno.env.get("GMAIL_APP_PASSWORD");

  if (!usuario || !contraseña) {
    throw new Error(
      "Faltan las variables de configuración de Gmail en .env"
    );
  }

  const transportador = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: usuario,
      pass: contraseña
    }
  });

  const resultado = await transportador.sendMail({
    from: `PixelPyme <${usuario}>`,
    to: destinatario,
    subject: asunto,
    text: mensaje
  });

  console.log("Correo enviado correctamente:", resultado.messageId);
}
