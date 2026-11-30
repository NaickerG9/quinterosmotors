import { escapeHtml, formatUsd, formatVes, parseMoneyInput } from "../ui.js";

function localDateTimeValue(date = new Date()) {
  const offsetMs = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

function normalizar(texto) {
  return String(texto ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function busquedaDe(...partes) {
  return normalizar(partes.filter(Boolean).join(" "));
}

export function buildVentaFormHtml({ vehiculos = [], clientes = [], catalog = {}, tasa = null }) {
  const rate = tasa?.configurada ? Number(tasa.ves_por_usd) : null;
  const fechaPorDefecto = localDateTimeValue();
  return `
    <form id="venta-form" class="space-y-6" novalidate>
      <div id="venta-form-error" class="hidden rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300" role="alert"></div>

      ${
        rate
          ? `<div class="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-apple-line bg-white/60 px-4 py-3 text-sm backdrop-blur-xl dark:border-apple-line-dark dark:bg-white/5">
              <span class="text-apple-muted dark:text-apple-muted-dark">Tasa aplicada</span>
              <span class="font-medium">Bs. ${escapeHtml(tasa.ves_por_usd)} por 1 USD</span>
            </div>`
          : `<div class="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-200">
              No hay tasa configurada. Un administrador debe registrarla antes de vender.
            </div>`
      }

      <section class="card p-5">
        <h2 class="text-base font-semibold tracking-tight">Vehículo y cliente</h2>
        <div class="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label class="label" for="vehiculo_buscar">Vehículo *</label>
            <div class="relative">
              <input
                id="vehiculo_buscar"
                type="search"
                class="input"
                placeholder="Escribe marca, modelo, placa o VIN…"
                autocomplete="off"
                role="combobox"
                aria-expanded="false"
                aria-controls="vehiculo_lista"
                aria-autocomplete="list"
                aria-haspopup="listbox"
              >
              <select id="vehiculo_id" name="vehiculo_id" class="hidden">
                <option value="">Selecciona un vehículo…</option>
                ${vehiculos
                  .map(
                    (vehiculo) => `
                  <option
                    value="${vehiculo.id}"
                    data-precio="${vehiculo.precio_ves_centavos}"
                    data-meta="${escapeHtml(
                      `${vehiculo.anio} · ${vehiculo.placa || "sin placa"}`,
                    )}"
                    data-extra="${escapeHtml(formatVes(vehiculo.precio_ves_centavos))}"
                    data-busqueda="${escapeHtml(
                      busquedaDe(
                        vehiculo.titulo,
                        vehiculo.anio,
                        vehiculo.placa,
                        vehiculo.vin,
                        vehiculo.color,
                      ),
                    )}"
                  >${escapeHtml(vehiculo.titulo)} · ${vehiculo.anio} · ${escapeHtml(vehiculo.placa || "sin placa")}</option>
                `,
                  )
                  .join("")}
              </select>
              <div
                id="vehiculo_lista"
                role="listbox"
                aria-label="Vehículos disponibles"
                class="absolute inset-x-0 top-full z-30 mt-1 max-h-72 overflow-auto rounded-2xl border border-apple-line bg-white p-1 shadow-xl dark:border-apple-line-dark dark:bg-apple-surface-dark"
                hidden
              ></div>
            </div>
            ${
              vehiculos.length
                ? `<p class="hint">${vehiculos.length} ${vehiculos.length === 1 ? "vehículo disponible" : "vehículos disponibles"}.</p>`
                : `<p class="hint text-amber-700 dark:text-amber-300">No hay vehículos disponibles. Registra o libera uno primero.</p>`
            }
          </div>
          <div>
            <label class="label" for="cliente_buscar">Cliente *</label>
            <div class="relative">
              <input
                id="cliente_buscar"
                type="search"
                class="input"
                placeholder="Escribe nombre, documento, teléfono, correo o dirección…"
                autocomplete="off"
                role="combobox"
                aria-expanded="false"
                aria-controls="cliente_lista"
                aria-autocomplete="list"
                aria-haspopup="listbox"
              >
              <select id="cliente_id" name="cliente_id" class="hidden">
                <option value="">Selecciona un cliente…</option>
                ${clientes
                  .map(
                    (cliente) => `
                  <option
                    value="${cliente.id}"
                    data-meta="${escapeHtml(
                      [cliente.documento, cliente.telefono].filter(Boolean).join(" · ") ||
                        "Sin documento",
                    )}"
                    data-extra="${escapeHtml(cliente.email || "")}"
                    data-busqueda="${escapeHtml(
                      busquedaDe(
                        cliente.nombre,
                        cliente.documento,
                        cliente.telefono,
                        cliente.email,
                        cliente.direccion,
                      ),
                    )}"
                  >${escapeHtml(cliente.nombre)}${cliente.documento ? ` · ${escapeHtml(cliente.documento)}` : ""}</option>
                `,
                  )
                  .join("")}
              </select>
              <div
                id="cliente_lista"
                role="listbox"
                aria-label="Clientes"
                class="absolute inset-x-0 top-full z-30 mt-1 max-h-72 overflow-auto rounded-2xl border border-apple-line bg-white p-1 shadow-xl dark:border-apple-line-dark dark:bg-apple-surface-dark"
                hidden
              ></div>
            </div>
            ${
              clientes.length
                ? `<p class="hint"><a href="/clientes" class="text-apple-blue dark:text-apple-blue-dark">Gestionar clientes</a></p>`
                : `<p class="hint text-amber-700 dark:text-amber-300">No hay clientes activos. Crea uno primero.</p>`
            }
          </div>
        </div>
      </section>

      <section class="card p-5">
        <h2 class="text-base font-semibold tracking-tight">Condiciones de la venta</h2>
        <div class="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label class="label" for="fecha_venta">Fecha de la venta</label>
            <input id="fecha_venta" name="fecha_venta" type="datetime-local" class="input" value="${fechaPorDefecto}">
            <p class="hint">Vacía = fecha y hora actuales.</p>
          </div>
          <div>
            <label class="label" for="estado">Estado *</label>
            <select id="estado" name="estado" class="input">
              <option value="completada">Completada</option>
              <option value="apartado">Apartado</option>
            </select>
          </div>
          <div>
            <label class="label" for="forma_pago">Forma de pago *</label>
            <select id="forma_pago" name="forma_pago" class="input">
              ${(catalog.formas_pago || [])
                .map(
                  (item) =>
                    `<option value="${escapeHtml(item.value)}">${escapeHtml(item.label)}</option>`,
                )
                .join("")}
            </select>
          </div>
          <div>
            <label class="label" for="precio_final_ves">Precio final en VES *</label>
            <div class="relative">
              <span class="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-apple-muted dark:text-apple-muted-dark">Bs.</span>
              <input id="precio_final_ves" name="precio_final_ves" inputmode="decimal" class="input pl-11" required placeholder="0,00">
            </div>
            <p class="hint">Puedes ajustar el precio respecto al de lista.</p>
          </div>
        </div>

        <div class="mt-4 grid gap-3 rounded-xl bg-black/[0.03] p-4 text-sm dark:bg-white/5 sm:grid-cols-2">
          <div>
            <p class="text-xs text-apple-muted dark:text-apple-muted-dark">Precio de lista</p>
            <p class="mt-1 font-medium" data-precio-lista>—</p>
          </div>
          <div class="sm:text-right">
            <p class="text-xs text-apple-muted dark:text-apple-muted-dark">Referencia en USD</p>
            <p class="mt-1 font-semibold" data-usd-preview>—</p>
          </div>
        </div>

        <div class="mt-4">
          <label class="label" for="notas">Notas</label>
          <textarea id="notas" name="notas" rows="3" class="input" placeholder="Condiciones, acuerdos, observaciones…"></textarea>
        </div>
      </section>

      <div class="flex flex-wrap items-center justify-between gap-3">
        <a href="/ventas" class="btn btn-secondary">Cancelar</a>
        <button type="submit" class="btn btn-primary" data-submit ${rate ? "" : "disabled"}>Registrar venta</button>
      </div>
    </form>
  `;
}

