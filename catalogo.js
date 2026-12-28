// Arma la página con el catálogo del panel de administrador (o con datos.js si la nube no responde).

let LOCAL, CATALOGO;  // lo que se está mostrando ahora
const enlace = (url, texto) => `<a href="${seguro(url)}">${seguro(texto)}</a>`;
const fila = (titulo, valor) => `<div><dt>${seguro(titulo)}</dt><dd>${valor}</dd></div>`;
const canal = (c, titulo, url = c.enlace) =>
  `<a class="canal" href="${seguro(url)}" target="_blank" rel="noopener"><strong>${seguro(titulo)}</strong>${seguro(c.texto)}</a>`;
const pendiente = (texto) => `<span class="pendiente">${texto}</span>`;

const foto = (p) => `<img ${fuente(p.foto)} alt="${seguro(p.nombre)}" loading="lazy">`;
const precio = (p) => `<p class="precio">${p.precio ? seguro(p.precio) : pendiente("Consultar precio")}</p>`;

const producto = (p) => `
  <li${p.destacado ? ' class="destacado"' : ""}>
    <div class="imagen${p.entera ? " entera" : ""}">${foto(p)}</div>
    <div class="datos">
      <h3><button type="button" class="abrir" aria-haspopup="dialog">${seguro(p.nombre)}</button></h3>
      <p>${seguro(p.detalle)}</p>
      ${p.gustos?.length ? `<p class="gustos">${p.gustos.length} gustos</p>` : ""}
      ${precio(p)}
    </div>
  </li>`;
// Botón grande con foto que lleva a una sección
const acceso = (s) => `
  <a class="acceso" href="#${s.id}">
    <img ${fuente(s.portada)} alt="">
    <span><strong>${seguro(s.titulo)}</strong>${seguro(s.intro)}</span>
  </a>`;

const seccion = (s) => `
  <section class="categoria${s.apaisada ? " apaisada" : ""}" id="${s.id}">
    <div class="ancho">
      <div class="encabezado">
        <img ${fuente(s.logo)} alt="Logo de ${seguro(s.marca)}">
        <div>
          <p class="de">${seguro(s.marca)}</p>
          <h2 tabindex="-1">${seguro(s.titulo)}</h2>
          <p class="intro">${seguro(s.intro)}</p>
        </div>
      </div>
      <ul class="productos">${s.productos.map(producto).join("")}</ul>
      ${CATALOGO.length > 1 ? `<h3 class="seguir">Seguí mirando</h3>` : ""}
      <nav class="accesos" aria-label="Otras secciones">${CATALOGO.filter((o) => o !== s).map(acceso).join("")}</nav>
    </div>
  </section>`;

const dibujar = (datos) => {
  ({ local: LOCAL, catalogo: CATALOGO } = datos);
  document.querySelectorAll("[data-dato]").forEach((el) => { el.textContent = LOCAL[el.dataset.dato]; });
  document.title = `Catálogo | ${LOCAL.nombre}`;
  document.getElementById("logos").innerHTML = LOCAL.logos.map((l) => `<img ${fuente(l)} alt="" width="500" height="500">`).join("");
  document.querySelectorAll(".barra nav a:not(:last-child)").forEach((a) => a.remove());
  document.querySelector(".barra nav").insertAdjacentHTML("afterbegin", CATALOGO.map((s) => enlace(`#${s.id}`, s.corto || s.titulo)).join(""));
  document.getElementById("accesos").innerHTML = CATALOGO.map(acceso).join("");
  document.getElementById("catalogo").innerHTML = CATALOGO.map(seccion).join("");
  document.getElementById("datos-contacto").innerHTML =
    LOCAL.contactos.map((c) => canal(c, c.de.length ? `${c.red} de ${c.de.join(" y ")}` : c.red)).join("");

  const lugar = encodeURIComponent(LOCAL.punto || LOCAL.direccion);
  document.getElementById("datos-local").innerHTML =
    fila("Dirección", LOCAL.direccion
      ? `${seguro(LOCAL.direccion)}<br>${enlace(`https://www.google.com/maps/search/?api=1&query=${lugar}`, "Abrir en Google Maps")}`
      : pendiente("Consultanos por mensaje")) +
    fila("Horarios", LOCAL.horarios ? seguro(LOCAL.horarios) : pendiente("Consultanos por mensaje"));

  const mapa = document.getElementById("mapa");
  mapa.hidden = !LOCAL.direccion;
  mapa.innerHTML = LOCAL.direccion
    ? `<iframe title="Mapa del local" loading="lazy" src="https://www.google.com/maps?q=${lugar}&z=16&hl=es&output=embed"></iframe>`
    : "";
  mostrar();
  cargarFotos();
};

