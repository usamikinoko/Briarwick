@echo off
rem Briarwick 一键启动脚本（Windows 10 及以上）
rem 本文件以 GBK 编码保存，cmd 才能正确解析其中的中文，请勿转成 UTF-8。
chcp 936 >nul
setlocal
rem 个别终端会预置 ELECTRON_RUN_AS_NODE，它会让 electron 以纯 Node 运行而启动失败
set "ELECTRON_RUN_AS_NODE="
title Briarwick
cd /d "%~dp0"

echo.
echo   Briarwick - 启动脚本
echo   ----------------------------------------------
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo   [!!] 未找到 Node.js，请先安装 Node.js 20 或更高版本：https://nodejs.org
  echo.
  pause
  exit /b 1
)

where pnpm >nul 2>nul
if errorlevel 1 (
  echo   [!!] 未找到 pnpm，请先执行：npm install -g pnpm
  echo.
  pause
  exit /b 1
)

for /f "tokens=*" %%v in ('node -v') do set "NODE_VERSION=%%v"
echo   [ok] Node.js %NODE_VERSION%

rem pnpm 默认拦截依赖的安装脚本，electron 二进制靠它才会下载
if not exist "node_modules\electron\dist\electron.exe" (
  echo   [..] 依赖未就绪，正在安装，首次可能需要几分钟...
  call pnpm install
  if errorlevel 1 (
    echo   [!!] 依赖安装失败，请检查网络或镜像配置后重试。
    echo.
    pause
    exit /b 1
  )
)

rem 本地配置不入库，缺省时从示例播种一份
if not exist "config.yaml" if exist "config.example.yaml" (
  copy /y "config.example.yaml" "config.yaml" >nul
  echo   [ok] 已生成 config.yaml
)

echo   [..] 启动开发模式，关闭窗口即退出。
echo.
call pnpm dev
set "EXIT_CODE=%ERRORLEVEL%"

echo.
if not "%EXIT_CODE%"=="0" echo   [!!] 进程异常退出，代码 %EXIT_CODE%
pause
exit /b %EXIT_CODE%
