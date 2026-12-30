<!-- 主窗口里的剪贴板历史：左边列表，右边完整内容和“用哪个工具打开” -->
<script lang="ts">
  import { onMount, untrack } from "svelte";
  import { listen } from "@tauri-apps/api/event";
  import { ask } from "@tauri-apps/plugin-dialog";
  import { Copy, Pin, PinOff, Trash2, ArrowRight, Columns2, History } from "@lucide/svelte";
  import ClipList from "./ClipList.svelte";
  import ClipThumb from "./ClipThumb.svelte";
  import { api, type Clip, type Config } from "../lib/api";
  import { detect } from "../lib/detect";
  import { t } from "../lib/i18n.svelte";
  import { app, openPage, openTool, toast } from "../lib/store.svelte";
  import { addressFor } from "../lib/launcherAddress";
  import AddressActions from "./AddressActions.svelte";
  import { findTool } from "../tools/registry";
  import { formatDateTime, formatSize } from "../lib/util";

  let selected = $state<Clip | null>(null);
  let full = $state<Clip | null>(null);
  let count = $state(0);
  let config = $state<Config | null>(null);
  let list = $state<ReturnType<typeof ClipList>>();
  let comparing = $state(false);
  let picked = $state<number[]>([]);
  let pair = $state.raw<Clip[]>([]);
  let revision = $state(0);

  function compare(enabled: boolean) {
    list?.cancelAction();
    comparing = enabled;
    picked = [];
    pair = [];
    list?.focus();
  }

  function togglePick(id: number) {
    if (picked.includes(id)) picked = picked.filter(x => x !== id);
    else if (picked.length < 2) picked = [...picked, id];
  }

  // 列表只保存预览。选中后按 ID 取全文，对比内容不写入工具草稿。
  $effect(() => {
    const ids = picked;
    void revision;
    if (!ids.length) {
      pair = [];
      return;
    }
    let stale = false;
    Promise.all(ids.map(id => api.clipGet(id))).then(rows => {
      if (stale) return;
      const text = rows.filter((c): c is Clip => c?.kind === "text");
      if (text.length !== ids.length) picked = text.map(c => c.id);
      // 其他记录的变化不应让正在浏览的差异表滚回第一行。
      if (pair.length !== text.length || text.some((c, i) =>
        c.id !== pair[i].id || c.time !== pair[i].time || c.text !== pair[i].text || c.source !== pair[i].source)) pair = text;
    }).catch((err) => {
      if (stale) return;
      picked = [];
      toast(t("操作失败：{0}", String(err)), "error");
    });
    return () => { stale = true; };
  });

  // 列表里只有开头一部分文字，选中后取完整内容
  $effect(() => {
    const c = selected;
    if (comparing || untrack(() => full?.id) !== c?.id) full = null;
    if (!c || comparing) return;
    if (c.kind === "image") {
      full = c;
      return;
    }
    let stale = false;
    api.clipGet(c.id).then((x) => !stale && x && (full = x)).catch((e) => {
      if (!stale) toast(t("操作失败：{0}", String(e)), "error");
    });
    return () => (stale = true);
  });

  const detections = $derived(full?.kind === "text" ? detect(full.text) : []);
  const address = $derived(full && (full.kind === "text" || (full.kind === "files" && full.size === 1))
    ? addressFor(full.text) : null);

  async function refresh() {
    count = await api.clipCount().catch(() => 0);
    config = await api.configGet().catch(() => null);
  }

  $effect(() => {
    if (!app.compareOnOpen) return;
    app.compareOnOpen = false;
    untrack(() => {
      if (!comparing) compare(true);
      else list?.focus();
    });
  });

  onMount(() => {
    refresh();
    list?.focus();
    const a = listen("clips-changed", () => { revision++; refresh(); });
    const b = listen("config-changed", refresh);
    return () => {
      a.then((f) => f());
      b.then((f) => f());
    };
  });

  async function copyClip(c: Clip) {
    await api.clipCopy(c.id);
    toast(t("已复制"));
  }

  async function clearAll() {
    if (!(await ask(t("清空所有剪贴板历史？置顶的记录会保留。"), { title: t("清空历史"), kind: "warning" }))) return;
    const n = await api.clipClear();
    toast(t("已删除 {0} 条", n));
  }

  async function toggleRecording() {
    if (!config) return;
    try {
      await api.configSet({ clipEnabled: !config.clipEnabled });
    } catch (e) {
      toast(t("操作失败：{0}", String(e)), "error");
    }
    await refresh();
  }
</script>

