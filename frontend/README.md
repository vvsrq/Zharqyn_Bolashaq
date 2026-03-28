# Zharqyn Bolashaq — Frontend

Платформа для получения образовательных грантов. React + TypeScript + Vite + Tailwind CSS.

## Быстрый старт

```bash
# Установка зависимостей
npm install

# Запуск в режиме разработки (порт 3000)
npm run dev

# Сборка для продакшена
npm run build
```

## Структура проекта

```
src/
├── api/                  # API клиент и сервисы
│   ├── client.ts         # Axios instance + interceptors (refresh token)
│   ├── auth.ts           # Auth endpoints
│   ├── applications.ts   # Applications CRUD
│   ├── catalog.ts        # Catalog (programs, universities, regions)
│   ├── documents.ts      # Document management
│   ├── status.ts         # Application status
│   └── admin.ts          # Admin endpoints
├── components/
│   ├── layout/           # Header, Footer, Layout wrappers, Route guards
│   └── ui/               # Reusable UI components
├── hooks/
│   └── useAuth.ts        # Auth hook (login, register, logout, etc.)
├── pages/
│   ├── auth/             # Login, Register, OTP verification, Password reset
│   ├── applicant/        # Dashboard, Application wizard, Application detail
│   ├── admin/            # Admin applications list, Admin application detail
│   └── public/           # Landing, Catalog, Public status check
├── store/
│   ├── authStore.ts      # Zustand auth state (tokens, user)
│   └── applicationStore.ts
├── types/
│   └── index.ts          # TypeScript types for entire API
├── utils/
│   └── helpers.ts        # Utilities, status labels/colors, formatters
├── router.tsx            # React Router configuration
├── App.tsx
├── main.tsx
└── index.css             # Tailwind + custom styles
```

## API Gateway

Все запросы проксируются через Vite dev server на `http://localhost:8000`.
В продакшене настройте nginx или другой reverse proxy.

### Сервисы

| Сервис | Эндпоинты |
|--------|-----------|
| Auth | `/api/v1/auth/*`, `/api/v1/users/*` |
| Applications | `/api/v1/applications/*` |
| Catalog | `/api/v1/catalog/*` |
| Documents | `/api/v1/applications/{id}/documents/*` |
| Status | `/api/v1/applications/{id}/status`, `/api/v1/public/application-status` |
| Admin | `/api/v1/admin/*` |

## Роли и маршруты

- **Публичные** — Landing, Catalog, Check Status, Login, Register
- **Авторизованные (Applicant)** — Dashboard, Application Wizard, Application Detail
- **Админ** — Admin Applications List, Admin Application Detail (status change, comments)

## Авторизация

- `accessToken` хранится в Zustand store (persist → localStorage)
- При 401 автоматически пытается refresh через interceptor
- При неудаче refresh — logout и редирект на `/login`

## Технологии

- **React 18** + **TypeScript**
- **Vite** — сборка
- **Tailwind CSS** — стили
- **Zustand** — стейт-менеджмент
- **React Router v6** — маршрутизация
- **Axios** — HTTP клиент с interceptors
- **React Hook Form** + **Zod** — формы и валидация (подключены, можно использовать)
- **React Hot Toast** — уведомления
- **Lucide React** — иконки
