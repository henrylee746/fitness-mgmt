import fs from "node:fs";
import path from "node:path";
import { saveState } from "./stack.mjs";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.consoleErrors = [];
    this.pageExceptions = [];
    this.eventHandlers = new Map();
  }

  async connect() {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("CDP connect timeout")), 10000);
      this.ws.addEventListener("open", () => {
        clearTimeout(timer);
        resolve();
      });
      this.ws.addEventListener("error", (err) => {
        clearTimeout(timer);
        reject(new Error(`CDP WebSocket error: ${err.message || "unknown"}`));
      });
    });

    this.ws.addEventListener("message", (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id !== undefined) {
        const entry = this.pending.get(msg.id);
        if (entry) {
          this.pending.delete(msg.id);
          if (msg.error) {
            entry.reject(new Error(`CDP ${entry.method} failed: ${msg.error.message}`));
          } else {
            entry.resolve(msg.result);
          }
        }
        return;
      }
      if (msg.method === "Runtime.exceptionThrown") {
        const text =
          msg.params?.exceptionDetails?.exception?.description ||
          msg.params?.exceptionDetails?.text ||
          "Uncaught exception";
        this.pageExceptions.push(text);
      } else if (msg.method === "Runtime.consoleAPICalled" && msg.params?.type === "error") {
        const parts = (msg.params.args || []).map((a) => a.value ?? a.description ?? "[object]");
        this.consoleErrors.push(parts.join(" "));
      }
      const handlers = this.eventHandlers.get(msg.method) || [];
      for (const h of handlers) {
        Promise.resolve(h(msg.params)).catch(() => {});
      }
    });

    await Promise.all([
      this.send("Page.enable"),
      this.send("Runtime.enable"),
      this.send("DOM.enable"),
      this.send("Accessibility.enable"),
    ]);
  }

  on(method, handler) {
    if (!this.eventHandlers.has(method)) this.eventHandlers.set(method, []);
    this.eventHandlers.get(method).push(handler);
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject, method });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate(expression) {
    const res = await this.send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      throw new Error(
        res.exceptionDetails.exception?.description ||
          res.exceptionDetails.text ||
          "Runtime.evaluate failed",
      );
    }
    return res.result?.value;
  }

  close() {
    try {
      this.ws.close();
    } catch {}
  }
}

export async function connectPage(cdpPort) {
  const targets = await (await fetch(`http://127.0.0.1:${cdpPort}/json/list`)).json();
  let page = targets.find((t) => t.type === "page");
  if (!page) {
    page = await (await fetch(`http://127.0.0.1:${cdpPort}/json/new?about:blank`, { method: "PUT" })).json();
  }
  const cdp = new CdpClient(page.webSocketDebuggerUrl);
  await cdp.connect();
  return cdp;
}

