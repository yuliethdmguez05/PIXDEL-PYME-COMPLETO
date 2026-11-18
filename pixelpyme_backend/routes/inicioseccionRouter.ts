
import { Router } from "@oak/oak";

import { postLogin } from "../controllers/inicioseccionController.ts";

import {
  iniciarGoogle,
  callbackGoogle
} from "../controllers/googleController.ts";

const router = new Router();

router.post("/api/login", postLogin);

// Cerrar sesión
router.post("/api/logout", async (ctx) => {
  await ctx.cookies.delete("pixelpyme_sesion", {
    path: "/"
  });

  ctx.response.status = 200;
  ctx.response.body = {
    mensaje: "Sesión cerrada correctamente"
  };
});

router.get("/api/auth/google", iniciarGoogle);

router.get("/api/auth/google/callback", callbackGoogle);

export { router as iniciseccionRouter };
