import { Router } from "../Dependencies/dependencias.ts";
import { registrarPago } from "../controllers/pagoController.ts";

const pagoRouter = new Router();

pagoRouter.post("/pagos", registrarPago);

export { pagoRouter };