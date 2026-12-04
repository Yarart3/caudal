"""Modelos de la BD. Importarlos aquí hace que Alembic los vea todos."""

from app.models.account import Account
from app.models.backup_log import BackupLog
from app.models.benchmark_price import BenchmarkPrice
from app.models.category import Category
from app.models.exchange_rate import ExchangeRate
from app.models.goal import Goal
from app.models.import_batch import Import
from app.models.interest import InterestAdjustment, InterestRate
from app.models.investment_operation import InvestmentOperation
from app.models.manual_recurring import ManualRecurring, RecurringHidden
from app.models.manual_valuation import ManualValuation
from app.models.price import Price
from app.models.product import Product
from app.models.rule import Rule
from app.models.session import UserSession
from app.models.sync_state import SyncState
from app.models.transaction import Transaction
from app.models.user import User

__all__ = [
    "Account",
    "BackupLog",
    "BenchmarkPrice",
    "Category",
    "ExchangeRate",
    "Goal",
    "Import",
    "InterestAdjustment",
    "InterestRate",
    "InvestmentOperation",
    "ManualRecurring",
    "ManualValuation",
    "Price",
    "RecurringHidden",
    "Product",
    "Rule",
    "SyncState",
    "Transaction",
    "User",
    "UserSession",
]
