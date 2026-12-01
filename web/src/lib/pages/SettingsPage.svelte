<script lang="ts">
  import { onMount } from 'svelte'
  import Eye from '@lucide/svelte/icons/eye'
  import EyeOff from '@lucide/svelte/icons/eye-off'
  import FolderOpen from '@lucide/svelte/icons/folder-open'
  import Button from '$lib/components/ui/button/button.svelte'
  import SettingsField from '$lib/components/settings/SettingsField.svelte'
  import SettingsGroup from '$lib/components/settings/SettingsGroup.svelte'
  import SettingsRow from '$lib/components/settings/SettingsRow.svelte'
  import SettingsSwitch from '$lib/components/settings/SettingsSwitch.svelte'
  import { tooltip } from '$lib/components/ui/tooltip'
  import {
    cancelDraft,
    commitDraft,
    pickImageRoot,
    resetDraft,
    setImageRoot,
    setMaxUploadMb,
    setSyncField,
    settingsDraft
  } from '$lib/stores/settings-draft.svelte'

  // 每次进来都以生效值为准，上次没保存的临时输入不该跨页面残留
  onMount(() => resetDraft())

  const dirty = $derived(settingsDraft.dirty)
  const saveState = $derived(settingsDraft.state)
  const sync = $derived(settingsDraft.sync)

  /** 字节在表单里按 MB 显示。 */
  const maxUploadMb = $derived(String(Math.round((settingsDraft.maxUploadBytes / (1024 * 1024)) * 10) / 10))

  let revealSecret = $state(false)

  const confirm = async (): Promise<void> => {
    await commitDraft()
  }

  /** 框内操作键：与输入框同高，不额外撑高整行。 */
  const fieldButton =
    'grid size-6 place-items-center rounded-[4px] text-muted-foreground/70 outline-none transition-colors hover:bg-foreground/[0.06] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50'

  const MB = 1024 * 1024

  /** 字节在表单里按 MB 显示；-1 原样表示不限。 */
  const limitMb = $derived(
    sync.skipSizeLargerThan < 0 ? '-1' : String(Math.round((sync.skipSizeLargerThan / MB) * 10) / 10)
  )

  function setLimit(raw: string): void {
    const value = Number(raw)
    setSyncField(
      'skipSizeLargerThan',
      !Number.isFinite(value) || value < 0 ? -1 : Math.round(value * MB)
    )
  }

  function setInt(
    key: 'concurrency' | 'protectModifyPercentage',
    raw: string,
    min: number,
    max: number
  ): void {
    const value = Number(raw)
    if (!Number.isFinite(value)) return
    setSyncField(key, Math.min(Math.max(Math.round(value), min), max))
  }
</script>