const LOCATOR_HELPERS_JS = `
  function isVisible(el) {
    if (!el || !(el instanceof Element)) return false;
    const style = window.getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function getRole(el) {
    const explicit = el.getAttribute("role");
    if (explicit) return explicit;
    const tag = el.tagName.toLowerCase();
    if (tag === "a" && el.hasAttribute("href")) return "link";
    if (tag === "button") return "button";
    if (tag === "select") return "combobox";
    if (tag === "option") return "option";
    if (tag === "textarea") return "textbox";
    if (/^h[1-6]$/.test(tag)) return "heading";
    if (tag === "input") {
      const t = (el.getAttribute("type") || "text").toLowerCase();
      if (t === "checkbox") return "checkbox";
      if (t === "radio") return "radio";
      if (t === "submit" || t === "button" || t === "reset") return "button";
      return "textbox";
    }
    return "";
  }

  function getAccessibleName(el) {
    const aria = el.getAttribute("aria-label");
    if (aria) return aria.trim();
    const labelledBy = el.getAttribute("aria-labelledby");
    if (labelledBy) {
      const txt = labelledBy.split(/\\s+/).map((id) => document.getElementById(id)?.innerText || "").join(" ").trim();
      if (txt) return txt;
    }
    if (el.id) {
      const lbl = document.querySelector(\`label[for="\${CSS.escape(el.id)}"]\`);
      if (lbl) return (lbl.innerText || "").trim();
    }
    const parentLabel = el.closest("label");
    if (parentLabel) return (parentLabel.innerText || "").trim();
    if (el.tagName === "INPUT" && ["submit", "button"].includes((el.type || "").toLowerCase())) {
      return (el.value || "").trim();
    }
    const text = (el.innerText || el.textContent || "").replace(/\\s+/g, " ").trim();
    if (text) return text;
    return (el.getAttribute("placeholder") || el.getAttribute("title") || "").trim();
  }

  function findTarget(query) {
    let matches = [];
    if (query.selector) {
      matches = Array.from(document.querySelectorAll(query.selector)).filter(isVisible);
    } else if (query.role) {
      const all = Array.from(document.querySelectorAll("*")).filter(isVisible);
      matches = all.filter((el) => {
        if (getRole(el) !== query.role) return false;
        if (!query.name) return true;
        const acc = getAccessibleName(el).toLowerCase();
        return acc === query.name.toLowerCase() || acc.includes(query.name.toLowerCase());
      });
    } else if (query.label) {
      const labels = Array.from(document.querySelectorAll("label")).filter(isVisible);
      for (const lbl of labels) {
        if ((lbl.innerText || "").toLowerCase().includes(query.label.toLowerCase())) {
          const id = lbl.getAttribute("for");
          const ctrl = id ? document.getElementById(id) : lbl.querySelector("input,textarea,select");
          if (ctrl && isVisible(ctrl)) matches.push(ctrl);
        }
      }
    } else if (query.placeholder) {
      matches = Array.from(document.querySelectorAll("[placeholder]")).filter(
        (el) => isVisible(el) && el.getAttribute("placeholder").toLowerCase().includes(query.placeholder.toLowerCase()),
      );
    } else if (query.text) {
      const all = Array.from(document.querySelectorAll("button,a,[role=button],[role=menuitem],[role=option],label,span,p,div"))
        .filter(isVisible);
      matches = all.filter((el) => (el.innerText || "").trim().toLowerCase() === query.text.toLowerCase());
      if (matches.length === 0) {
        matches = all.filter((el) => (el.innerText || "").toLowerCase().includes(query.text.toLowerCase()));
      }
    }
    const idx = Number(query.nth || 0);
    return matches[idx] || null;
  }
`;

export async function applyBrowserSettings(cdp, state, { viewport, tz } = {}) {
  const effectiveViewport = viewport !== undefined ? viewport : state.viewport;
  const effectiveTz = tz !== undefined ? tz : state.tzOverride;

  if (viewport === "reset" || viewport === "default") {
    state.viewport = null;
    saveState(state);
    await cdp.send("Emulation.clearDeviceMetricsOverride").catch(() => {});
  } else if (effectiveViewport) {
    const [w, h] = effectiveViewport.split("x").map(Number);
    if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) {
      throw new Error(`Invalid --viewport "${effectiveViewport}". Expected WxH (e.g. 1440x900).`);
    }
    const current = await cdp.evaluate("window.innerWidth + 'x' + window.innerHeight");
    if (w <= 480) {
      // Mobile emulation. It is dropped when this command disconnects, and the
      // resize that follows closes open dropdowns and menus.
      if (viewport !== undefined || current !== effectiveViewport) {
        await cdp.send("Emulation.setDeviceMetricsOverride", {
          width: w,
          height: h,
          deviceScaleFactor: 1,
          mobile: true,
        });
      }
    } else if (current !== effectiveViewport) {
      // Resize the real window, which outlives this command, so later commands
      // see no resize.
      await cdp.send("Emulation.clearDeviceMetricsOverride").catch(() => {});
      const [innerW, innerH] = (await cdp.evaluate("window.innerWidth + 'x' + window.innerHeight")).split("x").map(Number);
      const { windowId, bounds } = await cdp.send("Browser.getWindowForTarget");
      await cdp.send("Browser.setWindowBounds", {
        windowId,
        bounds: { width: bounds.width + w - innerW, height: bounds.height + h - innerH },
      });
    }
    if (viewport !== undefined && viewport !== state.viewport) {
      state.viewport = effectiveViewport;
      saveState(state);
    }
  }

  if (effectiveTz) {
    const shouldApplyTz =
      tz !== undefined ||
      (await cdp.evaluate("Intl.DateTimeFormat().resolvedOptions().timeZone")) !== effectiveTz;
    if (shouldApplyTz) {
      await cdp.send("Emulation.setTimezoneOverride", { timezoneId: effectiveTz });
    }
    if (tz !== undefined && tz !== state.tzOverride) {
      state.tzOverride = effectiveTz;
      saveState(state);
    }
  }
}