<div class="page" class:comparing>
  <div class="left">
    <div class="tabs">
      <button aria-pressed={!comparing} onclick={() => compare(false)}><History size={14} />{t("历史记录")}</button>
      <button aria-pressed={comparing} onclick={() => !comparing && compare(true)}><Columns2 size={14} />{t("剪贴板对比")}</button>
    </div>
    <ClipList bind:this={list} bind:selected onActivate={copyClip} picked={comparing ? picked : undefined} onPick={(c) => togglePick(c.id)} />
    <div class="foot">
      {#if comparing}
        <span>{t("已选 {0} / 2 条", picked.length)}</span>
        <button class="ghost link" disabled={!picked.length} onclick={() => (picked = [])}>{t("取消选择")}</button>
      {:else}
        <span>{t("{0} 条记录", count)}</span>
        {#if config}
          <label class="check"><input type="checkbox" checked={config.clipEnabled} onchange={toggleRecording} />{t("记录剪贴板")}</label>
        {/if}
        <button class="ghost link" onclick={() => openPage("settings")}>{t("设置")}</button>
        <button class="ghost link danger" onclick={clearAll}>{t("清空")}</button>
      {/if}
    </div>
  </div>
  <div class="detail" class:withAddress={!!address}>
    {#if comparing}
      {#await import("./ClipComparison.svelte") then { default: Comparison }}
        {#key picked.join(",")}
          <Comparison clips={pair.filter(c => picked.includes(c.id))} onClose={() => compare(false)} onRemove={togglePick} />
        {/key}
      {:catch err}
        <div class="tool-error">{t("操作失败：{0}", String(err))}</div>
      {/await}
    {:else if full}
      <div class="actions">
        <button class="primary icon" onclick={() => full && copyClip(full)}><Copy size={13} />{t("复制")}</button>
        <button class="icon" onclick={() => full && api.clipPin(full.id, !full.pinned)}>
          {#if full.pinned}<PinOff size={13} />{t("取消置顶")}{:else}<Pin size={13} />{t("置顶")}{/if}
        </button>
        <button class="icon danger" onclick={() => full && api.clipRemove(full.id)}><Trash2 size={13} />{t("删除")}</button>
        <span class="info">
          {#if full.source}{full.source} · {/if}{formatDateTime(full.time)}
          · {full.kind === "image" ? `${full.width} × ${full.height} · ${formatSize(full.size)}` : full.kind === "files" ? t("{0} 个文件", full.size) : t("{0} 个字符", full.size)}
        </span>
      </div>

      {#if address}
        {#key address.value}
          <AddressActions {address} />
        {/key}
      {:else if detections.length}
        <div class="detections">
          {#each detections as d (d.tool + d.label)}
            {@const tool = findTool(d.tool)}
            {#if tool}
              <button class="det" onclick={() => full && openTool(d.tool, full.text.trim())}>
                <tool.icon size={15} />
                <div class="det-body">
                  <div><b>{t(d.label)}</b> <span class="faint">→ {t(tool.name)}</span></div>
                  {#if d.preview}<div class="mono preview">{d.preview}</div>{/if}
                </div>
                <ArrowRight size={14} />
              </button>
            {/if}
          {/each}
        </div>
      {/if}

      <div class="content">
        {#if full.kind === "image"}
          <ClipThumb clip={full} full />
        {:else if full.kind === "files"}
          <div class="files mono">{#each full.text.split("\n") as p (p)}<div>{p}</div>{/each}</div>
        {:else}
          <pre class="mono">{full.text}</pre>
        {/if}
      </div>
    {:else}
      <div class="none faint">{t("选择一条记录查看完整内容")}</div>
    {/if}
  </div>
</div>

<style>
  .page {
    display: flex;
    height: 100%;
    min-height: 0;
    container-type: inline-size;
  }
  .left {
    flex: 0 0 clamp(226px, 37%, 380px);
    min-width: 0;
    display: flex;
    flex-direction: column;
    min-height: 0;
    border-right: 1px solid var(--border);
  }
  .left > :global(.clips) {
    flex: 1;
  }
  .tabs {
    display: flex;
    margin: 11px 10px 0;
    padding: 3px;
    background: var(--bg-side);
    border-radius: 9px;
  }
  .tabs button {
    flex: 1;
    display: flex;
    justify-content: center;
    align-items: center;
    gap: 6px;
    height: auto;
    min-height: 29px;
    font-size: 12px;
    border: 0;
    padding: 4px 6px;
    background: transparent;
    color: var(--text-dim);
  }
  .tabs button[aria-pressed="true"] {
    color: var(--text);
    font-weight: 600;
    background: var(--bg-card);
    box-shadow: 0 1px 3px #0002;
  }
  .foot {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
    padding: 6px 12px;
    border-top: 1px solid var(--border);
    color: var(--text-faint);
    font-size: 12px;
  }
  .foot .check {
    margin-left: auto;
  }
  .link {
    height: 24px;
    padding: 0 6px;
    color: var(--text-dim);
    font-size: 12px;
  }
  .link.danger {
    color: var(--del);
  }
  .detail {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 12px;
    min-width: 0;
    padding: 14px 18px;
  }
  .withAddress { overflow-y: auto; }
  .withAddress .content { min-height: 86px; }
  .actions {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
  }
  .info {
    margin-left: auto;
    color: var(--text-faint);
    font-size: 12px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .detections {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .det {
    display: flex;
    align-items: center;
    gap: 12px;
    height: auto;
    padding: 8px 12px;
    text-align: left;
    background: var(--bg-card);
  }
  .det:hover {
    border-color: var(--accent) !important;
  }
  .det-body {
    flex: 1;
    min-width: 0;
  }
  .preview {
    margin-top: 2px;
    color: var(--text-dim);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .content {
    flex: 1;
    min-height: 0;
    overflow: auto;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--bg-card);
  }
  pre,
  .files {
    margin: 0;
    padding: 12px 14px;
    white-space: pre-wrap;
    word-break: break-word;
    user-select: text;
    -webkit-user-select: text;
  }
  .none {
    margin: auto;
  }
  @container (max-width: 730px) {
    .detail { padding: 8px; }
    .info { width: 100%; }
    .actions { gap: 5px; }
    .actions button { padding: 0 6px; }
    .foot { gap: 4px; padding: 5px; }
  }
</style>