const MAX_RESULTADOS = 50;

export function bindCombo(select, input, lista) {
  if (!select || !input || !lista) return;

  const items = [...select.options]
    .filter((option) => option.value !== "")
    .map((option) => ({
      value: option.value,
      label: option.textContent.trim(),
      meta: option.dataset.meta || "",
      extra: option.dataset.extra || "",
      texto: normalizar(option.dataset.busqueda || option.textContent),
    }));

  let visibles = items;
  let total = items.length;
  let activo = -1;
  let abierto = false;

  const seleccionado = () => items.find((item) => item.value === select.value) || null;

  const pintar = () => {
    lista.hidden = !abierto;
    input.setAttribute("aria-expanded", abierto ? "true" : "false");
    if (!abierto) return;

    if (!visibles.length) {
      lista.innerHTML = `<p class="px-3 py-2 text-sm text-apple-muted dark:text-apple-muted-dark">Sin resultados. Prueba con otra palabra.</p>`;
      return;
    }

    const filas = visibles
      .map((item, indice) => {
        const elegido = item.value === select.value;
        const extra = elegido ? `✓${item.extra ? ` ${item.extra}` : ""}` : item.extra;
        return `
          <button
            type="button"
            role="option"
            data-indice="${indice}"
            aria-selected="${elegido}"
            class="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-sm ${indice === activo ? "bg-black/[0.06] dark:bg-white/10" : "hover:bg-black/[0.04] dark:hover:bg-white/5"}"
          >
            <span class="min-w-0">
              <span class="block truncate font-medium">${escapeHtml(item.label)}</span>
              ${item.meta ? `<span class="block truncate text-xs text-apple-muted dark:text-apple-muted-dark">${escapeHtml(item.meta)}</span>` : ""}
            </span>
            ${extra ? `<span class="block max-w-[45%] shrink-0 truncate text-right text-xs text-apple-muted dark:text-apple-muted-dark">${escapeHtml(extra)}</span>` : ""}
          </button>
        `;
      })
      .join("");

    const resto =
      total > visibles.length
        ? `<p class="px-3 py-2 text-xs text-apple-muted dark:text-apple-muted-dark">${total - visibles.length} más. Escribe para afinar la búsqueda.</p>`
        : "";

    lista.innerHTML = filas + resto;
  };

  const filtrar = () => {
    const terminos = normalizar(input.value).trim().split(/\s+/).filter(Boolean);
    const encontrados = items.filter((item) =>
      terminos.every((termino) => item.texto.includes(termino)),
    );
    total = encontrados.length;
    visibles = encontrados.slice(0, MAX_RESULTADOS);
    activo = visibles.length ? 0 : -1;
  };

  const abrir = () => {
    abierto = true;
    pintar();
  };

  const cerrar = () => {
    abierto = false;
    activo = -1;
    pintar();
  };

  const elegir = (item) => {
    if (!item) return;
    select.value = item.value;
    input.value = item.label;
    cerrar();
    select.dispatchEvent(new Event("change", { bubbles: true }));
  };

  input.addEventListener("focus", () => {
    const actual = seleccionado();
    if (actual && input.value.trim() === actual.label) {
      // Al reabrir con una selección, muestra todo para poder cambiarla.
      visibles = items.slice(0, MAX_RESULTADOS);
      total = items.length;
      activo = -1;
      input.select();
    } else {
      filtrar();
    }
    abrir();
  });

  input.addEventListener("input", () => {
    const actual = seleccionado();
    if (select.value && (!actual || actual.label !== input.value.trim())) {
      // Al editar el texto, la selección anterior deja de ser válida.
      select.value = "";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    }
    filtrar();
    abrir();
  });

  input.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!abierto) abrir();
      if (!visibles.length) return;
      const paso = event.key === "ArrowDown" ? 1 : -1;
      activo = (activo + paso + visibles.length) % visibles.length;
      pintar();
    } else if (event.key === "Enter") {
      // Enter no debe enviar la venta: elige la opción resaltada.
      event.preventDefault();
      if (abierto && activo >= 0 && visibles[activo]) elegir(visibles[activo]);
    } else if (event.key === "Escape") {
      cerrar();
    }
  });

  // Evita que el buscador pierda el foco al pulsar una opción.
  lista.addEventListener("pointerdown", (event) => event.preventDefault());
  lista.addEventListener("click", (event) => {
    const boton = event.target.closest?.("[data-indice]");
    if (boton) elegir(visibles[Number(boton.dataset.indice)]);
  });
  lista.addEventListener("mousemove", (event) => {
    const boton = event.target.closest?.("[data-indice]");
    if (!boton) return;
    const indice = Number(boton.dataset.indice);
    if (indice !== activo) {
      activo = indice;
      pintar();
    }
  });

  document.addEventListener("pointerdown", (event) => {
    if (!abierto) return;
    if (input.contains(event.target) || lista.contains(event.target)) return;
    cerrar();
  });

  // Si llegó con un vehículo/cliente preseleccionado, muestra su nombre.
  const inicial = seleccionado();
  if (inicial) input.value = inicial.label;
  pintar();
}

