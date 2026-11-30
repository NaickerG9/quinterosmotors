import unicodedata


def normalizar_busqueda(texto):
    """Minúsculas y sin acentos, para comparar búsquedas escritas en español.

    "Pérez", "PEREZ" y "perez" producen el mismo resultado. Se usa tanto en
    Python (término buscado) como en la función SQLite ``unaccent`` (columnas).
    """
    if texto is None:
        return None
    descompuesto = unicodedata.normalize("NFKD", str(texto))
    return "".join(
        caracter for caracter in descompuesto if not unicodedata.combining(caracter)
    ).lower()
