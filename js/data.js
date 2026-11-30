const STORAGE_KEYS = {
  TRANSACCIONES: "finanzas_sobres_tx_v1",
  PRESUPUESTOS: "finanzas_sobres_budgets_v1"
};

const CATEGORIAS = [
  { id: "casa", label: "Casa", fijo: true },
  { id: "servicios", label: "Servicios", fijo: true },
  { id: "creditos", label: "Créditos", fijo: true },
  { id: "tarjeta", label: "Tarjeta de crédito", fijo: true },
  { id: "poliza", label: "Póliza", fijo: true },
  { id: "celular", label: "Plan del celular", fijo: true },
  { id: "moto", label: "Moto y transporte", fijo: false },
  { id: "comida", label: "Comida", fijo: false },
  { id: "ocio", label: "Ocio y salidas", fijo: false },
  { id: "ahorro", label: "Ahorro", fijo: false }
];

function crearPresupuestosVacios() {
  return CATEGORIAS.reduce((acc, cat) => {
    acc[cat.id] = 0;
    return acc;
  }, {});
}

function leerTransacciones() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.TRANSACCIONES);
    return raw ? JSON.parse(raw) : [];
  } catch (error) {
    console.error("Error leyendo transacciones:", error);
    return [];
  }
}

function guardarTransacciones(transacciones) {
  localStorage.setItem(STORAGE_KEYS.TRANSACCIONES, JSON.stringify(transacciones));
}

function leerPresupuestos() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.PRESUPUESTOS);
    const base = crearPresupuestosVacios();
    if (!raw) return base;
    return { ...base, ...JSON.parse(raw) };
  } catch (error) {
    console.error("Error leyendo presupuestos:", error);
    return crearPresupuestosVacios();
  }
}

function guardarPresupuestos(presupuestos) {
  localStorage.setItem(STORAGE_KEYS.PRESUPUESTOS, JSON.stringify(presupuestos));
}