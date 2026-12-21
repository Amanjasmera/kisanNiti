@echo off
setlocal
set "ROOT_DIR=%~dp0"
set "BACKEND_PORT=8000"

echo ========================================================
echo   AgriBalance - Smart Kheti ^& Resource Optimiser
echo   Nexathon 2026 PS-14 Live Demo Launcher
echo ========================================================
echo.

if not exist "%ROOT_DIR%backend\.venv\Scripts\python.exe" (
    echo [ERROR] Python virtual environment not found at backend\.venv
    echo Please create it and install backend\requirements.txt first.
    pause
    exit /b 1
)

if not exist "%ROOT_DIR%frontend\node_modules" (
    echo [ERROR] Frontend node_modules not found. Run "npm install" in frontend\ first.
    pause
    exit /b 1
)

netstat -ano | findstr ":8000 " | findstr "LISTENING" >nul 2>&1
if not errorlevel 1 (
    echo [INFO] Host port 8000 is already in use; using port 8001 for AgriBalance Backend.
    set "BACKEND_PORT=8001"
)

echo Launching FastAPI Backend on http://localhost:%BACKEND_PORT% ...
start "AgriBalance Backend (FastAPI :%BACKEND_PORT%)" /D "%ROOT_DIR%backend" cmd /k ".venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port %BACKEND_PORT% --reload"

ping -n 3 127.0.0.1 >nul

echo Launching React Vite Frontend on http://localhost:5173 ...
start "AgriBalance Frontend (Vite :5173)" /D "%ROOT_DIR%frontend" cmd /k "set "VITE_API_TARGET=http://127.0.0.1:%BACKEND_PORT%" && npm run dev"

echo.
echo Both services are starting in separate windows:
echo   - Frontend App : http://localhost:5173
echo   - Backend API  : http://localhost:%BACKEND_PORT%
echo   - Swagger Docs : http://localhost:%BACKEND_PORT%/docs
echo.
endlocal
