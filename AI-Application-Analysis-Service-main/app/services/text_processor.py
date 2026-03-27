# app/services/text_processor.py
import re


class TextProcessor:
    @staticmethod
    def sanitize(text: str, max_length: int = 30000) -> str:
        if not text:
            return ""

        # 1. Удаляем контрольные символы (оставляем только обычный текст и переносы строк)
        text = re.sub(r'[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]', '', text)

        # 2. Убираем лишние пробелы и пустые строки
        text = re.sub(r'\n+', '\n', text)
        text = text.strip()

        # 3. Обрезка длины (чтобы точно влезть в контекстное окно)
        if len(text) > max_length:
            text = text[:max_length] + "... [TRUNCATED]"

        return text