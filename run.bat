@echo off
rem Briarwick 一键启动脚本（Windows 10 及以上）
rem 本文件以 GBK 编码 + CRLF 换行保存，cmd 才能正确解析中文，请勿转存为 UTF-8。
chcp 936 >nul
setlocal
rem 个别终端会预置 ELECTRON_RUN_AS_NODE，它会让 electron 以纯 Node 运行而启动失败
set "ELECTRON_RUN_AS_NODE="
cd /d "%~dp0"
title Briarwick

rem 自检阶段不打印成功信息：一切正常时窗口只是一闪而过
where node >nul 2>nul
if errorlevel 1 goto err_node

where pnpm >nul 2>nul
if errorlevel 1 goto err_pnpm

rem 首次运行依赖缺失时留在当前窗口里装完，安装进度必须看得见
if not exist "node_modules\electron\dist\electron.exe" (
  echo   [..] 首次运行，正在安装依赖，可能需要几分钟...
  call pnpm install
  if errorlevel 1 goto err_install
)

rem 本地配置不入库，缺省时从示例播种一份
if not exist "config.yaml" if exist "config.example.yaml" copy /y "config.example.yaml" "config.yaml" >nul
if not exist "logs" mkdir "logs"

rem 自检通过：开发服务器交给隐藏进程运行，控制台随即关闭，桌面上不留黑窗。
rem 进程输出写到 logs\dev.log，启动失败时先看这个文件。
powershell -NoProfile -WindowStyle Hidden -Command "try { Start-Process -FilePath 'cmd.exe' -ArgumentList '/c','pnpm dev >> logs\dev.log 2>&1' -WorkingDirectory '%CD%' -WindowStyle Hidden -ErrorAction Stop } catch { exit 1 }"
if errorlevel 1 goto err_launch

exit /b 0

:err_node
echo.
echo   [!!] 未找到 Node.js，请先安装 Node.js 20 或更高版本：https://nodejs.org
goto stop

:err_pnpm
echo.
echo   [!!] 未找到 pnpm，请先执行：npm install -g pnpm
goto stop

:err_install
echo.
echo   [!!] 依赖安装失败，请检查网络或镜像配置后重试。
goto stop

:err_launch
echo.
echo   [!!] 未能拉起后台进程，请手动执行 pnpm dev 排查原因。
goto stop

:stop
echo.
pause
exit /b 1
