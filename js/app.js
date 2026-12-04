const API_BASE = "http://localhost:8080/api";
const mesActual = new Date().toISOString().slice(0, 7);

let estado = {
  tipoMovimiento: "gasto",
  mesSeleccionado: mesActual,
  categorias: [],
  resumen: [],
  transacciones: []
};

const el = {
  mesFiltro: document.getElementById("mes-filtro"),
  balanceTotal: document.getElementById("balance-total"),
  totalIngresos: document.getElementById("total-ingresos"),
  totalGastos: document.getElementById("total-gastos"),
  form: document.getElementById("transaction-form"),
  typeButtons: document.querySelectorAll(".type-btn"),
  montoInput: document.getElementById("monto-input"),
  categoriaSelect: document.getElementById("categoria-select"),
  descripcionInput: document.getElementById("descripcion-input"),
  fijosSummary: document.getElementById("fijos-summary"),
  sobresGrid: document.getElementById("sobres-grid"),
  editBudgetsBtn: document.getElementById("edit-budgets-btn"),
  budgetsEditor: document.getElementById("budgets-editor"),
  txList: document.getElementById("transactions-list"),
  exportCsvBtn: document.getElementById("export-csv-btn"),
  clearDataBtn: document.getElementById("clear-data-btn")
};

const formatCOP = (valor) =>
  new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0
  }).format(Number(valor) || 0);

async function apiFetch(ruta, opciones = {}) {
  const resp = await fetch(`${API_BASE}${ruta}`, {
    headers: {
      "Content-Type": "application/json",
      ...(opciones.headers || {})
    },
    ...opciones
  });

  if (resp.status === 204) {
    return null;
  }

  const texto = await resp.text();
  let datos = null;
  try {
    datos = texto ? JSON.parse(texto) : null;
  } catch {
    datos = texto;
  }

  if (!resp.ok) {
    const detalle =
      datos && typeof datos === "object"
        ? datos.message || datos.error || JSON.stringify(datos)
        : datos || `Error HTTP ${resp.status}`;
    throw new Error(detalle);
  }

  return datos;
}

function poblarCategorias() {
  if (!el.categoriaSelect) return;

  const fijos = estado.categorias.filter((c) => Boolean(c.esFijo));
  const variables = estado.categorias.filter((c) => !Boolean(c.esFijo));

  const crearGrupo = (titulo, items) => {
    const optgroup = document.createElement("optgroup");
    optgroup.label = titulo;
    items.forEach((cat) => {
      const option = document.createElement("option");
      option.value = cat.idCategoria;
      option.textContent = cat.nombre;
      optgroup.appendChild(option);
    });
    return optgroup;
  };

  el.categoriaSelect.innerHTML = "";
  if (fijos.length) el.categoriaSelect.appendChild(crearGrupo("Gastos fijos", fijos));
  if (variables.length) el.categoriaSelect.appendChild(crearGrupo("Variables y ahorro", variables));
}

function calcularTotales() {
  let ingresos = 0;
  let gastos = 0;

  estado.resumen.forEach((sobre) => {
    ingresos += Number(sobre.totalIngresos) || 0;
    gastos += Number(sobre.totalGastos) || 0;
  });

  const sobresFijos = estado.resumen.filter((sobre) => Boolean(sobre.esFijo));
  const pagadoFijos = sobresFijos.reduce((acc, s) => acc + (Number(s.totalGastos) || 0), 0);
  const presupuestadoFijos = sobresFijos.reduce((acc, s) => acc + (Number(s.topeMonto) || 0), 0);
  const pendienteFijos = Math.max(presupuestadoFijos - pagadoFijos, 0);
  const porcentajeFijos =
    presupuestadoFijos > 0 ? Math.min((pagadoFijos / presupuestadoFijos) * 100, 100) : 0;

  return {
    ingresos,
    gastos,
    disponible: ingresos - gastos,
    fijos: {
      pagado: pagadoFijos,
      presupuestado: presupuestadoFijos,
      pendiente: pendienteFijos,
      porcentaje: porcentajeFijos
    }
  };
}

function renderBalance(totales) {
  el.balanceTotal.textContent = formatCOP(totales.disponible);
  el.totalIngresos.textContent = `+${formatCOP(totales.ingresos)}`;
  el.totalGastos.textContent = `-${formatCOP(totales.gastos)}`;
}

