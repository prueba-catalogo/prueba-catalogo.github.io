// Arma la página con lo que hay en datos.js. No hace falta editar este archivo.

const C = {
  pan: "#fff6e6", borde: "#efd9b8", jamon: "#f08fa6", queso: "#ffd978", tomate: "#e8685f",
  lechuga: "#a9cf8b", huevo: "#ffeaa0", rosa: "#f5a9be", rosaClaro: "#fbd3de",
  frambuesa: "#b23a67", masa: "#e9b777", masaOscura: "#cf9452", dulce: "#a9653a", blanco: "#fffdfb",
};

const svg = (contenido, alto = 150) =>
  `<svg viewBox="0 0 200 ${alto}" aria-hidden="true" focusable="false">${contenido}</svg>`;

// Sándwich de miga visto de costado: pan y rellenos intercalados.
function capas(rellenos, x, base, ancho) {
  const pan = (y) => `<rect x="${x}" y="${y}" width="${ancho}" height="17" rx="4" fill="${C.pan}" stroke="${C.borde}" stroke-width="1.5"/>`;
  let y = base - 17;
  let salida = pan(y);
  for (const r of rellenos) {
    y -= 9;
    salida += `<rect x="${x - 4}" y="${y}" width="${ancho + 8}" height="9" rx="4.5" fill="${C[r]}"/>`;
    y -= 17;
    salida += pan(y);
  }
  return salida;
}

const plato = `<ellipse cx="100" cy="122" rx="86" ry="14" fill="${C.blanco}"/><ellipse cx="100" cy="119" rx="64" ry="8" fill="${C.rosaClaro}"/>`;

