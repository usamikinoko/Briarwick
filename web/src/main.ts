import { mount } from 'svelte'
import App from './App.svelte'
import { bindAppConfig } from '$lib/stores/app-config.svelte'
import { route } from '$lib/stores/route.svelte'
import { sidebar } from '$lib/stores/sidebar.svelte'
import { hydrateUsage } from '$lib/stores/usage.svelte'
import './styles/app.css'
import './styles/chrome.scss'

const target = document.getElementById('app')

if (!target) {
  throw new Error('缺少挂载节点 #app，无法启动渲染层')
}

/**
 * 先把上次的界面状态读回来再挂载。
 *
 * 反过来做的话，窗口会先画一帧默认页面再跳走，看得出闪一下；
 * 这两次读取都很快，值得等。
 */
async function boot(): Promise<void> {
  await hydrateUsage()
  route.restore()
  sidebar.restore()
  await bindAppConfig()

  mount(App, { target: target as HTMLElement })
}

void boot()
