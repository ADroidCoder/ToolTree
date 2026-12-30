<!-- 首页：粘贴任意内容自动识别，下面是全部工具 -->
<script lang="ts">
  import { ArrowRight, ClipboardList, FolderOpen, Search, Sparkles, X } from "@lucide/svelte";
  import { open } from "@tauri-apps/plugin-dialog";
  import { app, openPage, openTool, toast } from "../lib/store.svelte";
  import { addressFor } from "../lib/launcherAddress";
  import AddressActions from "./AddressActions.svelte";
  import { detect } from "../lib/detect";
  import { t } from "../lib/i18n.svelte";
  import { TOOLS, findTool } from "../tools/registry";
  import { CATEGORIES } from "../tools/types";

  let text = $state("");
  let field = $state<HTMLTextAreaElement>();
  let mode = $state<"auto" | "path" | "web">("auto");
  const address = $derived(addressFor(text));
  const active = $derived(address?.kind ?? mode);
  let menu = $state<ReturnType<typeof AddressActions>>();
  const drafts = { auto: "", path: "", web: "" };

  // 路径常比单行更宽。按实际换行高度展开，超过四行后在框内滚动。
  let fieldWidth = $state(0);
  $effect(() => {
    void fieldWidth;
    void text;
    if (!field) return;
    field.style.height = "";
    if (address) {
      field.style.height = "auto";
      field.style.height = Math.min(field.scrollHeight, 88) + "px";
    }
  });

  function switchMode(next: typeof mode) {
    drafts[active] = text;
    mode = next;
    text = drafts[next];
    field?.focus();
    field?.select();
  }

  function clear() {
    drafts[active] = "";
    text = "";
    mode = "auto";
    field?.focus();
  }

  async function browse() {
    try {
      const path = await open({ multiple: false, directory: false });
      if (path) {
        mode = "path";
        text = path;
        field?.focus();
      }
    } catch (e) {
      toast(t("操作失败：{0}", String(e)), "error");
    }
  }

  function onKey(e: KeyboardEvent) {
    if (e.isComposing) return;
    if (e.key === "Escape") {
      clear();
    } else if (address && !e.shiftKey) menu?.onKey(e);
  }
  const detections = $derived(detect(text));
  const recents = $derived(app.recents.map(findTool).filter((x) => x !== undefined).slice(0, 6));
</script>

