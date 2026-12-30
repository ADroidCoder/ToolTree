<!-- 全局快捷键弹出的剪贴板面板：回车粘贴到之前的应用，Esc 关闭 -->
<script lang="ts">
  import { onMount } from "svelte";
  import { listen } from "@tauri-apps/api/event";
  import { Maximize2 } from "@lucide/svelte";
  import ClipList from "../components/ClipList.svelte";
  import { api, type Clip, type Config } from "../lib/api";
  import { detect } from "../lib/detect";
  import { t, watchLang } from "../lib/i18n.svelte";
  import { applyTheme, watchSystemTheme } from "../lib/settings.svelte";
  import { isMac, isWindows, modKey } from "../lib/util";

  let list = $state<ReturnType<typeof ClipList>>();
  let config = $state<Config | null>(null);
  let trusted = $state(true);
  let error = $state("");
  let pasting = false;

  async function onShow() {
    pasting = false;
    error = "";
    list?.reset();
    list?.focus();
    config = await api.configGet().catch(() => null);
    trusted = await api.accessibilityTrusted().catch(() => true);
  }

  onMount(() => {
    applyTheme();
    const stopTheme = watchSystemTheme();
    const stopLang = watchLang();
    const un = listen("panel-show", onShow);
    onShow();
    return () => {
      stopTheme();
      stopLang();
      un.then((f) => f());
    };
  });

  async function paste(c: Clip) {
    if (pasting) return;
    pasting = true;
    try {
      if (!await api.clipPaste(c.id)) pasting = false;
    } catch (e) {
      error = t("操作失败：{0}", String(e));
      pasting = false;
    }
  }

  /** 选中的文本能识别成某种格式时，⌘O 在对应工具里打开 */
  async function openInTool() {
    const c = await list?.current(undefined, true);
    if (!c || c.kind !== "text") return;
    const d = detect(c.text)[0];
    await api.showMain(d?.tool ?? "case", c.text.trim());
  }

  async function copySelected() {
    const c = await list?.current();
    if (!c) return;
    await api.clipCopy(c.id);
    await api.panelHide();
  }

  function onKey(e: KeyboardEvent) {
    if (e.isComposing || e.defaultPrevented) return;
    const failed = (err: unknown) => (error = t("操作失败：{0}", String(err)));
    if (e.key === "Escape") {
      list?.cancelAction();
      api.panelHide();
    } else if (modKey(e) && e.key.toLowerCase() === "o") openInTool().catch(failed);
    else if (modKey(e) && e.key.toLowerCase() === "c" && !getSelection()?.toString()) copySelected().catch(failed);
    else return;
    e.preventDefault();
  }

  const mod = isMac ? "⌘" : "Ctrl+";
</script>

<svelte:window onkeydown={onKey} />

<div class="panel">
  {#if error}<div role="alert" class="tool-error">{error}</div>{/if}
  {#if config?.autoPaste && !trusted}
    <div class="banner">
      {t("自动粘贴需要“辅助功能”权限，现在只会复制。")}
      <button class="ghost" onclick={() => api.openAccessibilitySettings()}>{t("去授权")}</button>
    </div>
  {/if}
  <div class="body">
    <ClipList bind:this={list} compact onActivate={paste} />
  </div>
  <div class="foot">
    <span><kbd>↵</kbd> {(isMac || isWindows) && config?.autoPaste && trusted ? t("粘贴") : t("复制")}</span>
    <span><kbd>{mod}O</kbd> {t("用工具打开")}</span>
    <span><kbd>{mod}P</kbd> {t("置顶")}</span>
    <button class="ghost icon" title={t("在主窗口中打开")} onclick={() => api.showMain("clipboard").then(() => api.panelHide())}><Maximize2 size={13} /></button>
  </div>
</div>

<style>
  .panel {
    display: flex;
    flex-direction: column;
    height: 100vh;
    background: var(--bg-graph);
    border: 1px solid var(--border);
    border-radius: 10px;
    overflow: hidden;
  }
  .banner {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 10px 10px 0;
    padding: 6px 10px;
    border-radius: 6px;
    background: var(--bg-hit);
    font-size: 12px;
  }
  .banner button {
    margin-left: auto;
    height: 22px;
    color: var(--accent);
    font-size: 12px;
  }
  .body {
    flex: 1;
    min-height: 0;
  }
  .foot {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 6px 12px;
    border-top: 1px solid var(--border);
    background: var(--bg-side);
    color: var(--text-faint);
    font-size: 11px;
  }
  .foot button {
    margin-left: auto;
    height: 22px;
    padding: 0 6px;
    color: var(--text-dim);
  }
</style>
