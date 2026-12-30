<script lang="ts">
  import { ArrowLeftRight, Braces, ClipboardList, Copy, ListOrdered, X } from "@lucide/svelte";
  import type { Clip } from "../lib/api";
  import { compareClips, olderFirst, visibleRows } from "../lib/clipCompare";
  import { t } from "../lib/i18n.svelte";
  import { copy } from "../lib/store.svelte";
  import { formatDateTime } from "../lib/util";

  let { clips, onClose, onRemove }: { clips: Clip[]; onClose: () => void; onRemove: (id: number) => void } = $props();
  let swapped = $state(false);
  let ignore = $state(true);
  let onlyChanges = $state(false);
  let raw = $state(false);
  let limit = $state(150);
  let scroller = $state<HTMLDivElement>();
  const ordered = $derived(clips.length === 2 ? olderFirst(clips[0], clips[1]) : clips);
  const left = $derived(ordered[swapped ? 1 : 0]);
  const right = $derived(ordered[swapped ? 0 : 1]);
  const result = $derived(left && right ? compareClips(left.text, right.text) : null);
  const json = $derived(result?.mode === "json");
  const showRaw = $derived(raw || result?.mode === "raw");
  const filtered = $derived(visibleRows(result?.rows ?? [], json && ignore, onlyChanges));

  $effect(() => {
    void filtered;
    void showRaw;
    limit = 150;
    scroller?.scrollTo(0, 0);
  });

  function time(clip: Clip) {
    const full = formatDateTime(clip.time);
    return full.slice(0, 10) === formatDateTime(Date.now()).slice(0, 10) ? full.slice(11) : full;
  }
</script>

