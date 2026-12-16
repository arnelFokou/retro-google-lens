"""Création de l'application FastAPI."""

import logging
from collections.abc import Awaitable, Callable

from fastapi import FastAPI, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from app import config
from app.routes import message_trop_lourd, router

logging.basicConfig(format="%(asctime)s %(levelname)s %(message)s")
logging.getLogger("app").setLevel(logging.INFO)

app = FastAPI(title="Retro Google Lens")


@app.middleware("http")
async def refuser_envois_trop_lourds(
    requete: Request, suivant: Callable[[Request], Awaitable[Response]]
) -> Response:
    """Refuse un envoi trop lourd d'après sa taille annoncée, avant de le recevoir."""
    taille = requete.headers.get("content-length", "")
    marge = 1024 * 1024  # enveloppe multipart autour de l'image
    if taille.isdigit() and int(taille) > config.TAILLE_MAX_MO * 1024 * 1024 + marge:
        return JSONResponse({"detail": message_trop_lourd()}, status_code=413)
    return await suivant(requete)


@app.exception_handler(RequestValidationError)
async def requete_invalide(_: Request, __: RequestValidationError) -> JSONResponse:
    """Remplace l'erreur technique de FastAPI par un message simple."""
    return JSONResponse({"detail": "Aucune image reçue. Choisissez une image."}, status_code=400)


@app.exception_handler(Exception)
async def erreur_inattendue(_: Request, __: Exception) -> JSONResponse:
    """Évite d'exposer les détails d'une erreur imprévue."""
    return JSONResponse(
        {"detail": "Un problème est survenu. Réessayez dans un instant."}, status_code=500
    )


app.include_router(router)
# En dernier : sert index.html sur « / ». Seul le contenu de static/ est public.
app.mount("/", StaticFiles(directory=config.DOSSIER_STATIC, html=True), name="static")
