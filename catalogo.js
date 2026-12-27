// Arma la página con lo que hay en datos.js. No hace falta editar este archivo.

const seguro = (texto) => String(texto).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const enlace = (url, texto) => `<a href="${seguro(url)}">${seguro(texto)}</a>`;
const fila = (titulo, valor) => `<div><dt>${seguro(titulo)}</dt><dd>${valor}</dd></div>`;
const pendiente = (texto) => `<span class="pendiente">${texto}</span>`;

document.querySelectorAll("[data-dato=nombre]").forEach((el) => { el.textContent = LOCAL.nombre; });
document.title = `Catálogo | ${LOCAL.nombre}`;

const producto = (p) => {
  const foto = `${seguro(p.foto)}?v=2`;
  return `
  <li${p.destacado ? ' class="destacado"' : ""}>
    <div class="imagen${p.entera ? " entera" : ""}"><img src="${foto}" alt="${seguro(p.nombre)}" loading="lazy"></div>
    <div class="datos">
      <h3>${seguro(p.nombre)}</h3>
      <p>${seguro(p.detalle)}</p>
      ${p.gustos ? `<details><summary>Ver ${p.gustos.length} gustos</summary>${seguro(p.gustos.join(", "))}.</details>` : ""}
      <p class="precio">${p.precio ? seguro(p.precio) : pendiente("Consultar precio")}</p>
    </div>
  </li>`;
};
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
  LOCAL.contactos.map((c) => fila(c.titulo, enlace(c.enlace, c.texto))).join("");

const lugar = encodeURIComponent(LOCAL.direccion);
document.getElementById("datos-local").innerHTML =
  fila("Dirección", LOCAL.direccion
    ? `${seguro(LOCAL.direccion)}<br>${enlace(`https://www.google.com/maps/search/?api=1&query=${lugar}`, "Abrir en Google Maps")}`
    : pendiente("Consultanos por mensaje")) +
  fila("Horarios", LOCAL.horarios ? seguro(LOCAL.horarios) : pendiente("Consultanos por mensaje"));

const mapa = document.getElementById("mapa");
if (LOCAL.direccion) {
  mapa.innerHTML = `<iframe title="Mapa del local" loading="lazy" src="https://www.google.com/maps?q=${lugar}&output=embed"></iframe>`;
} else {
  mapa.hidden = true;
}