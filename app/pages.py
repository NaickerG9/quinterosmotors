from flask import Blueprint, abort, redirect, render_template, request, url_for
from flask_login import current_user, login_required

from .extensions import db
from .models import Venta
from .models.enums import ESTADOS_VENTA, FORMAS_PAGO

bp = Blueprint("pages", __name__)


def _numero_es(value, decimales=2):
    texto = f"{value:,.{decimales}f}"
    return texto.replace(",", "X").replace(".", ",").replace("X", ".")


@bp.app_template_filter("ves")
def _filtro_ves(centavos):
    if centavos is None:
        return "—"
    return f"Bs. {_numero_es(centavos / 100)}"


@bp.app_template_filter("usd")
def _filtro_usd(centavos):
    if centavos is None:
        return "—"
    return f"${centavos / 100:,.2f}"


@bp.app_template_filter("tasa")
def _filtro_tasa(micros):
    if not micros:
        return "—"
    return f"Bs. {_numero_es(micros / 1_000_000)}"


@bp.app_template_filter("fecha_hora")
def _filtro_fecha_hora(valor):
    if not valor:
        return "—"
    return valor.strftime("%d/%m/%Y %H:%M")


@bp.get("/login")
def login():
    if current_user.is_authenticated:
        return redirect(url_for("pages.dashboard"))
    return render_template("login.html")


@bp.get("/")
@login_required
def dashboard():
    return render_template("dashboard.html", active_page="dashboard")


@bp.get("/vehiculos")
@login_required
def vehiculos():
    return render_template("vehiculos/lista.html", active_page="vehiculos")


@bp.get("/vehiculos/nuevo")
@login_required
def vehiculo_nuevo():
    return render_template("vehiculos/form.html", active_page="vehiculos")


@bp.get("/vehiculos/<int:vehiculo_id>")
@login_required
def vehiculo_detalle(vehiculo_id):
    return render_template(
        "vehiculos/detalle.html",
        active_page="vehiculos",
        vehiculo_id=vehiculo_id,
    )


@bp.get("/clientes")
@login_required
def clientes():
    return render_template("clientes/lista.html", active_page="clientes")


@bp.get("/clientes/<int:cliente_id>")
@login_required
def cliente_detalle(cliente_id):
    return render_template(
        "clientes/detalle.html",
        active_page="clientes",
        cliente_id=cliente_id,
    )


@bp.get("/ventas")
@login_required
def ventas():
    return render_template("ventas/lista.html", active_page="ventas")


@bp.get("/ventas/nueva")
@login_required
def venta_nueva():
    return render_template("ventas/nueva.html", active_page="ventas")


@bp.get("/ventas/<int:venta_id>")
@login_required
def venta_detalle(venta_id):
    return render_template(
        "ventas/detalle.html",
        active_page="ventas",
        venta_id=venta_id,
    )


@bp.get("/ventas/<int:venta_id>/recibo")
@login_required
def venta_recibo(venta_id):
    venta = db.get_or_404(Venta, venta_id)
    return render_template(
        "ventas/recibo.html",
        active_page="ventas",
        venta=venta,
        estado_label=ESTADOS_VENTA.get(venta.estado, venta.estado),
        forma_pago_label=FORMAS_PAGO.get(venta.forma_pago, venta.forma_pago),
        diferencia_ves=venta.precio_final_ves_centavos
        - venta.precio_lista_ves_centavos,
        nueva=request.args.get("nueva") == "1",
    )


@bp.get("/prospectos")
@login_required
def prospectos():
    return render_template("prospectos.html", active_page="prospectos")


@bp.get("/configuracion")
@login_required
def configuracion():
    if current_user.rol != "admin":
        abort(403)
    return render_template("configuracion.html", active_page="configuracion")


@bp.get("/usuarios")
@login_required
def usuarios():
    if current_user.rol != "admin":
        abort(403)
    return render_template("usuarios/lista.html", active_page="usuarios")
