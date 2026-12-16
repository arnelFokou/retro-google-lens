"""Modèles des réponses de l'API."""

from pydantic import BaseModel, Field


class ResultatAnalyse(BaseModel):
    """Résultat d'une analyse : exactement trois champs."""

    description: str = Field(description="Ce que le modèle a identifié (vide si rien)")
    confiance: float = Field(ge=0, le=1, description="Confiance du modèle, de 0 à 1")
    lien_google: str | None = Field(description="Recherche Google Images, ou null si rien")


class Sante(BaseModel):
    """État de l'API."""

    statut: str
    cle_configuree: bool