function renderResumenFijos(fijos) {
  let estadoClase = "";
  if (fijos.presupuestado > 0 && fijos.pagado / fijos.presupuestado > 0.9) {
    estadoClase = "is-danger";
  } else if (fijos.presupuestado > 0 && fijos.pagado / fijos.presupuestado > 0.7) {
    estadoClase = "is-warning";
  }

  el.fijosSummary.innerHTML = `
    <div class="fijos-top">
      <span>Gastos fijos del mes</span>
      <strong>${Math.round(fijos.porcentaje)}% cubierto</strong>
    </div>
    <div class="fijos-amounts">
      <strong>${formatCOP(fijos.pagado)} / ${formatCOP(fijos.presupuestado)}</strong>
      <span class="fijos-pending">Pendiente: ${formatCOP(fijos.pendiente)}</span>
    </div>
    <div class="progress-track">
      <div class="progress-fill ${estadoClase}" style="width: ${fijos.porcentaje}%"></div>
    </div>
  `;
}

function renderSobres() {
  el.sobresGrid.innerHTML = "";

  estado.resumen.forEach((sobre) => {
    const gastado = Number(sobre.totalGastos) || 0;
    const tope = Number(sobre.topeMonto) || 0;
    const porcentaje = tope > 0 ? Math.min((gastado / tope) * 100, 100) : 0;

    let estadoClase = "";
    if (tope > 0 && gastado / tope > 0.9) {
      estadoClase = "is-danger";
    } else if (tope > 0 && gastado / tope > 0.7) {
      estadoClase = "is-warning";
    }

    const item = document.createElement("div");
    item.className = "sobre-item";
    item.innerHTML = `
      <div class="sobre-meta">
        <span>${sobre.nombre}${sobre.esFijo ? " · Fijo" : ""}</span>
        <strong>${formatCOP(gastado)} / ${formatCOP(tope)}</strong>
      </div>
      <div class="progress-track">
        <div class="progress-fill ${estadoClase}" style="width: ${porcentaje}%"></div>
      </div>
    `;
    el.sobresGrid.appendChild(item);
  });
}

function renderEditorTopes() {
  el.budgetsEditor.innerHTML = "";

  estado.resumen.forEach((sobre) => {
    const fila = document.createElement("div");
    fila.className = "budget-row";
    fila.innerHTML = `
      <label for="budget-${sobre.idCategoria}">${sobre.nombre}</label>
      <input
        id="budget-${sobre.idCategoria}"
        name="${sobre.idCategoria}"
        type="number"
        inputmode="numeric"
        min="0"
        step="1000"
        value="${Number(sobre.topeMonto) || 0}"
      />
    `;
    el.budgetsEditor.appendChild(fila);
  });

  const acciones = document.createElement("div");
  acciones.className = "editor-actions";
  acciones.innerHTML = `
    <button type="button" id="cancel-budgets-btn" class="btn-ghost">Cancelar</button>
    <button type="submit" class="btn-primary btn-save-budgets">Guardar topes</button>
  `;
  el.budgetsEditor.appendChild(acciones);

  document.getElementById("cancel-budgets-btn").addEventListener("click", () => {
    el.budgetsEditor.hidden = true;
  });
}

function renderTransacciones() {
  el.txList.innerHTML = "";

  if (!estado.transacciones.length) {
    el.txList.innerHTML = `<li class="tx-empty">No hay movimientos en ${estado.mesSeleccionado}.</li>`;
    return;
  }

  estado.transacciones.forEach((tx) => {
    const li = document.createElement("li");
    li.className = "tx-item";
    const signo = tx.tipo === "ingreso" ? "+" : "-";
    const colorClase = tx.tipo === "ingreso" ? "is-income" : "is-expense";
    const nombreCat = tx.categoria?.nombre || "Categoría";

    li.innerHTML = `
      <div>
        <div><strong>${tx.descripcion || nombreCat}</strong></div>
        <div class="tx-sub">${nombreCat} · ${tx.fecha}</div>
      </div>
      <div class="tx-right">
        <strong class="${colorClase}">${signo}${formatCOP(tx.monto)}</strong>
        <button type="button" class="tx-delete" data-id="${tx.idTransaccion}" aria-label="Eliminar movimiento">×</button>
      </div>
    `;
    el.txList.appendChild(li);
  });
}

function renderTodo() {
  const totales = calcularTotales();
  renderBalance(totales);
  renderResumenFijos(totales.fijos);
  renderSobres();
  renderTransacciones();
}

async function cargarDatosMes() {
  const query = `?anioMes=${encodeURIComponent(estado.mesSeleccionado)}`;
  const [resumen, transacciones] = await Promise.all([
    apiFetch(`/resumen${query}`),
    apiFetch(`/transacciones${query}`)
  ]);

  estado.resumen = Array.isArray(resumen) ? resumen : [];
  estado.transacciones = Array.isArray(transacciones) ? transacciones : [];
  renderTodo();
}

