// Panel de administrador. Cada "Guardar" publica el cambio en la página al instante.
// La seguridad no está acá: la base de datos rechaza cualquier cambio que no venga del administrador.

const $ = (id) => document.getElementById(id);
const FONDOS = { "#f9c9d6": "Rosa", "#f8cdb8": "Durazno", "#dfc3e6": "Lila", "#c3dcee": "Celeste", "#c5e3d0": "Menta", "#f6e2b0": "Vainilla" };
const REDES = ["WhatsApp", "Instagram", "Facebook", "Teléfono", "Otro"];

let estado, version, anterior;  // catálogo publicado, su versión y el catálogo de antes del último cambio

const avisar = (texto) => {
  $("aviso").textContent = texto;
  clearTimeout(avisar.reloj);
  avisar.reloj = setTimeout(() => { $("aviso").textContent = ""; }, 5000);
};

/* ---------- Sesión ---------- */
let sesion = JSON.parse(localStorage.getItem("sesion") || "null");  // { refresco, permiso, vence }
class SinSesion extends Error {}

const pedir = async (url, cuerpo, cabeceras) => {
  let r;
  try {
    r = await fetch(url, { method: "POST", headers: cabeceras, body: cuerpo });
  } catch {
    throw new Error("No hay conexión a internet. Probá de nuevo.");
  }
  const datos = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(datos.error?.message || `Error ${r.status}`), { estado: datos.error?.status, codigo: r.status });
  return datos;
};
const json = { "Content-Type": "application/json" };
const cuentas = (accion, datos) =>
  pedir(`https://identitytoolkit.googleapis.com/v1/accounts:${accion}?key=${NUBE.clave}`, JSON.stringify(datos), json);

const recordar = (refresco, permiso, segundos) => {
  sesion = { refresco, permiso, vence: Date.now() + (segundos - 120) * 1000 };
  localStorage.setItem("sesion", JSON.stringify(sesion));
};
const permiso = async () => {
  if (!sesion) throw new SinSesion("Entrá de nuevo.");
  if (Date.now() > sesion.vence) {
    try {
      const d = await pedir(`https://securetoken.googleapis.com/v1/token?key=${NUBE.clave}`,
        new URLSearchParams({ grant_type: "refresh_token", refresh_token: sesion.refresco }));
      recordar(d.refresh_token, d.id_token, d.expires_in);
    } catch (e) {
      if (e.codigo) throw new SinSesion("La sesión venció. Entrá de nuevo.");
      throw e;
    }
  }
  return sesion.permiso;
};

