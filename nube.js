// Conexión con la base de datos (Firebase). La usan la página y el panel de administrador.
// La clave web de Firebase es pública por diseño: lo que protege los datos son las reglas de firestore.rules.
const NUBE = { proyecto: "prueba-catalogo-af7dc", clave: "AIzaSyDVzXzZVF4pvG2T37mYrbrDqkhfpvavXQY" };

const FIRESTORE = "https://firestore.googleapis.com/v1/";
const DOCUMENTOS = `projects/${NUBE.proyecto}/databases/(default)/documents`;

const seguro = (texto) => String(texto ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// Devuelve el documento, o null si todavía no existe
const leerDocumento = async (ruta, permiso) => {
  const r = await fetch(`${FIRESTORE}${DOCUMENTOS}/${ruta}?key=${NUBE.clave}`, {
    cache: "no-store",
    headers: permiso ? { Authorization: `Bearer ${permiso}` } : {},
  });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`La base de datos respondió ${r.status}`);
  return r.json();
};

const leerCatalogo = async (cual = "actual", permiso) => {
  if (!NUBE.proyecto) return null;
  const d = await leerDocumento(`catalogo/${cual}`, permiso);
  return d && { datos: JSON.parse(d.fields.json.stringValue), version: d.updateTime };
};

// ¿Este contacto atiende los pedidos de esta sección? Es lo que se usa si el producto no tiene contactos elegidos.
const atiende = (c, s) => (c.secciones ? c.secciones.includes(s.id) : c.de.some((marca) => s.marca.includes(marca)));

/* Fotos: "fotos/..." es un archivo de la página y "nube:..." una subida desde el panel.
   Si se ajustó a mano termina en "#x,y,t,z,a": posición (0 a 1), tamaño (t: 0 completa, 1 llena el recuadro;
   z: aumento desde ahí) y proporción de la foto. Las cuentas para mostrarla están en ".ajustada" de estilos.css */
const partirFoto = (ref) => {
  const [archivo, ajuste] = (ref || "").split("#");
  const numeros = ajuste?.split(",").map(Number);
  return { archivo, ajuste: numeros?.length === 5 && numeros.every(Number.isFinite) ? numeros : null };
};
const estiloAjuste = (ajuste) => ["x", "y", "t", "z", "a"].map((n, i) => `--${n}:${ajuste[i]}`).join(";");
const VACIA = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'/%3E";
// Las fotos de la página tienen una versión liviana .webp; la grande se usa al abrir un producto
const fuente = (ref, grande) => {
  const { archivo } = partirFoto(ref);
  if (archivo.startsWith("nube:")) return `src="${VACIA}" data-nube="${seguro(archivo.slice(5))}"`;
  return `src="${seguro(grande ? archivo : archivo.replace(/^fotos\/(.+)\.jpg$/, "fotos/$1.webp"))}?v=2"`;
};
// Foto dentro de su recuadro, con el tamaño y la posición elegidos en el panel
const marco = (ref, { clase = "", alt = "", entera = false, carga = "lazy" } = {}) => {
  const { ajuste } = partirFoto(ref);
  return `<div class="marco ${clase}${entera && !ajuste ? " entera" : ""}"><img ${fuente(ref)} alt="${seguro(alt)}" loading="${carga}" decoding="async"${
    ajuste ? ` class="ajustada" style="${estiloAjuste(ajuste)}"` : ""}></div>`;
};
// Las fotos aparecen suavemente cuando terminan de cargar
const yaCargo = ({ target }) => {
  if (target.tagName === "IMG" && target.getAttribute("src") !== VACIA) target.dataset.lista = "";
};
document.addEventListener("load", yaCargo, true);
document.addEventListener("error", yaCargo, true);

const fotos = new Map();
const descargarFoto = async (id) => {
  const guardadas = await self.caches?.open("fotos").catch(() => null);
  const guardada = await guardadas?.match(`/foto/${id}`);
  if (guardada) return guardada.text();
  const d = await leerDocumento(`fotos/${id}`);
  if (!d) throw new Error("La foto no existe");
  const datos = d.fields.datos.stringValue;
  await guardadas?.put(`/foto/${id}`, new Response(datos)).catch(() => {});
  return datos;
};
const traerFoto = (id) => {
  if (!fotos.has(id)) {
    fotos.set(id, descargarFoto(id).catch((e) => { fotos.delete(id); throw e; }));
  }
  return fotos.get(id);
};

const ponerFoto = (img) => {
  const id = img.dataset.nube;
  return traerFoto(id).then((datos) => { if (img.dataset.nube === id) img.src = datos; }, () => {});
};

// Las fotos de la nube se piden recién cuando están por verse
const vigia = new IntersectionObserver((vistas) => {
  for (const { isIntersecting, target } of vistas) {
    if (!isIntersecting) continue;
    vigia.unobserve(target);
    ponerFoto(target);
  }
}, { rootMargin: "300px" });
const cargarFotos = (zona = document) => zona.querySelectorAll("img[data-nube]").forEach((img) => vigia.observe(img));
