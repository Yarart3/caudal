"""Sugerencias de categoría para los movimientos por revisar (Fase 5, paso 5.6).

Clasificador **Naive Bayes multinomial** entrenado con los movimientos que el propio usuario ya
tiene categorizados (a mano o por una regla). No usa ningún modelo externo ni dependencias
nuevas: se entrena en cada petición (milisegundos con unos miles de movimientos) y no guarda
nada en la BD, así que siempre está al día y no viaja en los backups.

Cómo decide:
- El concepto se parte en palabras (`normalize_text`: mayúsculas y sin acentos). Se quitan las
  que no dicen nada del gasto (COMPRA, TARJ, BIZUM, ENVIAT…), los números y las de una letra.
- Se añade una «palabra» con el signo del importe, para separar gastos de ingresos.
- Para cada categoría: log P(categoría) + Σ log P(palabra | categoría), con suavizado de
  Laplace. Las palabras que nunca ha visto no cuentan.
- La confianza es la probabilidad de la mejor categoría frente a las demás (softmax de los
  logaritmos). Solo se sugiere si hay al menos una palabra conocida, suficientes ejemplos y
  la confianza llega al mínimo: mejor no sugerir nada que sugerir al azar.
"""

import math
import re
from collections import Counter, defaultdict
from collections.abc import Iterable
from dataclasses import dataclass, field
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.importers.base import normalize_text
from app.models import Account, Category, Transaction

# Palabras de los extractos que no dicen nada de en qué se ha gastado (castellano, catalán e
# inglés de Wise). Ya normalizadas: mayúsculas y sin acentos.
STOPWORDS = frozenset(
    {
        # tipo de operación
        "COMPRA", "COMPRAS", "TARJ", "TARJETA", "TARGETA", "CARD", "PAGO", "PAG", "PAGAMENT",
        "CARGO", "CARREC", "RECIBO", "REBUT", "REBUDA", "ENVIAT", "ENVIADA", "ENVIADO",
        "RECIBIDO", "RECIBIDA", "BIZUM", "TRANSFER", "TRANSFERENCIA", "TRANSF", "TRF",
        "IMMEDIATA", "INMEDIATA", "ENVIAMENT", "DINERS", "DINE", "DINERO", "PAYMENT", "TO",
        "FROM", "SENT", "RECEIVED", "MONEY", "DEVOLUCION", "DEVOLUCIO", "ABONO",
        # artículos, preposiciones y formas jurídicas
        "DE", "DEL", "LA", "EL", "LOS", "LAS", "LES", "ELS", "EN", "CON", "AMB", "PER", "POR",
        "PARA", "Y", "I", "THE", "AND", "OF", "SL", "SA", "SLU", "SCP", "SC", "WWW", "COM",
        "ES", "CAT",
    }
)  # fmt: skip

_WORD = re.compile(r"[A-Z0-9]+")
SIGN_EXPENSE = "<GASTO>"
SIGN_INCOME = "<INGRESO>"

# Cuántos movimientos categorizados hacen falta antes de sugerir nada
MIN_TRAINING = 5
# Confianza mínima (0-1) para sugerir
MIN_CONFIDENCE = 0.5
# Con qué movimientos se entrena: los más recientes (los gustos y los comercios cambian)
MAX_TRAINING = 5000


def tokenize(description: str) -> list[str]:
    """Palabras útiles del concepto: sin las de STOPWORDS, sin números y sin las de una
    letra. «COMPRA TARJ. 1234 netflix.com 05/09» → ["NETFLIX"]."""
    words = _WORD.findall(normalize_text(description))
    return [w for w in words if len(w) > 1 and not w.isdigit() and w not in STOPWORDS]


def _features(description: str, amount: Decimal) -> list[str]:
    return [*tokenize(description), SIGN_INCOME if amount > 0 else SIGN_EXPENSE]


@dataclass(frozen=True)
class Suggestion:
    category_id: int
    confidence: float  # 0-1


@dataclass
class NaiveBayes:
    """Naive Bayes multinomial con suavizado de Laplace (alfa = 1)."""

    docs: Counter[int] = field(default_factory=Counter)  # categoría → nº de movimientos
    words: dict[int, Counter[str]] = field(default_factory=lambda: defaultdict(Counter))
    vocabulary: set[str] = field(default_factory=set)

    @property
    def size(self) -> int:
        return sum(self.docs.values())

    def learn(self, description: str, amount: Decimal, category_id: int) -> None:
        self.docs[category_id] += 1
        for word in _features(description, amount):
            self.words[category_id][word] += 1
            self.vocabulary.add(word)

    def predict(self, description: str, amount: Decimal) -> Suggestion | None:
        """La categoría más probable, o None si no hay con qué decidir o no está clara."""
        if self.size < MIN_TRAINING:
            return None
        features = [w for w in _features(description, amount) if w in self.vocabulary]
        # Con solo el signo, la «sugerencia» sería la categoría más usada: no aporta nada
        if not any(w not in (SIGN_EXPENSE, SIGN_INCOME) for w in features):
            return None

        vocabulary_size = len(self.vocabulary)
        scores: dict[int, float] = {}
        for category_id, count in self.docs.items():
            counts = self.words[category_id]
            denominator = sum(counts.values()) + vocabulary_size
            score = math.log(count / self.size)
            for word in features:
                score += math.log((counts[word] + 1) / denominator)
            scores[category_id] = score

        best = max(scores, key=lambda c: (scores[c], -c))
        # Softmax estable: se resta el máximo antes de exponenciar
        top = scores[best]
        total = sum(math.exp(s - top) for s in scores.values())
        confidence = 1 / total
        if confidence < MIN_CONFIDENCE:
            return None
        return Suggestion(best, confidence)


def train(db: Session, user_id: int) -> NaiveBayes:
    """Modelo con los movimientos categorizados del usuario (a mano o por regla), sin las
    transferencias internas. Solo los del usuario: lo de otro nunca influye."""
    rows = db.execute(
        select(Transaction.description, Transaction.amount, Transaction.category_id)
        .join(Account, Account.id == Transaction.account_id)
        .join(Category, Category.id == Transaction.category_id)
        .where(
            Account.user_id == user_id,
            Category.user_id == user_id,
            Transaction.category_status.in_(("auto", "manual")),
            Transaction.is_internal_transfer.is_(False),
        )
        .order_by(Transaction.date.desc(), Transaction.id.desc())
        .limit(MAX_TRAINING)
    )
    model = NaiveBayes()
    for description, amount, category_id in rows:
        model.learn(description, amount, category_id)
    return model


def suggest_categories(
    db: Session, user_id: int, transactions: Iterable[Transaction]
) -> dict[int, Suggestion]:
    """Sugerencia para cada movimiento (id → sugerencia); los que no tienen, no salen."""
    model = train(db, user_id)
    result: dict[int, Suggestion] = {}
    for tx in transactions:
        suggestion = model.predict(tx.description, tx.amount)
        if suggestion is not None:
            result[tx.id] = suggestion
    return result
