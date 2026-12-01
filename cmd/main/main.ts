import { app } from 'electron'
import { bootstrap } from '../../internal/app/bootstrap'

// 单实例：重复启动时把已有窗口唤到前台，而不是再开一个
if (app.requestSingleInstanceLock()) {
  bootstrap()
} else {
  app.quit()
}