{#snippet column(c: Clip, earlier: boolean)}
  <div class="label" title={[c.source, formatDateTime(c.time)].filter(Boolean).join(" · ")}>
    <span>{t(earlier ? "之前" : "现在")} · {time(c)}</span>
    <button class="ghost icon copy" title={t("复制原文")} aria-label={t("复制原文")} onclick={() => copy(c.text)}><Copy size={13} /></button>
    <button class="ghost icon" title={t("取消选择")} aria-label={t("取消选择")} onclick={() => onRemove(c.id)}><X size={13} /></button>
  </div>
{/snippet}

<section class="comparison" aria-label={t("剪贴板对比")}>
  <header>
    <ClipboardList size={17} />
    <strong>{result ? t(json ? "已选 2 条 JSON" : "已选 2 条文本") : t("已选 {0} / 2 条", clips.length)}</strong>
    {#if result}
      <span class="hint">{t(json ? "对比接口响应" : "文本对比")}</span>
      <button class="ghost icon" title={t("交换")} aria-label={t("交换")} onclick={() => (swapped = !swapped)}><ArrowLeftRight size={15} /></button>
    {/if}
    <button class="ghost icon close" title={t("退出对比")} onclick={onClose}><X size={15} />{t("退出对比")}</button>
  </header>
  {#if !result}
    <div class="waiting">
      <ClipboardList size={30} />
      <strong>{t(clips.length ? "再选一条文本记录" : "选择两条文本记录")}</strong>
      <span>{t("可跨搜索结果勾选，选满两条后自动对比。")}</span>
      {#if clips.length}
        <button class="chosen" onclick={() => onRemove(clips[0].id)} title={t("取消选择")}>
          <span class="mono">{clips[0].text}</span><X size={14} />
        </button>
      {/if}
    </div>
  {:else}
    <div class="options">
      {#if result.mode !== "raw"}
        <div class="view">
          <button aria-pressed={!raw} onclick={() => (raw = false)}>{t(json ? "字段对比" : "逐行对比")}</button>
          <button aria-pressed={raw} onclick={() => (raw = true)}>{t("查看原文")}</button>
        </div>
        {#if !raw}
          <span class="count" aria-live="polite">{t("{0} 处差异", filtered.count)}</span>
          <div class="filters">
            {#if json}
              <label class="check"><input type="checkbox" bind:checked={ignore} />{t("忽略 requestId 和 timestamp")}</label>
            {/if}
            <label class="check"><input type="checkbox" bind:checked={onlyChanges} />{t("只看差异")}</label>
          </div>
        {/if}
      {:else}
        {t("内容较大，已切换到原文视图")}
      {/if}
    </div>
    {#if showRaw}
      <div class="raw">
        {#each [left, right] as c, i (c.id)}
          <div>
            {@render column(c, (i === 0) !== swapped)}
            <pre>{c.text}</pre>
          </div>
        {/each}
      </div>
    {:else}
      <div class="scroll" bind:this={scroller}>
        <table class:text={!json}>
          <thead>
            <tr>
              <th scope="col">{t(json ? "字段" : "行号")}</th>
              <th scope="col">{@render column(left, !swapped)}</th>
              <th scope="col">{@render column(right, swapped)}</th>
            </tr>
          </thead>
          <tbody>
            {#each filtered.rows.slice(0, limit) as row, i (i)}
              <tr class:changed={row.left !== row.right}>
                <th scope="row">{row.field}</th>
                {#each [row.left, row.right] as value, side (side)}
                  <td>{#if value === undefined}<em>{t("缺失")}</em>{:else if value === ""}<em>{t("空行")}</em>{:else}{value}{/if}</td>
                {/each}
              </tr>
            {:else}
              <tr><td colspan="3" class="empty">{t(onlyChanges ? "没有发现差异" : "没有可显示的字段")}</td></tr>
            {/each}
          </tbody>
        </table>
        {#if filtered.rows.length > limit}
          <button class="more" onclick={() => (limit += 150)}>{t("继续显示（剩余 {0} 行）", filtered.rows.length - limit)}</button>
        {/if}
      </div>
      <footer>
        {#if json}<Braces size={15} />{t("按字段名对齐 · 保留原始值和数组顺序")}
        {:else}<ListOrdered size={15} />{t("按行对齐 · 保留空白字符")}{/if}
      </footer>
    {/if}
  {/if}
</section>

<style>
  .comparison {
    --subtle: color-mix(in srgb, var(--bg-card) 48%, var(--bg-side));
    display: flex;
    flex-direction: column;
    min-height: 0;
    height: 100%;
    border: 1px solid var(--border);
    border-radius: 13px;
    overflow: hidden;
    background: var(--bg-card);
    container-type: inline-size;
  }
  header, footer, .options, .filters, .view, .label, .chosen {
    display: flex;
    align-items: center;
    gap: 9px;
  }
  header, .options, .filters { flex-wrap: wrap; }
  header {
    padding: 11px 14px;
    border-bottom: 1px solid var(--border);
  }
  header > :global(svg), .count { color: var(--accent); }
  header .hint, footer, .waiting span, .options { color: var(--text-dim); }
  .icon { padding: 0 5px; }
  .close { margin-left: auto; font-size: 12px; }
  .waiting {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 9px;
    margin: auto;
    padding: 20px;
    max-width: 100%;
    text-align: center;
  }
  .waiting :global(svg) { color: var(--accent); flex-shrink: 0; }
  .waiting strong { font-size: 15px; }
  .chosen { padding: 8px 10px; max-width: 100%; height: auto; margin-top: 6px; }
  .chosen span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .options { padding: 12px 14px; gap: 10px; font-size: 12px; }
  .filters { width: 100%; gap: 6px 16px; }
  .count { margin-left: auto; font-variant-numeric: tabular-nums; font-weight: 600; }
  .view { background: var(--subtle); padding: 3px; gap: 2px; border-radius: 9px; }
  .view button { background: transparent; border: 0; font-size: 12px; height: 25px; padding: 0 9px; }
  .view button[aria-pressed="true"] { background: var(--bg-card); box-shadow: 0 1px 3px #0002; font-weight: 600; }
  .scroll { flex: 1; min-height: 0; overflow: auto; }
  table { width: 100%; border-collapse: separate; border-spacing: 0; table-layout: fixed; }
  th, td {
    font-weight: 400;
    border-bottom: 1px solid var(--border);
    text-align: left;
    padding: 10px 12px;
    overflow-wrap: anywhere;
    vertical-align: top;
  }
  thead th, .raw .label { position: sticky; top: 0; background: var(--subtle); z-index: 1; }
  thead th { padding: 5px 12px; vertical-align: middle; }
  thead th:first-child { width: 29%; }
  .text thead th:first-child { width: 17%; }
  .label { gap: 2px; flex-wrap: wrap; }
  .label .icon { flex-shrink: 0; padding: 0 4px; }
  .label .copy { margin-left: auto; }
  tbody, pre {
    font: 12.5px/1.6 var(--mono);
    white-space: pre-wrap;
    user-select: text;
    -webkit-user-select: text;
  }
  .changed td:nth-child(2) { color: var(--del); background: color-mix(in srgb, var(--del) 7%, var(--bg-card)); }
  .changed td:last-child { color: var(--add); background: color-mix(in srgb, var(--add) 7%, var(--bg-card)); font-weight: 600; }
  em, .empty { color: var(--text-dim); font: 12px var(--sans); }
  .empty { text-align: center; padding: 24px 8px; }
  .more { display: block; margin: 12px auto; }
  .raw { flex: 1; min-height: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .raw > div { overflow: auto; }
  .raw > div + div { border-left: 1px solid var(--border); }
  .raw .label { padding: 5px 10px; }
  pre { padding: 12px; margin: 0; overflow-wrap: anywhere; }
  footer { padding: 12px 14px; border-top: 1px solid var(--border); background: var(--subtle); }
  footer, thead, .label { color: var(--text-dim); font-size: 12px; }
  @container (max-width: 440px) {
    .hint { display: none; }
    header, .options, footer { padding: 8px; gap: 5px; }
    th, td, thead th { padding: 8px 6px; font-size: 11px; }
    .label > span { width: 100%; }
    .label .icon { height: 20px; }
    .raw { grid-template-columns: 1fr; grid-template-rows: 1fr 1fr; }
  }
</style>
