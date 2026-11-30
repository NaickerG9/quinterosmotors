import { get, post } from "../api.js";
import { buildVentaFormHtml, bindVentaForm } from "../forms/venta.js";
import { escapeHtml, toast } from "../ui.js";

const root = document.getElementById("venta-form-root");

async function init() {
  try {
    const [vehiculosResponse, clientesResponse, catalogResponse] = await Promise.all([
      get("/api/v1/vehiculos?estado=disponible&sort=reciente&per_page=200"),
      get("/api/v1/clientes?per_page=200"),
      get("/api/v1/catalogos"),
    ]);
    const catalog = catalogResponse.data;
    root.innerHTML = buildVentaFormHtml({
      vehiculos: vehiculosResponse.data,
      clientes: clientesResponse.data,
      catalog,
      tasa: catalog.tasa,
    });
    const form = document.getElementById("venta-form");

    // Permite llegar desde el inventario con el vehículo ya elegido.
    const params = new URLSearchParams(window.location.search);
    const vehiculoId = params.get("vehiculo_id");
    if (vehiculoId) {
      const select = form.querySelector("#vehiculo_id");
      if (select && [...select.options].some((option) => option.value === vehiculoId)) {
        select.value = vehiculoId;
      } else {
        toast("El vehículo seleccionado ya no está disponible.", "error");
      }
    }
    const clienteId = params.get("cliente_id");
    if (clienteId) {
      const select = form.querySelector("#cliente_id");
      if (select && [...select.options].some((option) => option.value === clienteId)) {
        select.value = clienteId;
      }
    }

    bindVentaForm(form, {
      tasa: catalog.tasa,
      onSubmit: async (payload) => {
        const response = await post("/api/v1/ventas", payload);
        // Al registrar la venta se muestra el recibo listo para imprimir o guardar en PDF.
        window.location.href = `/ventas/${response.data.id}/recibo?nueva=1`;
      },
    });
  } catch (error) {
    root.innerHTML = `<div class="card p-6 text-sm text-red-600 dark:text-red-400">${escapeHtml(error.message || "No se pudo cargar el formulario.")}</div>`;
  }
}

init();