export async function gotoPath(cdp, state, { pathOrUrl, viewport, tz }) {
  await applyBrowserSettings(cdp, state, { viewport, tz });
  const url = /^https?:\/\//.test(pathOrUrl) ? pathOrUrl : `${state.baseUrl}${pathOrUrl.startsWith("/") ? "" : "/"}${pathOrUrl}`;
  await cdp.send("Page.navigate", { url });
  await waitUntilReady(cdp);
  return cdp.evaluate("location.href");
}

export async function waitUntilReady(cdp, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const state = await cdp.evaluate("document.readyState");
    if (state === "complete") {
      await sleep(250);
      return;
    }
    await sleep(100);
  }
}

export async function clickTarget(cdp, query) {
  const rect = await cdp.evaluate(`(() => {
    ${LOCATOR_HELPERS_JS}
    const el = findTarget(${JSON.stringify(query)});
    if (!el) return null;
    if (el.disabled || el.getAttribute("aria-disabled") === "true") {
      return { disabled: true, tag: el.tagName, text: getAccessibleName(el) };
    }
    el.scrollIntoView({ block: "center", inline: "center" });
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, text: getAccessibleName(el) };
  })()`);

  if (!rect) {
    throw new Error(`No visible element matched ${JSON.stringify(query)}`);
  }
  if (rect.disabled) {
    throw new Error(`Matched element is disabled: ${rect.text}`);
  }
  await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: rect.x, y: rect.y, button: "none" });
  await cdp.send("Input.dispatchMouseEvent", { type: "mousePressed", x: rect.x, y: rect.y, button: "left", clickCount: 1 });
  await cdp.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: rect.x, y: rect.y, button: "left", clickCount: 1 });
  await sleep(150);
  return rect;
}

export async function fillTarget(cdp, query, value) {
  const result = await cdp.evaluate(`(() => {
    ${LOCATOR_HELPERS_JS}
    const el = findTarget(${JSON.stringify(query)});
    if (!el) return { found: false };
    el.scrollIntoView({ block: "center", inline: "center" });
    el.focus();
    const protos = { TEXTAREA: HTMLTextAreaElement, SELECT: HTMLSelectElement };
    const proto = (protos[el.tagName] || HTMLInputElement).prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, "value").set;
    setter.call(el, ${JSON.stringify(String(value))});
    if (el.tagName === "SELECT" && el.value !== ${JSON.stringify(String(value))}) {
      return { found: true, error: "no option with that value" };
    }
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    el.dispatchEvent(new FocusEvent("blur", { bubbles: true }));
    return { found: true, name: getAccessibleName(el), value: el.value };
  })()`);

  if (!result?.found) {
    throw new Error(`No visible input matched ${JSON.stringify(query)}`);
  }
  if (result.error) {
    throw new Error(`Cannot fill ${JSON.stringify(query)}: ${result.error}`);
  }
  await sleep(100);
  return result;
}

export async function waitForCondition(cdp, opts) {
  const timeoutMs = Number(opts.timeout || 15000);
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const matched = await cdp.evaluate(`(() => {
      ${LOCATOR_HELPERS_JS}
      if (${JSON.stringify(opts.url || null)}) {
        if (!location.href.includes(${JSON.stringify(opts.url || "")})) return false;
      }
      if (${JSON.stringify(opts.selector || null)}) {
        if (!findTarget({ selector: ${JSON.stringify(opts.selector)} })) return false;
      }
      if (${JSON.stringify(opts.text || null)}) {
        const bodyText = document.body?.innerText || "";
        if (!bodyText.toLowerCase().includes(${JSON.stringify((opts.text || "").toLowerCase())})) return false;
      }
      return true;
    })()`);
    if (matched) return true;
    await sleep(150);
  }
  throw new Error(`Timed out waiting for ${JSON.stringify(opts)}`);
}

export async function resetSession(cdp, state) {
  await cdp.send("Network.clearBrowserCookies");
  await cdp.evaluate(`(() => {
    try { localStorage.clear(); sessionStorage.clear(); } catch {}
  })()`);
  await gotoPath(cdp, state, { pathOrUrl: "/" });
}

