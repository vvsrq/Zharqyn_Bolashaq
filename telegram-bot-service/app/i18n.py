TEXTS: dict[str, dict[str, str]] = {
    "ru": {
        # lang
        "lang_greeting": "👋 <b>Здравствуйте / Сәлеметсіз бе / Hello!</b>\n\nВыберите язык:\nТілді таңдаңыз:\nChoose language:",
        "choose_lang": "🌐 <b>Выберите язык / Тілді таңдаңыз / Choose language:</b>",
        "lang_set": "✅ Язык изменён на <b>Русский</b>",
        # start
        "checking_token": "🔄 Проверяю токен привязки...",
        "account_linked": "✅ <b>Аккаунт успешно привязан!</b>\n\nВаш профиль: <code>{email}</code>\n\nТеперь вы будете получать уведомления о статусе заявок сюда. Используйте /status для проверки или /career для профориентации.",
        "token_invalid": "❌ <b>Ошибка:</b> Токен недействителен или истёк.\n\nСгенерируйте новую ссылку в личном кабинете.",
        "welcome": "👋 Привет! Я бот <b>Zharqyn Bolashaq</b>.\n\nЧтобы получать статусы по заявкам, привяжите аккаунт в личном кабинете на сайте → кнопка <b>«Привязать Telegram»</b>.\n\n👉 Подать заявку: /apply\n👉 Узнать статус заявок: /status\n👉 Пройти профориентацию: /career\n👉 Сменить язык: /lang",
        # apply
        "apply_not_linked": "🔒 <b>Для подачи заявки необходимо войти в систему.</b>\n\nПривяжите Telegram в личном кабинете или пройдите /career.",
        "apply_checking": "🔄 Проверяю ваши текущие заявки...",
        "apply_draft_exists": "📝 <b>У вас уже есть незаконченная заявка!</b>\n\nПерейдите на сайт, чтобы продолжить:\n\n👉 <a href='{base_url}/applications/{draft_id}/edit'>Продолжить заполнение</a>",
        "apply_wizard_intro": "🚀 <b>Создадим черновик вашей заявки!</b>\nЯ задам 3 вопроса. Остальное заполните на сайте.\n\n<i>Шаг 1 из 3:</i> Введите ваше полное ФИО (как в документах):",
        "apply_step2": "📍 <i>Шаг 2 из 3:</i> Укажите регион или город проживания (например: Алматы):",
        "apply_step3": "📊 <i>Шаг 3 из 3:</i> Средний балл (GPA) в аттестате?\n(Например: 4.8 или 3.5)",
        "apply_text_only": "⚠️ Пожалуйста, введите текстом (не стикер/фото).",
        "apply_gpa_invalid": "⚠️ Введите корректный балл (число от 0 до 5, например: <b>4.8</b>).",
        "apply_creating": "⏳ Создаю черновик вашей заявки...",
        "apply_auth_error": "❌ Ошибка авторизации. Привяжите аккаунт заново.",
        "apply_success": "✅ <b>Черновик создан!</b>\n\nЗагрузите документы и завершите подачу:\n👉 <a href='{base_url}/applications/{app_id}/edit'>Перейти к заявке #{app_id}</a>",
        "apply_error": "❌ Ошибка при создании черновика. Попробуйте создать заявку на сайте.",
        # status
        "status_not_linked": "🔒 <b>Сначала привяжите аккаунт!</b>\n\nЗайдите в личный кабинет и нажмите «Привязать Telegram».",
        "status_checking": "🔄 Проверяю ваши заявки...",
        "status_server_error": "❌ Ошибка при обращении к серверу. Попробуйте позже.",
        "status_no_apps": "У вас пока нет активных заявок.\n\nПодайте заявку на сайте или пройдите профориентацию: /career",
        "status_header": "📋 <b>Ваши заявки:</b>\n\n",
        "status_open": "Открыть на сайте",
        # help
        "help_text": "🤖 <b>Помощник Zharqyn Bolashaq</b>\n\nДоступные команды:\n🔹 /start — привязка аккаунта\n🔹 /apply — подать заявку (черновик)\n🔹 /status — статусы заявок\n🔹 /career — профориентация с ИИ\n🔹 /lang — сменить язык\n🔹 /help — это сообщение\n\n🌐 <a href='{base_url}'>Официальный сайт</a>",
        # fallback
        "fallback": "Я пока не умею поддерживать свободный разговор 😔\n\nИспользуйте команды:\n👉 /status — статус заявок\n👉 /career — профориентация\n👉 /lang — язык\n👉 /help — справка",
        # career
        "career_intro": "🧠 <b>Экспресс-профориентация с ИИ</b>\n\nОтветьте на 4 вопроса, и ИИ подберёт топ-3 направления.\n\n<b>Вопрос 1: Что вам нравится делать в свободное время?</b>",
        "career_q2": "<b>Вопрос 2: В чём ваши главные сильные стороны?</b>",
        "career_q3": "<b>Вопрос 3: Какие предметы даются вам легче всего?</b>",
        "career_q4": "<b>Вопрос 4: Как вам комфортнее работать?</b>",
        "career_analyzing": "⏳ <i>Анализирую ваши ответы с помощью ИИ... Несколько секунд.</i>",
        "career_service_error": "❌ Сервис профориентации временно недоступен. Попробуйте позже.",
        "career_no_directions": "❌ ИИ не смог определить подходящие направления. Попробуйте ещё раз.",
        "career_result_header": "🎯 <b>ИИ рекомендует следующие направления:</b>\n\n",
        "career_result_footer": "Узнайте подробности и подайте заявку прямо сейчас!",
        "career_site_btn": "🌐 Перейти на сайт для подачи заявки",
        # career keyboard buttons
        "kb_tech": "💻 Технологии и IT",
        "kb_people": "👥 Общение и помощь людям",
        "kb_art": "🎨 Творчество и дизайн",
        "kb_science": "🔬 Наука и исследования",
        "kb_logic": "🧩 Логика и анализ",
        "kb_ideas": "💡 Генерация идей",
        "kb_leadership": "📢 Лидерство и управление",
        "kb_details": "✅ Внимательность к деталям",
        "kb_math": "🧮 Математика / Физика",
        "kb_languages": "📚 Литература / Языки",
        "kb_nature": "🌍 Биология / Химия / География",
        "kb_humanities": "📜 История / Обществознание",
        "kb_introvert": "Тихо и вдумчиво (Интроверт)",
        "kb_extrovert": "Активно и в команде (Экстраверт)",
        "kb_ambivert": "По ситуации (Амбиверт)",
        # notifications
        "notif_submitted": "✅ <b>Ваша заявка #{app_id} успешно принята!</b>\nОжидайте результатов проверки.",
        "notif_status_changed": "📌 <b>Статус заявки обновлён</b>\nБыл: <i>{from_status}</i>\nСтал: <b>{to_status}</b>",
        "notif_ai_completed": "🤖 <b>ИИ-анализ завершён</b>\nПредварительная оценка: <b>{tier}</b>",
        "notif_approved": "🎉 <b>Поздравляем! Ваша заявка ОДОБРЕНА!</b>\nСкоро мы свяжемся для обсуждения деталей.",
        "notif_rejected": "😔 <b>К сожалению, по вашей заявке пришёл отказ.</b>\nПричина: {reason}",
        "notif_doc_rejected": "⚠️ <b>Документ отклонён</b>\nФайл: {doc_name}\nПричина: {reason}\nЗагрузите исправленную версию на сайте.",
        "notif_comment": "💬 <b>Новый комментарий от куратора:</b>\n<i>«{comment}»</i>",
    },
    "kz": {
        # lang
        "choose_lang": "🌐 <b>Выберите язык / Тілді таңдаңыз / Choose language:</b>",
        "lang_set": "✅ Тіл <b>Қазақша</b> тіліне ауыстырылды",
        # start
        "checking_token": "🔄 Байланыстыру токені тексерілуде...",
        "account_linked": "✅ <b>Аккаунт сәтті байланыстырылды!</b>\n\nСіздің профиліңіз: <code>{email}</code>\n\nЕнді өтінімдер туралы хабарландырулар осы жерге жіберіледі. /status — өтінімдерді тексеру, /career — кәсіптік бағдарлау.",
        "token_invalid": "❌ <b>Қате:</b> Токен жарамсыз немесе мерзімі өтіп кетті.\n\nЖаңа сілтеме алу үшін жеке кабинетке өтіңіз.",
        "welcome": "👋 Сәлем! Мен <b>Zharqyn Bolashaq</b> боты.\n\nХабарландырулар алу үшін сайттағы жеке кабинетте <b>«Telegram байланыстыру»</b> түймесін басыңыз.\n\n👉 Өтінім беру: /apply\n👉 Өтінім мәртебесін білу: /status\n👉 Кәсіптік бағдарлау тестінен өту: /career\n👉 Тілді ауыстыру: /lang",
        # apply
        "apply_not_linked": "🔒 <b>Өтінім беру үшін жүйеге кіру қажет.</b>\n\nТелеграмды жеке кабинетте байланыстырыңыз немесе /career өтіңіз.",
        "apply_checking": "🔄 Ағымдағы өтінімдеріңіз тексерілуде...",
        "apply_draft_exists": "📝 <b>Аяқталмаған өтінімініз бар!</b>\n\nЖалғастыру үшін сайтқа өтіңіз:\n\n👉 <a href='{base_url}/applications/{draft_id}/edit'>Толтыруды жалғастыру</a>",
        "apply_wizard_intro": "🚀 <b>Өтінім жасайық!</b>\nМен 3 сұрақ қоямын. Қалғанын сайтта толтырасыз.\n\n<i>1-қадам (3-тен):</i> Толық аты-жөніңізді енгізіңіз (құжаттардағыдай):",
        "apply_step2": "📍 <i>2-қадам (3-тен):</i> Тұрғылықты аймақ немесе қала (мысалы: Алматы):",
        "apply_step3": "📊 <i>3-қадам (3-тен):</i> Орташа балл (GPA)?\n(Мысалы: 4.8 немесе 3.5)",
        "apply_text_only": "⚠️ Мәтінмен жазыңыз (стикер/фото емес).",
        "apply_gpa_invalid": "⚠️ Дұрыс балл енгізіңіз (0-ден 5-ке дейін, мысалы: <b>4.8</b>).",
        "apply_creating": "⏳ Өтінім жасалуда...",
        "apply_auth_error": "❌ Авторизация қатесі. Аккаунтты қайта байланыстырыңыз.",
        "apply_success": "✅ <b>Жоба жасалды!</b>\n\nҚұжаттарды жүктеп, өтінімді аяқтаңыз:\n👉 <a href='{base_url}/applications/{app_id}/edit'>Өтінімге өту #{app_id}</a>",
        "apply_error": "❌ Жоба жасауда қате шықты. Сайтта тікелей өтінім жасап көріңіз.",
        # status
        "status_not_linked": "🔒 <b>Алдымен аккаунтты байланыстырыңыз!</b>\n\nЖеке кабинетке кіріп, «Telegram байланыстыру» түймесін басыңыз.",
        "status_checking": "🔄 Өтінімдеріңіз тексерілуде...",
        "status_server_error": "❌ Серверге қосылу қатесі. Кейінірек қайталаңыз.",
        "status_no_apps": "Сізде әлі белсенді өтінім жоқ.\n\nСайтта өтінім беріңіз немесе кәсіптік бағдарлаудан өтіңіз: /career",
        "status_header": "📋 <b>Сіздің өтінімдеріңіз:</b>\n\n",
        "status_open": "Сайтта ашу",
        # help
        "help_text": "🤖 <b>Zharqyn Bolashaq Көмекшісі</b>\n\nҚолжетімді командалар:\n🔹 /start — аккаунт байланыстыру\n🔹 /apply — өтінім беру (жоба)\n🔹 /status — өтінімдер мәртебесі\n🔹 /career — ИИ кәсіптік бағдарлау\n🔹 /lang — тілді ауыстыру\n🔹 /help — осы хабарлама\n\n🌐 <a href='{base_url}'>Ресми сайт</a>",
        # fallback
        "fallback": "Мен еркін әңгімелесуді әлі білмеймін 😔\n\nКоманды пайдаланыңыз:\n👉 /status — өтінімдер\n👉 /career — кәсіптік бағдарлау\n👉 /lang — тіл\n👉 /help — анықтама",
        # career
        "career_intro": "🧠 <b>ИИ кәсіптік бағдарлау тесті</b>\n\n4 сұраққа жауап беріңіз, ИИ үздік 3 бағытты ұсынады.\n\n<b>1-сұрақ: Бос уақытта не жасауды ұнатасыз?</b>",
        "career_q2": "<b>2-сұрақ: Сіздің басты күшті жақтарыңыз қандай?</b>",
        "career_q3": "<b>3-сұрақ: Қандай пәндер жеңіл беріледі?</b>",
        "career_q4": "<b>4-сұрақ: Жұмыс жасауды қалай ұнатасыз?</b>",
        "career_analyzing": "⏳ <i>ИИ жауаптарыңызды талдауда... Бірнеше секунд.</i>",
        "career_service_error": "❌ Кәсіптік бағдарлау қызметі уақытша қол жетімсіз. Кейінірек қайталаңыз.",
        "career_no_directions": "❌ ИИ бағыттарды анықтай алмады. Қайтадан байқап көріңіз.",
        "career_result_header": "🎯 <b>ИИ келесі бағыттарды ұсынады:</b>\n\n",
        "career_result_footer": "Толығырақ біліп, өтінімді қазір беріңіз!",
        "career_site_btn": "🌐 Өтінім беру үшін сайтқа өту",
        # career keyboard buttons
        "kb_tech": "💻 Технология және IT",
        "kb_people": "👥 Адамдармен қарым-қатынас",
        "kb_art": "🎨 Шығармашылық және дизайн",
        "kb_science": "🔬 Ғылым және зерттеу",
        "kb_logic": "🧩 Логика және талдау",
        "kb_ideas": "💡 Идея генерациясы",
        "kb_leadership": "📢 Көшбасшылық",
        "kb_details": "✅ Бөлшектерге назар аудару",
        "kb_math": "🧮 Математика / Физика",
        "kb_languages": "📚 Әдебиет / Тілдер",
        "kb_nature": "🌍 Биология / Химия / География",
        "kb_humanities": "📜 Тарих / Қоғамтану",
        "kb_introvert": "Тыныш және ойлы (Интроверт)",
        "kb_extrovert": "Белсенді және командада (Экстраверт)",
        "kb_ambivert": "Жағдайға қарай (Амбиверт)",
        # notifications
        "notif_submitted": "✅ <b>#{app_id} өтінімі қабылданды!</b>\nАлдын ала тексеру нәтижелерін күтіңіз.",
        "notif_status_changed": "📌 <b>Өтінім мәртебесі жаңарды</b>\nБолды: <i>{from_status}</i>\nБолды: <b>{to_status}</b>",
        "notif_ai_completed": "🤖 <b>ИИ талдауы аяқталды</b>\nАлдын ала баға: <b>{tier}</b>",
        "notif_approved": "🎉 <b>Құттықтаймыз! Өтінімініз МАҚҰЛДАНДЫ!</b>\nЖақын арада мәліметтерді талқылау үшін хабарласамыз.",
        "notif_rejected": "😔 <b>Өкінішке орай, өтінімініз бойынша бас тартылды.</b>\nСебебі: {reason}",
        "notif_doc_rejected": "⚠️ <b>Құжат қабылданбады</b>\nФайл: {doc_name}\nСебебі: {reason}\nТүзетілген нұсқаны сайтқа жүктеңіз.",
        "notif_comment": "💬 <b>Куратордан жаңа пікір:</b>\n<i>«{comment}»</i>",
    },
    "en": {
        # lang
        "choose_lang": "🌐 <b>Выберите язык / Тілді таңдаңыз / Choose language:</b>",
        "lang_set": "✅ Language changed to <b>English</b>",
        # start
        "checking_token": "🔄 Checking your link token...",
        "account_linked": "✅ <b>Account successfully linked!</b>\n\nYour profile: <code>{email}</code>\n\nYou will now receive application status notifications here. Use /status to check applications or /career for career guidance.",
        "token_invalid": "❌ <b>Error:</b> Token is invalid or expired.\n\nPlease generate a new link in your personal account.",
        "welcome": "👋 Hello! I'm the <b>Zharqyn Bolashaq</b> bot.\n\nTo receive application updates, link your account in your personal cabinet → click <b>«Link Telegram»</b>.\n\n👉 Submit application: /apply\n👉 Check application status: /status\n👉 Take a career test: /career\n👉 Change language: /lang",
        # apply
        "apply_not_linked": "🔒 <b>You need to log in to submit an application.</b>\n\nLink your Telegram in your personal account or take /career.",
        "apply_checking": "🔄 Checking your current applications...",
        "apply_draft_exists": "📝 <b>You already have an unfinished application!</b>\n\nContinue on the website:\n\n👉 <a href='{base_url}/applications/{draft_id}/edit'>Continue application</a>",
        "apply_wizard_intro": "🚀 <b>Let's create your application draft!</b>\nI'll ask 3 quick questions. You can fill in the rest on the website.\n\n<i>Step 1 of 3:</i> Enter your full name (as in documents):",
        "apply_step2": "📍 <i>Step 2 of 3:</i> Enter your region or city (e.g.: Almaty):",
        "apply_step3": "📊 <i>Step 3 of 3:</i> What is your GPA?\n(e.g.: 4.8 or 3.5)",
        "apply_text_only": "⚠️ Please enter text (not a sticker/photo).",
        "apply_gpa_invalid": "⚠️ Please enter a valid GPA (number from 0 to 5, e.g.: <b>4.8</b>).",
        "apply_creating": "⏳ Creating your application draft...",
        "apply_auth_error": "❌ Authorization error. Please link your account again.",
        "apply_success": "✅ <b>Draft created successfully!</b>\n\nUpload documents and complete your application:\n👉 <a href='{base_url}/applications/{app_id}/edit'>Go to application #{app_id}</a>",
        "apply_error": "❌ Error creating draft. Please try creating the application directly on the website.",
        # status
        "status_not_linked": "🔒 <b>Link your account first!</b>\n\nGo to your personal account and click «Link Telegram».",
        "status_checking": "🔄 Checking your applications...",
        "status_server_error": "❌ Server error. Please try again later.",
        "status_no_apps": "You have no active applications yet.\n\nSubmit an application on the website or take a career test: /career",
        "status_header": "📋 <b>Your applications:</b>\n\n",
        "status_open": "Open on website",
        # help
        "help_text": "🤖 <b>Zharqyn Bolashaq Assistant</b>\n\nAvailable commands:\n🔹 /start — link account\n🔹 /apply — submit application (draft)\n🔹 /status — application statuses\n🔹 /career — AI career guidance\n🔹 /lang — change language\n🔹 /help — this message\n\n🌐 <a href='{base_url}'>Official website</a>",
        # fallback
        "fallback": "I don't support free conversation yet 😔\n\nUse commands:\n👉 /status — applications\n👉 /career — career guidance\n👉 /lang — language\n👉 /help — help",
        # career
        "career_intro": "🧠 <b>AI Express Career Guidance</b>\n\nAnswer 4 questions and the AI will suggest top 3 directions for you.\n\n<b>Question 1: What do you enjoy doing in your free time?</b>",
        "career_q2": "<b>Question 2: What are your main strengths?</b>",
        "career_q3": "<b>Question 3: Which subjects come easiest to you?</b>",
        "career_q4": "<b>Question 4: How do you prefer to work?</b>",
        "career_analyzing": "⏳ <i>Analyzing your answers with AI... Just a few seconds.</i>",
        "career_service_error": "❌ Career guidance service is temporarily unavailable. Try again later.",
        "career_no_directions": "❌ AI couldn't determine suitable directions. Please try again.",
        "career_result_header": "🎯 <b>Based on your answers, AI recommends:</b>\n\n",
        "career_result_footer": "Learn more and apply for a scholarship right now!",
        "career_site_btn": "🌐 Go to website to apply",
        # career keyboard buttons
        "kb_tech": "💻 Technology & IT",
        "kb_people": "👥 Communication & helping people",
        "kb_art": "🎨 Creativity & design",
        "kb_science": "🔬 Science & research",
        "kb_logic": "🧩 Logic & analysis",
        "kb_ideas": "💡 Generating ideas",
        "kb_leadership": "📢 Leadership & management",
        "kb_details": "✅ Attention to detail",
        "kb_math": "🧮 Math / Physics",
        "kb_languages": "📚 Literature / Languages",
        "kb_nature": "🌍 Biology / Chemistry / Geography",
        "kb_humanities": "📜 History / Social studies",
        "kb_introvert": "Quietly and thoughtfully (Introvert)",
        "kb_extrovert": "Actively in a team (Extrovert)",
        "kb_ambivert": "Depends on the situation (Ambivert)",
        # notifications
        "notif_submitted": "✅ <b>Your application #{app_id} has been received!</b>\nPlease await the results of the preliminary review.",
        "notif_status_changed": "📌 <b>Application status updated</b>\nFrom: <i>{from_status}</i>\nTo: <b>{to_status}</b>",
        "notif_ai_completed": "🤖 <b>AI analysis completed</b>\nPreliminary score: <b>{tier}</b>",
        "notif_approved": "🎉 <b>Congratulations! Your application has been APPROVED!</b>\nWe will contact you soon to discuss the details.",
        "notif_rejected": "😔 <b>Unfortunately, your application was rejected.</b>\nReason: {reason}",
        "notif_doc_rejected": "⚠️ <b>Document rejected</b>\nFile: {doc_name}\nReason: {reason}\nPlease upload a corrected version on the website.",
        "notif_comment": "💬 <b>New comment from curator:</b>\n<i>«{comment}»</i>",
    },
}

DEFAULT_LANG = "ru"


def t(key: str, lang: str = DEFAULT_LANG, **kwargs) -> str:
    """Get translated string by key. Falls back to Russian if key not found."""
    lang_dict = TEXTS.get(lang, TEXTS[DEFAULT_LANG])
    text = lang_dict.get(key, TEXTS[DEFAULT_LANG].get(key, key))
    if kwargs:
        try:
            text = text.format(**kwargs)
        except KeyError:
            pass
    return text
