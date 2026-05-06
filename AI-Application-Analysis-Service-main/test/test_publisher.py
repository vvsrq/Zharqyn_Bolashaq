# test/test_publisher.py
import asyncio
import json
import os
import uuid
from aio_pika import connect_robust, Message

async def main():
    connection = await connect_robust(
        os.getenv("RABBITMQ_URL", "amqp://guest:guest@localhost:5673/")
    )
    
    async with connection:
        channel = await connection.channel()
        await channel.declare_queue("analysis.requests", durable=True)

        test_cases =[
            {
                "type": "STRONG",
                "essay_text": "Я закончил школу-интернат (сирота) с золотой медалью и GPA 4.0. Мой балл ЕНТ - 138. В прошлом году выиграл международную олимпиаду по робототехнике.",
                "motivation_text": "Грант нужен мне для создания AI-лаборатории. Моя цель - автоматизировать медицину в аулах. Я очень мотивирован и готов работать круглосуточно."
            },
            {
                "type": "WEAK",
                "essay_text": "Учусь так себе, GPA где-то 2.3. ЕНТ сдал на 55 баллов. Достижений особо нет, люблю играть в доту.",
                "motivation_text": "Мама заставила подать на грант, потому что платное обучение дорогое. Надеюсь просто поступить куда-нибудь."
            },
            {
                "type": "EMPTY (Missing Data)",
                "essay_text": "",
                "motivation_text": ""
            }
        ]

        for idx, case in enumerate(test_cases):
            app_id = str(uuid.uuid4())
            payload = {
                "application_id": app_id,
                "essay_text": case["essay_text"],
                "motivation_text": case["motivation_text"]
            }

            await channel.default_exchange.publish(
                Message(body=json.dumps(payload).encode()),
                routing_key="analysis.requests"
            )
            
            print(f"🚀 Тестовая заявка [{case['type']}] отправлена! ID: {app_id}")
        
        print("\nПереключитесь в терминал с сервером AI, чтобы увидеть логи обработки!")

if __name__ == "__main__":
    asyncio.run(main())