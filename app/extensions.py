import sqlite3

from flask_login import LoginManager
from flask_sqlalchemy import SQLAlchemy
from flask_wtf.csrf import CSRFProtect
from sqlalchemy import event
from sqlalchemy.engine import Engine

from .utils.text import normalizar_busqueda

db = SQLAlchemy()
login_manager = LoginManager()
csrf = CSRFProtect()


@event.listens_for(Engine, "connect")
def _registrar_unaccent(dbapi_connection, connection_record):
    """Expone ``unaccent(texto)`` en SQLite para buscar sin acentos.

    La aplicación usa SQLite; en otros motores el evento no hace nada.
    """
    if isinstance(dbapi_connection, sqlite3.Connection):
        dbapi_connection.create_function(
            "unaccent", 1, normalizar_busqueda, deterministic=True
        )
