import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Clapperboard,
  Clock,
  Download,
  ExternalLink,
  FileText,
  LifeBuoy,
  Menu,
  Play,
  Star,
  X
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import AppSidebar from "@/components/layout/AppSidebar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { __, sprintf } from "@/lib/i18n";
import { buildNav } from "@/lib/navModel";
import { useSettings } from "@/lib/settingsStore";
import { cn } from "@/lib/utils";

/**
 * The Get Help page.
 *
 * A first-class page in the admin header nav with its own route (`#/help`).
 * Layout, cards and UX mirror the Chat Help plugin's Help page — a folder-tab
 * layout (Get Started / Recommended / Lite vs Pro / Pro Plugins) rebuilt from
 * the same shared shadcn/ui components so the two admins feel like one family —
 * while every heading, description, link, video, comparison row and testimonial
 * is Darkify's own, restored from the classic PHP Help page.
 */

const cfg = () => (typeof window !== "undefined" && window.darkifyAdmin) || {};

/** Plugin brand icon (webp) from the admin assets folder. */
const asset = (file) => `${cfg().dirUrl || ""}src/Admin/assets/images/${file}`;
const darkifyIcon = () => `${cfg().dirUrl || ""}src/Admin/assets/images/darkify-icon.svg`;

const CHANNEL_URL = "https://www.youtube.com/@themeatelier";
const REVIEWS_URL = "https://wordpress.org/support/plugin/darkify/reviews/";

// ── Content (restored from the classic Darkify Help page) ────────────────────

const VIDEOS = [
  {
    id: "camMkoEa_4Q",
    tag: __("Overview", "darkify"),
    title: __("How to Use Darkify Dark Mode Free Plugin", "darkify"),
    duration: "4:19",
  },
  {
    id: "14eXSmcipQI",
    tag: __("Controls", "darkify"),
    title: __("Darkify Control Settings Explained", "darkify"),
    duration: "4:12",
  },
  {
    id: "1TbW7aBwA2I",
    tag: __("Switches", "darkify"),
    title: __("Darkify Swatches Settings Explained", "darkify"),
    duration: "3:44",
  },
  {
    id: "jchzlK-ifG8",
    tag: __("Colors", "darkify"),
    title: __("Darkify Color Presets Explained", "darkify"),
    duration: "2:37",
  },
  {
    id: "JjlQ-sby4gc",
    tag: __("Media", "darkify"),
    title: __("Darkify Media Settings Explained", "darkify"),
    duration: "5:23",
  },
  {
    id: "q1liB1qxFno",
    tag: __("Advanced", "darkify"),
    title: __("Darkify Advanced Settings Explained", "darkify"),
    duration: "2:42",
  },
];

const PRO_FEATURES = [
  { text: __("16+ Floating Dark Mode Switch Designs", "darkify"), hot: true },
  { text: __("Auto-Invert & Replace Images/Videos in Dark Mode", "darkify"), hot: true },
  { text: __("Element-Specific & Post-Specific Dark Mode", "darkify"), hot: false },
  { text: __("Custom CSS for Dark Mode", "darkify"), hot: true },
  { text: __("Unlimited Navigation Menu Toggle", "darkify"), hot: false },
  { text: __("Automatic Updates & Priority Support", "darkify"), hot: false },
];

const LITE_VS_PRO = [
  { feature: __("All Free Version Features", "darkify"), free: true, pro: true },
  { feature: __("Instant Dark Mode", "darkify"), free: true, pro: true },
  { feature: __("Admin Dashboard Dark Mode", "darkify"), free: true, pro: true },
  { feature: __("Default Dark Theme", "darkify"), free: true, pro: true },
  { feature: __("Keyboard Shortcut Toggle", "darkify"), free: true, pro: true },
  { feature: __("Floating Dark Mode Switch", "darkify"), free: __("🎨 5+ Designs", "darkify"), pro: __("🎨 16+ Designs", "darkify") },
  { feature: __("Switch Attention Effect", "darkify"), free: __("1 Effect", "darkify"), pro: __("6 Effects", "darkify") },
  { feature: __("Draggable Swatch Position", "darkify"), free: false, pro: true, isNew: true },
  { feature: __("Customizable Toggle Switch", "darkify"), free: true, pro: true },
  { feature: __("Navigation Menu Toggle", "darkify"), free: true, pro: true },
  { feature: __("Unlimited Navigation Menu Toggle", "darkify"), free: false, pro: true },
  { feature: __("Shortcode for Dark Mode", "darkify"), free: true, pro: true },
  { feature: __("Dark Mode Switcher for Gutenberg", "darkify"), free: true, pro: true },
  { feature: __("Color Presets for Gutenberg", "darkify"), free: __("🎨 5 Presets", "darkify"), pro: __("🎨 11 Presets", "darkify") },
  { feature: __("Dark Mode Switcher for Elementor", "darkify"), free: true, pro: true },
  { feature: __("Dark Mode Switcher for WP Widget", "darkify"), free: true, pro: true },
  { feature: __("Predefined & Custom Colors", "darkify"), free: true, pro: true },
  { feature: __("Color Presets", "darkify"), free: __("🎨 5 Presets", "darkify"), pro: __("🎨 11 Presets", "darkify") },
  { feature: __("Image Brightness & Contrast", "darkify"), free: true, pro: true },
  { feature: __("Video Enhancement", "darkify"), free: true, pro: true },
  { feature: __("Page Builder Integration", "darkify"), free: true, pro: true },
  { feature: __("Auto-Invert Images", "darkify"), free: false, pro: true, isNew: true },
  { feature: __("Replace Images in Dark Mode", "darkify"), free: false, pro: true, hot: true },
  { feature: __("Replace Videos in Dark Mode", "darkify"), free: false, pro: true, hot: true },
  { feature: __("Element-Specific Dark Mode", "darkify"), free: false, pro: true, isNew: true },
  { feature: __("Post-Specific Dark Mode", "darkify"), free: false, pro: true, isNew: true },
  { feature: __("Custom CSS for Dark Mode", "darkify"), free: false, pro: true, hot: true },
];

