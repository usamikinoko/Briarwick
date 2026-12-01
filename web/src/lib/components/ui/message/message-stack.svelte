<script lang="ts">
  import MessageBox from './message-box.svelte'
  import { messages } from '$lib/stores/message.svelte'
</script>

<!--
  右下角的消息栈。
  固定定位 + 底部对齐：新消息追加在末尾就自然落在最下面，旧消息被顶上去。
  容器本身不吃指针事件，免得挡住下方内容；只有卡片自己接收点击。
-->
<div
  class="pointer-events-none fixed bottom-10 right-3 z-overlay flex w-[318px] flex-col items-stretch"
  role="region"
  aria-label="消息提示"
  aria-live="polite"
>
  {#each messages.items as item (item.id)}
    <MessageBox {item} />
  {/each}
</div>
