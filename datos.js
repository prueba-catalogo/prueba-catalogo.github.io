// Copia de respaldo del catálogo: se usa solo si la base de datos no responde.
// Los cambios de todos los días se hacen desde el panel de administrador (/admin).

const LOCAL_RESPALDO = {
  nombre: "China Mía, Maru Rizzo y La Quinta Burger",
  bajada: "Pastelería, sándwiches de miga y comida. Calidad casera, con todo el amor.",
  logos: ["fotos/logo-comida.jpg", "fotos/logo-maru-rizzo.jpg"],
  // "de" tiene que coincidir con la marca de la sección: así cada producto muestra su contacto.
  contactos: [
    { red: "WhatsApp", de: ["Maru Rizzo", "China Mía"], texto: "11 6577-6495", enlace: "https://wa.me/5491165776495" },
    { red: "Instagram", de: ["Maru Rizzo"], texto: "@maru.rizzo10", enlace: "https://www.instagram.com/maru.rizzo10/" },
    { red: "Instagram", de: ["China Mía"], texto: "@china_mia_3", enlace: "https://www.instagram.com/china_mia_3/" },
  ],
  direccion: "Superí 698, esquina Heredia\nEntre Homero y Heredia\nMariano Acosta, Buenos Aires",
  punto: "-34.725687,-58.7904597",  // lugar exacto en el mapa; si queda vacío, se busca la dirección
  horarios: "Martes a domingo, de 9 a 21 h\nLunes cerrado",
};

// Cada producto: nombre, detalle, precio y foto (los archivos están en la carpeta "fotos").
// Si el precio queda vacío (""), la página muestra "Consultar precio".
// "gustos" es opcional. "destacado: true" muestra el producto más ancho.
// "apaisada: true" en una sección usa fotos más bajas. "fondo" es el color de la sección.
// "entera: true" muestra una foto apaisada completa, con fondo arriba y abajo.
const CATALOGO_RESPALDO = [
  {
    id: "pasteleria",
    titulo: "Pastelería",
    fondo: "#f9c9d6",
    marca: "China Mía",
    logo: "fotos/logo-china-mia.jpg",
    portada: "fotos/torta-frutilla.jpg",  // foto del botón de la entrada
    intro: "Tortas y tartas caseras.",
    productos: [
      { nombre: "Torta con frutillas y Oreo", detalle: "Base de chocolate, dulce de leche y crema.", precio: "", foto: "fotos/torta-frutilla.jpg" },
      { nombre: "Tarta de frutas", detalle: "Con frutas y copos de crema.", precio: "", foto: "fotos/tarta-frutas.jpg" },
      { nombre: "Tarta de durazno", detalle: "Con durazno y copos de crema.", precio: "", foto: "fotos/tarta-durazno.jpg" },
      { nombre: "Lemon pie", detalle: "Con merengue dorado.", precio: "", foto: "fotos/lemon-pie.jpg" },
      { nombre: "Pastafrola", detalle: "Con azúcar impalpable en el borde.", precio: "", foto: "fotos/pastafrola.jpg" },
      { nombre: "Pan dulce", detalle: "500 g.", precio: "$9.000", foto: "fotos/pan-dulce.jpg", entera: true },
    ],
  },
  {
    id: "miga",
    titulo: "Sándwiches de miga",
    corto: "Sándwiches",
    fondo: "#f8cdb8",
    marca: "Maru Rizzo",
    logo: "fotos/logo-maru-rizzo.jpg",
    portada: "fotos/miga-rectangulo.jpg",
    intro: "Suaves, ricos y fresquitos.",
    productos: [
      {
        nombre: "Rectángulos", detalle: "10 x 15 cm.", precio: "$25.000 la docena", foto: "fotos/miga-rectangulo.jpg",
        gustos: ["jamón y queso", "jamón y tomate", "jamón y lechuga", "jamón y huevo", "jamón y aceitunas", "jamón y atún", "salame y queso", "jamón y huevo con morrón", "jamón y roquefort"],
      },
      {
        nombre: "Triángulos tradicionales", detalle: "14 x 14 x 19 cm.", precio: "$22.000 la docena", foto: "fotos/miga-triangulo.jpg",
        gustos: ["jamón y queso", "jamón y tomate", "jamón y lechuga", "jamón y huevo", "jamón y aceituna", "jamón y atún"],
      },
      { nombre: "Torta de miga", detalle: "Pan de miga, jamón, queso, salame, aceitunas, huevo y tomate.", precio: "", foto: "fotos/caja-miga.jpg" },
    ],
  },
  {
    id: "comida",
    titulo: "Comida",
    fondo: "#dfc3e6",
    apaisada: true,
    marca: "China Mía y La Quinta Burger",
    logo: "fotos/logo-comida.jpg",
    portada: "fotos/vitel-tone.jpg",
    intro: "Todo casero, rico y listo para disfrutar.",
    productos: [
      { nombre: "Ensalada rusa", detalle: "Bandejita de 500 ml.", precio: "$4.500", foto: "fotos/ensalada-rusa.jpg" },
      { nombre: "Vitel toné", detalle: "Bandejita de 500 ml.", precio: "$15.000", foto: "fotos/vitel-tone.jpg" },
      { nombre: "Pollo a la crema", detalle: "Bandejita de 500 ml.", precio: "$13.000", foto: "fotos/pollo-crema.jpg" },
      { nombre: "Figacitas de manteca", detalle: "Por kilo.", precio: "$4.500 el kg", foto: "fotos/figacitas.jpg" },
      { nombre: "Promo especial para compartir", detalle: "48 triplines de jamón y queso, 2 bandejitas de vitel toné, 2 de pollo a la crema, 2 de ensalada rusa y 1 kg de figacitas de manteca.", precio: "$104.000", foto: "fotos/promo.jpg", destacado: true },
    ],
  },
];

const DATOS = { local: LOCAL_RESPALDO, catalogo: CATALOGO_RESPALDO };
