// Este es el archivo para editar los textos, productos y precios.
// Lo que quede vacío ("") aparece en la página como "a completar".

const LOCAL = {
  nombre: "Nombre del local",
  whatsapp: "",   // con código de país y área, solo números
  instagram: "",  // solo el usuario, sin @
  email: "",
  direccion: "",  // calle, número y ciudad: con esto aparece el mapa
  horarios: "",
};

// Cada producto: nombre, detalle, precio, y dibujo o foto.
// Para usar una foto, agregá  foto: "fotos/torta.jpg"  y reemplaza al dibujo.
const CATALOGO = [
  {
    id: "pasteleria",
    titulo: "Pastelería",
    intro: "Para la merienda, los cumpleaños o porque sí.",
    productos: [
      { nombre: "Torta decorada", detalle: "Bizcochuelo relleno, por encargo.", precio: "", dibujo: "torta" },
      { nombre: "Lemon pie", detalle: "Crema de limón y merengue.", precio: "", dibujo: "lemonpie" },
      { nombre: "Alfajores de maicena", detalle: "Con dulce de leche y coco.", precio: "", dibujo: "alfajor" },
      { nombre: "Cupcakes", detalle: "Con crema de colores.", precio: "", dibujo: "cupcake" },
    ],
  },
  {
    id: "miga",
    titulo: "Sándwiches de miga",
    intro: "Pan finito y bien rellenos.",
    productos: [
      { nombre: "Jamón y queso", detalle: "El clásico.", precio: "", dibujo: "jamonQueso" },
      { nombre: "Jamón y tomate", detalle: "Con tomate en rodajas.", precio: "", dibujo: "jamonTomate" },
      { nombre: "Huevo y lechuga", detalle: "Sin jamón.", precio: "", dibujo: "huevoLechuga" },
      { nombre: "Surtidos", detalle: "Combinación de gustos.", precio: "", dibujo: "surtidos" },
    ],
  },
  {
    id: "comida",
    titulo: "Comida",
    intro: "Platos para resolver el almuerzo o la cena.",
    productos: [
      { nombre: "Empanadas", detalle: "Carne, pollo o jamón y queso.", precio: "", dibujo: "empanada" },
      { nombre: "Tartas", detalle: "Verdura, jamón y queso o calabaza.", precio: "", dibujo: "tarta" },
      { nombre: "Pizza", detalle: "Muzzarella con aceitunas.", precio: "", dibujo: "pizza" },
      { nombre: "Milanesa con puré", detalle: "Plato individual.", precio: "", dibujo: "milanesa" },
    ],
  },
];
