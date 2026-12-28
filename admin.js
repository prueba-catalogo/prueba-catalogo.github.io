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

const cerrarSesion = (motivo = "") => {
  sesion = null;
  localStorage.removeItem("sesion");
  if ($("editor").open) $("editor").close();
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
const fotosDe = (datos) => new Set((JSON.stringify(datos ?? null).match(/"nube:[\w-]+"/g) || []).map((r) => r.slice(6, -1)));
const nombre = (ruta) => `${DOCUMENTOS}/${ruta}`;

let guardando = false;
const guardar = async (nuevo, fotosNuevas = {}) => {
  if (guardando) throw new Error("Esperá a que termine de guardar el cambio anterior.");
  guardando = true;
  try {
    const documento = (cual, datos) => ({ update: { name: nombre(`catalogo/${cual}`), fields: { json: { stringValue: JSON.stringify(datos) } } } });
    // Se conservan las fotos del catálogo nuevo y del anterior, para poder deshacer
    const enUso = new Set([...fotosDe(nuevo), ...fotosDe(estado)]);
    const writes = [
      { ...documento("actual", nuevo), currentDocument: version ? { updateTime: version } : { exists: false } },
      documento("anterior", estado),
      ...Object.entries(fotosNuevas).map(([id, datos]) => ({ update: { name: nombre(`fotos/${id}`), fields: { datos: { stringValue: datos } } } })),
      ...[...fotosDe(anterior)].filter((id) => !enUso.has(id)).map((id) => ({ delete: nombre(`fotos/${id}`) })),
    ];
    const r = await pedir(`${FIRESTORE}${DOCUMENTOS}:commit`, JSON.stringify({ writes }), { ...json, Authorization: `Bearer ${await permiso()}` });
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

// Aplica un cambio sobre una copia: si falla al guardar, no se pierde nada
const cambiar = async (accion, mensaje, fotosNuevas) => {
  const copia = structuredClone(estado);
  accion(copia);
  await guardar(copia, fotosNuevas);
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
    for (const calidad of [0.85, 0.75, 0.65]) {
      const datos = lienzo.toDataURL("image/jpeg", calidad);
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
  if (c.tipo === "foto") return `<div class="campo">${seguro(c.texto)}${ayuda}<div class="campo-foto">
    <img ${c.valor ? fuente(c.valor) : `src="${VACIA}"`} alt="" data-vista-previa="${c.id}">
    <span class="boton claro">Elegir foto<input type="file" accept="image/jpeg,image/png,image/webp" aria-label="Elegir ${seguro(c.texto)}" data-foto="${c.id}"></span></div></div>`;
  return `<label>${seguro(c.texto)}${ayuda}${controles[c.tipo](c)}</label>`;
};

let alGuardar = null;
const editar = ({ titulo, campos, boton = "Guardar", guardar: accion }) => {
  const elegidas = {};  // fotos nuevas de este formulario
  const pendientes = new Set();
  $("editor-titulo").textContent = titulo;
  $("editor-campos").innerHTML = campos.map(dibujarCampo).join("");
  $("editor-error").textContent = "";
  $("editor-guardar").textContent = boton;
  $("editor-guardar").disabled = false;
  cargarFotos($("editor-campos"));
  $("editor-campos").querySelectorAll("[data-foto]").forEach((entrada) => {
    const id = entrada.dataset.foto;
    entrada.addEventListener("change", async () => {
      if (!entrada.files[0]) return;
      $("editor-error").textContent = "";
      const trabajo = achicar(entrada.files[0]);
      pendientes.add(trabajo);
      try {
        elegidas[id] = await trabajo;
        const previa = $("editor-campos").querySelector(`[data-vista-previa="${id}"]`);
        if (previa) { vigia.unobserve(previa); previa.src = elegidas[id]; }
      } catch (e) {
        $("editor-error").textContent = e.message;
      } finally {
        pendientes.delete(trabajo);
      }
    });
  });

  alGuardar = async () => {
    await Promise.allSettled([...pendientes]);
    const datos = new FormData($("editor-form"));
    const valores = {};
    const fotosNuevas = {};
    for (const c of campos) {
      if (c.tipo === "aviso") continue;
      if (c.tipo === "tilde") valores[c.id] = datos.has(c.id);
      else if (c.tipo === "tildes") valores[c.id] = datos.getAll(c.id);
      else if (c.tipo === "foto") {
        valores[c.id] = c.valor || "";
        if (elegidas[c.id]) {
          const id = crypto.randomUUID();
          fotosNuevas[id] = elegidas[c.id];
          valores[c.id] = `nube:${id}`;
        }
      } else valores[c.id] = datos.get(c.id).replace(/\r/g, "").trim();
      if (c.obligatorio && !valores[c.id].length) throw new Error(c.tipo === "foto" ? "Falta elegir la foto." : `Falta completar: ${c.texto}.`);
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

/* ---------- Productos ---------- */
const editarProducto = (s, i) => {
  const p = estado.catalogo[s].productos[i] || {};
  const nuevo = i === undefined;
  editar({
    titulo: nuevo ? "Agregar producto" : "Editar producto",
    campos: [
      { id: "foto", tipo: "foto", texto: "Foto", valor: p.foto, obligatorio: true },
      { id: "nombre", tipo: "texto", texto: "Nombre", valor: p.nombre, obligatorio: true },
      { id: "detalle", tipo: "parrafo", texto: "Descripción", valor: p.detalle },
      { id: "precio", tipo: "texto", texto: "Precio", valor: p.precio, ayuda: "Si escribís solo el número, como 9000, se guarda como $9.000. También podés poner $25.000 la docena. Si queda vacío, la página dice “Consultar precio”." },
      { id: "gustos", tipo: "parrafo", texto: "Gustos", valor: (p.gustos || []).join("\n"), filas: 4, ayuda: "Uno por renglón. Si no tiene, dejalo vacío." },
      { id: "seccion", tipo: "lista", texto: "Sección", valor: s, opciones: { ...estado.catalogo.map((o) => o.titulo) } },
      { id: "entera", tipo: "tilde", texto: "Mostrar la foto completa, sin recortar", valor: p.entera },
      { id: "destacado", tipo: "tilde", texto: "Destacar: ocupa el doble de ancho", valor: p.destacado },
    ],
    guardar: ({ seccion, gustos, ...v }, fotosNuevas) => cambiar((d) => {
      const listo = limpiar({ ...p, ...v, precio: emprolijarPrecio(v.precio), gustos: renglones(gustos) });
      if (!listo.gustos.length) delete listo.gustos;
      const destino = Number(seccion);
      if (!nuevo && destino === s) d.catalogo[s].productos[i] = listo;
      else {
        if (!nuevo) d.catalogo[s].productos.splice(i, 1);
        d.catalogo[destino].productos.push(listo);
      }
    }, nuevo ? "Producto agregado. Ya se ve en la página." : "Producto guardado. Ya se ve en la página.", fotosNuevas),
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
      { id: "portada", tipo: "foto", texto: "Foto del botón de la entrada", valor: o.portada, obligatorio: true },
      { id: "logo", tipo: "foto", texto: "Logo", valor: o.logo, obligatorio: true },
      { id: "fondo", tipo: "lista", texto: "Color de fondo", valor: o.fondo, opciones: FONDOS },
      { id: "apaisada", tipo: "tilde", texto: "Fotos más anchas que altas", valor: o.apaisada },
    ],
    guardar: (v, fotosNuevas) => cambiar((d) => {
      // Los contactos quedan atados a la sección y no a la marca, así se puede cambiar la marca sin perderlos
      for (const c of d.local.contactos) c.secciones ??= d.catalogo.filter((x) => atiende(c, x)).map((x) => x.id);
      const lista = limpiar({ ...o, ...v });
      if (!lista.corto) delete lista.corto;
      if (nuevo) d.catalogo.push(lista);
      else d.catalogo[s] = lista;
    }, nuevo ? "Sección agregada. Ahora elegí en Contactos quién la atiende." : "Sección guardada. Ya se ve en la página.", fotosNuevas),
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
      ...l.logos.map((valor, i) => ({ id: `logo${i}`, tipo: "foto", texto: `Logo ${i + 1}`, valor, obligatorio: true })),
      { id: "horarios", tipo: "parrafo", texto: "Horarios", valor: l.horarios },
      { id: "direccion", tipo: "parrafo", texto: "Dirección", valor: l.direccion },
      { id: "punto", tipo: "texto", texto: "Punto exacto en el mapa", valor: l.punto, ayuda: "Si el local se muda, borrá esto: el mapa va a buscar la dirección nueva." },
    ],
    guardar: (v, fotosNuevas) => cambiar((d) => {
      const logos = l.logos.map((_, i) => v[`logo${i}`]);
      const { nombre: titulo, bajada, horarios, direccion, punto } = v;
      Object.assign(d.local, { nombre: titulo, bajada, horarios, direccion, punto, logos });
    }, "Datos guardados. Ya se ven en la página.", fotosNuevas),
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
      { id: "secciones", tipo: "tildes", texto: "Aparece en los productos de", valor: estado.catalogo.filter((s) => atiende(c, s)).map((s) => s.id), opciones: Object.fromEntries(estado.catalogo.map((s) => [s.id, s.titulo])) },
    ],
    guardar: (v) => {
      const listo = { ...v, enlace: enlaceDe(v.red, v.texto, v.enlace), de: v.de.split(",").map((t) => t.trim()).filter(Boolean) };
      return cambiar((d) => {
        if (nuevo) d.local.contactos.push(listo);
        else d.local.contactos[i] = listo;
      }, "Contacto guardado. Ya se ve en la página.");
    },
  });
};

/* ---------- Borrar y ordenar ---------- */
const borrar = (que, aviso, accion) => editar({
  titulo: `¿Borrar “${que}”?`,
  boton: "Borrar",
  campos: [{ tipo: "aviso", texto: `${aviso} Si te equivocás, podés tocar “Deshacer” antes de hacer otro cambio.` }],
  guardar: () => cambiar(accion, "Borrado."),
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
        <li><img ${fuente(p.foto)} alt=""><div><strong>${seguro(p.nombre)}</strong><span>${seguro(p.precio || "Consultar precio")}</span></div>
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
    "borrar-contacto": () => borrar(estado.local.contactos[i].texto, "Deja de aparecer en la página.", (d) => d.local.contactos.splice(i, 1)),
    "borrar-seccion": () => borrar(seccion.titulo, `Se borra la sección con sus ${seccion.productos.length} productos.`, (d) => d.catalogo.splice(s, 1)),
    "borrar-producto": () => borrar(seccion.productos[i].nombre, "Deja de aparecer en la página.", (d) => d.catalogo[s].productos.splice(i, 1)),
    "mover-contacto": () => cambiarYa((d) => mover(d.local.contactos, i, paso), "Orden guardado."),
    "mover-seccion": () => cambiarYa((d) => mover(d.catalogo, s, paso), "Orden guardado."),
    "mover-producto": () => cambiarYa((d) => mover(d.catalogo[s].productos, i, paso), "Orden guardado."),
  })[tocado.dataset.accion]();
});
$("deshacer").addEventListener("click", () => editar({
  titulo: "¿Deshacer el último cambio?",
  boton: "Deshacer",
  campos: [{ tipo: "aviso", texto: "La página vuelve a quedar como estaba antes del último cambio guardado." }],
  guardar: async () => { await guardar(structuredClone(anterior)); avisar("Listo, volvió a como estaba antes."); },
}));

/* ---------- Inicio ---------- */
const abrirPanel = async () => {
  const llave = await permiso();
  const [actual, previo] = await Promise.all([leerCatalogo("actual"), leerCatalogo("anterior", llave)]);
  estado = actual?.datos || structuredClone(DATOS);  // la primera vez arranca con lo que ya tiene la página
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
