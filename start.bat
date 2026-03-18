@echo off
echo.
echo  FlowMind AI -- Starting...
echo ================================

echo Setting up Python backend...
cd backend

if not exist venv (
    echo Creating virtual environment...
    py -m venv venv
)

call venv\Scripts\activate
pip install -r requirements.txt -q
echo Backend dependencies installed.

start "FlowMind Backend" cmd /k "call venv\Scripts\activate && uvicorn main:app --reload --port 8000"
echo Backend starting at http://localhost:8000

cd ..\frontend

if not exist node_modules (
    echo Installing frontend packages...
    npm install
)

echo.
echo ================================
echo  FlowMind AI is starting!
echo  Frontend: http://localhost:5173
echo  Backend:  http://localhost:8000
echo  API Docs: http://localhost:8000/docs
echo ================================
echo.

npm run dev
pause