export async function loginViaUi(cdp, state, { role = "member", email, password }) {
  const creds = email && password ? { email, password } : state.seed?.credentials?.find((c) => c.role === role);
  if (!creds) {
    throw new Error(`No seeded credentials for role "${role}". Pass --email and --password.`);
  }
  await cdp.send("Network.clearBrowserCookies");
  await gotoPath(cdp, state, { pathOrUrl: "/signin" });
  await waitForCondition(cdp, { selector: "#email", timeout: 15000 });
  await fillTarget(cdp, { selector: "#email" }, creds.email);
  await fillTarget(cdp, { selector: "#password" }, creds.password);
  await clickTarget(cdp, { role: "button", name: "Sign In" });
  await waitUntilReady(cdp);

  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    const href = await cdp.evaluate("location.pathname");
    if (href !== "/signin") break;
    await sleep(150);
  }
  const current = await cdp.evaluate("location.pathname");
  if (current === "/signin") {
    const alertText = await cdp.evaluate("document.body.innerText");
    throw new Error(`Login stayed on /signin for ${creds.email}:\n${alertText.slice(0, 400)}`);
  }
  return { email: creds.email, pathname: current };
}

export async function captureAriaSnapshot(cdp, state, outPath) {
  const [{ nodes }, meta] = await Promise.all([
    cdp.send("Accessibility.getFullAXTree"),
    cdp.evaluate(`({
      url: location.href,
      title: document.title,
      h1: document.querySelector("h1")?.innerText?.trim() || null,
      text: (document.body?.innerText || "").slice(0, 3000)
    })`),
  ]);

  const lines = [
    `URL: ${meta.url}`,
    `Title: ${meta.title}`,
    `Heading: ${meta.h1 ?? "(none)"}`,
    "",
    "=== Accessibility Tree ===",
  ];

  for (const node of nodes || []) {
    if (node.ignored) continue;
    const role = node.role?.value || "";
    const name = node.name?.value || "";
    if (!role || ["none", "generic", "InlineTextBox"].includes(role)) continue;
    if (role === "StaticText" && !name.trim()) continue;
    const props = (node.properties || [])
      .filter((p) => ["disabled", "checked", "selected", "expanded", "level"].includes(p.name) && p.value?.value)
      .map((p) => `${p.name}=${p.value.value}`)
      .join(" ");
    const val = node.value?.value !== undefined ? ` value=${JSON.stringify(node.value.value)}` : "";
    lines.push(`- ${role}${name ? ` ${JSON.stringify(name)}` : ""}${val}${props ? ` [${props}]` : ""}`);
  }

  if (cdp.consoleErrors.length || cdp.pageExceptions.length) {
    lines.push("", "=== Session Console/Page Errors ===", ...cdp.consoleErrors, ...cdp.pageExceptions);
  }
  if (fs.existsSync(state.logs.chrome)) {
    const chromeLog = fs.readFileSync(state.logs.chrome, "utf8");
    const consoleLines = chromeLog
      .split("\n")
      .filter((l) => l.includes(":CONSOLE:") || l.includes("Uncaught"));
    const errorLines = consoleLines.filter(
      (l) =>
        /Uncaught|Hydration|TypeError|ReferenceError|:ERROR:|Application error|ChunkLoadError/i.test(l) &&
        !l.includes("[Vercel Speed Insights]"),
    );
    if (errorLines.length) {
      lines.push("", "=== Chrome Errors / Uncaught Exceptions ===", ...errorLines.slice(-30));
    }
    if (consoleLines.length) {
      lines.push("", "=== Chrome Console Log ===", ...consoleLines.slice(-30));
    }
  }

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, lines.join("\n") + "\n");
  return { path: outPath, nodeCount: (nodes || []).length, url: meta.url };
}

export async function captureScreenshot(cdp, outPath, fullPage = false) {
  let clip;
  if (fullPage) {
    const metrics = await cdp.send("Page.getLayoutMetrics");
    const size = metrics.cssContentSize || metrics.contentSize;
    clip = { x: 0, y: 0, width: Math.ceil(size.width), height: Math.ceil(Math.max(size.height, 900)), scale: 1 };
  }
  const { data } = await cdp.send("Page.captureScreenshot", {
    format: "png",
    ...(clip ? { clip, captureBeyondViewport: true } : {}),
  });
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, Buffer.from(data, "base64"));
  return { path: outPath };
}
