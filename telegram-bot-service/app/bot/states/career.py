from aiogram.fsm.state import State, StatesGroup

class CareerTest(StatesGroup):
    interests = State()     # Шаг 1: Интересы
    strengths = State()     # Шаг 2: Сильные стороны
    subjects = State()      # Шаг 3: Любимые предметы
    personality = State()   # Шаг 4: Тип личности