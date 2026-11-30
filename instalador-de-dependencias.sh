#!/usr/bin/env bash
# Instalador de dependencias para Linux — Quinteros Motor's
# Prepara el entorno, compila el CSS, inicializa la BD demo y ejecuta la interfaz.
set -euo pipefail

cd "$(dirname "$0")"

# Busca un Python >= 3.11 que además pueda crear venvs con pip. Algunos
# Python de ~/.local o de uv traen ensurepip roto; se prueban de verdad en un
# directorio temporal para no fallar a mitad de la instalación.
probe_python() {
  local python="$1" tmp
  "$python" -c 'import sys; raise SystemExit(0 if sys.version_info >= (3, 11) else 1)' \
    >/dev/null 2>&1 || return 1
  tmp="$(mktemp -d "${TMPDIR:-/tmp}/qm-venv-XXXXXX")" || return 1
  if "$python" -m venv "$tmp" >/dev/null 2>&1 && "$tmp/bin/python" -c 'import pip' >/dev/null 2>&1; then
    rm -rf "$tmp"
    return 0
  fi
  rm -rf "$tmp"
  # Un fallo transitorio de ensurepip no debe descartar un Python válido.
  tmp="$(mktemp -d "${TMPDIR:-/tmp}/qm-venv-XXXXXX")" || return 1
  if "$python" -m venv "$tmp" >/dev/null 2>&1 && "$tmp/bin/python" -c 'import pip' >/dev/null 2>&1; then
    rm -rf "$tmp"
    return 0
  fi
  rm -rf "$tmp"
  return 1
}

if [ -n "${PYTHON_BIN:-}" ]; then
  if ! command -v "$PYTHON_BIN" >/dev/null 2>&1 || ! probe_python "$PYTHON_BIN"; then
    echo "ERROR: PYTHON_BIN='$PYTHON_BIN' no es un Python 3.11+ capaz de crear venvs." >&2
    exit 1
  fi
else
  PYTHON_BIN=""
  for candidate in /usr/bin/python3.14 /usr/local/bin/python3.14 \
                   /usr/bin/python3 /usr/local/bin/python3 \
                   python3.14 python3 python; do
    path="$(command -v "$candidate" 2>/dev/null || true)"
    [ -n "$path" ] || continue
    if probe_python "$path"; then
      PYTHON_BIN="$path"
      break
    fi
  done
  if [ -z "$PYTHON_BIN" ]; then
    echo "ERROR: no se encontró un Python 3.11+ que pueda crear venvs con pip." >&2
    echo "Instala python3-venv (Debian/Ubuntu) o python (Arch) y vuelve a intentar." >&2
    exit 1
  fi
fi

echo "Python: $PYTHON_BIN ($("$PYTHON_BIN" -c 'import platform; print(platform.python_version())'))"

if ! command -v npm >/dev/null 2>&1; then
  echo "ERROR: no se encontró npm. Instala Node.js antes de continuar." >&2
  exit 1
fi

# Elige un venv de Linux. Si Proyecto/ es un venv creado en Windows (solo
# tiene Scripts\), usa Proyecto-linux/ para no destruirlo.
if [ -z "${VENV_DIR:-}" ]; then
  if [ -x "Proyecto/bin/python" ]; then
    VENV_DIR="Proyecto"
  elif [ -x "Proyecto-linux/bin/python" ]; then
    VENV_DIR="Proyecto-linux"
  elif [ -d "Proyecto/Scripts" ]; then
    VENV_DIR="Proyecto-linux"
    echo "[1/7] Se detectó un entorno Windows en Proyecto/; se usará Proyecto-linux/."
  else
    VENV_DIR="Proyecto"
  fi
fi

case "$VENV_DIR" in
  ""|"."|"/"|"..") echo "ERROR: VENV_DIR no es válido: '$VENV_DIR'" >&2; exit 1 ;;
esac

if [ ! -f "$VENV_DIR/pyvenv.cfg" ] || [ ! -d "$VENV_DIR/bin" ]; then
  if [ -f "$VENV_DIR/Scripts/python.exe" ]; then
    echo "ERROR: $VENV_DIR/ es un venv de Windows; elige otro VENV_DIR (p. ej. Proyecto-linux)." >&2
    exit 1
  fi
  if [ -d "$VENV_DIR" ] && [ ! -f "$VENV_DIR/pyvenv.cfg" ] && [ -n "$(ls -A "$VENV_DIR" 2>/dev/null)" ]; then
    echo "ERROR: $VENV_DIR/ existe, no está vacío y no es un venv; elige otro VENV_DIR." >&2
    exit 1
  fi
  echo "[1/7] Creando el entorno virtual en $VENV_DIR/"
  rm -rf "$VENV_DIR"
  # ensurepip puede fallar de forma transitoria; se reintenta una vez.
  if ! "$PYTHON_BIN" -m venv "$VENV_DIR"; then
    echo "[1/7] Reintentando la creación del entorno virtual..."
    rm -rf "$VENV_DIR"
    "$PYTHON_BIN" -m venv "$VENV_DIR"
  fi
else
  echo "[1/7] Reparando el entorno virtual para esta ruta/usuario."
fi

# Deja el venv portable entre rutas, usuarios y máquinas (shebangs relativos,
# activate dinámico, intérprete del sistema) sin borrar los paquetes instalados.
VENV_DIR="$VENV_DIR" bash scripts/venv-fix.sh
VENV_PYTHON="$(cd "$VENV_DIR/bin" && pwd)/python"

if [ ! -f .env ]; then
  cp .env.example .env
  secret="$("$PYTHON_BIN" -c 'import secrets; print(secrets.token_urlsafe(48))')"
  sed -i "s|^SECRET_KEY=.*|SECRET_KEY=$secret|" .env
  echo "[2/7] Creado .env con SECRET_KEY aleatorio."
else
  echo "[2/7] .env ya existe; se conserva."
fi

echo "[3/7] Instalando dependencias Python..."
"$VENV_PYTHON" -m pip install -r requirements.txt
"$VENV_PYTHON" -m pip install -r requirements-dev.txt
# pip acaba de crear bin/flask, bin/pytest... con shebangs absolutos; se
# vuelven a dejar portables.
VENV_DIR="$VENV_DIR" bash scripts/venv-fix.sh --quiet

echo "[4/7] Instalando dependencias frontend..."
npm install

echo "[5/7] Compilando CSS..."
npm run css:build

echo "[6/7] Inicializando base de datos y datos demo..."
"$VENV_PYTHON" -m flask --app app init-db
"$VENV_PYTHON" -m flask --app app seed-demo

echo ""
echo "Listo. Interfaz: http://127.0.0.1:5000/login"
echo "Las cuentas demo, si se crearon, se indicaron en la salida de seed-demo."
echo "Presiona Ctrl+C para detener el servidor."
echo ""

echo "[7/7] Iniciando servidor..."
# Abre el navegador solo si hay sesión gráfica; en servidores/SSH no molesta.
if [ -n "${DISPLAY:-}${WAYLAND_DISPLAY:-}" ]; then
  ( sleep 2; "$VENV_PYTHON" -m webbrowser -t "http://127.0.0.1:5000/login" >/dev/null 2>&1 || true ) &
fi
exec "$VENV_PYTHON" -m flask --app app run --host 127.0.0.1 --port 5000
