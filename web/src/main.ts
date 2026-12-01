import { mount } from 'svelte'
import App from './App.svelte'
import './styles/app.css'
import './styles/chrome.scss'

const target = document.getElementById('app')

if (!target) {
  throw new Error('缺少挂载节点 #app，无法启动渲染层')
}

mount(App, { target })