// Pantallas: la entrada, una por sección y la de contacto. La dirección (#miga, #comida...) dice cuál se ve.
const mostrar = () => {
  const destino = location.hash.slice(1).replace("ubicacion", "contacto");  // enlaces viejos a #ubicacion
  const seccion = CATALOGO.find((s) => s.id === destino);
  const vista = seccion || destino === "contacto" ? destino : "inicio";
  document.body.dataset.vista = vista;
  document.body.style.setProperty("--fondo", seccion?.fondo || "");
  document.getElementById("inicio").hidden = vista !== "inicio";
  document.getElementById("contacto").hidden = vista === "inicio";
  document.getElementById("pie").hidden = vista === "inicio";
  document.querySelectorAll(".categoria").forEach((el) => { el.hidden = el.id !== vista; });
  document.querySelectorAll(".barra nav a").forEach((a) => {
    if (a.hash === `#${destino}`) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
};
window.addEventListener("hashchange", () => {
  mostrar();
  window.scrollTo({ top: 0, behavior: "instant" });
  document.querySelector(".categoria:not([hidden]) h2")?.focus({ preventScroll: true });
});

// Ventana de cada producto
const ventana = document.getElementById("ventana");
const contenido = document.getElementById("ventana-contenido");

// Con esto el botón "atrás" del celular cierra la ventana en vez de salir de la página.
// El navegador tarda un momento en volver: "volviendo" evita cerrar otro producto abierto mientras tanto.
let volviendo = false;
const anotar = () => history.pushState({ ventana: true }, "");

const contacto = (c, p) => {
  const mensaje = c.red === "WhatsApp" ? `?text=${encodeURIComponent(`¡Hola! Quería consultar por: ${p.nombre}`)}` : "";
  return canal(c, c.red, c.enlace + mensaje);
};

const abrir = (p, seccion) => {
  const propios = LOCAL.contactos.filter((c) => atiende(c, seccion));
  const contactos = propios.length ? propios : LOCAL.contactos;
  contenido.innerHTML = `
    <div class="ficha">
      <div class="ficha-foto">${foto(p)}</div>
      <div class="ficha-datos">
        <h2 id="ventana-titulo">${seguro(p.nombre)}</h2>
        <p>${seguro(p.detalle)}</p>
        ${p.gustos?.length ? `<h3>Gustos</h3><ul class="lista-gustos">${p.gustos.map((g) => `<li>${seguro(g)}</li>`).join("")}</ul>` : ""}
        ${precio(p)}
      </div>
    </div>
    <div class="ficha-contacto">
      <h3>Contacto de ${seguro(seccion.marca)}</h3>
      <p>Escribinos para pedirlo o consultar.</p>
      ${contactos.map((c) => contacto(c, p)).join("")}
    </div>`;
  cargarFotos(contenido);
  ventana.showModal();
  contenido.scrollTop = 0;
  if (!history.state?.ventana) anotar();
};

document.getElementById("catalogo").addEventListener("click", (e) => {
  const boton = e.target.closest(".abrir");
  if (!boton) return;
  const zona = boton.closest(".categoria");
  const s = CATALOGO.find((o) => o.id === zona.id);
  abrir(s.productos[[...zona.querySelectorAll(".abrir")].indexOf(boton)], s);
});
document.getElementById("cerrar").addEventListener("click", () => ventana.close());
ventana.addEventListener("click", (e) => { if (e.target === ventana) ventana.close(); });
ventana.addEventListener("close", () => {
  if (ventana.open || volviendo || !history.state?.ventana) return;
  volviendo = true;
  history.back();
});
window.addEventListener("popstate", () => {
  if (volviendo) {
    volviendo = false;
    if (ventana.open) anotar();
  } else if (ventana.open) {
    ventana.close();
  }
});

// Carga: primero la última copia guardada en este navegador, y después lo que haya en la nube.
// En la primera visita espera un momento a la nube; si tarda o falla, usa datos.js y se actualiza cuando responda.
(async () => {
  let mostrado = "";
  const mostrarDatos = (datos) => {
    const texto = JSON.stringify(datos);
    if (texto === mostrado) return true;
    try {
      dibujar(datos);
      mostrado = texto;
      return true;
    } catch (e) {
      console.error(e);
      return false;
    }
  };
  const nube = leerCatalogo().catch((e) => { console.warn("Sin conexión con el catálogo:", e.message); return null; });

  let copia = null;
  try { copia = JSON.parse(localStorage.getItem("catalogo")); } catch { /* sin copia */ }
  if (!copia) {
    const espera = new Promise((listo) => { setTimeout(listo, 2500); });
    copia = (await Promise.race([nube, espera]))?.datos;
  }
  if (!copia || !mostrarDatos(copia)) mostrarDatos(DATOS);

  const nuevo = await nube;
  if (nuevo && mostrarDatos(nuevo.datos)) {
    try { localStorage.setItem("catalogo", JSON.stringify(nuevo.datos)); } catch { /* sin espacio */ }
  }
})();
