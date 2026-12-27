// Arma la página con lo que hay en datos.js. No hace falta editar este archivo.

const seguro = (texto) => String(texto).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const enlace = (url, texto) => `<a href="${seguro(url)}">${seguro(texto)}</a>`;
const fila = (titulo, valor) => `<div><dt>${seguro(titulo)}</dt><dd>${valor}</dd></div>`;
const pendiente = (texto) => `<span class="pendiente">${texto}</span>`;

document.querySelectorAll("[data-dato=nombre]").forEach((el) => { el.textContent = LOCAL.nombre; });
document.title = `Catálogo | ${LOCAL.nombre}`;

const foto = (p) => `<img src="${seguro(p.foto)}?v=2" alt="${seguro(p.nombre)}" loading="lazy">`;
const precio = (p) => `<p class="precio">${p.precio ? seguro(p.precio) : pendiente("Consultar precio")}</p>`;

const producto = (p) => `
  <li${p.destacado ? ' class="destacado"' : ""}>
    <div class="imagen${p.entera ? " entera" : ""}">${foto(p)}</div>
    <div class="datos">
      <h3><button type="button" class="abrir" aria-haspopup="dialog">${seguro(p.nombre)}</button></h3>
      <p>${seguro(p.detalle)}</p>
      ${p.gustos ? `<p class="gustos">${p.gustos.length} gustos</p>` : ""}
      ${precio(p)}
    </div>
  </li>`;
// Botón grande con foto que lleva a una sección
const acceso = (s) => `
  <a class="acceso" href="#${s.id}">
    <img src="${seguro(s.portada)}?v=2" alt="">
    <span><strong>${seguro(s.titulo)}</strong>${seguro(s.intro)}</span>
  </a>`;
document.getElementById("accesos").innerHTML = CATALOGO.map(acceso).join("");

document.getElementById("catalogo").innerHTML = CATALOGO.map((s) => `
  <section class="categoria" id="${s.id}">
    <div class="ancho">
      <div class="encabezado">
        <img src="${seguro(s.logo)}" alt="Logo de ${seguro(s.marca)}">
        <div>
          <p class="de">${seguro(s.marca)}</p>
          <h2 tabindex="-1">${seguro(s.titulo)}</h2>
          <p class="intro">${seguro(s.intro)}</p>
        </div>
      </div>
      <ul class="productos">${s.productos.map(producto).join("")}</ul>
      <h3 class="seguir">Seguí mirando</h3>
      <nav class="accesos" aria-label="Otras secciones">${CATALOGO.filter((o) => o !== s).map(acceso).join("")}</nav>
    </div>
  </section>`).join("");

document.getElementById("datos-contacto").innerHTML =
  LOCAL.contactos.map((c) => fila(`${c.red} de ${c.de.join(" y ")}`, enlace(c.enlace, c.texto))).join("");

const lugar = encodeURIComponent(LOCAL.punto || LOCAL.direccion);
document.getElementById("datos-local").innerHTML =
  fila("Dirección", LOCAL.direccion
    ? `${seguro(LOCAL.direccion)}<br>${enlace(`https://www.google.com/maps/search/?api=1&query=${lugar}`, "Abrir en Google Maps")}`
    : pendiente("Consultanos por mensaje")) +
  fila("Horarios", LOCAL.horarios ? seguro(LOCAL.horarios) : pendiente("Consultanos por mensaje"));

const mapa = document.getElementById("mapa");
if (LOCAL.direccion) {
  mapa.innerHTML = `<iframe title="Mapa del local" loading="lazy" src="https://www.google.com/maps?q=${lugar}&z=16&hl=es&output=embed"></iframe>`;
} else {
  mapa.hidden = true;
}

// Pantallas: la entrada, una por sección y la de contacto. La dirección (#miga, #comida...) dice cuál se ve.
const mostrar = () => {
  const destino = location.hash.slice(1);
  const seccion = CATALOGO.find((s) => s.id === destino);
  const contacto = destino === "contacto" || destino === "ubicacion";
  const vista = seccion ? seccion.id : contacto ? "contacto" : "inicio";
  document.body.dataset.vista = vista;
  document.getElementById("inicio").hidden = vista !== "inicio";
  document.getElementById("cierre").hidden = vista === "inicio";
  document.getElementById("pie").hidden = vista === "inicio";
  document.querySelectorAll(".categoria").forEach((el) => { el.hidden = el.id !== vista; });
  document.querySelectorAll(".barra nav a").forEach((a) => {
    if (a.hash === `#${destino}`) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  if (contacto) document.getElementById(destino).scrollIntoView({ behavior: "instant" });
  else window.scrollTo({ top: 0, behavior: "instant" });
};
window.addEventListener("hashchange", () => {
  mostrar();
  document.querySelector(".categoria:not([hidden]) h2")?.focus({ preventScroll: true });
});
mostrar();

// Ventana de cada producto
const ventana = document.getElementById("ventana");
const contenido = document.getElementById("ventana-contenido");

// Con esto el botón "atrás" del celular cierra la ventana en vez de salir de la página.
// El navegador tarda un momento en volver: "volviendo" evita cerrar otro producto abierto mientras tanto.
let volviendo = false;
const anotar = () => history.pushState({ ventana: true }, "");

const contacto = (c, p) => {
  const mensaje = c.red === "WhatsApp" ? `?text=${encodeURIComponent(`¡Hola! Quería consultar por: ${p.nombre}`)}` : "";
  return `<a class="canal" href="${seguro(c.enlace + mensaje)}" target="_blank" rel="noopener"><strong>${seguro(c.red)}</strong>${seguro(c.texto)}</a>`;
};

const abrir = (p, seccion) => {
  const contactos = LOCAL.contactos.filter((c) => c.de.some((marca) => seccion.marca.includes(marca)));
  contenido.innerHTML = `
    <div class="ficha">
      <div class="ficha-foto">${foto(p)}</div>
      <div class="ficha-datos">
        <h2 id="ventana-titulo">${seguro(p.nombre)}</h2>
        <p>${seguro(p.detalle)}</p>
        ${p.gustos ? `<h3>Gustos</h3><ul class="lista-gustos">${p.gustos.map((g) => `<li>${seguro(g)}</li>`).join("")}</ul>` : ""}
        ${precio(p)}
      </div>
    </div>
    <div class="ficha-contacto">
      <h3>Contacto de ${seguro(seccion.marca)}</h3>
      <p>Escribinos para pedirlo o consultar.</p>
      ${contactos.map((c) => contacto(c, p)).join("")}
    </div>`;
  ventana.showModal();
  contenido.scrollTop = 0;
  if (!history.state?.ventana) anotar();
};

document.querySelectorAll(".categoria").forEach((el, s) => {
  el.querySelectorAll(".abrir").forEach((boton, i) => {
    boton.addEventListener("click", () => abrir(CATALOGO[s].productos[i], CATALOGO[s]));
  });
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
