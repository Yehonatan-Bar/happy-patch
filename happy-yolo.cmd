@echo off
:: Happy YOLO Wrapper for Windows
:: Auto-patches Happy CLI before running
::
:: Usage: happy-yolo [any happy arguments]
:: Example: happy-yolo --yolo
::
:: Repository: https://github.com/Yehonatan-Bar/happy-patch

:: Check and patch if needed (silent)
node "%~dp0check-and-patch-happy.js" 2>nul

:: Run happy with all arguments
happy %*