<div class="home">
  <header data-tauri-drag-region></header>
  <div class="content">
    <section class="smart">
      <div class="smart-head">
        <button class="title" onclick={() => switchMode("auto")}><Sparkles size={16} />{t("智能识别")}</button>
        <div class="modes">
          <button aria-pressed={active === "path"} onclick={() => switchMode("path")}>{t(address?.kind === "path" && /\.html?([?#]|$)/i.test(address.value) ? "HTML 文件" : "文件")}</button>
          <button aria-pressed={active === "web"} onclick={() => switchMode("web")}>{t("网址")}</button>
          <button onclick={() => openPage("clipboard", true)}><ClipboardList size={14} />{t("剪贴板对比")}</button>
        </div>
      </div>
      <div class="entry">
        <Search size={16} />
        <textarea class="mono" rows={active === "auto" ? 2 : 1} spellcheck="false" bind:this={field} bind:clientWidth={fieldWidth} bind:value={text}
          onkeydown={onKey} aria-label={t("智能识别")}
          placeholder={active === "path" ? t("粘贴文件路径、目录或 file:// 地址") : active === "web" ? t("输入网址或本地开发地址") : t("粘贴路径、网址、JSON、时间戳等内容，自动推荐操作")}></textarea>
        {#if text}
          <button class="ghost icon" title={t("清空")} onclick={clear}><X size={15} /></button>
        {:else if active === "path"}
          <button class="icon" onclick={browse}><FolderOpen size={14} />{t("选择文件")}</button>
        {/if}
      </div>
      {#if address}
        {#key address.value}
          <AddressActions bind:this={menu} {address} />
        {/key}
      {:else if text.trim() && (mode === "auto" || detections.length)}
        <div class="dets">
          {#each detections as d (d.tool + d.label)}
            {@const tool = findTool(d.tool)}
            {#if tool}
              <button class="det" onclick={() => openTool(d.tool, text.trim())}>
                <tool.icon size={15} />
                <span><b>{t(d.label)}</b> → {t(tool.name)}</span>
                {#if d.preview}<span class="mono preview">{d.preview}</span>{/if}
                <ArrowRight size={14} />
              </button>
            {/if}
          {:else}
            <span class="faint">{t("没有识别出格式，可以在下面选择工具")}</span>
          {/each}
        </div>
      {/if}
    </section>

    {#if recents.length}
      <h2>{t("最近使用")}</h2>
      <div class="grid">
        {#each recents as tool (tool.id)}
          <button class="card" onclick={() => openTool(tool.id)}>
            <span class="icon"><tool.icon size={18} /></span>
            <span class="name">{t(tool.name)}</span>
            <span class="desc">{t(tool.desc)}</span>
          </button>
        {/each}
      </div>
    {/if}

    {#each CATEGORIES as c (c.id)}
      <h2>{t(c.name)}</h2>
      <div class="grid">
        {#each TOOLS.filter((x) => x.category === c.id) as tool (tool.id)}
          <button class="card" onclick={() => openTool(tool.id)}>
            <span class="icon"><tool.icon size={18} /></span>
            <span class="name">{t(tool.name)}</span>
            <span class="desc">{t(tool.desc)}</span>
          </button>
        {/each}
      </div>
    {/each}
  </div>
</div>

<style>
  .home {
    display: flex;
    flex-direction: column;
    height: 100%;
  }
  header {
    flex: 0 0 24px;
  }
  .content {
    flex: 1;
    overflow-y: auto;
    padding: 0 28px 28px;
  }
  .smart {
    border: 1px solid var(--border);
    border-radius: var(--radius-lg);
    background: var(--bg-card);
    overflow: hidden;
  }
  .smart-head, .title, .entry, .modes, .modes button {
    display: flex;
    align-items: center;
  }
  .smart-head {
    justify-content: space-between;
    padding: 12px 16px;
    gap: 8px;
    flex-wrap: wrap;
  }
  .title, .modes button {
    gap: 6px;
    background: transparent;
    border: none;
    color: var(--text-dim);
  }
  .title {
    color: var(--text);
    font-weight: 600;
    padding: 0;
    font-size: 14px;
  }
  .title :global(svg) { color: var(--accent); }
  .modes {
    padding: 3px;
    border-radius: 9px;
    background: color-mix(in srgb, var(--bg-side) 55%, var(--bg-card));
  }
  .modes button:hover { color: var(--text); }
  .modes button[aria-pressed="true"] {
    color: var(--text);
    background: var(--bg-card);
    border-radius: 7px;
    font-weight: 600;
    box-shadow: 0 1px 3px #0002;
  }
  .entry {
    border-top: 1px solid var(--border);
    gap: 10px;
    padding: 10px 16px;
    color: var(--text-dim);
  }
  .entry:focus-within { color: var(--accent); }
  .entry button { padding: 0 7px; }
  .smart > :global(.addresses) {
    border: 0;
    border-top: 1px solid var(--border);
    border-radius: 0;
  }
  .smart textarea {
    flex: 1;
    min-width: 0;
    background: transparent;
    border: none;
    padding: 4px 0;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    resize: vertical;
  }
  .dets {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 0 16px 12px;
  }
  .det {
    display: flex;
    align-items: center;
    gap: 10px;
    height: 34px;
    text-align: left;
  }
  .det:hover {
    border-color: var(--accent) !important;
  }
  .preview {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--text-dim);
  }
  h2 {
    margin: 24px 0 10px;
    color: var(--text-dim);
    font-size: 13px;
    font-weight: 600;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
    gap: 10px;
  }
  .card {
    display: grid;
    grid-template-columns: auto 1fr;
    grid-template-rows: auto auto;
    column-gap: 10px;
    row-gap: 3px;
    height: auto;
    padding: 12px 14px;
    border-radius: var(--radius);
    background: var(--bg-card);
    text-align: left;
  }
  .card:hover {
    background: var(--bg-card-hover);
    border-color: var(--border) !important;
  }
  .icon {
    grid-row: span 2;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 34px;
    height: 34px;
    border-radius: 8px;
    background: var(--bg-hover);
    color: var(--accent);
  }
  .name {
    font-weight: 600;
  }
  .desc {
    color: var(--text-faint);
    font-size: 12px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
