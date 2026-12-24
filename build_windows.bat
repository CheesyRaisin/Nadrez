@echo off
setlocal
cd /d "%~dp0"
where go >nul 2>nul || exit /b 1
go version || exit /b 1
python build_runtime.py || exit /b 1
go test ./... || exit /b 1
set GOOS=windows
set GOARCH=amd64
set CGO_ENABLED=0
rem Existing .syso is carried forward; regenerate only if replacing icons.
go build -trimpath -ldflags="-H windowsgui" -o CrossCut_Analyzer_v022.exe . || exit /b 1
echo Built CrossCut_Analyzer_v022.exe
