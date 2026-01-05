# Web Deployment Guide

This guide shows how to deploy the Society Payment App to web platforms.

## Option 1: Vercel (Frontend) + Railway/Render (Backend) - Recommended

### Frontend Deployment (Vercel)

1. **Install Vercel CLI** (optional):
```bash
npm i -g vercel
```

2. **Deploy Frontend**:
```bash
cd frontend
vercel
```

Or connect your GitHub repo to Vercel:
- Go to [vercel.com](https://vercel.com)
- Import your repository
- Set build command: `npm run build`
- Set output directory: `build`
- Add environment variables:
  - `REACT_APP_API_URL` = your backend URL
  - `REACT_APP_RAZORPAY_KEY_ID` = your Razorpay key

### Backend Deployment (Railway)

1. **Go to [railway.app](https://railway.app)**
2. **Create new project** → Deploy from GitHub
3. **Select your repository**
4. **Add PostgreSQL service**:
   - Click "+ New" → Database → PostgreSQL
   - Copy the DATABASE_URL
5. **Configure backend service**:
   - Set root directory: `backend`
   - Add environment variables:
     - `DATABASE_URL` = from PostgreSQL service
     - `SECRET_KEY` = generate random key
     - `RAZORPAY_KEY_ID` = your key
     - `RAZORPAY_KEY_SECRET` = your secret
6. **Deploy** - Railway will auto-detect Python and install dependencies

### Backend Deployment (Render)

1. **Go to [render.com](https://render.com)**
2. **Create new Web Service**
3. **Connect GitHub repository**
4. **Configure**:
   - Build Command: `cd backend && pip install -r requirements.txt`
   - Start Command: `cd backend && uvicorn app.main:app --host 0.0.0.0 --port $PORT`
   - Environment: Python 3
5. **Add PostgreSQL database** (separate service)
6. **Add environment variables** (same as Railway)

## Option 2: Full Stack on Render

1. **Deploy Backend** (as above)
2. **Deploy Frontend** as Static Site:
   - Build Command: `cd frontend && npm install && npm run build`
   - Publish Directory: `frontend/build`
   - Add environment variables for API URL

## Option 3: Docker Deployment

### Create Dockerfile for Backend

```dockerfile
FROM python:3.12-slim

WORKDIR /app

COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY backend/ .

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
```

### Create docker-compose.yml

```yaml
version: '3.8'

services:
  backend:
    build: ./backend
    ports:
      - "8000:8000"
    environment:
      - DATABASE_URL=postgresql://user:pass@db:5432/societyapp
      - SECRET_KEY=your-secret-key
      - RAZORPAY_KEY_ID=your-key
      - RAZORPAY_KEY_SECRET=your-secret
    depends_on:
      - db

  db:
    image: postgres:15
    environment:
      - POSTGRES_USER=user
      - POSTGRES_PASSWORD=pass
      - POSTGRES_DB=societyapp
    volumes:
      - postgres_data:/var/lib/postgresql/data

  frontend:
    build:
      context: ./frontend
      dockerfile: Dockerfile
    ports:
      - "3000:80"
    depends_on:
      - backend

volumes:
  postgres_data:
```

### Frontend Dockerfile

```dockerfile
FROM node:18-alpine as build

WORKDIR /app
COPY frontend/package*.json ./
RUN npm install
COPY frontend/ .
RUN npm run build

FROM nginx:alpine
COPY --from=build /app/build /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
```

## Environment Variables Checklist

### Backend (.env)
- `DATABASE_URL` - PostgreSQL connection string
- `SECRET_KEY` - JWT secret (min 32 chars)
- `RAZORPAY_KEY_ID` - Razorpay API key
- `RAZORPAY_KEY_SECRET` - Razorpay API secret

### Frontend (.env)
- `REACT_APP_API_URL` - Backend API URL
- `REACT_APP_RAZORPAY_KEY_ID` - Razorpay key for frontend

## Quick Deploy Commands

### Railway (Backend)
```bash
# Install Railway CLI
npm i -g @railway/cli

# Login
railway login

# Initialize
cd backend
railway init

# Deploy
railway up
```

### Vercel (Frontend)
```bash
cd frontend
vercel --prod
```

## Post-Deployment

1. **Update CORS** in `backend/app/main.py`:
```python
app.add_middleware(
    CORSMiddleware,
    allow_origins=["https://your-frontend-domain.vercel.app"],
    ...
)
```

2. **Update frontend API URL** in environment variables

3. **Test the deployment**:
   - Frontend: https://your-app.vercel.app
   - Backend API: https://your-backend.railway.app/docs

## Troubleshooting

- **CORS errors**: Update allowed origins in backend
- **Database connection**: Check DATABASE_URL format
- **Build failures**: Check Python/Node versions match
- **Environment variables**: Ensure all are set in deployment platform