const PRO_PLUGINS = [
  {
    name: __("Darkify - WordPress Dark Mode Plugin", "darkify"),
    desc: __("Darkify – is an extremely advanced dark mode plugin for any WordPress website. The plugin has the option to enable a dark mode switcher for the front end and also WordPress admin.", "darkify"),
    url: "https://darkifywp.com/",
    icon: darkifyIcon(),
  },
  {
    name: __("WhatsApp Chat Help - Chat Support Plugin For WordPress", "darkify"),
    desc: __("Whatsapp chat support is a WordPress plugin that allows website owners to easily add a WhatsApp chat button to their website.", "darkify"),
    url: "https://wpchathelp.com/",
    icon: asset("chat-help.webp"),
  },
  {
    name: __("Event Carousel, Event Slider, Event Grid, and Event List for The Events Calendar", "darkify"),
    desc: __('With "Eventful," you can effortlessly create intelligent layouts for "The Events Calendar" plugin, effectively addressing and resolving compatibility issues that may arise.', "darkify"),
    url: "https://wpeventful.com/",
    icon: asset("eventful.webp"),
  },
  {
    name: __("Domain For Sale", "darkify"),
    desc: __("The ultimate WordPress plugin for domain sales, appraisals, auctions, and marketplace management.", "darkify"),
    url: "https://wpdomainforsale.com/",
    icon: asset("domain-for-sale-icon.webp"),
  },
  {
    name: __("Greet - Video Bubble Plugin for WordPress", "darkify"),
    desc: __("Placing a video on websites can increase the sales of your services or products in a significant way. Greet is a professional video bubble plugin for showing a welcome video on your websites in a great and fun way.", "darkify"),
    url: "https://themeatelier.net/downloads/greet/",
    icon: asset("greet-logo.webp"),
  },
  {
    name: __('Eventful for Elementor - Events Showcase for The "The Events Calendar"', "darkify"),
    desc: __("Easily display events from The Events Calendar plugin with Elementor widgets, offering seamless customization and powerful layout options.", "darkify"),
    url: "https://themeatelier.net/downloads/eventful-for-elementor/",
    icon: asset("eventful-elementor.webp"),
  },
];

const TESTIMONIALS = [
  {
    name: "Alex Cz",
    text: __("Fantastic plugin which creates a very pleasing balance of shades in dark mode, which is very important for me as some of my students are dyslexic and visual clarity is essential! Easy to install and setup, but I had two things I couldn’t figure…a check box, and targeting content in an iframe (h5p). I created a short video for support and they solved it within 90 minutes. I found a second problem, which they solved in less than an hour! When I say ‘solved it’ I mean I gave them access and they went in and did the work! Incredible! If you need Dark Mode, look no further!", "darkify"),
    avatar: "https://secure.gravatar.com/avatar/6fa225e484bcd7c60daaaf316423499fac92629a84fe20cd514d1eb03866622d?s=200&d=retro&r=g",
  },
  {
    name: "Monica Hayes",
    text: __("I’ve tried several dark mode plugins over the past few years, including WP Dark Mode, Darklup, Dracula Dark Mode, DarkMySite, Darklooks, Dusky Dark Mode, Dark Mode Toggle, Dark Reader and a few lightweight CSS-only solutions. Many of them looked promising at first, but they always seemed to come with some trade-offs either too heavy, too many ads in the admin panel, compatibility issues with Elementor or limited custom control. After switching to Darkify Dark Mode it’s the first time I’ve actually stuck with a dark mode plugin and didn’t feel the need to look for alternatives.", "darkify"),
    avatar: "https://secure.gravatar.com/avatar/53f195cce9b59b850eabd2081bfa1975ab225ef083b571cc24fc74713a2dcef3?s=200&d=retro&r=g",
  },
  {
    name: "Jody Mitoma",
    text: __("Truly never dealt with better support than this. I was sceptical at first to spend money on this plugin, but after having dealt with a couple issues, and support getting to replying to my support tickets in less than 1 hour, I am no longer disappointed for having to spend money on this plugin. (I am not one to spend money on plugins often. Very rare!) So definitely had to leave a 5 star review if not for support alone; the plugin itself is absolutely perfect! Does exactly what I want, and then some! 🙂 Couldn’t be happier with the results. Thank you!", "darkify"),
    avatar: "https://secure.gravatar.com/avatar/038bf2b4b114ac81e0468eb1d2e87777806a9dd52414739be9ae151e6a24fcc0?s=200&d=retro&r=g",
  },
];

const TABS = [
  { key: "get-start", label: __("Get Started", "darkify") },
  { key: "recommended", label: __("Recommended", "darkify") },
  { key: "lite-to-pro", label: __("Lite Vs Pro", "darkify") },
  { key: "pro-plugins", label: __("Pro Plugins", "darkify") },
];

