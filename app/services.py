"""Adaptateur entre l'API et les fonctions existantes de backend.py."""

import math
import os
import tempfile
from functools import lru_cache

import groq

from app import config
from app.schemas import ResultatAnalyse
from backend import GoogleLensVlmAgent


class ErreurAnalyse(Exception):
    """Échec de l'analyse, avec un code HTTP et un message pour l'utilisateur."""

    def __init__(self, code: int, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


def type_image(octets: bytes) -> str | None:
    """Reconnaît le format d'après les premiers octets et renvoie son extension."""
    if octets.startswith(b"\xff\xd8\xff"):
        return ".jpg"
    if octets.startswith(b"\x89PNG\r\n\x1a\n"):
        return ".png"
    if octets[:4] == b"RIFF" and octets[8:12] == b"WEBP":
        return ".webp"
    return None


@lru_cache(maxsize=1)
def obtenir_agent() -> GoogleLensVlmAgent:
    """Crée l'agent une seule fois et limite la durée de ses appels au modèle."""
    agent = GoogleLensVlmAgent()
    # Sans nouvel essai automatique, sinon le délai maximum serait multiplié.
    agent.client = agent.client.with_options(timeout=config.DELAI_MAX_S, max_retries=0)
    return agent


def normaliser_confiance(valeur: object) -> float:
    """Ramène la confiance entre 0 et 1.

    Le modèle renvoie normalement déjà un nombre de 0 à 1. S'il répond en
    pourcentage (95), la valeur est divisée par 100.
    """
    nombre = float(valeur)  # type: ignore[arg-type]
    if not math.isfinite(nombre):
        raise ValueError("confiance non finie")
    if nombre > 1:
        nombre /= 100
    return min(max(nombre, 0.0), 1.0)


def analyser_image(octets: bytes, extension: str) -> ResultatAnalyse:
    """Analyse une image avec get_search_url et traduit ses erreurs en français."""
    if not config.cle_configuree():
        raise ErreurAnalyse(502, "Le service d'analyse n'est pas encore configuré.")

    # get_search_url attend un chemin : fichier temporaire, supprimé dans tous les cas.
    descripteur, chemin = tempfile.mkstemp(suffix=extension)
    try:
        with os.fdopen(descripteur, "wb") as fichier:
            fichier.write(octets)
        requete, confiance, lien = obtenir_agent().get_search_url(chemin)
        description = str(requete or "").strip()
        return ResultatAnalyse(
            description=description,
            confiance=normaliser_confiance(confiance),
            lien_google=lien if description else None,
        )
    except groq.RateLimitError as e:
        raise ErreurAnalyse(
            429, "Trop d'analyses ont été demandées. Patientez une minute, puis réessayez."
        ) from e
    except groq.APITimeoutError as e:
        raise ErreurAnalyse(504, "L'analyse a pris trop de temps. Réessayez.") from e
    except groq.APIStatusError as e:
        if e.status_code == 413:
            raise ErreurAnalyse(
                413, "L'image est trop lourde pour être analysée. Essayez une image plus légère."
            ) from e
        raise ErreurAnalyse(
            502, "Le service d'analyse est indisponible. Réessayez dans un instant."
        ) from e
    except groq.GroqError as e:
        raise ErreurAnalyse(
            502, "Le service d'analyse est indisponible. Réessayez dans un instant."
        ) from e
    except (KeyError, TypeError, ValueError) as e:  # réponse du modèle inexploitable
        raise ErreurAnalyse(
            502, "Le résultat de l'analyse est inexploitable. Réessayez."
        ) from e
    finally:
        os.remove(chemin)
