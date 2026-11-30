let estado = {
  tipoMovimiento: "gasto",
  transacciones: leerTransacciones(),
  presupuestos: leerPresupuestos()
};

const el = {
  balanceTotal: document.getElementById("balance-total"),
  totalIngresos: document.getElementById("total-ingresos"),
  totalGastos: document.getElementById("total-gastos"),
  form: document.getElementById("transaction-form"),
  typeButtons: document.querySelectorAll(".type-btn"),
  montoInput: document.getElementById("monto-input"),
  categoriaSelect: document.getElementById("categoria-select"),
  descripcionInput: document.getElementById("descripcion-input"),
  sobresGrid: document.getElementById("sobres-grid"),
  editBudgetsBtn: document.getElementById("edit-budgets-btn"),
  budgetsEditor: document.getElementById("budgets-editor"),
  txList: document.getElementById("transactions-list"),
  clearDataBtn: document.getElementById("clear-data-btn")
};

const formatCOP = (valor) =>
  new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0
  }).format(valor);

function poblarCategorias() {
  const fijos = CATEGORIAS.filter((c) => c.fijo);
  const variables = CATEGORIAS.filter((c) => !c.fijo);

  const crearGrupo = (titulo, items) => {
    const optgroup = document.createElement("optgroup");
    optgroup.label = titulo;
    items.forEach((cat) => {
      const option = document.createElement("option");
      option.value = cat.id;
      option.textContent = cat.label;
      optgroup.appendChild(option);
    });
    return optgroup;
  };

  el.categoriaSelect.innerHTML = "";
  el.categoriaSelect.appendChild(crearGrupo("Gastos fijos", fijos));
  el.categoriaSelect.appendChild(crearGrupo("Variables y ahorro", variables));
}

function calcularTotales() {
  let ingresos = 0;
  let gastos = 0;
  const gastoPorCategoria = {};

  CATEGORIAS.forEach((cat) => {
    gastoPorCategoria[cat.id] = 0;
  });

  estado.transacciones.forEach((tx) => {
    if (tx.tipo === "ingreso") {
      ingresos += tx.monto;
    } else if (tx.tipo === "gasto") {
      gastos += tx.monto;
      if (gastoPorCategoria[tx.categoria] !== undefined) {
        gastoPorCategoria[tx.categoria] += tx.monto;
      }
    }
  });

  return {
    ingresos,
    gastos,
    disponible: ingresos - gastos,
    gastoPorCategoria
  };
}

function renderBalance(totales) {
  el.balanceTotal.textContent = formatCOP(totales.disponible);
  el.totalIngresos.textContent = `+${formatCOP(totales.ingresos)}`;
  el.totalGastos.textContent = `-${formatCOP(totales.gastos)}`;
}

function renderSobres(gastoPorCategoria) {
  el.sobresGrid.innerHTML = "";

  CATEGORIAS.forEach((cat) => {
    const gastado = gastoPorCategoria[cat.id] || 0;
    const tope = Number(estado.presupuestos[cat.id]) || 0;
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
        <span>${cat.label}${cat.fijo ? " · Fijo" : ""}</span>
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

  CATEGORIAS.forEach((cat) => {
    const fila = document.createElement("div");
    fila.className = "budget-row";
    fila.innerHTML = `
      <label for="budget-${cat.id}">${cat.label}</label>
      <input
        id="budget-${cat.id}"
        name="${cat.id}"
        type="number"
        inputmode="numeric"
        min="0"
        step="1000"
        value="${Number(estado.presupuestos[cat.id]) || 0}"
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

  if (estado.transacciones.length === 0) {
    el.txList.innerHTML = `<li class="tx-empty">Aún no hay movimientos registrados.</li>`;
    return;
  }

  const categoriaMap = Object.fromEntries(CATEGORIAS.map((c) => [c.id, c.label]));

  estado.transacciones.forEach((tx) => {
    const li = document.createElement("li");
    li.className = "tx-item";
    const signo = tx.tipo === "ingreso" ? "+" : "-";
    const colorClase = tx.tipo === "ingreso" ? "is-income" : "is-expense";
    const nombreCat = categoriaMap[tx.categoria] || tx.categoria;

    li.innerHTML = `
      <div>
        <div><strong>${tx.descripcion || nombreCat}</strong></div>
        <div class="tx-sub">${nombreCat} · ${tx.fecha}</div>
      </div>
      <div class="tx-right">
        <strong class="${colorClase}">${signo}${formatCOP(tx.monto)}</strong>
        <button type="button" class="tx-delete" data-id="${tx.id}" aria-label="Eliminar movimiento">×</button>
      </div>
    `;
    el.txList.appendChild(li);
  });
}

function renderTodo() {
  const totales = calcularTotales();
  renderBalance(totales);
  renderSobres(totales.gastoPorCategoria);
  renderTransacciones();
}

// Eventos
el.typeButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    el.typeButtons.forEach((b) => b.classList.remove("is-active"));
    btn.classList.add("is-active");
    estado.tipoMovimiento = btn.dataset.type;
  });
});

el.form.addEventListener("submit", (e) => {
  e.preventDefault();
  const monto = Number(el.montoInput.value);
  if (!Number.isFinite(monto) || monto <= 0) return;

  const nuevaTx = {
    id: Date.now(),
    tipo: estado.tipoMovimiento,
    monto,
    categoria: el.categoriaSelect.value,
    descripcion: el.descripcionInput.value.trim(),
    fecha: new Date().toISOString().slice(0, 10)
  };

  estado.transacciones.unshift(nuevaTx);
  guardarTransacciones(estado.transacciones);

  el.montoInput.value = "";
  el.descripcionInput.value = "";
  el.montoInput.focus();
  renderTodo();
});

el.editBudgetsBtn.addEventListener("click", () => {
  const seraVisible = el.budgetsEditor.hidden;
  if (seraVisible) {
    renderEditorTopes();
  }
  el.budgetsEditor.hidden = !seraVisible;
});

el.budgetsEditor.addEventListener("submit", (e) => {
  e.preventDefault();
  const formData = new FormData(el.budgetsEditor);
  const actualizados = { ...estado.presupuestos };

  CATEGORIAS.forEach((cat) => {
    const val = Number(formData.get(cat.id));
    actualizados[cat.id] = Number.isFinite(val) && val >= 0 ? val : 0;
  });

  estado.presupuestos = actualizados;
  guardarPresupuestos(estado.presupuestos);
  el.budgetsEditor.hidden = true;
  renderTodo();
});

el.txList.addEventListener("click", (e) => {
  const btn = e.target.closest(".tx-delete");
  if (!btn) return;
  const id = Number(btn.dataset.id);
  estado.transacciones = estado.transacciones.filter((tx) => tx.id !== id);
  guardarTransacciones(estado.transacciones);
  renderTodo();
});

el.clearDataBtn.addEventListener("click", () => {
  if (!confirm("¿Borrar todas las transacciones guardadas en este navegador?")) return;
  estado.transacciones = [];
  guardarTransacciones(estado.transacciones);
  renderTodo();
});

// Arranque
poblarCategorias();
renderTodo();