// ── Pro Promo Card ───────────────────────────────────────────────────────────
function ProPromoCard({ demoUrl, onSeeComparison }) {
  return (
    <aside className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
      <div className="bg-gradient-to-b from-primary/5 to-card px-6 pb-6 pt-6">
        <h3 className="m-0 text-[15px] font-extrabold leading-snug text-foreground">
          {__("Go Pro & Unlock More!", "darkify")} 🚀
        </h3>
        <p className="mb-0 mt-2 text-sm leading-relaxed text-muted-foreground">
          {__("Unlock the full potential of Darkify with advanced dark mode features and full design control.", "darkify")}
        </p>
        <ul className="m-0 mt-5 list-none space-y-3 p-0">
          {PRO_FEATURES.map((feat, i) => (
            <li key={i} className="flex items-start gap-2.5 text-sm font-medium text-foreground">
              <span className="mt-px shrink-0 text-base leading-none text-primary">✦</span>
              <span>{feat.text}{feat.hot ? " 🔥" : ""}</span>
            </li>
          ))}
        </ul>
        <div className="mt-6 flex flex-wrap items-center gap-4">
          <a
            href={`${demoUrl}pricing/?ref=1`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground no-underline shadow-sm transition-opacity hover:text-primary-foreground hover:opacity-90"
          >
            👑 {__("Upgrade to Pro", "darkify")}
          </a>
          <button
            type="button"
            onClick={onSeeComparison}
            className="cursor-pointer text-sm font-semibold text-muted-foreground underline decoration-border underline-offset-2 transition-colors hover:text-foreground"
          >
            {__("Lite vs Pro", "darkify")}
          </button>
        </div>
      </div>
    </aside>
  );
}

// ── Reviews Showcase ─────────────────────────────────────────────────────────
function ReviewCard({ review }) {
  return (
    <article className="relative flex h-full flex-col rounded-xl border border-border bg-card p-5 shadow-sm transition-shadow hover:shadow-md">
      <span className="absolute right-4 top-4 text-[32px] leading-none text-border">❝</span>
      <div className="flex text-amber-400">
        {Array.from({ length: 5 }).map((_, i) => (
          <Star key={i} className="size-[13px]" fill="currentColor" />
        ))}
      </div>
      <p className="relative z-10 m-0 mt-3 line-clamp-[8] text-sm leading-relaxed text-muted-foreground">
        {review.text}
      </p>
      <div className="mt-5 flex items-center gap-3 border-t border-border/50 pt-4">
        <img
          src={review.avatar}
          alt={review.name}
          className="h-9 w-9 rounded-full bg-muted object-cover"
          loading="lazy"
        />
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-foreground">{review.name}</div>
          <a
            href={REVIEWS_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-[11px] font-medium text-primary no-underline hover:underline"
          >
            {__("Verified on WordPress.org", "darkify")} <ExternalLink size={10} />
          </a>
        </div>
      </div>
    </article>
  );
}

function ReviewsShowcase() {
  return (
    <div className="@container">
      <div className="text-center">
        <p className="m-0 text-xs font-bold uppercase tracking-wide text-muted-foreground">
          {__("No need to take our word for it", "darkify")}
        </p>
        <h2 className="mb-0 mt-1 text-2xl font-bold text-foreground">
          {__("Our Users Love Darkify!", "darkify")}
        </h2>
        <div className="mt-2 flex items-center justify-center gap-2">
          <div className="flex text-amber-400">
            {Array.from({ length: 5 }).map((_, i) => (
              <Star key={i} className="size-4" fill="currentColor" />
            ))}
          </div>
          <span className="text-sm font-semibold text-foreground">5.0</span>
          <span className="text-sm text-muted-foreground">{__("on WordPress.org", "darkify")}</span>
        </div>
      </div>
      {/*
        Container query, not `md:`. This grid lives inside the two-thirds content
        column, so a 768px viewport does not mean this row has 768px — it has
        about 500. Three review cards in that space wrap to roughly one word per
        line. Asking the container lets the count fall to two, then one, as the
        column actually narrows.
      */}
      <div className="mt-6 grid gap-4 @lg:grid-cols-2 @3xl:grid-cols-3">
        {TESTIMONIALS.map((t) => (
          <ReviewCard key={t.name} review={t} />
        ))}
      </div>
      <div className="mt-5 text-center">
        <a
          href={REVIEWS_URL}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-4 py-2 text-xs font-semibold text-muted-foreground no-underline transition-colors hover:bg-muted/50"
        >
          {__("Read all reviews", "darkify")} <ArrowRight className="size-3.5" />
        </a>
      </div>
    </div>
  );
}

// ── Feature Cell + badges (Lite vs Pro table) ────────────────────────────────
function FeatureCell({ value }) {
  if (value === true) return <Check className="mx-auto size-5 text-green-600" />;
  if (value === false) return <X className="mx-auto size-5 text-red-400" />;
  return <span className="font-semibold">{value}</span>;
}

function FeatureBadges({ row }) {
  if (!row.hot && !row.isNew) return null;
  return (
    <span className="ml-2 inline-flex items-center gap-1 align-middle">
      {row.isNew && (
        <span className="rounded bg-primary px-1.5 py-0.5 text-[10px] font-bold uppercase leading-none tracking-wide text-primary-foreground">
          {__("New", "darkify")}
        </span>
      )}
      {row.hot && (
        <span className="rounded bg-red-500 px-1.5 py-0.5 text-[10px] font-bold uppercase leading-none tracking-wide text-white">
          {__("Hot", "darkify")}
        </span>
      )}
    </span>
  );
}

// ── Star rating (Recommended plugin cards) ───────────────────────────────────
function StarRating({ rating, count }) {
  const stars = Math.round((rating || 0) / 20);
  return (
    <span className="inline-flex items-center gap-1">
      <span className="inline-flex text-amber-500">
        {Array.from({ length: 5 }).map((_, i) => (
          <Star key={i} className="size-3.5" fill={i < stars ? "currentColor" : "none"} />
        ))}
      </span>
      {count != null && <span className="text-xs text-muted-foreground">({count})</span>}
    </span>
  );
}

function timeSince(ts) {
  const seconds = Math.floor(Date.now() / 1000 - ts);
  const intervals = [
    [31536000, "year"],
    [2592000, "month"],
    [604800, "week"],
    [86400, "day"],
  ];
  for (const [s, label] of intervals) {
    const count = Math.floor(seconds / s);
    if (count >= 1) return `${count} ${label}${count > 1 ? "s" : ""} ago`;
  }
  return __("just now", "darkify");
}

// ── Recommended Plugins (live wp.org data + one-click install/activate) ───────
function RecommendedPlugins() {
  const [plugins, setPlugins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionStatus, setActionStatus] = useState({});
  const c = cfg();

  const fetchPlugins = useCallback(() => {
    if (!c.restUrl) {
      setLoading(false);
      return;
    }
    fetch(`${c.restUrl}/help/recommended-plugins`, {
      headers: { "X-WP-Nonce": c.nonce },
      credentials: "same-origin",
    })
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        setPlugins(Array.isArray(data) ? data : []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [c.restUrl, c.nonce]);

  useEffect(() => {
    fetchPlugins();
  }, [fetchPlugins]);

  const installPlugin = useCallback(
    async (slug) => {
      setActionStatus((prev) => ({ ...prev, [slug]: "installing" }));
      try {
        const res = await fetch(`${c.restUrl}/help/install-plugin`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-WP-Nonce": c.nonce },
          body: JSON.stringify({ slug }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) throw new Error(data.message || "Install failed");
        setPlugins((prev) => prev.map((p) => (p.slug === slug ? { ...p, is_installed: true } : p)));
        setActionStatus((prev) => ({ ...prev, [slug]: null }));
      } catch {
        setActionStatus((prev) => ({ ...prev, [slug]: "error" }));
      }
    },
    [c.restUrl, c.nonce],
  );

  const activatePlugin = useCallback(
    async (slug) => {
      setActionStatus((prev) => ({ ...prev, [slug]: "activating" }));
      try {
        const res = await fetch(`${c.restUrl}/help/activate-plugin`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-WP-Nonce": c.nonce },
          body: JSON.stringify({ slug }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) throw new Error(data.message || "Activate failed");
        setPlugins((prev) => prev.map((p) => (p.slug === slug ? { ...p, is_active: true } : p)));
        setActionStatus((prev) => ({ ...prev, [slug]: null }));
      } catch {
        setActionStatus((prev) => ({ ...prev, [slug]: "error" }));
      }
    },
    [c.restUrl, c.nonce],
  );

  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-4 @3xl:grid-cols-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="animate-pulse rounded-xl border border-border bg-card p-5">
            <div className="flex gap-4">
              <div className="h-16 w-16 shrink-0 rounded-lg bg-muted" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-2/3 rounded bg-muted" />
                <div className="h-3 w-full rounded bg-muted" />
                <div className="h-3 w-4/5 rounded bg-muted" />
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (!plugins.length) {
    return (
      <p className="text-center text-muted-foreground">
        {__("No recommended plugins found.", "darkify")}
      </p>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 @3xl:grid-cols-2">
      {plugins.map((plugin) => (
        <div
          key={plugin.slug}
          className="flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-sm transition-all hover:border-border/80 hover:shadow-md"
        >
          <div className="flex gap-4 p-5">
            <img
              src={plugin.icon}
              alt={plugin.name}
              className="h-16 w-16 shrink-0 rounded-lg border border-border/50 bg-muted/50 object-cover"
              loading="lazy"
              onError={(e) => {
                e.currentTarget.style.display = "none";
              }}
            />
            <div className="min-w-0 flex-1">
              {/*
                `flex-wrap` plus a basis on the title is what stops the squeeze.
                The action button is `shrink-0`, so without those the title was
                the only thing that could give — it collapsed to one word per
                line while the button still overflowed the card. Now the title
                holds ~12rem and the button drops to its own line when both no
                longer fit.
              */}
              <div className="flex flex-wrap items-start justify-between gap-3">
                <a
                  href={plugin.details_url}
                  className="thickbox open-plugin-details-modal min-w-0 flex-1 basis-48 text-sm font-bold leading-snug text-foreground no-underline hover:text-primary"
                >
                  {plugin.name}
                </a>
                <div className="shrink-0">
                  {plugin.is_active ? (
                    <span className="inline-flex items-center gap-1.5 rounded-md border border-green-200 bg-green-50 px-3 py-1.5 text-xs font-semibold text-green-700 dark:border-green-900 dark:bg-green-500/15 dark:text-green-300">
                      <Check size={13} /> {__("Active", "darkify")}
                    </span>
                  ) : plugin.is_installed ? (
                    <button
                      type="button"
                      disabled={actionStatus[plugin.slug] === "activating"}
                      onClick={() => activatePlugin(plugin.slug)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
                    >
                      {actionStatus[plugin.slug] === "activating"
                        ? __("Activating…", "darkify")
                        : __("Activate", "darkify")}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={actionStatus[plugin.slug] === "installing"}
                      onClick={() => installPlugin(plugin.slug)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-primary bg-card px-3.5 py-1.5 text-xs font-semibold text-primary transition-colors hover:bg-primary/10 disabled:opacity-60"
                    >
                      <Download size={12} />
                      {actionStatus[plugin.slug] === "installing"
                        ? __("Installing…", "darkify")
                        : actionStatus[plugin.slug] === "error"
                          ? __("Retry", "darkify")
                          : __("Install Now", "darkify")}
                    </button>
                  )}
                </div>
              </div>
              <p className="mb-0 mt-1.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                {plugin.short_description}
              </p>
              <p className="mb-0 mt-0.5 text-[11px] text-muted-foreground">
                {__("By", "darkify")}{" "}
                <a
                  href="https://themeatelier.net/"
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-muted-foreground no-underline hover:underline"
                >
                  ThemeAtelier
                </a>
              </p>
            </div>
          </div>
          <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border/50 bg-muted/40 px-5 py-3 text-[11px] text-muted-foreground">
            <StarRating rating={plugin.rating} count={plugin.num_ratings} />
            {plugin.active_installs > 0 && (
              <span className="inline-flex items-center gap-1">
                <Download size={11} />
                {Number(plugin.active_installs).toLocaleString()}+ {__("active", "darkify")}
              </span>
            )}
            {plugin.version && <span>v{plugin.version}</span>}
            {plugin.last_updated && (
              <span className="inline-flex items-center gap-1">
                <Clock size={11} /> {timeSince(plugin.last_updated)}
              </span>
            )}
            <a
              href={plugin.details_url}
              className="thickbox open-plugin-details-modal ml-auto inline-flex items-center gap-0.5 font-medium text-primary no-underline hover:underline"
            >
              {__("More Details", "darkify")} <ArrowUpRight size={12} />
            </a>
          </div>
        </div>
      ))}
    </div>
  );
}

// ── Footer ───────────────────────────────────────────────────────────────────
const SOCIAL_LINKS = [
  {
    href: "https://www.facebook.com/ThemeAtelier/",
    label: "Facebook",
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" width="16" height="16" aria-hidden="true">
        <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
      </svg>
    ),
  },
  {
    href: "https://x.com/intent/follow?screen_name=themeatelier",
    label: "X (Twitter)",
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" width="15" height="15" aria-hidden="true">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.746l7.73-8.835L1.254 2.25H8.08l4.259 5.632L18.244 2.25zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77z" />
      </svg>
    ),
  },
  {
    href: "https://profiles.wordpress.org/themeatelier/#content-plugins",
    label: "WordPress",
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" fill="currentColor" width="16" height="16" aria-hidden="true"><path d="M256 8C119.3 8 8 119.2 8 256c0 136.7 111.3 248 248 248s248-111.3 248-248C504 119.2 392.7 8 256 8zM33 256c0-32.3 6.9-63 19.3-90.7l106.4 291.4C84.3 420.5 33 344.2 33 256zm223 223c-21.9 0-43-3.2-63-9.1l66.9-194.4 68.5 187.8c.5 1.1 1 2.1 1.6 3.1-23.1 8.1-48 12.6-74 12.6zm30.7-327.5c13.4-.7 25.5-2.1 25.5-2.1 12-1.4 10.6-19.1-1.4-18.4 0 0-36.1 2.8-59.4 2.8-21.9 0-58.7-2.8-58.7-2.8-12-.7-13.4 17.7-1.4 18.4 0 0 11.4 1.4 23.4 2.1l34.7 95.2L200.6 393l-81.2-241.5c13.4-.7 25.5-2.1 25.5-2.1 12-1.4 10.6-19.1-1.4-18.4 0 0-36.1 2.8-59.4 2.8-4.2 0-9.1-.1-14.4-.3C109.6 73 178.1 33 256 33c58 0 110.9 22.2 150.6 58.5-1-.1-1.9-.2-2.9-.2-21.9 0-37.4 19.1-37.4 39.6 0 18.4 10.6 33.9 21.9 52.3 8.5 14.8 18.4 33.9 18.4 61.5 0 19.1-7.3 41.2-17 72.1l-22.2 74.3-80.7-239.6zm81.4 297.2l68.1-196.9c12.7-31.8 17-57.2 17-79.9 0-8.2-.5-15.8-1.5-22.9 17.4 31.8 27.3 68.2 27.3 107 0 82.3-44.6 154.1-110.9 192.7z"></path></svg>
    ),
  },
  {
    href: "https://www.youtube.com/@themeatelier",
    label: "YouTube",
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" width="17" height="17" aria-hidden="true">
        <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
      </svg>
    ),
  },
];

function HelpFooter() {
  return (
    <footer className="border-t border-border bg-card pb-6">
      <div className="mx-auto flex max-w-[90rem] flex-col items-center gap-3 px-6 py-7 text-center">
        <p className="m-0 text-sm text-muted-foreground">
          {__("Made With", "darkify")} <span className="text-red-500">❤</span>{" "}
          {__("By the Team", "darkify")}{" "}
          <a
            href="https://themeatelier.net/"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-primary no-underline hover:underline"
          >
            ThemeAtelier
          </a>
        </p>
        <p className="m-0 text-xs text-muted-foreground">
          {__("Get connected with", "darkify")}
        </p>
        <ul className="m-0 flex list-none items-center gap-3 p-0">
          {SOCIAL_LINKS.map((s) => (
            <li key={s.label}>
              <a
                href={s.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={s.label}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-muted text-muted-foreground no-underline transition-colors hover:bg-primary hover:text-primary-foreground"
              >
                {s.icon}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </footer>
  );
}

// ── Quick-help sidebar card ──────────────────────────────────────────────────
function QuickHelpCard({ icon, iconClass, title, desc, cta, href }) {
  return (
    <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
      <div className="mb-3 flex items-center gap-2.5">
        <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-lg", iconClass)}>
          {icon}
        </div>
        <h3 className="m-0 text-[15px] font-bold text-foreground">{title}</h3>
      </div>
      <p className="mb-4 mt-0 text-sm text-muted-foreground">{desc}</p>
      <Button size="sm" variant="outline" asChild>
        <a href={href} target="_blank" rel="noreferrer">
          {cta}
        </a>
      </Button>
    </div>
  );
}

// ── Main Help Component ──────────────────────────────────────────────────────
function HelpContent() {
  const [activeTab, setActiveTab] = useState("get-start");
  const [activeId, setActiveId] = useState(VIDEOS[0].id);

  const c = cfg();
  const demoUrl = c.demoUrl || "https://darkifywp.com/";
  const docsUrl = c.docsUrl || "https://darkifywp.com/docs/";
  const settingsUrl = c.adminUrl || "?page=darkify";
  const version = c.version || "";

  return (
    <div className="@container">
      {/* Tab nav — a header BAR, not a row of folder tabs.
          `min-h-15.25` is the sidebar header's own height (see AppSidebar), so
          this bar's baseline and bottom border line up exactly with the logo
          block on the left instead of floating below it. Tabs are the app's
          FluentCRM-style underline tabs (same language as AppHeader), and the
          actions are a single grouped cluster on the right. */}
      {/*
        `flex-wrap` here, and a basis on the tab strip below.
        The strip is `overflow-x-auto`, so when the CTA left it too little room
        it did not overlap — it clipped, cutting the active tab mid-word right
        where the button began, which looks like a broken layout rather than a
        scrollable strip. Wrapping the CTA onto its own line keeps every tab
        readable; the horizontal scroll stays as the last resort below that.
      */}
      <nav className="flex min-h-15.25 flex-wrap items-stretch gap-3 border-b bg-card px-4 sm:px-6">
        <div className="darkify-help-tabs -mb-px flex min-w-0 flex-1 basis-[32rem] items-stretch gap-1 overflow-x-auto">
          {TABS.map((tab) => {
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => setActiveTab(tab.key)}
                className={cn(
                  "relative inline-flex cursor-pointer items-center whitespace-nowrap rounded-none border-0 bg-transparent px-3 text-sm font-medium transition-colors focus:outline-none sm:px-4",
                  "after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:rounded-full after:transition-colors",
                  active
                    ? "text-primary after:bg-primary"
                    : "text-muted-foreground hover:text-foreground after:bg-transparent",
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Quick actions, right-aligned. The two icon links share one bordered
            segmented group so they read as a pair of tools rather than three
            competing buttons, leaving the Pro CTA as the only filled element. */}
        {/*
            Hidden until the frame can actually hold it, and keyed to the frame
            rather than the window. `sm:` showed this from 640px of *viewport*,
            which says nothing about the space here — collapsing the WP admin
            menu changes this bar's width by 160px with no viewport change at
            all. Too narrow, and the CTA ate into the tab strip; because that
            strip is `overflow-x-auto` the result was a tab clipped mid-word
            rather than anything visibly overflowing.

            The tabs are the navigation and always win; the CTA is an upsell and
            can wait for room.
          */}
          <div className="hidden shrink-0 items-center gap-2 self-center @3xl:flex">

          <a
            href={`${demoUrl}pricing/?ref=1`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-sm font-semibold text-primary-foreground no-underline shadow-sm transition-opacity hover:opacity-90"
          >
            🚀 {__("Upgrade To Pro!", "darkify")}
          </a>
        </div>
      </nav>

      {/* Main content */}
      <main className="mx-auto max-w-[90rem] px-4 py-8 sm:px-6">

        {/* ── Get Started ─────────────────────────────────────────────────── */}
        {/*
          Page-level, so a viewport breakpoint is the correct tool for the shell
          below — but `lg` (1024px) split the sidebar off while the content column
          still had only ~680px, which is what starved every grid inside it. `xl`
          waits until there is room for both.
        */}
        {activeTab === "get-start" && (
          <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-3">
            {/* Left column */}
            <div className="flex flex-col gap-6 xl:col-span-2">
              <section className="rounded-xl border border-border bg-card p-7 shadow-sm">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h1 className="mb-0 mt-1 flex items-center gap-2 text-[26px] font-bold leading-tight text-foreground">
                      {__("Welcome to Darkify!", "darkify")}
                      {version && (
                        <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-bold text-muted-foreground">
                          {version}
                        </span>
                      )}
                    </h1>
                    <p className="mb-0 mt-3 text-sm leading-relaxed text-muted-foreground">
                      {__("Thank you for installing Darkify! This playlist will help you get started. Enjoy!", "darkify")}
                    </p>
                  </div>
                  <a
                    href={CHANNEL_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="hidden shrink-0 items-center gap-1.5 text-sm font-semibold text-muted-foreground no-underline hover:text-foreground sm:inline-flex"
                  >
                    <Clapperboard className="size-4" /> Themeatelier
                  </a>
                </div>

                <div className="mb-5 mt-5 border-b border-border pb-1" />

                {/*
                  Container query, not a viewport breakpoint.
                  This block sits inside `lg:col-span-2` of a three-column grid,
                  so it only ever has about two thirds of the page width. Keying
                  the split off `2xl` measured the *window*: on a wide screen the
                  columns went side-by-side while the card itself was still
                  narrow, which is what squeezed the player. `@container` asks
                  the card how much room it actually has.

                  The playlist stretches to the player rather than to an
                  arbitrary height. `aspect-video` lets the grid derive the row
                  height from the player, and the playlist — `min-h-0` so it may
                  shrink, `overflow-y-auto` so it scrolls inside — fills exactly
                  that height instead of ending short or running past it. The
                  `max-h-80` cap only applies while stacked, where there is no
                  player height to match.
                */}
                <div className="@container">
                <div className="grid gap-4 @3xl:grid-cols-[minmax(0,1fr)_260px]">
                  {/* Player */}
                  <div className="relative aspect-video overflow-hidden rounded bg-black">
                    <iframe
                      key={activeId}
                      className="absolute inset-0 size-full rounded border-0"
                      src={`https://www.youtube.com/embed/${activeId}`}
                      title={__("Darkify video tutorial", "darkify")}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      referrerPolicy="strict-origin-when-cross-origin"
                      allowFullScreen
                    />
                  </div>

                  {/*
                    Playlist.

                    Two elements, and the split is what keeps the row honest. A
                    grid row is as tall as its tallest item, so a six-entry list
                    made the row taller than the video and left dead space under
                    the player. Absolutely positioning the scroller while
                    side-by-side gives its cell no intrinsic height at all, so
                    the row is sized by the player alone and the list scrolls
                    inside exactly that height — however many entries it holds.

                    Stacked, there is no player height to match, so it returns to
                    normal flow under its own `max-h-80` cap.
                  */}
                  <div className="min-h-0 @3xl:relative">
                  <div className="flex max-h-80 min-h-0 flex-col gap-1.5 overflow-y-auto rounded bg-muted/20 px-1 py-2 @3xl:absolute @3xl:inset-0 @3xl:max-h-none">
                    {VIDEOS.map((v) => {
                      const active = v.id === activeId;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => setActiveId(v.id)}
                          className={cn(
                            "flex w-full cursor-pointer items-start gap-3 rounded-lg p-2 text-left transition-all",
                            active ? "bg-card shadow-sm ring-1 ring-primary/30" : "hover:bg-card/70",
                          )}
                        >
                          <div className="relative h-[52px] w-[92px] shrink-0 overflow-hidden rounded-md bg-slate-800">
                            <img
                              src={`https://img.youtube.com/vi/${v.id}/mqdefault.jpg`}
                              alt={v.title}
                              className="block size-full object-cover"
                              onError={(e) => {
                                e.currentTarget.style.display = "none";
                              }}
                            />
                            {/*
                              Both layers here sit on the video thumbnail, and a
                              thumbnail is imagery — it does not change with the
                              theme, so neither may the things painted on top of
                              it. `--primary` inverts between themes (near-black
                              in light, near-white in dark), which made both of
                              these fail in dark mode: the scrim became a white
                              wash that bleached the selected thumbnail, and the
                              play glyph became near-white inside an already
                              near-white circle and disappeared.

                              Fixed values instead. The scrim keeps the intent —
                              the active item is the *least* dimmed — but
                              expresses it as less black rather than as a colour
                              that flips.
                            */}
                            <div
                              className={cn(
                                "absolute inset-0 flex items-center justify-center text-white transition-colors",
                                active ? "bg-black/10" : "bg-black/40",
                              )}
                            >
                              <span className="flex size-6 items-center justify-center rounded-full bg-white/90 text-neutral-900">
                                <Play className="size-3 fill-current" />
                              </span>
                            </div>
                            <span className="absolute bottom-1 right-1 rounded bg-black/75 px-1 text-[10px] font-medium text-white">
                              {v.duration}
                            </span>
                          </div>
                          <div className="min-w-0 flex-1 pt-0.5">
                            <span className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                              {v.tag}
                            </span>
                            <p
                              className={cn(
                                "m-0 overflow-hidden text-xs font-semibold leading-snug",
                                active ? "text-primary" : "text-foreground",
                              )}
                              style={{
                                display: "-webkit-box",
                                WebkitLineClamp: 2,
                                WebkitBoxOrient: "vertical",
                              }}
                            >
                              {v.title}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  </div>
                </div>
                </div>
              </section>

              <ReviewsShowcase />
            </div>

            {/* Right sidebar */}
            <div className="@container flex flex-col gap-4">
              <ProPromoCard demoUrl={demoUrl} onSeeComparison={() => setActiveTab("lite-to-pro")} />
              {/*
                The quick links pair up once this column is wide enough to hold
                two of them. As a true sidebar it is ~380px and they stay in one
                column; below `xl` the sidebar drops under the content and spans
                the full width, where four stacked cards is mostly empty space.

                `@lg` (32rem) matches the reviews grid above, and matching it is
                the point: these cards are the same size, so a higher threshold
                just meant the reviews paired up while these were still stacked
                at the same width.

                Container query rather than a viewport one for the usual reason —
                what changed is this column's width, not the window's. The promo
                card above stays full-width deliberately: it is the primary CTA,
                not one of a set.
              */}
              <div className="grid gap-4 @lg:grid-cols-2">
              <QuickHelpCard
                icon={<FileText size={20} />}
                iconClass="bg-primary/10 text-primary"
                title={__("Documentation", "darkify")}
                desc={__("Explore everything Darkify can do in our detailed documentation.", "darkify")}
                cta={__("Browse Now", "darkify")}
                href={docsUrl}
              />
              <QuickHelpCard
                icon={<Clapperboard size={20} />}
                iconClass="bg-primary/10 text-primary"
                title={__("Video Tutorials", "darkify")}
                desc={__("Watch step-by-step walkthroughs to get the most out of the plugin.", "darkify")}
                cta={__("Watch Now", "darkify")}
                href={CHANNEL_URL}
              />
              <QuickHelpCard
                icon={<LifeBuoy size={20} />}
                iconClass="bg-orange-50 text-orange-500 dark:bg-orange-500/15 dark:text-orange-400"
                title={__("Technical Support", "darkify")}
                desc={__("Need a hand? Reach out to our support team for prompt assistance.", "darkify")}
                cta={__("Get Support", "darkify")}
                href="https://wordpress.org/support/plugin/darkify/"
              />
              <QuickHelpCard
                icon={<Star size={20} />}
                iconClass="bg-primary/10 text-primary"
                title={__("Rate the Plugin", "darkify")}
                desc={__("Enjoying Darkify? Leave a 5-star review to support development.", "darkify")}
                cta={__("Rate Now", "darkify")}
                href={REVIEWS_URL}
              />
              </div>
            </div>
          </div>
        )}

        {/* ── Recommended ─────────────────────────────────────────────────── */}
        {activeTab === "recommended" && (
          <div className="@container space-y-6">
            <div>
              <h2 className="m-0 text-xl font-bold text-foreground">
                {__("Enhance Your Website with Our Free & Powerful Plugins", "darkify")}
              </h2>
              <p className="m-0 mt-1 text-sm text-muted-foreground">
                {__("Free, high-quality plugins by ThemeAtelier — install in one click.", "darkify")}
              </p>
            </div>
            <RecommendedPlugins />
          </div>
        )}

        {/* ── Lite vs Pro ─────────────────────────────────────────────────── */}
        {activeTab === "lite-to-pro" && (
          <div className="space-y-8">
            <div>
              <h2 className="m-0 text-xl font-bold text-foreground">
                {__("Lite vs. Pro Comparison", "darkify")}
              </h2>
              <p className="m-0 mt-1 text-sm text-muted-foreground">
                {__("Get Darkify Pro today and unlock all the powerful dark mode features.", "darkify")}
              </p>
            </div>

            <div className="overflow-hidden rounded-xl border border-border shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    {/*
                      `--primary` inverts between themes — near-black in light,
                      near-white in dark — which is right for a filled button
                      that should pop, and wrong at the scale of a full-width
                      header band: dark mode turned this row into a bright white
                      slab across an otherwise dark table.

                      The intent is a strong header, so the light-mode look is
                      kept exactly and only dark mode is redirected to
                      `--secondary`, which is a dark grey there. The small NEW
                      badge below deliberately keeps `--primary`: a chip that
                      flips bright reads as the highlight it is meant to be.
                    */}
                    <tr className="bg-primary text-primary-foreground dark:bg-secondary dark:text-secondary-foreground">
                      <th className="px-5 py-4 text-left text-xs font-semibold uppercase tracking-wide">
                        {__("Features", "darkify")}
                      </th>
                      <th className="w-48 px-4 py-4 text-center text-sm font-semibold">
                        {__("Lite", "darkify")}
                      </th>
                      <th className="w-48 px-4 py-4 text-center text-sm font-semibold">
                        🚀 {__("PRO", "darkify")}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-card">
                    {LITE_VS_PRO.map((row, i) => (
                      <tr key={i} className="border-b border-border last:border-0 even:bg-primary/5">
                        <td className="px-5 py-5 text-foreground">
                          {row.feature}
                          <FeatureBadges row={row} />
                        </td>
                        <td className="border-l border-r border-border px-4 py-5 text-center">
                          <FeatureCell value={row.free} />
                        </td>
                        <td className="px-4 py-5 text-center">
                          <FeatureCell value={row.pro} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Upgrade CTA */}
            <div className="rounded-xl border border-border bg-card p-8 text-center shadow-sm">
              <h3 className="m-0 mb-2 text-xl font-bold text-foreground">
                {__("Upgrade To PRO & Enjoy Advanced Features!", "darkify")}
              </h3>
              <p className="m-0 mb-6 text-sm text-muted-foreground">
                {sprintf(
                  /* translators: %s: number of Darkify users. */
                  __("Already, %s websites are using Darkify to add dark mode — why not yours?", "darkify"),
                  "7000+",
                )}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <a
                  href={`${demoUrl}pricing/?ref=1`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-3 text-sm font-bold text-primary-foreground no-underline shadow-sm transition-opacity hover:text-primary-foreground hover:opacity-90"
                >
                  {__("Upgrade to Pro Now!", "darkify")}
                </a>
                <a
                  href={`${demoUrl}features`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg border border-primary px-6 py-3 text-sm font-bold text-primary no-underline shadow-sm transition-colors hover:bg-primary/10"
                >
                  {__("See All Features", "darkify")}
                </a>
                <a
                  href={demoUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg border border-primary px-6 py-3 text-sm font-bold text-primary no-underline shadow-sm transition-colors hover:bg-primary/10"
                >
                  {__("Pro Live Demo", "darkify")}
                </a>
              </div>
              <p className="m-0 mt-3 text-xs text-muted-foreground">
                {__("14-Day No-Questions-Asked", "darkify")}{" "}
                <a
                  href="https://themeatelier.net/refund-policy/"
                  target="_blank"
                  rel="noreferrer"
                  className="text-primary no-underline hover:underline"
                >
                  {__("Refund Policy", "darkify")}
                </a>
              </p>
            </div>

            <ReviewsShowcase />
          </div>
        )}

        {/* ── Pro Plugins ─────────────────────────────────────────────────── */}
        {activeTab === "pro-plugins" && (
          <div className="@container space-y-6">
            <h2 className="m-0 mb-4 text-xl font-bold text-foreground">
              {__("Upgrade your Website with our High-quality Plugins!", "darkify")}
            </h2>
            <div className="grid gap-5 @xl:grid-cols-2 @4xl:grid-cols-3">
              {PRO_PLUGINS.map((plugin) => (
                <a
                  key={plugin.name}
                  href={plugin.url}
                  target="_blank"
                  rel="noreferrer"
                  className="group flex h-full flex-col overflow-hidden rounded-xl border border-border bg-card p-6 no-underline shadow-sm transition-all hover:border-primary dark:hover:border-ring hover:shadow-md"
                >
                  <img
                    src={plugin.icon}
                    alt={plugin.name}
                    className="mb-4 h-16 w-16 rounded-lg object-contain"
                    loading="lazy"
                    onError={(e) => {
                      e.currentTarget.style.visibility = "hidden";
                    }}
                  />
                  <h4 className="m-0 mb-2 text-[15px] font-bold leading-snug text-foreground group-hover:text-primary">
                    {plugin.name}
                  </h4>
                  <p className="m-0 line-clamp-3 text-sm text-muted-foreground">{plugin.desc}</p>
                  <div className="mt-auto pt-4">
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary">
                      {__("View Details", "darkify")} <ArrowUpRight size={12} />
                    </span>
                  </div>
                </a>
              ))}
            </div>
          </div>
        )}
      </main>

      <HelpFooter />
    </div>
  );
}

/**
 * Get Help, rendered INSIDE the same shell as the settings screens — the
 * section rail on the left and a toolbar on top — so navigation (and the app
 * chrome) stays put instead of the page swapping out to a bare full-screen
 * layout. The rail is driven by the same `buildNav()` model SettingsPage uses.
 */
export default function Help() {
  const { schema, values } = useSettings();
  const nav = useMemo(() => buildNav(schema, values), [schema, values]);
  const navigate = useNavigate();
  const [expanded, setExpanded] = useState(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  const select = (targetSection, targetTab) => {
    setExpanded(targetSection);
    setMobileOpen(false);
    navigate(
      targetTab ? `/${targetSection}?tab=${targetTab}` : `/${targetSection}`,
    );
  };

  return (
    <Card className="relative overflow-clip p-0">
      <div className="darkify-settings-row flex items-start">
        <AppSidebar
          nav={nav}
          activeSection={null}
          activeTab={null}
          onSelect={select}
          expanded={expanded}
          mobileOpen={mobileOpen}
          setMobileOpen={setMobileOpen}
        />
        <div className="min-w-0 flex-1">
          {/* Mobile-only slim bar with just the section-nav opener — no desktop
              toolbar, so Get Help reads clean; the tab nav below is the top. */}
          <div className="flex items-center border-b bg-card px-4 py-2 md:hidden">
            <button
              type="button"
              onClick={() => setMobileOpen((o) => !o)}
              aria-expanded={mobileOpen}
              className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-input bg-card px-2.5 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-accent"
              aria-label={
                mobileOpen
                  ? __("Close sections", "darkify")
                  : __("Open sections", "darkify")
              }
            >
              <Menu className="size-4" />
              {__("Menu", "darkify")}
            </button>
          </div>
          <HelpContent />
        </div>
      </div>
    </Card>
  );
}
