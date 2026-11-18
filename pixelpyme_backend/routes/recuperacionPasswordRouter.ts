
import { Router } from "@oak/oak";

import {
  solicitarRecuperacion,
  verificarCodigoRecuperacion,
  restablecerPassword
} from "../controllers/recuperacionPasswordController.ts";

const router = new Router();

// Solicitar el código de recuperación
router.post("/api/recuperar", solicitarRecuperacion);

// Verificar el código ingresado
router.post("/api/verificar-codigo", verificarCodigoRecuperacion);

// Cambiar la contraseña usando el código
router.post("/api/restablecer-password", restablecerPassword);

export default router;