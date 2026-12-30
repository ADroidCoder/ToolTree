<!-- 输入框由各个窗口管理，识别后的选项、预览和执行规则保持一致。 -->
<script lang="ts">
  import { onMount } from "svelte";
  import { Check, Copy, FileCode2, Folder, FolderOpen, Globe, ListFilter, QrCode, Search } from "@lucide/svelte";
  import { api, type FileHit } from "../lib/api";
  import { t } from "../lib/i18n.svelte";
  import { isLoopback, type Address } from "../lib/launcherAddress";
  import { markUsed } from "../lib/launcher";
  import { openTool, toast } from "../lib/store.svelte";
  import { isMac, modKey } from "../lib/util";

  let { address, context = "inline", onDone, onFileSearch }: {
    address: Address;
    context?: "launcher" | "palette" | "inline";
    onDone?: () => void;
    onFileSearch?: () => void;
  } = $props();

  const web = $derived(address.kind === "web" ? new URL(address.value) : null);
  const params = $derived(web ? Array.from(web.searchParams) : []);
  let file = $state.raw<FileHit | null>(null);
  let loading = $state(false);
  let failure = $state("");
  let busy = $state(false);
  let index = $state(0);
  let qr = $state("");
  let qrSize = $state(0);
  let qrFailed = $state(false);

  // 父级按地址建 key，输入改变或窗口关闭后不再执行上一轮的动作。
  let disposed = false;
  let intent = 0;
  let pending: Promise<void> | undefined;
  onMount(() => {
    const target = address;
    if (target.kind === "path") {
      loading = true;
      pending = api.launcherPath(target.value).then((hit) => {
        if (!disposed) file = hit;
      }).catch(() => {
        if (!disposed) failure = t("无法读取路径");
      }).finally(() => { loading = false; });
    }
    const cancel = () => { intent++; };
    window.addEventListener("blur", cancel);
    return () => {
      disposed = true;
      window.removeEventListener("blur", cancel);
    };
  });

  const actions = $derived.by(() => {
    if (web) {
      const rows = [
        { id: "browser", label: t("在浏览器中打开"), hint: t("默认浏览器"), icon: Globe, detail: t("浏览器目标地址"), value: web.href },
        { id: "params", label: t("查看网址参数"), hint: t("URL 编解码"), icon: ListFilter, detail: t("查询参数（{0}）", params.length), value: web.pathname },
        { id: "qr", label: t("生成手机扫码预览"), hint: t("二维码生成"), icon: QrCode, detail: t("手机扫码打开网址"), value: web.href },
      ];
      if (onFileSearch) rows.push({ id: "find", label: t("按文件名搜索"), hint: t("文件"), icon: Search, detail: t("按文件名搜索"), value: web.hostname });
      return rows;
    }
    if (!file) return [];
    const rows = [{
      id: "open", label: t(file.dir ? "打开文件夹" : "打开文件"), icon: file.dir ? Folder : FileCode2,
      hint: t(file.dir ? "文件管理器" : "默认应用"), detail: t(file.dir ? "打开文件夹" : "交给系统默认应用"), value: file.path,
    }];
    if (!file.dir) {
      rows.push({
        id: "reveal", label: t("打开所在文件夹"), hint: t(isMac ? "访达" : "文件管理器"),
        icon: FolderOpen, detail: t(isMac ? "在访达中显示" : "打开所在文件夹"), value: file.path.slice(0, -file.name.length),
      });
    }
    if (file.previewUrl) {
      rows.push({ id: "preview", label: t("在浏览器预览"), hint: t("默认浏览器"), icon: Globe,
        detail: t("用默认浏览器打开本地页面"), value: file.previewUrl });
    }
    rows.push({ id: "copy", label: t("复制绝对路径"), hint: t("剪贴板"), icon: Copy,
      detail: t("可粘贴到终端或编辑器的路径"), value: file.path });
    return rows;
  });
  const current = $derived(actions[index]);
  const executeLabel = $derived(current?.id === "copy" ? t("复制") : current?.id === "qr" ? t("打开二维码工具")
    : current?.id === "params" ? t("查看参数") : current?.id === "find" ? t("搜索文件") : t("打开"));

  $effect(() => {
    if (current?.id !== "qr" || !web || qr) return;
    const value = web.href;
    let cancelled = false;
    qrFailed = false;
    import("qrcode").then(async ({ default: QRCode }) => {
      if (cancelled) return;
      // 每个小格占整数个像素，缩略预览也能保留定位点和四格白边。
      const cells = QRCode.create(value).modules.size + 8;
      const scale = Math.max(1, Math.floor(168 / cells));
      const url = await QRCode.toDataURL(value, { scale: scale * 3, margin: 4 });
      if (!cancelled) {
        qrSize = cells * scale;
        qr = url;
      }
    })
      .catch(() => { if (!cancelled) qrFailed = true; });
    return () => { cancelled = true; };
  });

  function select(i: number) {
    if (busy) return;
    index = i;
    failure = "";
  }

  async function run(reveal = false) {
    if (busy) return;
    const requested = ++intent;
    busy = true;
    try {
      if (pending) await pending;
      if (disposed || requested !== intent || !current) return;
      const id = reveal && file ? "reveal" : current.id;
      failure = "";
      if (id === "find") {
        onFileSearch?.();
        return;
      }
      if (id === "qr" || id === "params") {
        const tool = id === "qr" ? "qr" : "url";
        if (context === "launcher") {
          await api.showMain(tool, address.value);
          markUsed("tool", tool, tool === "qr" ? "二维码生成" : "URL 编解码");
        } else openTool(tool, address.value);
      } else if (id === "browser") {
        await api.launcherBrowser(address.value);
      } else if (file) {
        if (id === "preview") await api.launcherPreview(address.value);
        else if (id === "copy") {
          await api.copyText(file.path);
          if (context === "launcher") await api.launcherHide();
          else toast(t("已复制"));
        } else {
          await api.launcherOpen(file.path, id === "reveal");
          if (id === "open" && context === "launcher") markUsed("file", file.path, file.name);
        }
      }
      if (!disposed) onDone?.();
    } catch (e) {
      failure = t("操作失败：{0}", String(e));
    } finally {
      busy = false;
    }
  }

  export function onKey(e: KeyboardEvent) {
    if (e.isComposing || e.defaultPrevented) return;
    const ctrl = isMac && e.ctrlKey;
    if (e.key === "ArrowDown" || (ctrl && e.key === "n")) select((index + 1) % (actions.length || 1));
    else if (e.key === "ArrowUp" || (ctrl && e.key === "p")) select((index + actions.length - 1) % (actions.length || 1));
    else if (e.key === "Enter") {
      if (!e.repeat) void run(modKey(e));
    } else return;
    e.preventDefault();
  }
