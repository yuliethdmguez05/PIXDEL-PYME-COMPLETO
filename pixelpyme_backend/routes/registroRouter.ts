
import { Router } from "@oak/oak";

import {
  postRegistro,
  postVerificarCorreo
} from "../controllers/registroController.ts";

const router = new Router();

router.post("/registro", postRegistro);
router.post("/verificar-correo", postVerificarCorreo);

export { router as registroRouter };
