"""Paramètres de l'API, lus dans .env.secrets ou dans l'environnement."""

import os
from pathlib import Path

from dotenv import load_dotenv

RACINE = Path(__file__).resolve().parent.parent
DOSSIER_STATIC = RACINE / "static"

load_dotenv(RACINE / ".env.secrets")

TAILLE_MAX_MO: int = int(os.getenv("TAILLE_MAX_MO", "20"))
DELAI_MAX_S: float = float(os.getenv("DELAI_MAX_S", "45"))


def cle_configuree() -> bool:
    """Indique si la clé Groq est présente, sans jamais la renvoyer."""
    return bool(os.getenv("GROQ_API_KEY", "").strip())