</script>

<div class="addresses" class:embedded={context === "inline"} class:launcher={context === "launcher"}>
  {#if current}
    <div class="choices" role="group" aria-label={t(web ? "网址操作" : "文件操作")}>
      {#each actions as action, i (action.id)}
        <button class="choice" aria-pressed={i === index} data-action={action.id}
          onmousedown={(e) => e.preventDefault()}
          onclick={(e) => {
            select(i);
            const typing = context === "inline" ? document.activeElement instanceof HTMLTextAreaElement
              : document.activeElement instanceof HTMLInputElement;
            if (!typing) {
              e.currentTarget.focus();
            }
          }}
          ondblclick={() => run()} onfocus={() => select(i)}
          onkeydown={(e) => {
            onKey(e);
            if (e.key.startsWith("Arrow")) e.currentTarget.parentElement?.querySelectorAll("button")[index]?.focus();
          }}>
          <action.icon size={17} />
          <span>{action.label}</span>
          <small>{#if i === index}<Check size={13} />{/if}{action.hint}</small>
        </button>
      {/each}
    </div>
    <div class="preview" aria-live="polite">
      {#if current.id === "qr" && qr}
        <img src={qr} width={qrSize} height={qrSize} alt={t("二维码预览")} />
      {/if}
      <div class="summary">
        <strong>{current.detail}</strong>
        {#if current.id === "params" && params.length}
          <div class="params">
            {#each params as [key, value], i (i)}<code>{key} = {value}</code>{/each}
          </div>
        {:else}
          <code>{current.value}</code>
        {/if}
        {#if current.id === "qr" && web && isLoopback(web.hostname)}
          <div class="notice">{t("手机无法通过此地址访问电脑上的服务，请使用局域网地址。")}</div>
        {/if}
        {#if current.id === "qr" && qrFailed}
          <div class="error-text">{t("内容太长，无法生成二维码，请缩短内容或降低容错级别")}</div>
        {/if}
        {#if failure}<div role="alert" class="error-text">{failure}</div>{/if}
      </div>
    </div>
    <div class="footer">
      {#if context !== "inline"}
        <span><kbd>↑</kbd> <kbd>↓</kbd> {t("选择")}</span>
        {#if file && !file.dir}<span><kbd>{isMac ? "⌘" : "Ctrl+"}↵</kbd> {t(isMac ? "在访达中显示" : "打开所在文件夹")}</span>{/if}
        <span><kbd>esc</kbd> {context === "palette" ? t("关闭") : t("清空")}</span>
      {/if}
      <button class="primary icon execute" disabled={busy} onclick={() => run()}>
        {executeLabel}{#if context !== "inline"}<span aria-hidden="true">↵</span>{/if}
      </button>
    </div>
  {:else}
    <div class="empty" role="status">{failure || (loading ? t("正在查找…") : t("找不到文件或文件夹"))}</div>
  {/if}
</div>

<style>
  .addresses {
    background: var(--bg-card);
    display: flex;
    flex-direction: column;
    min-height: 0;
    container-type: inline-size;
    --tint: color-mix(in srgb, var(--accent) 11%, var(--bg-card));
    --soft: color-mix(in srgb, var(--bg-side) 50%, var(--bg-card));
  }
  .addresses.embedded {
    border: 1px solid var(--border);
    border-radius: var(--radius-lg);
    overflow: hidden;
    flex-shrink: 0;
  }
  .addresses.launcher { flex: 1; }
  .choices { padding: 8px; }
  .choice {
    display: flex;
    align-items: center;
    gap: 11px;
    width: 100%;
    min-height: 42px;
    padding: 8px 12px;
    height: auto;
    border: none;
    border-radius: 7px;
    font-size: 14px;
    background: transparent;
    text-align: left;
  }
  .choice:hover { background: var(--bg-hover); }
  .choice[aria-pressed="true"] { background: var(--tint); font-weight: 600; }
  .choice small { margin-left: auto; display: flex; align-items: center; gap: 5px; font-size: 12px; font-weight: 400; }
  .choice small, .choice :global(svg) { color: var(--text-dim); }
  .choice[aria-pressed="true"] small, .choice[aria-pressed="true"] :global(svg) { color: var(--accent); }
  .preview, .footer {
    display: flex;
    align-items: center;
    border-top: 1px solid var(--border);
    padding: 12px 18px;
    gap: 14px;
  }
  .preview { background: var(--soft); min-height: 0; overflow: auto; }
  .launcher .preview { flex: 1; }
  .summary { min-width: 0; max-height: 100%; overflow: auto; overflow-wrap: anywhere; }
  .summary strong { font-size: 13px; font-weight: 500; }
  code {
    display: block;
    margin-top: 4px;
    font: 12px/1.6 var(--mono);
    color: var(--text-dim);
    white-space: pre-wrap;
    max-height: 96px;
    overflow-y: auto;
    user-select: text;
    -webkit-user-select: text;
  }
  .params { overflow-y: auto; max-height: 104px; }
  img { flex-shrink: 0; border-radius: 6px; image-rendering: pixelated; }
  .notice, .error-text { font-size: 12px; margin-top: 5px; }
  .notice { color: var(--warn); }
  .footer { padding: 9px 14px; flex-wrap: wrap; font-size: 12px; color: var(--text-dim); }
  .execute { margin-left: auto; min-width: 78px; }
  .empty { padding: 24px; text-align: center; color: var(--text-dim); }
  @container (max-width: 380px) {
    .choice { gap: 7px; font-size: 13px; padding: 7px; }
    .choice small { font-size: 11px; text-align: right; }
    .preview { padding: 10px; flex-wrap: wrap; }
    .summary { flex: 1 1 145px; }
  }
</style>
