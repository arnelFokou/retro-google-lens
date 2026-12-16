"""Routes de l'API."""

import logging
import time
from typing import Annotated

from fastapi import APIRouter, File, HTTPException, Response, UploadFile
from fastapi.concurrency import run_in_threadpool

from app import config, services
from app.schemas import ResultatAnalyse, Sante

logger = logging.getLogger("app")
router = APIRouter(prefix="/api")


def message_trop_lourd() -> str:
    """Message affiché quand l'image dépasse la taille autorisée."""
    return f"L'image dépasse {config.TAILLE_MAX_MO} Mo. Essayez une image plus légère."


@router.get("/sante")
def sante(reponse: Response) -> Sante:
    """Vérifie que l'API tourne et que la clé est configurée, sans appeler le modèle."""
    configuree = config.cle_configuree()
    if not configuree:
        reponse.status_code = 503
    return Sante(statut="ok" if configuree else "cle_manquante", cle_configuree=configuree)


@router.post("/analyser")
async def analyser(image: Annotated[UploadFile, File()]) -> ResultatAnalyse:
    """Analyse une image JPEG, PNG ou WebP."""
    limite = config.TAILLE_MAX_MO * 1024 * 1024
    octets = await image.read(limite + 1)
    if len(octets) > limite:
        raise HTTPException(413, message_trop_lourd())
    extension = services.type_image(octets)
    if extension is None:
        raise HTTPException(
            400, "Ce fichier n'est pas une image reconnue. Choisissez une image JPEG, PNG ou WebP."
        )

    logger.info("Analyse reçue (%d Ko)", len(octets) // 1024)
    debut = time.perf_counter()
    try:
        # La fonction est synchrone : un thread évite de bloquer le serveur.
        resultat = await run_in_threadpool(services.analyser_image, octets, extension)
    except services.ErreurAnalyse as e:
        # Seul le type de l'erreur est écrit : ni clé, ni image, ni instructions.
        logger.warning(
            "Analyse échouée en %.1f s : %d %s",
            time.perf_counter() - debut, e.code, type(e.__cause__).__name__,
        )
        raise HTTPException(e.code, e.message) from e
    logger.info("Analyse réussie en %.1f s", time.perf_counter() - debut)
    return resultat