function escaparCsv(valor) {
  const texto = String(valor ?? "").replace(/"/g, '""');
  return `"${texto}"`;
}

function exportarCsvMes() {
  if (estado.transacciones.length === 0) {
    alert(`No hay movimientos en ${estado.mesSeleccionado} para exportar.`);
    return;
  }

  const sep = ";";
  const encabezados = [
    "ID",
    "Fecha",
    "Tipo",
    "Categoria",
    "Tipo_Categoria",
    "Descripcion",
    "Monto_COP"
  ];

  const filas = estado.transacciones.map((tx) => {
    const catObj = tx.categoria || {};
    const tipoCategoria = catObj.esFijo ? "Fijo" : "Variable/Ahorro";
    return [
      escaparCsv(tx.idTransaccion),
      escaparCsv(tx.fecha),
      escaparCsv(tx.tipo),
      escaparCsv(catObj.nombre || ""),
      escaparCsv(tipoCategoria),
      escaparCsv(tx.descripcion || ""),
      Number(tx.monto) || 0
    ].join(sep);
  });

  const contenidoCsv = "\uFEFF" + [encabezados.join(sep), ...filas].join("\r\n");
  const blob = new Blob([contenidoCsv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);

  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = `finanzas-${estado.mesSeleccionado}.csv`;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Eventos
el.typeButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    el.typeButtons.forEach((b) => b.classList.remove("is-active"));
    btn.classList.add("is-active");
    estado.tipoMovimiento = btn.dataset.type;
  });
});

el.form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const monto = Number(el.montoInput.value);
  const idCategoria = Number(el.categoriaSelect.value);
  if (!Number.isFinite(monto) || monto <= 0 || !idCategoria) return;

  const hoy = new Date().toISOString().slice(0, 10);
  const fecha = hoy.startsWith(estado.mesSeleccionado) ? hoy : `${estado.mesSeleccionado}-01`;

  try {
    await apiFetch("/transacciones", {
      method: "POST",
      body: JSON.stringify({
        idCategoria,
        tipo: estado.tipoMovimiento,
        monto,
        descripcion: el.descripcionInput.value.trim(),
        fecha
      })
    });

    el.montoInput.value = "";
    el.descripcionInput.value = "";
    el.montoInput.focus();
    await cargarDatosMes();
  } catch (err) {
    alert(`Error al registrar movimiento: ${err.message}`);
  }
});

el.editBudgetsBtn.addEventListener("click", () => {
  const seraVisible = el.budgetsEditor.hidden;
  if (seraVisible) {
    renderEditorTopes();
  }
  el.budgetsEditor.hidden = !seraVisible;
});

el.budgetsEditor.addEventListener("submit", async (e) => {
  e.preventDefault();
  const formData = new FormData(el.budgetsEditor);

  try {
    for (const sobre of estado.resumen) {
      const val = Number(formData.get(String(sobre.idCategoria)));
      const topeMonto = Number.isFinite(val) && val >= 0 ? val : 0;

      await apiFetch("/presupuestos", {
        method: "POST",
        body: JSON.stringify({
          idCategoria: sobre.idCategoria,
          anioMes: estado.mesSeleccionado,
          topeMonto
        })
      });
    }

    el.budgetsEditor.hidden = true;
    await cargarDatosMes();
  } catch (err) {
    alert(`Error al guardar topes: ${err.message}`);
  }
});

el.txList.addEventListener("click", async (e) => {
  const btn = e.target.closest(".tx-delete");
  if (!btn) return;
  const id = Number(btn.dataset.id);

  try {
    await apiFetch(`/transacciones/${id}`, { method: "DELETE" });
    await cargarDatosMes();
  } catch (err) {
    alert(`Error al eliminar movimiento: ${err.message}`);
  }
});

if (el.exportCsvBtn) {
  el.exportCsvBtn.addEventListener("click", exportarCsvMes);
}

el.clearDataBtn.addEventListener("click", async () => {
  if (!estado.transacciones.length) return;
  if (!confirm(`¿Borrar los ${estado.transacciones.length} movimientos de ${estado.mesSeleccionado} en la base de datos?`)) {
    return;
  }

  try {
    for (const tx of estado.transacciones) {
      await apiFetch(`/transacciones/${tx.idTransaccion}`, { method: "DELETE" });
    }
    await cargarDatosMes();
  } catch (err) {
    alert(`Error al limpiar movimientos: ${err.message}`);
  }
});

if (el.mesFiltro) {
  el.mesFiltro.addEventListener("change", async (e) => {
    if (!e.target.value) return;
    estado.mesSeleccionado = e.target.value;
    await cargarDatosMes();
  });
}

// Arranque
async function iniciar() {
  if (el.mesFiltro) {
    el.mesFiltro.value = estado.mesSeleccionado;
  }

  try {
    const cats = await apiFetch("/categorias");
    estado.categorias = Array.isArray(cats) ? cats : [];
    poblarCategorias();
    await cargarDatosMes();
  } catch (err) {
    alert(`No se pudo conectar con http://localhost:8080/api: ${err.message}`);
  }
}

iniciar();