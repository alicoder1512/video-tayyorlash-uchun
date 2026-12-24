@echo off
rem Admin panel: kompyuterlarga token berish, cheklash, yangi versiya chiqarish. Oynani yopsangiz panel to'xtaydi.
cd /d "%~dp0"
node admin\panel.mjs --och
if errorlevel 1 pause
