from aiogram.fsm.state import State, StatesGroup

class ApplyWizard(StatesGroup):
    full_name = State()   # ФИО
    region = State()      # Регион
    gpa = State()         # Средний балл (GPA)