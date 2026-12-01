import { bridge } from '$lib/bridge'

/**
 * 把渲染层的异常上报给主进程。
 *
 * 前端抛出的错误原本只会留在 DevTools 里，进程一关就没了；
 * 交给主进程后它能和主进程日志写进同一个文件，也能在日志页里实时看到。
 */
export function attachLogReporter(): () => void {
  const onError = (event: ErrorEvent): void => {
    bridge.logs.report({
      level: 'error',
      scope: 'renderer',
      message: `${event.message} @ ${event.filename}:${event.lineno}`
    })
  }

  const onRejection = (event: PromiseRejectionEvent): void => {
    bridge.logs.report({
      level: 'error',
      scope: 'renderer',
      message: `未处理的 Promise 拒绝：${String(event.reason)}`
    })
  }

  window.addEventListener('error', onError)
  window.addEventListener('unhandledrejection', onRejection)

  return () => {
    window.removeEventListener('error', onError)
    window.removeEventListener('unhandledrejection', onRejection)
  }
}
