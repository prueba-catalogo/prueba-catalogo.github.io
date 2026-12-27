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
document.getElementById("catalogo").innerHTML = CATALOGO.map((s) => `
  <section class="categoria" id="${s.id}">
    <div class="ancho">
      <div class="encabezado">
        <img src="${seguro(s.logo)}" alt="Logo de ${seguro(s.marca)}">
        <div>
          <p class="de">${seguro(s.marca)}</p>
          <h2>${seguro(s.titulo)}</h2>
          <p class="intro">${seguro(s.intro)}</p>
        </div>
      </div>
      <ul class="productos">${s.productos.map(producto).join("")}</ul>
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