<section class="flex min-h-0 flex-1 flex-col bg-surface" aria-label="设置">
  <header class="flex h-11 shrink-0 items-center border-b border-line px-4">
    <h1 class="text-[13px] font-semibold text-foreground">设置</h1>
  </header>

  <div class="min-h-0 flex-1 overflow-y-auto">
    <div class="mx-auto flex w-full max-w-[620px] flex-col gap-5 px-6 py-6">
      <SettingsGroup title="图像管理">
        <SettingsRow
          label="图像资源目录"
          hint="图像管理页从这里开始展示目录树；留空则图库不加载任何内容。"
        >
          <SettingsField
            value={settingsDraft.imageRoot}
            oninput={setImageRoot}
            ariaLabel="图像资源目录"
            placeholder="选择或输入目录路径"
          >
            {#snippet trailing()}
              <button
                class={fieldButton}
                type="button"
                aria-label="选择目录"
                use:tooltip={'选择目录'}
                onclick={() => void pickImageRoot()}
              >
                <FolderOpen class="size-[13px]" strokeWidth={1.9} />
              </button>
            {/snippet}
          </SettingsField>
        </SettingsRow>

        <SettingsRow
          label="上传体积上限"
          hint="上传或粘贴的图像超过该体积时，会询问是放弃还是压缩后再导入。"
          last
        >
          <SettingsField
            type="number"
            value={maxUploadMb}
            align="right"
            suffix="MB"
            onchange={setMaxUploadMb}
            ariaLabel="上传体积上限（MB）"
          />
        </SettingsRow>
      </SettingsGroup>

      <SettingsGroup title="COS 云同步">
        <SettingsRow
          label="服务地址"
          hint="COS 访问域名，不带协议头；自建 S3 兼容服务可写成 http://host:port。"
        >
          <SettingsField
            value={sync.endpoint}
            oninput={(next) => setSyncField('endpoint', next)}
            ariaLabel="COS 服务地址"
            placeholder="cos.ap-shanghai.myqcloud.com"
          />
        </SettingsRow>

        <SettingsRow label="地域" hint="参与签名的 region，必须与存储桶所在地域一致。">
          <SettingsField
            value={sync.region}
            oninput={(next) => setSyncField('region', next)}
            ariaLabel="COS 地域"
            placeholder="ap-shanghai"
          />
        </SettingsRow>

        <SettingsRow label="存储桶" hint="形如 bucket-1250000000，尾部带 APPID。">
          <SettingsField
            value={sync.bucket}
            oninput={(next) => setSyncField('bucket', next)}
            ariaLabel="COS 存储桶"
            placeholder="bucket-1250000000"
          />
        </SettingsRow>

        <SettingsRow label="路径前缀" hint="远端对象都放在这个前缀下，留空表示桶根目录。">
          <SettingsField
            value={sync.remotePrefix}
            oninput={(next) => setSyncField('remotePrefix', next)}
            ariaLabel="COS 路径前缀"
            placeholder="images"
          />
        </SettingsRow>

        <SettingsRow label="SecretId" hint="密钥只写入本机 config.yaml，该文件不进版本库。">
          <SettingsField
            value={sync.accessKeyId}
            oninput={(next) => setSyncField('accessKeyId', next)}
            ariaLabel="COS SecretId"
            placeholder="AKID…"
          />
        </SettingsRow>

        <SettingsRow label="SecretKey" hint="密钥只写入本机 config.yaml，该文件不进版本库。">
          <SettingsField
            value={sync.secretAccessKey}
            type={revealSecret ? 'text' : 'password'}
            oninput={(next) => setSyncField('secretAccessKey', next)}
            ariaLabel="COS SecretKey"
            placeholder="••••••••"
          >
            {#snippet trailing()}
              <button
                class={fieldButton}
                type="button"
                aria-label={revealSecret ? '隐藏密钥' : '显示密钥'}
                use:tooltip={revealSecret ? '隐藏密钥' : '显示密钥'}
                onclick={() => (revealSecret = !revealSecret)}
              >
                {#if revealSecret}
                  <EyeOff class="size-[13px]" strokeWidth={1.9} />
                {:else}
                  <Eye class="size-[13px]" strokeWidth={1.9} />
                {/if}
              </button>
            {/snippet}
          </SettingsField>
        </SettingsRow>

        <SettingsRow label="并发数" hint="同时上传的文件数，开太大容易被对象存储限流。">
          <SettingsField
            type="number"
            value={sync.concurrency}
            align="right"
            onchange={(next) => setInt('concurrency', next, 1, 64)}
            ariaLabel="并发上传数"
          />
        </SettingsRow>

        <SettingsRow label="单文件上限" hint="超过该体积的文件不参与同步，填 -1 表示不限。">
          <SettingsField
            type="number"
            value={limitMb}
            align="right"
            suffix="MB"
            onchange={setLimit}
            ariaLabel="单文件体积上限（MB）"
          />
        </SettingsRow>

        <SettingsRow label="目录占位对象" hint="为每层目录写一个占位对象，便于在控制台直接看到目录结构。">
          <SettingsSwitch
            checked={sync.generateFolderObject}
            label="为每层目录写占位对象"
            onchange={(next) => setSyncField('generateFolderObject', next)}
          />
        </SettingsRow>

        <SettingsRow label="路径风格寻址" hint="桶名放进路径而非子域，自建 S3 兼容服务通常需要打开。">
          <SettingsSwitch
            checked={sync.forcePathStyle}
            label="使用路径风格寻址"
            onchange={(next) => setSyncField('forcePathStyle', next)}
          />
        </SettingsRow>

        <SettingsRow label="删除远端多余文件" hint="本地已删除的图像，同步时一并删掉远端对象。">
          <SettingsSwitch
            checked={sync.deleteRemote}
            label="删除远端多余文件"
            onchange={(next) => setSyncField('deleteRemote', next)}
          />
        </SettingsRow>

        <SettingsRow
          label="删除保护阈值"
          hint="拟删除对象占比超过该百分比时整次同步中止；低于阈值才真的删。"
          last
        >
          <SettingsField
            type="number"
            value={sync.protectModifyPercentage}
            align="right"
            suffix="%"
            onchange={(next) => setInt('protectModifyPercentage', next, 0, 100)}
            ariaLabel="删除保护阈值（百分比）"
          />
        </SettingsRow>
      </SettingsGroup>
    </div>
  </div>

  <!-- 底部控制栏：左侧只回报保存结果，右侧才是操作 -->
  <footer class="flex h-14 shrink-0 items-center justify-between gap-4 border-t border-line px-4">
    <p
      class="text-[11.5px]"
      class:text-destructive={saveState === 'error'}
      class:text-muted-foreground={saveState !== 'error'}
      aria-live="polite"
    >
      {#if saveState === 'saving'}
        正在保存…
      {:else if saveState === 'saved'}
        已保存
      {:else if saveState === 'error'}
        保存失败，请检查配置文件是否可写
      {/if}
    </p>

    <div class="flex items-center gap-2">
      <Button
        variant="outline"
        size="md"
        class="min-w-[68px]"
        disabled={!dirty}
        onclick={cancelDraft}
      >
        取消
      </Button>
      <Button
        variant="solid"
        size="md"
        class="min-w-[68px]"
        disabled={!dirty || saveState === 'saving'}
        onclick={() => void confirm()}
      >
        确认
      </Button>
    </div>
  </footer>
</section>
