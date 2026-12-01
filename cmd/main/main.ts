import { app } from 'electron'
import { bootstrap } from '../../internal/app/bootstrap'
import { registerMediaScheme } from '../../internal/library/protocol'
import { applyCommandLineTuning } from '../../internal/perf/tuning'

// 自定义协议与命令行开关都必须在 ready 之前登记，晚一步就不再生效
registerMediaScheme()
applyCommandLineTuning()

// 单实例：重复启动时把已有窗口唤到前台，而不是再开一个
if (app.requestSingleInstanceLock()) {
  bootstrap()
} else {
  app.quit()
}
