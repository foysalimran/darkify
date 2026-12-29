import { useState } from "react";
import { Mail, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { __ } from "@/lib/i18n";

const cfg = (typeof window !== "undefined" && window.darkifyAdmin) || {};

/**
 * One optional card that offers setup tips by email.
 *
 * Shown to administrators until they answer once: signing up or closing it is
 * remembered for the site (Admin\Rest\SignupRest), and it never comes back.
 * Nothing leaves the site unless the button is clicked with an address in the
 * field. The field starts with the user's own address, visible and editable.
 */
export default function SignupCard() {
  const [state, setState] = useState(cfg.signup?.show ? "open" : "closed");
  const [email, setEmail] = useState(cfg.signup?.email || "");
  const [error, setError] = useState("");

  if (state === "closed") return null;

  const post = (path, body) =>
    fetch(`${cfg.restUrl}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-WP-Nonce": cfg.nonce },
      body: JSON.stringify(body || {}),
    });

  const dismiss = () => {
    const answered = state === "done";
    setState("closed");
    if (!answered) post("/signup/dismiss").catch(() => {});
  };

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setState("sending");
    try {
      const res = await post("/signup", { email, consent: true });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setState("done");
        return;
      }
      setError(data.message || __("We could not sign you up just now. Please try again later.", "darkify"));
    } catch {
      setError(__("We could not sign you up just now. Please try again later.", "darkify"));
    }
    setState("open");
  };

  return (
    <section
      aria-labelledby="darkify-signup-title"
      className="relative m-4 rounded-xl border border-border bg-card p-4 pr-12 text-card-foreground sm:p-5 sm:pr-14"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between lg:gap-8">
        <div className="flex min-w-0 items-start gap-3">
          <Mail className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
          <div className="min-w-0">
            <h2 id="darkify-signup-title" className="!m-0 !p-0 text-sm font-semibold text-foreground">
              {__("Get Darkify setup tips by email", "darkify")}
            </h2>
            <p className="!mb-0 !mt-1 max-w-160 text-[13px] leading-relaxed text-muted-foreground">
              {__(
                "A few short emails over two weeks with the settings that matter most, then Darkify news and offers now and then. Unsubscribe any time.",
                "darkify",
              )}
            </p>
          </div>
        </div>

        <div role="status" className={state === "done" ? "text-sm font-medium text-foreground" : "sr-only"}>
          {state === "done" ? __("You are on the list. The first email is on its way.", "darkify") : ""}
        </div>

        {state !== "done" && (
          <form onSubmit={submit} className="w-full shrink-0 lg:w-105">
            <div className="flex flex-col gap-2 sm:flex-row">
              <label htmlFor="darkify-signup-email" className="sr-only">
                {__("Email address", "darkify")}
              </label>
              <Input
                id="darkify-signup-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? "darkify-signup-error darkify-signup-note" : "darkify-signup-note"}
              />
              <Button type="submit" disabled={state === "sending"}>
                {state === "sending" ? __("Sending…", "darkify") : __("Send me the tips", "darkify")}
              </Button>
            </div>
            {error && (
              <p id="darkify-signup-error" role="alert" className="!mb-0 !mt-2 text-[13px] text-destructive">
                {error}
              </p>
            )}
            <p id="darkify-signup-note" className="!mb-0 !mt-2 text-xs text-muted-foreground">
              {__("Only this email address is sent, to darkifywp.com.", "darkify")}{" "}
              <a className="underline" href="https://themeatelier.net/privacy-policy/" target="_blank" rel="noreferrer">
                {__("Privacy policy", "darkify")}
                <span className="sr-only"> {__("(opens in a new tab)", "darkify")}</span>
              </a>
            </p>
          </form>
        )}
      </div>

      <button
        type="button"
        onClick={dismiss}
        aria-label={state === "done" ? __("Close", "darkify") : __("No thanks, don't show this again", "darkify")}
        className="absolute right-3 top-3 inline-flex size-8 cursor-pointer items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <X className="size-4" aria-hidden="true" />
      </button>
    </section>
  );
}
