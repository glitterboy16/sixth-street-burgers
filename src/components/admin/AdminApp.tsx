"use client";

import { useEffect, useState, type FormEvent } from "react";
import { usePathname } from "next/navigation";
import { Clock, LogOut, MapPin, UtensilsCrossed } from "lucide-react";
import { useLang } from "@/i18n/LangContext";
import { menuHref } from "@/i18n/config";
import { useAdmin } from "./AdminRoot";
import { cliente, mensajeError } from "./cliente";
import { Aviso, Campo, Modal } from "./ui";
import DatosModal from "./DatosModal";
import HorarioModal from "./HorarioModal";
import "./admin.css";

/** Comprueba la sesión guardada, pinta el login o la barra del modo admin y abre los editores. */
export default function AdminApp() {
  const { estado, setEstado } = useAdmin();
  const [abierto, setAbierto] = useState<"datos" | "horario" | null>(null);

  useEffect(() => {
    const sb = cliente();
    let vivo = true;
    (async () => {
      const recuperar = /type=recovery/.test(location.hash);
      const { data } = await sb.auth.getSession();
      if (!vivo) return;
      if (recuperar && data.session) {
        history.replaceState(null, "", location.pathname + location.search);
        return setEstado("clave");
      }
      if (!data.session) return;
      const { data: ok } = await sb.rpc("soy_admin");
      if (!vivo) return;
      if (ok === true) setEstado("admin");
      else await sb.auth.signOut();
    })();
    return () => {
      vivo = false;
    };
  }, [setEstado]);

  useEffect(() => {
    document.documentElement.classList.toggle("is-admin", estado === "admin");
  }, [estado]);

  return (
    <>
      {estado === "login" && <LoginModal />}
      {estado === "clave" && <ClaveModal />}
      {estado === "admin" && <BarraAdmin abrir={setAbierto} />}
      {estado === "admin" && abierto === "datos" && <DatosModal onClose={() => setAbierto(null)} />}
      {estado === "admin" && abierto === "horario" && <HorarioModal onClose={() => setAbierto(null)} />}
    </>
  );
}

function BarraAdmin({ abrir }: { abrir: (m: "datos" | "horario") => void }) {
  const { setEstado } = useAdmin();
  const { lang } = useLang();
  const path = usePathname();
  const enCarta = /\/carta\/?$/.test(path);
  const salir = async () => {
    await cliente().auth.signOut();
    setEstado("fuera");
  };
  return (
    <div className="adm-barra" role="toolbar" aria-label="Modo admin">
      <span className="adm-barra__chip mono">
        <span className="adm-barra__dot" aria-hidden="true" />
        <span className="adm-barra__largo">Modo admin</span>
      </span>
      <button type="button" onClick={() => abrir("datos")}>
        <MapPin size={16} aria-hidden="true" /> Datos<span className="adm-barra__largo"> del local</span>
      </button>
      <button type="button" onClick={() => abrir("horario")}>
        <Clock size={16} aria-hidden="true" /> Horario
      </button>
      {enCarta ? (
        <a href="#contenido">
          <UtensilsCrossed size={16} aria-hidden="true" /> Carta<span className="adm-barra__largo">: toca un plato para editarlo</span>
        </a>
      ) : (
        <a href={menuHref(lang)}>
          <UtensilsCrossed size={16} aria-hidden="true" /> <span className="adm-barra__largo">Editar la </span>carta
        </a>
      )}
      <button type="button" onClick={salir}>
        <LogOut size={16} aria-hidden="true" /> Salir
      </button>
    </div>
  );
}

function LoginModal() {
  const { setEstado } = useAdmin();
  const [email, setEmail] = useState("");
  const [clave, setClave] = useState("");
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const [enviando, setEnviando] = useState(false);
  const cerrar = () => setEstado("fuera");

  const entrar = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setEnviando(true);
    const sb = cliente();
    const { error: err } = await sb.auth.signInWithPassword({ email: email.trim(), password: clave });
    if (err) {
      setEnviando(false);
      return setError(/invalid/i.test(err.message) ? "Email o contraseña incorrectos." : mensajeError(err));
    }
    const { data: esAdmin } = await sb.rpc("soy_admin");
    setEnviando(false);
    if (esAdmin !== true) {
      await sb.auth.signOut();
      return setError("Esta cuenta no tiene permiso para editar la web.");
    }
    setEstado("admin");
  };

  const olvido = async () => {
    setError("");
    setOk("");
    if (!email.trim()) return setError("Escribe tu email y vuelve a pulsar.");
    const { error: err } = await cliente().auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${location.origin}/`,
    });
    if (err) setError(mensajeError(err));
    else setOk("Te hemos enviado un correo para crear una contraseña nueva.");
  };

  return (
    <Modal titulo="Iniciar sesión" onClose={cerrar}>
      <form className="adm-form" onSubmit={entrar}>
        <p className="adm-intro">Acceso para el equipo de Sixth Street: edita la carta, los precios, el horario y los datos del local.</p>
        <Campo etiqueta="Email">
          <input className="adm-input" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </Campo>
        <Campo etiqueta="Contraseña">
          <input
            className="adm-input"
            type="password"
            autoComplete="current-password"
            required
            value={clave}
            onChange={(e) => setClave(e.target.value)}
          />
        </Campo>
        <Aviso>{error}</Aviso>
        <Aviso tipo="ok">{ok}</Aviso>
        <div className="adm-form__acciones">
          <button type="submit" className="btn btn--primary" disabled={enviando}>
            {enviando ? "Entrando…" : "Entrar"}
          </button>
          <button type="button" className="adm-enlace" onClick={olvido}>
            He olvidado la contraseña
          </button>
        </div>
      </form>
    </Modal>
  );
}

function ClaveModal() {
  const { setEstado } = useAdmin();
  const [clave, setClave] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    if (clave.length < 8) return setError("Mínimo 8 caracteres.");
    setEnviando(true);
    const sb = cliente();
    const { error: err } = await sb.auth.updateUser({ password: clave });
    if (err) {
      setEnviando(false);
      return setError(mensajeError(err));
    }
    const { data: esAdmin } = await sb.rpc("soy_admin");
    setEnviando(false);
    setEstado(esAdmin === true ? "admin" : "fuera");
  };

  return (
    <Modal titulo="Contraseña nueva" onClose={() => setEstado("fuera")}>
      <form className="adm-form" onSubmit={guardar}>
        <Campo etiqueta="Contraseña nueva" ayuda="Mínimo 8 caracteres.">
          <input
            className="adm-input"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={clave}
            onChange={(e) => setClave(e.target.value)}
          />
        </Campo>
        <Aviso>{error}</Aviso>
        <div className="adm-form__acciones">
          <button type="submit" className="btn btn--primary" disabled={enviando}>
            {enviando ? "Guardando…" : "Guardar y entrar"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