const DIBUJOS = {
  torta: () => svg(`${plato}
    <rect x="50" y="62" width="100" height="56" rx="6" fill="${C.pan}"/>
    <rect x="50" y="86" width="100" height="9" fill="${C.frambuesa}"/>
    <rect x="45" y="48" width="110" height="24" rx="12" fill="${C.rosa}"/>
    <path d="M56 66v14M78 66v24M100 66v12M122 66v22M144 66v13" stroke="${C.rosa}" stroke-width="13" stroke-linecap="round"/>
    <circle cx="72" cy="42" r="8" fill="${C.frambuesa}"/><circle cx="100" cy="40" r="8" fill="${C.frambuesa}"/><circle cx="128" cy="42" r="8" fill="${C.frambuesa}"/>`),
  lemonpie: () => svg(`${plato}
    <path d="M42 84h116l-9 34H51z" fill="${C.masa}"/>
    <rect x="42" y="70" width="116" height="16" rx="3" fill="${C.queso}"/>
    <path d="M40 72q-2-18 16-18 2-16 18-14 8-16 26-12 18-4 26 12 16-2 18 14 18 0 16 18z" fill="${C.blanco}"/>
    <path d="M62 52q6-8 12-6M94 38q8-5 14 0M128 48q7-1 10 5" stroke="${C.masa}" stroke-width="4" stroke-linecap="round" fill="none"/>`),
  alfajor: () => {
    const uno = (x, y) => `<rect x="${x}" y="${y}" width="72" height="14" rx="7" fill="${C.pan}" stroke="${C.borde}" stroke-width="1.5"/>
      <rect x="${x + 2}" y="${y + 13}" width="68" height="12" rx="5" fill="${C.dulce}"/>
      <path d="M${x + 8} ${y + 19}h56" stroke="${C.blanco}" stroke-width="4" stroke-dasharray="1 8" stroke-linecap="round"/>
      <rect x="${x}" y="${y + 24}" width="72" height="14" rx="7" fill="${C.pan}" stroke="${C.borde}" stroke-width="1.5"/>`;
    return svg(plato + uno(26, 80) + uno(102, 80) + uno(64, 41));
  },
  cupcake: () => svg(`${plato}
    <path d="M62 76h76l-10 42H72z" fill="${C.frambuesa}"/>
    <path d="M78 80l5 36M100 80v36M122 80l-5 36" stroke="${C.rosa}" stroke-width="4"/>
    <rect x="52" y="60" width="96" height="22" rx="11" fill="${C.rosa}"/>
    <rect x="63" y="43" width="74" height="22" rx="11" fill="${C.rosaClaro}"/>
    <rect x="77" y="27" width="46" height="21" rx="10.5" fill="${C.rosa}"/>
    <circle cx="100" cy="22" r="8" fill="${C.frambuesa}"/>`),
  jamonQueso: () => svg(plato + capas(["jamon", "queso"], 40, 118, 120)),
  jamonTomate: () => svg(plato + capas(["jamon", "tomate"], 40, 118, 120)),
  huevoLechuga: () => svg(plato + capas(["huevo", "lechuga"], 40, 118, 120)),
  surtidos: () => svg(plato + capas(["jamon", "queso"], 22, 118, 70) + capas(["tomate", "lechuga", "huevo"], 108, 118, 70)),
  empanada: () => {
    const una = (x, y) => `<g transform="translate(${x} ${y})"><path d="M0 44a44 44 0 0 1 88 0q0 6-6 6H6q-6 0-6-6z" fill="${C.masa}"/>
      <path d="M7 41a37 37 0 0 1 74 0" fill="none" stroke="${C.masaOscura}" stroke-width="5" stroke-dasharray="7 6"/></g>`;
    return svg(plato + una(56, 32) + una(12, 69) + una(100, 69));
  },
  tarta: () => svg(`${plato}
    <path d="M34 76h132l-14 42H48z" fill="${C.masa}"/>
    <path d="M56 80l6 36M78 80l3 36M100 80v36M122 80l-3 36M144 80l-6 36" stroke="${C.masaOscura}" stroke-width="3"/>
    <ellipse cx="100" cy="74" rx="70" ry="20" fill="${C.masa}"/><ellipse cx="100" cy="72" rx="58" ry="14" fill="${C.lechuga}"/>
    <ellipse cx="80" cy="70" rx="11" ry="4" fill="${C.huevo}"/><ellipse cx="116" cy="68" rx="11" ry="4" fill="${C.huevo}"/><ellipse cx="100" cy="79" rx="11" ry="4" fill="${C.huevo}"/>`),
  pizza: () => svg(`<circle cx="100" cy="75" r="62" fill="${C.masa}"/><circle cx="100" cy="75" r="53" fill="${C.tomate}"/><circle cx="100" cy="75" r="48" fill="${C.queso}"/>
    <path d="M100 13v124M46 44l108 62M154 44L46 106" stroke="${C.masaOscura}" stroke-width="2"/>
    ${[[82, 45], [118, 45], [132, 75], [118, 105], [82, 105], [68, 75]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7" fill="#7f9a55"/><circle cx="${x}" cy="${y}" r="2.5" fill="${C.queso}"/>`).join("")}`),
  milanesa: () => svg(`<circle cx="100" cy="75" r="66" fill="${C.blanco}"/><circle cx="100" cy="75" r="54" fill="${C.rosaClaro}"/>
    <path d="M58 60q10-24 38-20 26 2 24 28-2 28-30 38-26 8-34-14-4-16 2-32z" fill="${C.masaOscura}"/>
    <path d="M70 62h.1M86 54h.1M102 62h.1M78 78h.1M96 78h.1M74 94h.1M90 92h.1" stroke="${C.queso}" stroke-width="6" stroke-linecap="round"/>
    <path d="M122 60q18-4 22 14 2 20-14 28-16 4-20-8 14-14 12-34z" fill="${C.huevo}"/>`),
};

const seguro = (texto) => String(texto).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const pendiente = (texto) => `<span class="pendiente">${texto}</span>`;

document.querySelectorAll("[data-dato=nombre]").forEach((el) => { el.textContent = LOCAL.nombre; });
document.title = `${LOCAL.nombre} | Catálogo`;

document.getElementById("dibujo-portada").innerHTML =
  svg(`<ellipse cx="100" cy="188" rx="94" ry="11" fill="${C.blanco}"/>` + capas(["jamon", "queso", "lechuga", "tomate", "huevo"], 36, 186, 128), 202);

document.getElementById("catalogo").innerHTML = CATALOGO.map((seccion) => `
  <section class="categoria" id="${seccion.id}">
    <div class="ancho">
      <h2>${seguro(seccion.titulo)}</h2>
      <p class="intro">${seguro(seccion.intro)}</p>
      <ul class="productos">
        ${seccion.productos.map((p) => `
          <li>
            <div class="imagen">${p.foto ? `<img src="${seguro(p.foto)}" alt="${seguro(p.nombre)}" loading="lazy">` : DIBUJOS[p.dibujo]()}</div>
            <h3>${seguro(p.nombre)}</h3>
            <p>${seguro(p.detalle)}</p>
            <p class="precio">${p.precio ? seguro(p.precio) : pendiente("Precio a completar")}</p>
          </li>`).join("")}
      </ul>
    </div>
  </section>`).join("");

const fila = (titulo, valor) => `<div><dt>${titulo}</dt><dd>${valor}</dd></div>`;
const enlace = (url, texto) => `<a href="${seguro(url)}">${seguro(texto)}</a>`;
const usuario = LOCAL.instagram.replace(/^@/, "");

document.getElementById("datos-contacto").innerHTML =
  fila("WhatsApp", LOCAL.whatsapp ? enlace(`https://wa.me/${LOCAL.whatsapp.replace(/\D/g, "")}`, LOCAL.whatsapp) : pendiente("Número a completar")) +
  fila("Instagram", usuario ? enlace(`https://www.instagram.com/${usuario}`, `@${usuario}`) : pendiente("Usuario a completar")) +
  fila("Email", LOCAL.email ? enlace(`mailto:${LOCAL.email}`, LOCAL.email) : pendiente("Email a completar"));

document.getElementById("datos-local").innerHTML =
  fila("Dirección", LOCAL.direccion ? `${seguro(LOCAL.direccion)}<br>${enlace(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(LOCAL.direccion)}`, "Abrir en Google Maps")}` : pendiente("Dirección a completar")) +
  fila("Horarios", LOCAL.horarios ? seguro(LOCAL.horarios) : pendiente("Horarios a completar"));

const consulta = encodeURIComponent(LOCAL.direccion);
document.getElementById("mapa").innerHTML = LOCAL.direccion
  ? `<iframe title="Mapa del local" loading="lazy" src="https://www.google.com/maps?q=${consulta}&output=embed"></iframe>`
  : `<p>El mapa aparece acá cuando cargues la dirección.</p>`;
