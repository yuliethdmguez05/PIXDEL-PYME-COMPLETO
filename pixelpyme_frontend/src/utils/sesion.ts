export const API_BASE = "http://localhost:8001";

export interface JwtPayload {
  id?: number;
  email?: string;
  rol?: string;
  exp?: number;
}

let redirigiendo = false;
let vigilanciaIniciada = false;

export function decodificarPayloadJwt(token: string | null): JwtPayload | null {
  if (!token) return null;
  try {
    const partes = token.split(".");
    if (partes.length !== 3) return null;
    const base64 = partes[1].replace(/-/g, "+").replace(/_/g, "/");
    const json = decodeURIComponent(
      atob(base64)
        .split("")
        .map((c) => `%${(`00${c.charCodeAt(0).toString(16)}`).slice(-2)}`)
        .join(""),
    );
    return JSON.parse(json) as JwtPayload;
  } catch {
    return null;
  }
}

export function estaTokenExpirado(token: string | null): boolean {
  const payload = decodificarPayloadJwt(token);
  if (!payload) return true;
  if (typeof payload.exp === "number" && Date.now() >= payload.exp * 1000) {
    return true;
  }
  return false;
}

export function esRolAdmin(rol: string): boolean {
  const norm = rol.trim().toLowerCase();
  return norm === "admin" || norm === "administrador";
}

export function limpiarSesionLocal(): void {
  localStorage.removeItem("token");
  localStorage.removeItem("usuario");
  localStorage.removeItem("usuario_id");
  localStorage.removeItem("usuario_nombre");
  localStorage.removeItem("usuario_apellido");
  localStorage.removeItem("usuario_email");
  localStorage.removeItem("rol");
}

export function leerUrlLoginSiExiste(): void {
  const parametros = new URLSearchParams(window.location.search);
  const tokenURL = parametros.get("token");
  const nombreURL = parametros.get("nombre");
  const apellidoURL = parametros.get("apellido");

  if (tokenURL) {
    localStorage.setItem("token", tokenURL);
    const payload = decodificarPayloadJwt(tokenURL);
    if (payload?.id) localStorage.setItem("usuario_id", String(payload.id));
    if (payload?.email) localStorage.setItem("usuario_email", payload.email);
    if (payload?.rol) localStorage.setItem("rol", payload.rol);
  }
  if (nombreURL) localStorage.setItem("usuario_nombre", nombreURL);
  if (apellidoURL) localStorage.setItem("usuario_apellido", apellidoURL);

  if (tokenURL || nombreURL || apellidoURL) {
    window.history.replaceState({}, document.title, window.location.pathname);
  }
}

export function obtenerTokenValido(): string | null {
  const token = localStorage.getItem("token");
  if (!token) return null;
  if (estaTokenExpirado(token)) {
    limpiarSesionLocal();
    return null;
  }
  return token;
}

export function obtenerRolActivo(): string {
  const token = obtenerTokenValido();
  if (!token) return "";
  const payload = decodificarPayloadJwt(token);
  return String(payload?.rol ?? localStorage.getItem("rol") ?? "")
    .trim()
    .toLowerCase();
}

export function obtenerHeadersAuth(): Record<string, string> {
  const token = obtenerTokenValido();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export function redirigirPorSesionCaducada(): void {
  if (redirigiendo) return;
  redirigiendo = true;

  limpiarSesionLocal();

  try {
    void fetch(`${API_BASE}/api/logout`, {
      method: "POST",
      credentials: "include",
      keepalive: true,
    });
  } catch {
    // No bloquear redirección si el backend no responde
  }

  window.location.replace("/?sesion=expirada");
}

export async function cerrarSesionManual(destino = "/"): Promise<void> {
  try {
    await fetch(`${API_BASE}/api/logout`, {
      method: "POST",
      credentials: "include",
    });
  } catch {
    // Continuar con limpieza local
  }
  limpiarSesionLocal();
  window.location.href = destino;
}

export function iniciarVigilanciaSesion(onExpirada?: () => void): void {
  const manejarExpiracion = () => {
    if (onExpirada) {
      onExpirada();
    } else {
      redirigirPorSesionCaducada();
    }
  };

  const verificarAhora = () => {
    const token = localStorage.getItem("token");
    if (!token || estaTokenExpirado(token)) {
      manejarExpiracion();
      return false;
    }
    return true;
  };

  if (!verificarAhora()) return;

  if (vigilanciaIniciada) return;
  vigilanciaIniciada = true;

  const payload = decodificarPayloadJwt(localStorage.getItem("token"));
  if (typeof payload?.exp === "number") {
    const restanteMs = payload.exp * 1000 - Date.now();
    const MAX_TIMEOUT = 2_147_483_647;
    if (restanteMs <= 0) {
      manejarExpiracion();
      return;
    }
    if (restanteMs <= MAX_TIMEOUT) {
      window.setTimeout(verificarAhora, restanteMs + 250);
    }
  }

  window.setInterval(() => {
    verificarAhora();
  }, 15_000);

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      verificarAhora();
    }
  });
}

export function protegerPanelAdmin(): boolean {
  leerUrlLoginSiExiste();
  const token = localStorage.getItem("token");

  if (!token || estaTokenExpirado(token)) {
    redirigirPorSesionCaducada();
    return false;
  }

  const rol = obtenerRolActivo();
  if (!esRolAdmin(rol)) {
    window.location.replace("/usuario");
    return false;
  }

  iniciarVigilanciaSesion();
  return true;
}

export function protegerPanelCliente(): boolean {
  leerUrlLoginSiExiste();
  const token = localStorage.getItem("token");

  if (!token || estaTokenExpirado(token)) {
    redirigirPorSesionCaducada();
    return false;
  }

  const rol = obtenerRolActivo();
  if (esRolAdmin(rol)) {
    window.location.replace("/Administrador");
    return false;
  }

  iniciarVigilanciaSesion();
  return true;
}
