@echo off
rem Instalador de dependencias para Windows - Quinteros Motor's
rem Prepara el entorno, compila el CSS, inicializa la BD demo y ejecuta la interfaz.
setlocal EnableExtensions
cd /d "%~dp0"

rem ---------------------------------------------------------------------------
rem 1. Buscar Python 3.11 o superior (preferimos 3.14, luego 3.x del launcher).
rem ---------------------------------------------------------------------------
set "PYTHON="
set "PYARGS="

rem Se prueba de verdad que el candidato pueda crear un venv con pip: algunos
rem Python de la Microsoft Store o instalaciones danadas fallan en ensurepip.
call :probe_py py -3.14
if not errorlevel 1 (
  set "PYTHON=py"
  set "PYARGS=-3.14"
  goto :python_ok
)

call :probe_py py -3
if not errorlevel 1 (
  set "PYTHON=py"
  set "PYARGS=-3"
  goto :python_ok
)

call :probe_py python ""
if not errorlevel 1 (
  set "PYTHON=python"
  goto :python_ok
)

echo ERROR: no se encontro un Python 3.11 o superior capaz de crear entornos.
echo Instala Python desde https://www.python.org/downloads/ y marca "Add Python to PATH".
goto :error

:probe_py
setlocal
set "PROBE_DIR=%TEMP%\qm_probe_%RANDOM%%RANDOM%"
"%~1" %~2 -c "import sys; raise SystemExit(0 if sys.version_info >= (3, 11) else 1)" >nul 2>nul
if errorlevel 1 goto :probe_fail
"%~1" %~2 -m venv "%PROBE_DIR%" >nul 2>nul
if errorlevel 1 goto :probe_fail
"%PROBE_DIR%\Scripts\python.exe" -c "import pip" >nul 2>nul
if errorlevel 1 goto :probe_fail
rmdir /s /q "%PROBE_DIR%" >nul 2>nul
endlocal & exit /b 0

:probe_fail
rmdir /s /q "%PROBE_DIR%" >nul 2>nul
endlocal & exit /b 1

:python_ok
where npm >nul 2>nul
if errorlevel 1 (
  echo ERROR: no se encontro npm. Instala Node.js antes de continuar.
  goto :error
)

rem ---------------------------------------------------------------------------
rem 2. Elegir el venv. Si Proyecto\ es un venv de Linux (solo tiene bin\),
rem    usamos Proyecto-win\ para no destruir el entorno de Linux.
rem ---------------------------------------------------------------------------
set "VENV_DIR=Proyecto"
if exist "Proyecto\Scripts\python.exe" goto :venv_chosen
if exist "Proyecto-win\Scripts\python.exe" (
  set "VENV_DIR=Proyecto-win"
  goto :venv_chosen
)
if exist "Proyecto\bin\python" (
  set "VENV_DIR=Proyecto-win"
  echo [1/7] Se detecto un entorno Linux en Proyecto - se usara Proyecto-win para Windows.
)
goto :venv_chosen

:venv_chosen
set "VENV_PY=%VENV_DIR%\Scripts\python.exe"
if not exist "%VENV_PY%" goto :venv_create
rem Si el venv ya funciona, se conserva tal cual (no se toca pyvenv.cfg).
"%VENV_PY%" -c "import sys" >nul 2>nul
if not errorlevel 1 goto :venv_ok
goto :venv_config

:venv_create
if exist "%VENV_DIR%\bin\python" (
  echo ERROR: %VENV_DIR%\ ya contiene un venv de Linux. Usa otro VENV_DIR.
  goto :error
)
echo [1/7] Creando el entorno virtual en %VENV_DIR%\
"%PYTHON%" %PYARGS% -m venv "%VENV_DIR%"
if errorlevel 1 goto :error
goto :venv_ok

:venv_config
rem Actualiza pyvenv.cfg con el Python de esta maquina. Asi el venv sigue
rem funcionando si se mueve el disco o cambia la ruta de Python.
"%PYTHON%" %PYARGS% -c "import sys; print(sys.executable)" > "%TEMP%\qm_base_py.txt"
set /p BASE_PY=<"%TEMP%\qm_base_py.txt"
"%PYTHON%" %PYARGS% -c "import sys; print(str(sys.version_info.major) + '.' + str(sys.version_info.minor))" > "%TEMP%\qm_pyver.txt"
set /p PYVER=<"%TEMP%\qm_pyver.txt"
del "%TEMP%\qm_base_py.txt" >nul 2>nul
del "%TEMP%\qm_pyver.txt" >nul 2>nul

