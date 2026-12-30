<script lang="ts">
  import { onDestroy, onMount, untrack } from "svelte";
  import { ArrowLeftRight } from "@lucide/svelte";
  import Pane from "../../components/Pane.svelte";
  import CopyButton from "../../components/CopyButton.svelte";
  import { api } from "../../lib/api";
  import { t } from "../../lib/i18n.svelte";
  import { persisted } from "../../lib/persist.svelte";
  import { LANGS, PROVIDERS, autoTarget } from "./translate";
  import type { ToolProps } from "../types";

  let { input }: ToolProps = $props();

  const text = persisted("translate.input", "");
  const from = persisted("translate.from", "auto");
  const to = persisted("translate.to", "auto");
  const auto = persisted("translate.auto", false);
  const init = untrack(() => input);
  if (init !== undefined) text.value = init;

  let provider = $state("");
  let saving = $state(false);
  let out = $state("");
  let detected = $state("");
  let error = $state("");
  let busy = $state(false);

  onMount(async () => {
    try {
      provider = (await api.configGet()).translate.provider || "free";
    } catch (e) {
      error = t("操作失败：{0}", String(e));
    }
  });

  const target = $derived(to.value === "auto" ? autoTarget(text.value, from.value) : to.value);
  const langName = (code: string) => t(LANGS.find((l) => l.value === code)?.label ?? code);

  async function setProvider(p: string) {
    const previous = provider;
    reset();
    saving = true;
    provider = p;
    try {
      await api.configSet({ translate: { provider: p } });
    } catch (e) {
      provider = previous;
      error = t("操作失败：{0}", String(e));
    } finally {
      saving = false;
    }
  }

  /** 每次请求编个号，只用最后一次的结果，免得慢的旧结果把新的盖掉 */
  let seq = 0;
  async function run() {
    clearTimeout(timer);
    if (!provider || saving || busy) return;
    const s = text.value;
    const id = ++seq;
    if (!s.trim()) {
      out = detected = error = "";
      busy = false;
      return;
    }
    busy = true;
    try {
      const r = await api.translate(s, from.value, target);
      if (id !== seq) return;
      out = r.text;
      detected = r.from;
      error = "";
    } catch (e) {
      if (id !== seq) return;
      error = String(e);
    } finally {
      if (id === seq) busy = false;
    }
  }

  // 只有用户本次编辑才可安排联网请求。恢复草稿、切换服务和语言都不发送原文。
  let timer: ReturnType<typeof setTimeout> | undefined;
  function reset() {
    clearTimeout(timer);
    seq++;
    out = detected = error = "";
    busy = false;
  }
  onDestroy(reset);

  function edited(e: Event) {
    reset();
    if (e instanceof InputEvent && e.isComposing) return;
    if (auto.value && provider && !saving) timer = setTimeout(run, 700);
  }

  function onKey(e: KeyboardEvent) {
    if (!e.isComposing && !e.repeat && e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      run();
    }
  }

  /** 交换语言，译文变成原文 */
  function swap() {
    const src = from.value === "auto" ? detected || autoSource() : from.value;
    from.value = target;
    to.value = src;
    if (out) text.value = out;
    reset();
  }

  function autoSource() {
    return target === "zh" ? "en" : "zh";
  }
</script>

<div class="tool">
  <div class="tool-bar">
    <select bind:value={from.value} onchange={reset}>
      <option value="auto">{t("自动识别")}</option>
      {#each LANGS as l (l.value)}<option value={l.value}>{t(l.label)}</option>{/each}
    </select>
    <button class="ghost icon" title={t("交换")} onclick={swap}><ArrowLeftRight size={14} /></button>
    <select bind:value={to.value} onchange={reset}>
      <option value="auto">{t("自动（中英互译）")}</option>
      {#each LANGS as l (l.value)}<option value={l.value}>{t(l.label)}</option>{/each}
    </select>
    <span class="spacer"></span>
    {#if provider}
      <select value={provider} disabled={saving} onchange={(e) => setProvider(e.currentTarget.value)} title={t("翻译服务，密钥在设置里填")}>
        {#each PROVIDERS as p (p.value)}<option value={p.value}>{t(p.label)}</option>{/each}
      </select>
    {/if}
    <label class="check"><input type="checkbox" bind:checked={auto.value} onchange={() => clearTimeout(timer)} />{t("输入时自动翻译")}</label>
    <button class="primary" disabled={!provider || saving || busy || !text.value.trim()} onclick={run}>{t("联网翻译")}</button>
  </div>

  <div class="tool-cols">
    <Pane label={t("原文（{0}）", from.value !== "auto" ? langName(from.value) : detected ? langName(detected) : t("自动识别"))}>
      {#snippet actions()}
        <button onclick={() => { text.value = ""; reset(); }}>{t("清空")}</button>
      {/snippet}
      <textarea spellcheck="false" bind:value={text.value} oninput={edited} oncompositionend={edited} onkeydown={onKey}
        placeholder={t("输入或粘贴要翻译的内容，⌘/Ctrl+回车立即翻译")}></textarea>
    </Pane>
    <Pane label={busy ? t("正在翻译…") : t("译文（{0}）", langName(target))}>
      {#snippet actions()}
        <CopyButton text={out} />
      {/snippet}
      {#if error}<div class="tool-error" style="margin-bottom: 6px">{error}</div>{/if}
      <textarea spellcheck="false" readonly value={out} class:stale={busy}></textarea>
    </Pane>
  </div>
</div>

<style>
  .spacer {
    flex: 1;
  }
  textarea {
    resize: none;
    line-height: 1.6;
  }
  .stale {
    opacity: 0.6;
  }
</style>
