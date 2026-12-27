const id = import.meta.env.PUBLIC_GA4_MEASUREMENT_ID;
const banner = document.querySelector<HTMLElement>("#analytics-choice");
const sample = document.querySelector<HTMLElement>("[data-sample]");
const mode = import.meta.env.PUBLIC_SAMPLE_MODE;
const pack = document.querySelector<HTMLFormElement>("[data-purchase-pack]")?.dataset.purchasePack;
const key = "pf-analytics";
function clearCookie() {
  document.cookie = "pf_metrics=; Path=/api/checkout/; Max-Age=0; Secure; SameSite=Lax";
}

function enable() {
  let group = sample ? "all" : "none";
  if (sample && mode === "experiment") {
    group = localStorage.getItem("pf-group") || (Math.random() < .5 ? "control" : "sample");
    localStorage.setItem("pf-group", group);
    sample.hidden = group === "control";
  }
  const analytics = window as Window & { dataLayer?: IArguments[] };
  const layer = analytics.dataLayer ??= [];
  function tag(..._args: unknown[]) { layer.push(arguments); }
  tag("js", new Date());
  tag("config", id, { allow_google_signals: false, allow_ad_personalization_signals: false });
  const script = document.createElement("script");
  script.src = "https://www.googletagmanager.com/gtag/js?id=" + id;
  script.async = true;
  document.head.appendChild(script);
  function event(name: string, item = pack) {
    tag("event", name, { pack_id: item, sample_group: group, items: item ? [{item_id:item}] : [] });
  }
  if (pack) {
    clearCookie();
    tag("get", id, "client_id", (client: string) => {
      tag("get", id, "session_id", (session: number) => {
        if (localStorage.getItem(key) !== "yes") return;
        document.cookie = "pf_metrics=" + client + "-" + session + "-" + group +
          "; Max-Age=1800; Path=/api/checkout/; Secure; SameSite=Lax";
      });
    });
    event("view_item");
    document.addEventListener("submit", e => {
      if (e.target instanceof HTMLFormElement && e.target.matches("[data-purchase-pack]")) event("begin_checkout");
    });
  }
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const element = entry.target as HTMLElement;
      if (element === sample) event("sample_impression");
      else event("view_item_list", element.dataset.card);
      observer.unobserve(element);
    }
  });
  document.querySelectorAll("[data-card], [data-sample]").forEach(el => observer.observe(el));
  document.addEventListener("click", e => {
    if (!(e.target instanceof Element)) return;
    const link = e.target.closest("a");
    if (link?.dataset.card) event("select_item", link.dataset.card);
    if (link?.matches("[data-sample]")) event("download_sample_click");
    if (link?.matches(".enlarge")) event("preview_wallpaper");
  });
}

if (banner && /^G-[A-Z0-9]+$/.test(id ?? "")) {
  try {
    const choice = localStorage.getItem(key);
    banner.hidden = Boolean(choice);
    document.querySelector("#analytics-settings")?.addEventListener("click", () => { banner.hidden = false; });
    banner.querySelectorAll<HTMLButtonElement>("button").forEach(button => {
      button.onclick = () => {
        localStorage.setItem(key, button.value);
        clearCookie();
        if (button.value === "no") localStorage.removeItem("pf-group");
        location.reload();
      };
    });
    if (choice === "yes") enable();
  } catch { clearCookie(); }
}
