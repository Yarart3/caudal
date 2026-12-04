"""Ajustes → Pantallas (R.6m): qué tarjetas ve cada usuario y en qué orden.

GET /api/layout → `{layout}` (None si no ha cambiado nada) · PUT /api/layout guarda lo elegido.
El servidor no conoce las tarjetas (las define el frontend, `layout.ts`): solo comprueba la
forma y los tamaños, para que no se pueda guardar cualquier cosa. Cada usuario, lo suyo.
"""

from typing import Annotated, Literal

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field, StringConstraints
from sqlalchemy.orm import Session

from app.auth.deps import current_user
from app.db import get_db
from app.models import User

router = APIRouter(prefix="/api/layout", tags=["layout"])

# «barra»: el orden de las pestañas de la barra lateral (R.6o); sus «tarjetas» son las pestañas
Screen = Literal["patrimonio", "movimientos", "inversiones", "barra"]
BlockId = Annotated[str, StringConstraints(pattern=r"^[a-z0-9-]{1,40}$")]


class BlockChoice(BaseModel):
    id: BlockId
    visible: bool


Layout = dict[Screen, Annotated[list[BlockChoice], Field(max_length=40)]]


class LayoutBody(BaseModel):
    layout: Layout | None  # None = volver al orden de fábrica


@router.get("")
def get_layout(user: User = Depends(current_user)) -> LayoutBody:
    return LayoutBody(layout=user.layout)


@router.put("")
def put_layout(
    body: LayoutBody, user: User = Depends(current_user), db: Session = Depends(get_db)
) -> LayoutBody:
    user.layout = (
        None
        if body.layout is None
        else {screen: [b.model_dump() for b in blocks] for screen, blocks in body.layout.items()}
    )
    db.commit()
    return LayoutBody(layout=user.layout)