if not defined BASE_PY (
  echo ERROR: no se pudo detectar el interprete base de Python.
  goto :error
)
if not defined PYVER (
  echo ERROR: no se pudo detectar la version de Python.
  goto :error
)
for %%I in ("%BASE_PY%") do set "BASE_HOME=%%~dpI"

> "%VENV_DIR%\pyvenv.cfg" echo home = %BASE_HOME%
>> "%VENV_DIR%\pyvenv.cfg" echo include-system-site-packages = false
>> "%VENV_DIR%\pyvenv.cfg" echo version = %PYVER%
>> "%VENV_DIR%\pyvenv.cfg" echo executable = %BASE_PY%
>> "%VENV_DIR%\pyvenv.cfg" echo command = %BASE_PY% -m venv %VENV_DIR%

"%VENV_PY%" -c "import os, sys; raise SystemExit(0 if os.path.basename(sys.prefix) == sys.argv[1] else 1)" "%VENV_DIR%" >nul 2>nul
if errorlevel 1 goto :venv_broken
goto :venv_ok

:venv_broken
if defined QM_REPAIRED (
  echo ERROR: el entorno virtual sigue sin funcionar.
  goto :error
)
set "QM_REPAIRED=1"
echo [1/7] Reparando el entorno virtual...
if not exist "%VENV_DIR%\bin\python" goto :venv_recreate
rem Es un venv de Linux: pasamos a Proyecto-win sin borrar el entorno de Linux.
set "VENV_DIR=Proyecto-win"
set "VENV_PY=%VENV_DIR%\Scripts\python.exe"
if exist "%VENV_PY%" goto :venv_config
"%PYTHON%" %PYARGS% -m venv "%VENV_DIR%"
if errorlevel 1 goto :error
goto :venv_config

:venv_recreate
rmdir /s /q "%VENV_DIR%"
"%PYTHON%" %PYARGS% -m venv "%VENV_DIR%"
if errorlevel 1 goto :error
goto :venv_config

:venv_ok
echo [1/7] Entorno virtual listo: %VENV_DIR%\

rem ---------------------------------------------------------------------------
rem 3. .env con SECRET_KEY aleatorio (solo la primera vez).
rem ---------------------------------------------------------------------------
if exist ".env" (
  echo [2/7] .env ya existe; se conserva.
  goto :deps
)
if not exist ".env.example" (
  echo ERROR: falta .env.example; no se puede crear .env.
  goto :error
)
copy /y ".env.example" ".env" >nul
for /f "usebackq delims=" %%S in (`"%VENV_PY%" -c "import secrets; print(secrets.token_urlsafe(48))"`) do set "QM_SECRET=%%S"
if not defined QM_SECRET (
  echo ERROR: no se pudo generar el SECRET_KEY.
  goto :error
)
powershell -NoProfile -Command "(Get-Content -LiteralPath '.env') -replace '^SECRET_KEY=.*','SECRET_KEY=%QM_SECRET%' | Set-Content -LiteralPath '.env' -Encoding ASCII"
if errorlevel 1 goto :error
echo [2/7] Creado .env con SECRET_KEY aleatorio.

:deps
echo [3/7] Instalando dependencias Python...
"%VENV_PY%" -m pip install --disable-pip-version-check -r requirements.txt
if errorlevel 1 goto :error
"%VENV_PY%" -m pip install --disable-pip-version-check -r requirements-dev.txt
if errorlevel 1 goto :error

echo [4/7] Instalando dependencias frontend...
call npm install
if errorlevel 1 goto :error

echo [5/7] Compilando CSS...
call npm run css:build
if errorlevel 1 goto :error

echo [6/7] Inicializando base de datos y datos demo...
"%VENV_PY%" -m flask --app app init-db
if errorlevel 1 goto :error
"%VENV_PY%" -m flask --app app seed-demo
if errorlevel 1 goto :error

echo.
echo Listo. Interfaz: http://127.0.0.1:5000/login
echo Las cuentas demo, si se crearon, se indicaron en la salida de seed-demo.
echo Cierra esta ventana o presiona Ctrl+C para detener el servidor.
echo.

echo [7/7] Iniciando servidor...
start "" /b powershell -NoProfile -WindowStyle Hidden -Command "Start-Sleep -Seconds 3; Start-Process 'http://127.0.0.1:5000/login'"
"%VENV_PY%" -m flask --app app run --host 127.0.0.1 --port 5000
if errorlevel 1 goto :error
exit /b 0

:error
echo.
echo El instalador no pudo completar. Revisa los mensajes anteriores.
pause
exit /b 1
