# test_publisher.py
import asyncio
import json
import os
import uuid
from aio_pika import connect_robust, Message

async def main():
    # Подключаемся к RabbitMQ (как это делал бы Java-сервис)
    connection = await connect_robust(
        os.getenv("RABBITMQ_URL", "amqp://guest:guest@localhost:5673/")
    )
    
    async with connection:
        channel = await connection.channel()
        
        # Убеждаемся, что очередь существует
        await channel.declare_queue("analysis.requests", durable=True)

        # 1. Генерируем случайный ID заявки
        app_id = str(uuid.uuid4())
        
        # 2. Формируем фейковую заявку от студента
        payload = {
            "application_id": app_id,
            "essay_text": (
                "Меня зовут Арман, я из Алматы. Я всегда мечтал изучать ИИ. "
                "В 2024 году я выиграл республиканскую олимпиаду по информатике. "
                "В будущем хочу создать стартап в сфере медицины в Казахстане. "
                "Правда, мой GPA немного просел (около 2.8), потому что я много времени "
                "уделял волонтерству в приюте для животных."
            ),
            "motivation_text": (
                "Я очень хочу получить этот грант Zharqyn Bolashaq, потому что "
                "он покроет мои расходы на обучение. Обещаю учиться на отлично, "
                "хотя иногда мне сложно дается математика."
            )
        }

        # 3. Кидаем сообщение в очередь RabbitMQ
        await channel.default_exchange.publish(
            Message(body=json.dumps(payload).encode()),
            routing_key="analysis.requests"
        )
        
        print(f"🚀 Тестовая заявка отправлена в очередь!")
        print(f"ID заявки: {app_id}")
        print("Переключись в терминал с сервером и смотри магию! ✨")

if __name__ == "__main__":
    asyncio.run(main())