export function bindVentaForm(form, { tasa, onSubmit }) {
  const rate = tasa?.configurada ? Number(tasa.ves_por_usd) : null;
  const vehiculoSelect = form.querySelector("#vehiculo_id");
  const precioInput = form.querySelector("#precio_final_ves");
  const lista = form.querySelector("[data-precio-lista]");
  const preview = form.querySelector("[data-usd-preview]");
  const errorBox = form.querySelector("#venta-form-error");
  const submit = form.querySelector("[data-submit]");

  const updatePreview = () => {
    const cents = parseMoneyInput(precioInput?.value);
    if (preview) {
      preview.textContent = rate && cents ? `≈ ${formatUsd(Math.round(cents / rate))}` : "—";
    }
  };

  const syncVehiculo = () => {
    const option = vehiculoSelect?.selectedOptions?.[0];
    const raw = option?.dataset?.precio;
    if (raw) {
      const cents = Number(raw);
      if (lista) lista.textContent = new Intl.NumberFormat("es-VE").format(cents / 100) + " Bs.";
      if (precioInput && !precioInput.value) {
        precioInput.value = (cents / 100).toFixed(2);
        updatePreview();
      }
    } else {
      if (lista) lista.textContent = "—";
    }
  };

  vehiculoSelect?.addEventListener("change", () => {
    const option = vehiculoSelect.selectedOptions?.[0];
    const raw = option?.dataset?.precio;
    if (raw && precioInput) precioInput.value = (Number(raw) / 100).toFixed(2);
    syncVehiculo();
    updatePreview();
  });
  precioInput?.addEventListener("input", updatePreview);

  bindCombo(
    vehiculoSelect,
    form.querySelector("#vehiculo_buscar"),
    form.querySelector("#vehiculo_lista"),
  );
  bindCombo(
    form.querySelector("#cliente_id"),
    form.querySelector("#cliente_buscar"),
    form.querySelector("#cliente_lista"),
  );

  syncVehiculo();

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    errorBox?.classList.add("hidden");
    const data = new FormData(form);
    const vehiculoId = Number(data.get("vehiculo_id"));
    const clienteId = Number(data.get("cliente_id"));
    const precio = parseMoneyInput(data.get("precio_final_ves"));

    if (!vehiculoId || !clienteId) {
      showError("Selecciona un vehículo y un cliente.");
      return;
    }
    if (precio === null || precio <= 0) {
      showError("Ingresa un precio final válido en VES.");
      return;
    }

    const payload = {
      vehiculo_id: vehiculoId,
      cliente_id: clienteId,
      estado: String(data.get("estado") || "completada"),
      forma_pago: String(data.get("forma_pago") || "contado"),
      precio_final_ves_centavos: precio,
      notas: String(data.get("notas") || "").trim() || null,
    };
    const fechaLocal = String(data.get("fecha_venta") || "");
    if (fechaLocal) {
      const fecha = new Date(fechaLocal);
      if (!Number.isNaN(fecha.getTime())) payload.fecha_venta = fecha.toISOString();
    }

    submit.disabled = true;
    const original = submit.innerHTML;
    submit.innerHTML = "Registrando…";
    try {
      await onSubmit(payload);
    } catch (error) {
      showError(error.message || "No se pudo registrar la venta.");
      submit.disabled = false;
      submit.innerHTML = original;
    }
  });

  function showError(message) {
    if (!errorBox) return;
    errorBox.textContent = message;
    errorBox.classList.remove("hidden");
    errorBox.scrollIntoView({ behavior: "smooth", block: "center" });
  }
}