// Quién es: sale del permiso que da Firebase
const quienSoy = (llave) => {
  const { user_id: uid, email } = JSON.parse(atob(llave.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
  return { uid, email };
};

const cerrarSesion = (motivo = "") => {
  sesion = null;
  localStorage.removeItem("sesion");
  for (const id of ["editor", "historial"]) if ($(id).open) $(id).close();
  $("historial-lista").innerHTML = "";
  $("panel").innerHTML = "";
  $("acciones").hidden = true;
  $("entrada").hidden = false;
  $("entrada-error").textContent = motivo;
};

const MOTIVOS = [
  [/INVALID_LOGIN|INVALID_PASSWORD|EMAIL_NOT_FOUND|INVALID_EMAIL/, "El email o la contraseña no son correctos."],
  [/TOO_MANY/, "Hubo demasiados intentos. Esperá unos minutos y probá de nuevo."],
  [/USER_DISABLED/, "Esta cuenta está desactivada."],
];
const explicar = (e) => MOTIVOS.find(([patron]) => patron.test(e.message))?.[1] || e.message;

$("entrada").addEventListener("submit", async (e) => {
  e.preventDefault();
  const boton = e.submitter || e.target.querySelector("button");
  const { email, password } = e.target.elements;
  $("entrada-error").textContent = "";
  boton.disabled = true;
  try {
    const d = await cuentas("signInWithPassword", { email: email.value.trim(), password: password.value, returnSecureToken: true });
    recordar(d.refreshToken, d.idToken, d.expiresIn);
    password.value = "";
    await abrirPanel();
  } catch (error) {
    $("entrada-error").textContent = explicar(error);
  } finally {
    boton.disabled = false;
  }
});
$("olvide").addEventListener("click", async () => {
  const email = $("entrada").elements.email;
  if (!email.reportValidity()) return;
  try {
    await cuentas("sendOobCode", { requestType: "PASSWORD_RESET", email: email.value.trim() });
    avisar("Si ese email es el del administrador, te llega un mensaje para cambiar la contraseña.");
  } catch (error) {
    $("entrada-error").textContent = explicar(error);
  }
});
$("salir").addEventListener("click", () => cerrarSesion());

/* ---------- Guardar ---------- */
const fotosDe = (datos) => new Set((JSON.stringify(datos ?? null).match(/"nube:[\w-]+/g) || []).map((r) => r.slice(6)));
const nombre = (ruta) => `${DOCUMENTOS}/${ruta}`;

let guardando = false;
const guardar = async (nuevo, anotacion, fotosNuevas = {}) => {
  if (guardando) throw new Error("Esperá a que termine de guardar el cambio anterior.");
  guardando = true;
  try {
    const llave = await permiso();
    const yo = quienSoy(llave);
    const documento = (cual, datos) => ({ update: { name: nombre(`catalogo/${cual}`), fields: { json: { stringValue: JSON.stringify(datos) } } } });
    // Se conservan las fotos del catálogo nuevo y del anterior, para poder deshacer
    const enUso = new Set([...fotosDe(nuevo), ...fotosDe(estado)]);
    const writes = [
      { ...documento("actual", nuevo), currentDocument: version ? { updateTime: version } : { exists: false } },
      documento("anterior", estado),
      ...Object.entries(fotosNuevas).map(([id, datos]) => ({ update: { name: nombre(`fotos/${id}`), fields: { datos: { stringValue: datos } } } })),
      ...[...fotosDe(anterior)].filter((id) => !enUso.has(id)).map((id) => ({ delete: nombre(`fotos/${id}`) })),
      // Se anota junto con el cambio: o se guardan los dos o ninguno. La hora la pone Firebase.
      {
        update: { name: nombre(`historial/${crypto.randomUUID()}`), fields: { uid: { stringValue: yo.uid }, email: { stringValue: yo.email }, que: { stringValue: anotacion.slice(0, 1000) } } },
        updateTransforms: [{ fieldPath: "fecha", setToServerValue: "REQUEST_TIME" }],
        currentDocument: { exists: false },
      },
    ];
    const r = await pedir(`${FIRESTORE}${DOCUMENTOS}:commit`, JSON.stringify({ writes }), { ...json, Authorization: `Bearer ${llave}` });
    version = r.writeResults[0].updateTime;
    anterior = estado;
    estado = nuevo;
    for (const [id, datos] of Object.entries(fotosNuevas)) fotos.set(id, Promise.resolve(datos));
    dibujarPanel();
  } catch (e) {
    if (e.codigo === 409 || e.estado === "FAILED_PRECONDITION") throw new Error("El catálogo se cambió desde otro dispositivo o pestaña. Recargá esta página y hacé el cambio de nuevo.");
    if (e.codigo === 403) throw new Error("Esta cuenta no tiene permiso para modificar el catálogo.");
    if (e.codigo === 401) throw new SinSesion("La sesión venció. Entrá de nuevo.");
    if (e.codigo === 429) throw new Error("Se llegó al límite de cambios gratis de hoy. Mañana se puede seguir.");
    throw e;
  } finally {
    guardando = false;
  }
};

// Aplica un cambio sobre una copia: si falla al guardar, no se pierde nada.
// "anotacion" es lo que queda en el historial; si viene vacía es que no se cambió nada.
const cambiar = async (accion, mensaje, anotacion, fotosNuevas) => {
  if (!anotacion) return avisar("No había cambios para guardar.");
  const copia = structuredClone(estado);
  accion(copia);
  await guardar(copia, anotacion, fotosNuevas);
  avisar(mensaje);
};
const cambiarYa = async (...cambio) => {
  try {
    await cambiar(...cambio);
  } catch (e) {
    if (e instanceof SinSesion) cerrarSesion(e.message);
    else avisar(e.message);
  }
};

/* ---------- Historial ---------- */
// Nombra lo que cambió entre dos versiones de un producto, sección o contacto: "precio ($9.000 → $10.000), foto"
const diferencias = (antes, despues, nombres) => Object.entries(nombres).flatMap(([campo, texto]) => {
  const [a, b] = [antes[campo] || "", despues[campo] || ""];
  if (JSON.stringify(a) === JSON.stringify(b)) return [];
  if (campo === "precio") return `${texto} (${a || "sin precio"} → ${b || "sin precio"})`;
  if (campo === "nombre" || campo === "titulo") return `${texto} (antes “${a}”)`;
  const soloAjuste = /^(foto|portada|logo)/.test(campo) && partirFoto(a).archivo === partirFoto(b).archivo;
  return soloAjuste ? `ajuste de ${texto}` : texto;
}).join(", ");
const anotarEdicion = (que, cambios) => cambios && `Se editó ${que}: ${cambios}`;

const POR_PAGINA = 30;
let ultimaFecha;
const traerHistorial = async () => {
  const llave = await permiso();
  const yo = quienSoy(llave);
  const consulta = { from: [{ collectionId: "historial" }], orderBy: [{ field: { fieldPath: "fecha" }, direction: "DESCENDING" }], limit: POR_PAGINA };
  if (ultimaFecha) consulta.startAt = { values: [{ timestampValue: ultimaFecha }], before: false };
  const filas = (await pedir(`${FIRESTORE}${DOCUMENTOS}:runQuery`, JSON.stringify({ structuredQuery: consulta }), { ...json, Authorization: `Bearer ${llave}` }))
    .filter((r) => r.document).map((r) => r.document.fields);
  if (filas.length) ultimaFecha = filas.at(-1).fecha.timestampValue;
  $("historial-lista").insertAdjacentHTML("beforeend", filas.map((f) => {
    const cuando = new Date(f.fecha.timestampValue).toLocaleString("es-AR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });
    return `<li><strong>${seguro(f.que.stringValue)}</strong><span>${seguro(cuando)} · ${seguro(f.email.stringValue)}${f.uid.stringValue === yo.uid ? " (vos)" : ""}</span></li>`;
  }).join(""));
  $("historial-mas").hidden = filas.length < POR_PAGINA;
  $("historial-estado").textContent = $("historial-lista").children.length ? "" : "Todavía no hay cambios anotados. Aparecen acá desde el próximo guardado.";
};
const mostrarHistorial = async () => {
  $("historial-mas").disabled = true;
  $("historial-estado").textContent = "Cargando…";
  try {
    await traerHistorial();
  } catch (e) {
    if (e instanceof SinSesion) return cerrarSesion(e.message);
    $("historial-estado").textContent = e.codigo ? "No se pudo cargar el historial. Probá de nuevo en un rato." : e.message;
  } finally {
    $("historial-mas").disabled = false;
  }
};
$("ver-historial").addEventListener("click", () => {
  if ($("historial").open) return;
  ultimaFecha = undefined;
  $("historial-lista").innerHTML = "";
  $("historial-mas").hidden = true;
  $("historial").showModal();
  mostrarHistorial();
});
$("historial-mas").addEventListener("click", mostrarHistorial);
$("historial-cerrar").addEventListener("click", () => $("historial").close());

/* ---------- Fotos ---------- */
const achicar = async (archivo) => {
  let imagen;
  try {
    imagen = await createImageBitmap(archivo);
  } catch {
    throw new Error("No se pudo abrir esa foto. Probá con otra en formato JPG o PNG.");
  }
  let lado = 1200;
  for (;;) {
    const escala = Math.min(1, lado / Math.max(imagen.width, imagen.height));
    const lienzo = Object.assign(document.createElement("canvas"), { width: Math.round(imagen.width * escala), height: Math.round(imagen.height * escala) });
    const pincel = lienzo.getContext("2d");
    pincel.fillStyle = "#fff";
    pincel.fillRect(0, 0, lienzo.width, lienzo.height);
    pincel.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
    for (const calidad of [0.82, 0.72, 0.62]) {
      // WebP pesa menos; los navegadores que no saben crearlo devuelven PNG y ahí se usa JPG
      const webp = lienzo.toDataURL("image/webp", calidad);
      const datos = webp.startsWith("data:image/webp") ? webp : lienzo.toDataURL("image/jpeg", calidad);
      if (datos.length < 350000) return datos;
    }
    lado *= 0.75;
  }
};

/* ---------- Ventana para editar ----------
   Cada campo: { id, tipo, texto, ayuda, valor, obligatorio, opciones } */
const controles = {
  texto: (c) => `<input name="${c.id}" value="${seguro(c.valor)}">`,
  parrafo: (c) => `<textarea name="${c.id}" rows="${c.filas || 3}">${seguro(c.valor)}</textarea>`,
  lista: (c) => `<select name="${c.id}">${Object.entries(c.opciones).map(([v, t]) => `<option value="${seguro(v)}"${v === String(c.valor) ? " selected" : ""}>${seguro(t)}</option>`).join("")}</select>`,
};
const dibujarCampo = (c) => {
  const ayuda = c.ayuda ? `<span class="ayuda">${seguro(c.ayuda)}</span>` : "";
  if (c.tipo === "aviso") return `<p>${seguro(c.texto)}</p>`;
  if (c.tipo === "tilde") return `<label class="tilde"><input type="checkbox" name="${c.id}"${c.valor ? " checked" : ""}><span>${seguro(c.texto)}${ayuda && `<br>${ayuda}`}</span></label>`;
  if (c.tipo === "tildes") return `<div class="campo" role="group" aria-label="${seguro(c.texto)}">${seguro(c.texto)}${ayuda}${Object.entries(c.opciones).map(([v, t]) =>
    `<label class="tilde"><input type="checkbox" name="${c.id}" value="${seguro(v)}"${c.valor.includes(v) ? " checked" : ""}>${seguro(t)}</label>`).join("")}</div>`;
  if (c.tipo === "foto") return `<div class="campo">${seguro(c.texto)}${ayuda}<div class="campo-foto" data-campo-foto="${c.id}">
    <span class="boton claro">${c.valor ? "Cambiar foto" : "Elegir foto"}<input type="file" accept="image/jpeg,image/png,image/webp" aria-label="Elegir ${seguro(c.texto)}"></span>
    <div class="ajustar acciones" hidden>
      <span class="ayuda">Arrastrá la foto para acomodarla y cambiá el tamaño con la barra.</span>
      <div class="vistas">
        <figure><div class="marco lienzo${c.redonda ? " redonda" : ""}" tabindex="0" role="group" aria-label="Acomodar ${seguro(c.texto)}: arrastrala o usá las flechas del teclado"><img alt=""></div><figcaption>${c.redonda ? "Así se ve" : "En la compu"}</figcaption></figure>
        ${c.redonda ? "" : `<figure><div class="marco celular"><img alt=""></div><figcaption>En el celular</figcaption></figure>`}
      </div>
      <label class="tamano">Tamaño<input type="range" max="300" step="1"></label>
      <button type="button" class="boton claro" data-ajuste="completa">Foto completa</button>
      <button type="button" class="boton claro" data-ajuste="llena">Llenar el recuadro</button>
    </div></div></div>`;
  return `<label>${seguro(c.texto)}${ayuda}${controles[c.tipo](c)}</label>`;
};

/* Foto de un formulario: se elige, se arrastra y se agranda o achica. Lo que se ve es lo que se guarda.
   "forma" es la proporción del recuadro en la compu y en el celular. */
const entre = (min, v, max) => Math.min(max, Math.max(min, v));
const prepararFoto = (campo, c, alFallar) => {
  const lienzo = campo.querySelector(".lienzo");
  const imagenes = [...campo.querySelectorAll(".marco img")];
  const barra = campo.querySelector("[type=range]");
  const guardada = partirFoto(c.valor);
  const [x, y, t, z, a] = guardada.ajuste || [0.5, 0.5, c.entera ? 0 : 1, 1, 0];
  const foto = { x, y, t, z, a, tocada: Boolean(guardada.ajuste), nueva: null, trabajo: null };
  let forma = c.forma;

  // Tamaño en porcentaje: 100 llena justo el recuadro y el mínimo muestra la foto completa
  const minimo = () => {
    const r = Math.min(foto.a / forma[0], forma[0] / foto.a);
    return r > 0.98 ? 1 : r;
  };
  const tamano = () => (foto.t < 1 ? minimo() + (1 - minimo()) * foto.t : foto.z);
  const agrandar = (s) => {
    const m = minimo();
    foto.t = s < 1 && m < 1 ? entre(0, (s - m) / (1 - m), 1) : 1;
    foto.z = entre(1, s, 3);
  };
  const valores = () => [foto.x, foto.y, foto.t, foto.z, foto.a].map((n) => Number(n.toFixed(4)));
  const pintar = () => {
    if (!foto.a) return;
    imagenes.forEach((img, i) => {
      img.parentElement.style.aspectRatio = forma[i];
      img.className = "ajustada";
      img.style.cssText = estiloAjuste(valores());
    });
    barra.min = Math.round(minimo() * 100);
    barra.value = Math.round(tamano() * 100);
    campo.querySelector('[data-ajuste="completa"]').hidden = minimo() === 1;
    campo.querySelector(".ajustar").hidden = false;
  };
  const tocar = (cambio) => { cambio(); foto.tocada = true; pintar(); };

  imagenes[0].addEventListener("load", () => {
    if (imagenes[0].getAttribute("src") === VACIA) return;
    foto.a = imagenes[0].naturalWidth / imagenes[0].naturalHeight;
    pintar();
  });
  const poner = (datos) => imagenes.forEach((img) => { img.src = datos; });
  if (guardada.archivo.startsWith("nube:")) traerFoto(guardada.archivo.slice(5)).then((datos) => { if (!foto.nueva) poner(datos); }, () => alFallar("No se pudo cargar la foto actual."));
  else if (guardada.archivo) poner(`${guardada.archivo}?v=2`);

  campo.querySelector("[type=file]").addEventListener("change", async ({ target }) => {
    const [archivo] = target.files;
    if (!archivo) return;
    alFallar("");
    const trabajo = achicar(archivo);
    foto.trabajo = trabajo;
    try {
      const datos = await trabajo;
      if (foto.trabajo !== trabajo) return;  // eligieron otra mientras tanto
      Object.assign(foto, { nueva: datos, x: 0.5, y: 0.5, t: 1, z: 1, tocada: false });
      poner(datos);
    } catch (e) {
      alFallar(e.message);
    }
    target.value = "";  // para poder elegir la misma foto de nuevo
  });

  barra.addEventListener("input", () => tocar(() => agrandar(barra.value / 100)));
  campo.querySelector('[data-ajuste="completa"]').addEventListener("click", () => tocar(() => Object.assign(foto, { x: 0.5, y: 0.5, t: 0, z: 1 })));
  campo.querySelector('[data-ajuste="llena"]').addEventListener("click", () => tocar(() => Object.assign(foto, { x: 0.5, y: 0.5, t: 1, z: 1 })));

  // Mueve la foto tantos píxeles como el dedo o el mouse
  const correr = (dx, dy) => {
    const sobraX = lienzo.clientWidth - imagenes[0].offsetWidth;
    const sobraY = lienzo.clientHeight - imagenes[0].offsetHeight;
    if (Math.abs(sobraX) > 1) foto.x = entre(0, foto.x + dx / sobraX, 1);
    if (Math.abs(sobraY) > 1) foto.y = entre(0, foto.y + dy / sobraY, 1);
  };
  const dedos = new Map();
  const separacion = () => { const [p, q] = [...dedos.values()]; return Math.hypot(p.x - q.x, p.y - q.y); };
  lienzo.addEventListener("pointerdown", (e) => {
    if (e.button) return;
    lienzo.setPointerCapture(e.pointerId);
    dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
  });
  lienzo.addEventListener("pointermove", (e) => {
    const antes = dedos.get(e.pointerId);
    if (!antes || !foto.a) return;
    const distancia = dedos.size === 2 ? separacion() : 0;
    dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
    tocar(() => {
      if (distancia) agrandar(entre(minimo(), tamano() * separacion() / distancia, 3));
      else if (dedos.size === 1) correr(e.clientX - antes.x, e.clientY - antes.y);
    });
  });
  for (const fin of ["pointerup", "pointercancel"]) lienzo.addEventListener(fin, (e) => dedos.delete(e.pointerId));
  lienzo.addEventListener("keydown", (e) => {
    const paso = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] }[e.key];
    if (!paso || !foto.a) return;
    e.preventDefault();
    tocar(() => correr(...paso));
  });

  return {
    cambiarForma: (nueva) => { forma = nueva; pintar(); },
    // Devuelve la referencia para guardar y, si la foto es nueva, sus datos
    resultado: async () => {
      await foto.trabajo?.catch(() => {});
      const id = foto.nueva && crypto.randomUUID();
      const archivo = id ? `nube:${id}` : guardada.archivo;
      return { ref: archivo && foto.tocada ? `${archivo}#${valores().join(",")}` : archivo, id, datos: foto.nueva };
    },
  };
};

let alGuardar = null;
const editar = ({ titulo, campos, boton = "Guardar", guardar: accion, preparar }) => {
  $("editor-titulo").textContent = titulo;
  $("editor-campos").innerHTML = campos.map(dibujarCampo).join("");
  $("editor-error").textContent = "";
  $("editor-guardar").textContent = boton;
  $("editor-guardar").disabled = false;
  const fotosForm = Object.fromEntries(campos.filter((c) => c.tipo === "foto").map((c) =>
    [c.id, prepararFoto($("editor-campos").querySelector(`[data-campo-foto="${c.id}"]`), c, (texto) => { $("editor-error").textContent = texto; })]));
  preparar?.($("editor-form").elements, fotosForm);

  alGuardar = async () => {
    const datos = new FormData($("editor-form"));
    const valores = {};
    const fotosNuevas = {};
    for (const c of campos) {
      if (c.tipo === "aviso") continue;
      if (c.tipo === "tilde") valores[c.id] = datos.has(c.id);
      else if (c.tipo === "tildes") valores[c.id] = datos.getAll(c.id);
      else if (c.tipo === "foto") {
        const { ref, id, datos: nueva } = await fotosForm[c.id].resultado();
        valores[c.id] = ref;
        if (id) fotosNuevas[id] = nueva;
      } else valores[c.id] = datos.get(c.id).replace(/\r/g, "").trim();
      if (c.obligatorio && !valores[c.id].length) throw new Error(c.falta || (c.tipo === "foto" ? "Falta elegir la foto." : `Falta completar: ${c.texto}.`));
    }
    await accion(valores, fotosNuevas);
  };
  $("editor").showModal();
  $("editor").scrollTop = 0;
};
$("editor-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  if ($("editor-guardar").disabled) return;
  const texto = $("editor-guardar").textContent;
  $("editor-guardar").disabled = true;
  $("editor-guardar").textContent = "Guardando…";
  $("editor-error").textContent = "";
  try {
    await alGuardar();
    $("editor").close();
  } catch (error) {
    if (error instanceof SinSesion) cerrarSesion(error.message);
    else $("editor-error").textContent = error.message;
  } finally {
    $("editor-guardar").disabled = false;
    $("editor-guardar").textContent = texto;
  }
});
$("editor-cancelar").addEventListener("click", () => $("editor").close());
$("editor").addEventListener("cancel", (e) => { if ($("editor-guardar").disabled) e.preventDefault(); });

const renglones = (texto) => texto.split("\n").map((r) => r.trim()).filter(Boolean);
// Quita lo vacío para que los datos queden prolijos
const limpiar = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== false && v !== undefined));

// "9000" se guarda como "$9.000". Si el precio tiene algo más escrito, queda igual.
const emprolijarPrecio = (texto) => (/^\$?\s*(\d+|\d{1,3}(\.\d{3})+)$/.test(texto)
  ? `$${texto.replace(/\D/g, "").replace(/\B(?=(\d{3})+$)/g, ".")}`
  : texto);

// Proporción de los recuadros: [en la compu, en el celular]
const FORMA_LOGO = [1];
const FORMA_PORTADA = [3 / 2, 4 / 3];
const formaDe = (s) => (s.apaisada || s.id === "comida" ? [7 / 4, 7 / 4] : [11 / 10, 1]);

/* ---------- Productos ---------- */
const contactosDe = (s) => estado.local.contactos.filter((c) => atiende(c, s)).map((c) => c.id);
const nombreContacto = (c) => `${c.red}${c.de.length ? ` de ${c.de.join(" y ")}` : ""}: ${c.texto}`;

const editarProducto = (s, i) => {
  const p = estado.catalogo[s].productos[i] || {};
  const nuevo = i === undefined;
  const todos = estado.local.contactos;
  const elegidos = todos.filter((c) => p.contactos?.includes(c.id)).map((c) => c.id);
  editar({
    titulo: nuevo ? "Agregar producto" : "Editar producto",
    campos: [
      { id: "foto", tipo: "foto", texto: "Foto", valor: p.foto, entera: p.entera, forma: formaDe(estado.catalogo[s]), obligatorio: true, ayuda: "Al abrir el producto, la foto se ve entera." },
      { id: "nombre", tipo: "texto", texto: "Nombre", valor: p.nombre, obligatorio: true },
      { id: "detalle", tipo: "parrafo", texto: "Descripción", valor: p.detalle },
      { id: "precio", tipo: "texto", texto: "Precio", valor: p.precio, ayuda: "Si escribís solo el número, como 9000, se guarda como $9.000. También podés poner $25.000 la docena. Si queda vacío, la página dice “Consultar precio”." },
      { id: "gustos", tipo: "parrafo", texto: "Gustos", valor: (p.gustos || []).join("\n"), filas: 4, ayuda: "Uno por renglón. Si no tiene, dejalo vacío." },
      { id: "seccion", tipo: "lista", texto: "Sección", valor: s, opciones: { ...estado.catalogo.map((o) => o.titulo) } },
      ...(todos.length ? [{ id: "contactos", tipo: "tildes", texto: "Contactos que aparecen en este producto", valor: elegidos.length ? elegidos : contactosDe(estado.catalogo[s]), opciones: Object.fromEntries(todos.map((c) => [c.id, nombreContacto(c)])), obligatorio: true, falta: "Elegí al menos un contacto para este producto." }] : []),
      { id: "destacado", tipo: "tilde", texto: "Destacar: ocupa el doble de ancho", valor: p.destacado },
    ],
    // Al pasar a otra sección cambia la forma del recuadro y, si no se eligieron a mano, los contactos
    preparar: ({ seccion, contactos = [] }, { foto }) => {
      const tildes = contactos.length === undefined ? [contactos] : [...contactos];
      let aMano = elegidos.length > 0;
      tildes.forEach((t) => t.addEventListener("change", () => { aMano = true; }));
      seccion.addEventListener("change", () => {
        const destino = estado.catalogo[seccion.value];
        foto.cambiarForma(formaDe(destino));
        if (!aMano) tildes.forEach((t) => { t.checked = contactosDe(destino).includes(t.value); });
      });
    },
    guardar: ({ seccion, gustos, contactos = [], ...v }, fotosNuevas) => {
      const listo = limpiar({ ...p, ...v, precio: emprolijarPrecio(v.precio), gustos: renglones(gustos) });
      if (!listo.gustos.length) delete listo.gustos;
      if (listo.foto !== p.foto) delete listo.entera;  // ahora eso lo dice el ajuste de la foto
      const destino = Number(seccion);
      // Si son los mismos que los de la sección no se anotan: así siguen a la sección si cambia
      if (contactos.join() === contactosDe(estado.catalogo[destino]).join()) delete listo.contactos;
      else listo.contactos = contactos;
      const lugar = estado.catalogo[destino].titulo;
      const cambios = [
        diferencias(p, listo, { nombre: "nombre", detalle: "descripción", precio: "precio", foto: "foto", gustos: "gustos", contactos: "contactos", destacado: "destacado" }),
        destino !== s && `pasó de ${estado.catalogo[s].titulo} a ${lugar}`,
      ].filter(Boolean).join(", ");
      return cambiar((d) => {
        if (!nuevo && destino === s) d.catalogo[s].productos[i] = listo;
        else {
          if (!nuevo) d.catalogo[s].productos.splice(i, 1);
          d.catalogo[destino].productos.push(listo);
        }
      }, nuevo ? "Producto agregado. Ya se ve en la página." : "Producto guardado. Ya se ve en la página.",
      nuevo ? `Se agregó el producto “${listo.nombre}” en ${lugar}` : anotarEdicion(`el producto “${listo.nombre}”`, cambios), fotosNuevas);
    },
  });
};

/* ---------- Secciones ---------- */
const editarSeccion = (s) => {
  const nuevo = s === undefined;
  const o = estado.catalogo[s] || { id: `s${crypto.randomUUID().slice(0, 8)}`, productos: [], fondo: "#f9c9d6" };
  editar({
    titulo: nuevo ? "Agregar sección" : "Editar sección",
    campos: [
      { id: "titulo", tipo: "texto", texto: "Título", valor: o.titulo, obligatorio: true },
      { id: "corto", tipo: "texto", texto: "Nombre corto para el menú", valor: o.corto, ayuda: "Opcional, si el título es largo." },
      { id: "marca", tipo: "texto", texto: "Marca", valor: o.marca, obligatorio: true },
      { id: "intro", tipo: "texto", texto: "Frase", valor: o.intro },
      { id: "portada", tipo: "foto", texto: "Foto del botón de la entrada", valor: o.portada, forma: FORMA_PORTADA, obligatorio: true },
      { id: "logo", tipo: "foto", texto: "Logo", valor: o.logo, forma: FORMA_LOGO, redonda: true, obligatorio: true },
      { id: "fondo", tipo: "lista", texto: "Color de fondo", valor: o.fondo, opciones: FONDOS },
      { id: "apaisada", tipo: "tilde", texto: "Fotos más anchas que altas", valor: o.apaisada },
    ],
    guardar: (v, fotosNuevas) => {
      const lista = limpiar({ ...o, ...v });
      if (!lista.corto) delete lista.corto;
      const cambios = diferencias(o, lista, { titulo: "título", corto: "nombre corto", marca: "marca", intro: "frase", portada: "foto del botón", logo: "logo", fondo: "color de fondo", apaisada: "forma de las fotos" });
      return cambiar((d) => {
        // Los contactos quedan atados a la sección y no a la marca, así se puede cambiar la marca sin perderlos
        for (const c of d.local.contactos) c.secciones ??= d.catalogo.filter((x) => atiende(c, x)).map((x) => x.id);
        if (nuevo) d.catalogo.push(lista);
        else d.catalogo[s] = lista;
      }, nuevo ? "Sección agregada. Ahora elegí en Contactos quién la atiende." : "Sección guardada. Ya se ve en la página.",
      nuevo ? `Se creó la sección “${lista.titulo}”` : anotarEdicion(`la sección “${lista.titulo}”`, cambios), fotosNuevas);
    },
  });
};

/* ---------- Datos generales y contactos ---------- */
const editarLocal = () => {
  const l = estado.local;
  editar({
    titulo: "Datos generales",
    campos: [
      { id: "nombre", tipo: "texto", texto: "Título de la entrada", valor: l.nombre, obligatorio: true },
      { id: "bajada", tipo: "parrafo", texto: "Frase de la entrada", valor: l.bajada, filas: 2 },
      ...l.logos.map((valor, i) => ({ id: `logo${i}`, tipo: "foto", texto: `Logo ${i + 1}`, valor, forma: FORMA_LOGO, redonda: true, obligatorio: true })),
      { id: "horarios", tipo: "parrafo", texto: "Horarios", valor: l.horarios },
      { id: "direccion", tipo: "parrafo", texto: "Dirección", valor: l.direccion },
      { id: "punto", tipo: "texto", texto: "Punto exacto en el mapa", valor: l.punto, ayuda: "Si el local se muda, borrá esto: el mapa va a buscar la dirección nueva." },
    ],
    guardar: (v, fotosNuevas) => {
      const logos = l.logos.map((_, i) => v[`logo${i}`]);
      const { nombre: titulo, bajada, horarios, direccion, punto } = v;
      const datos = { nombre: titulo, bajada, horarios, direccion, punto, logos };
      const cambios = diferencias(l, datos, { nombre: "título", bajada: "frase", logos: "logos", horarios: "horarios", direccion: "dirección", punto: "punto del mapa" });
      return cambiar((d) => Object.assign(d.local, datos), "Datos guardados. Ya se ven en la página.", cambios && `Se editaron los datos generales: ${cambios}`, fotosNuevas);
    },
  });
};

const enlaceDe = (red, texto, escrito) => {
  const numeros = texto.replace(/\D/g, "");
  if (red === "WhatsApp" || red === "Teléfono") {
    if (numeros.length < 8) throw new Error("Revisá el número: faltan dígitos.");
    if (red === "Teléfono") return `tel:${texto.trim().startsWith("+") ? "+" : ""}${numeros}`;
    const local = numeros.replace(/^(549?|0)/, "");
    if (local.length !== 10) throw new Error("El WhatsApp tiene que tener 10 números, con el código de área y sin el 15. Por ejemplo: 11 6577-6495.");
    return `https://wa.me/549${local}`;
  }
  if (red === "Instagram") {
    const usuario = texto.replace(/^@/, "");
    if (!/^[\w.]+$/.test(usuario)) throw new Error("Escribí solo el usuario de Instagram, por ejemplo @china_mia_3.");
    return `https://www.instagram.com/${usuario}/`;
  }
  if (!/^https:\/\/[^\s]+\.[^\s]+$/.test(escrito)) throw new Error("Falta el link completo, que empieza con https://");
  return escrito;
};
// Cada contacto tiene un id para poder elegirlo en los productos
const idNuevo = () => `c${crypto.randomUUID().slice(0, 8)}`;
const editarContacto = (i) => {
  const nuevo = i === undefined;
  const c = estado.local.contactos[i] || { red: "WhatsApp", de: [], secciones: [] };
  editar({
    titulo: nuevo ? "Agregar contacto" : "Editar contacto",
    campos: [
      { id: "red", tipo: "lista", texto: "Tipo", valor: c.red, opciones: Object.fromEntries(REDES.map((r) => [r, r])) },
      { id: "texto", tipo: "texto", texto: "Número o usuario", valor: c.texto, obligatorio: true },
      { id: "enlace", tipo: "texto", texto: "Link", valor: /^(Facebook|Otro)$/.test(c.red) ? c.enlace : "", ayuda: "Solo para Facebook u Otro. En los demás se arma solo." },
      { id: "de", tipo: "texto", texto: "De quién es", valor: c.de.join(", "), ayuda: "Si es de varios, separalos con comas." },
      { id: "secciones", tipo: "tildes", texto: "Aparece en los productos de", ayuda: "Salvo en los productos donde elegiste los contactos a mano.", valor: estado.catalogo.filter((s) => atiende(c, s)).map((s) => s.id), opciones: Object.fromEntries(estado.catalogo.map((s) => [s.id, s.titulo])) },
    ],
    guardar: (v) => {
      const listo = { id: c.id || idNuevo(), ...v, enlace: enlaceDe(v.red, v.texto, v.enlace), de: v.de.split(",").map((t) => t.trim()).filter(Boolean) };
      const antes = { ...c, secciones: estado.catalogo.filter((s) => atiende(c, s)).map((s) => s.id) };
      const cambios = diferencias(antes, listo, { red: "tipo", texto: "número o usuario", enlace: "link", de: "de quién es", secciones: "secciones donde aparece" });
      return cambiar((d) => {
        if (nuevo) d.local.contactos.push(listo);
        else d.local.contactos[i] = listo;
      }, "Contacto guardado. Ya se ve en la página.", nuevo ? `Se agregó el contacto ${nombreContacto(listo)}` : anotarEdicion(`el contacto ${nombreContacto(listo)}`, cambios));
    },
  });
};

/* ---------- Borrar y ordenar ---------- */
const borrar = (que, aviso, anotacion, accion) => editar({
  titulo: `¿Borrar “${que}”?`,
  boton: "Borrar",
  campos: [{ tipo: "aviso", texto: `${aviso} Si te equivocás, podés tocar “Deshacer” antes de hacer otro cambio.` }],
  guardar: () => cambiar(accion, "Borrado.", anotacion),
});
const mover = (lista, i, paso) => { lista.splice(i + paso, 0, lista.splice(i, 1)[0]); };

/* ---------- Pantalla principal ---------- */
const boton = (accion, texto, datos = "", clase = "claro") => `<button type="button" class="boton ${clase}" data-accion="${accion}" ${datos}>${texto}</button>`;
const flechas = (accion, i, total, que, datos) =>
  boton(accion, "↑", `${datos} data-paso="-1" aria-label="Subir ${seguro(que)}"${i === 0 ? " disabled" : ""}`, "claro mover") +
  boton(accion, "↓", `${datos} data-paso="1" aria-label="Bajar ${seguro(que)}"${i === total - 1 ? " disabled" : ""}`, "claro mover");

const dibujarPanel = () => {
  const { local, catalogo } = estado;
  $("deshacer").hidden = !anterior;
  $("panel").innerHTML = `
    <section class="bloque">
      <div class="bloque-titulo"><h2>Datos generales</h2>${boton("local", "Editar")}</div>
      <p class="intro">Título, frase, logos, dirección y horarios.</p>
    </section>
    <section class="bloque">
      <h2>Contactos</h2>
      <ul class="filas sin-foto">${local.contactos.map((c, i) => `
        <li><div><strong>${seguro(c.red)}${c.de.length ? ` de ${seguro(c.de.join(" y "))}` : ""}</strong><span>${seguro(c.texto)}</span></div>
          <div class="controles">${boton("contacto", "Editar", `data-i="${i}"`)}${boton("borrar-contacto", "Borrar", `data-i="${i}"`)}${flechas("mover-contacto", i, local.contactos.length, c.texto, `data-i="${i}"`)}</div></li>`).join("")}
      </ul>
      ${boton("contacto", "Agregar contacto", "", "")}
    </section>
    ${catalogo.map((s, n) => `
    <section class="bloque">
      <div class="bloque-titulo"><h2>${seguro(s.titulo)}</h2>
        <div class="controles">${boton("seccion", "Editar sección", `data-s="${n}"`)}${boton("borrar-seccion", "Borrar", `data-s="${n}"${catalogo.length === 1 ? " disabled" : ""}`)}${flechas("mover-seccion", n, catalogo.length, s.titulo, `data-s="${n}"`)}</div></div>
      <ul class="filas">${s.productos.map((p, i) => `
        <li>${marco(p.foto, { entera: p.entera })}<div><strong>${seguro(p.nombre)}</strong><span>${seguro(p.precio || "Consultar precio")}</span></div>
          <div class="controles">${boton("producto", "Editar", `data-s="${n}" data-i="${i}"`)}${boton("borrar-producto", "Borrar", `data-s="${n}" data-i="${i}"`)}${flechas("mover-producto", i, s.productos.length, p.nombre, `data-s="${n}" data-i="${i}"`)}</div></li>`).join("")}
      </ul>
      ${boton("producto", "Agregar producto", `data-s="${n}"`, "")}
    </section>`).join("")}
    ${boton("seccion", "Agregar sección", "", "")}`;
  cargarFotos($("panel"));
};

const numero = (texto) => (texto === undefined ? undefined : Number(texto));
$("panel").addEventListener("click", (e) => {
  const tocado = e.target.closest("[data-accion]");
  if (!tocado) return;
  const [s, i, paso] = [tocado.dataset.s, tocado.dataset.i, tocado.dataset.paso].map(numero);
  const seccion = estado.catalogo[s];
  ({
    local: editarLocal,
    contacto: () => editarContacto(i),
    seccion: () => editarSeccion(s),
    producto: () => editarProducto(s, i),
    "borrar-contacto": () => borrar(estado.local.contactos[i].texto, "Deja de aparecer en la página.", `Se borró el contacto ${nombreContacto(estado.local.contactos[i])}`, (d) => {
      const [{ id }] = d.local.contactos.splice(i, 1);
      for (const p of d.catalogo.flatMap((x) => x.productos)) {
        p.contactos = p.contactos?.filter((c) => c !== id);
        if (!p.contactos?.length) delete p.contactos;
      }
    }),
    "borrar-seccion": () => borrar(seccion.titulo, `Se borra la sección con sus ${seccion.productos.length} productos.`, `Se borró la sección “${seccion.titulo}” con ${seccion.productos.length} productos`, (d) => d.catalogo.splice(s, 1)),
    "borrar-producto": () => borrar(seccion.productos[i].nombre, "Deja de aparecer en la página.", `Se borró el producto “${seccion.productos[i].nombre}” de ${seccion.titulo}`, (d) => d.catalogo[s].productos.splice(i, 1)),
    "mover-contacto": () => cambiarYa((d) => mover(d.local.contactos, i, paso), "Orden guardado.", "Se cambió el orden de los contactos"),
    "mover-seccion": () => cambiarYa((d) => mover(d.catalogo, s, paso), "Orden guardado.", "Se cambió el orden de las secciones"),
    "mover-producto": () => cambiarYa((d) => mover(d.catalogo[s].productos, i, paso), "Orden guardado.", `Se cambió el orden de los productos de ${seccion.titulo}`),
  })[tocado.dataset.accion]();
});
$("deshacer").addEventListener("click", () => editar({
  titulo: "¿Deshacer el último cambio?",
  boton: "Deshacer",
  campos: [{ tipo: "aviso", texto: "La página vuelve a quedar como estaba antes del último cambio guardado." }],
  guardar: async () => { await guardar(structuredClone(anterior), "Se deshizo el último cambio"); avisar("Listo, volvió a como estaba antes."); },
}));

/* ---------- Inicio ---------- */
const abrirPanel = async () => {
  const llave = await permiso();
  const [actual, previo] = await Promise.all([leerCatalogo("actual"), leerCatalogo("anterior", llave)]);
  estado = actual?.datos || structuredClone(DATOS);  // la primera vez arranca con lo que ya tiene la página
  estado.local.contactos.forEach((c) => { c.id ??= idNuevo(); });  // los de antes no tenían; se guarda con el próximo cambio
  version = actual?.version;
  anterior = previo?.datos;
  $("entrada").hidden = true;
  $("acciones").hidden = false;
  dibujarPanel();
};
if (!sesion) cerrarSesion();
else {
  abrirPanel().catch((e) => {
    if (e instanceof SinSesion) return cerrarSesion(e.message);
    $("panel").innerHTML = `<section class="bloque"><h2>No se pudo abrir el panel</h2><p>Revisá la conexión a internet y recargá la página.</p><p class="ayuda">${seguro(e.message)}</p></section>`;
    $("acciones").hidden = false;
  });
}
