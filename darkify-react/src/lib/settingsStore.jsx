import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { collectFieldDefaults } from "@/lib/fieldDefaults";
import { useToast } from "@/hooks/use-toast";
import { __ } from "@/lib/i18n";

/**
 * Single source of truth for the Darkify settings option.
 *
 * Every Darkify setting lives in ONE WordPress option (`darkify`) whose sections
 * the sidebar splits across routes. Fetching per route would therefore re-fetch
 * the same document on every click, and — worse — a save from one section would
 * write back a `values` snapshot that predates edits made in another. So the
 * whole option is loaded once here and shared: navigating between sections is
 * instant, unsaved edits survive it, and a save always submits the complete,
 * current value map.
 *
 * The wire format matches what the REST layer serves:
 *   GET  /darkify/v1/settings/darkify → { schema, values }
 *   POST /darkify/v1/settings/darkify ← { values }
 */

const OPTION_KEY = "darkify";

const SettingsContext = createContext(null);

/** The runtime config printed by Admin\Assets (window.darkifyAdmin). */
const cfg = (typeof window !== "undefined" && window.darkifyAdmin) || {};

export function SettingsProvider({ children }) {
  const { toast } = useToast();

  const [schema, setSchema] = useState([]);
  const [values, setValues] = useState({});
  const [initial, setInitial] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch(`${cfg.restUrl}/settings/${OPTION_KEY}`, {
      headers: { "X-WP-Nonce": cfg.nonce },
    })
      .then((r) => {
        if (!r.ok) throw new Error();
        return r.json();
      })
      .then((d) => {
        if (cancelled) return;
        setSchema(d.schema || []);
        setValues(d.values || {});
        setInitial(d.values || {});
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setError(true);
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const setField = useCallback((id, val) => {
    setValues((prev) => ({ ...prev, [id]: val }));
    setSaved(false);
  }, []);

  const saveValues = useCallback(
    (vals) => {
      setSaving(true);
      return fetch(`${cfg.restUrl}/settings/${OPTION_KEY}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-WP-Nonce": cfg.nonce,
        },
        body: JSON.stringify({ values: vals }),
      })
        .then((r) => {
          if (!r.ok) throw new Error();
          return r.json();
        })
        .then((d) => {
          // The server echoes the persisted option back, so the UI reflects what
          // was actually stored (after sanitization) rather than what was sent.
          setValues(d.values || vals);
          setInitial(d.values || vals);
          setSaved(true);
          setTimeout(() => setSaved(false), 3000);
          return true;
        })
        .catch(() => {
          toast({
            title: __("Error", "darkify"),
            description: __("Failed to save settings.", "darkify"),
            variant: "destructive",
          });
          return false;
        })
        .finally(() => setSaving(false));
    },
    [toast],
  );

  const save = useCallback(() => saveValues(values), [saveValues, values]);

  // ── Auto-save for independent switches ───────────────────────────────────
  // A switch with no dependency of its own, and that nothing else on the whole
  // schema depends on, is a self-contained setting — flipping it commits
  // immediately instead of waiting on the manual Save button (see the
  // eligibility check next to the "switcher" row in FieldRenderer's `Field`).
  //
  // `values` is read from a ref (kept in sync below) rather than the `values`
  // closure so the debounced save always submits whatever is on screen at fire
  // time, not a stale snapshot from the moment the switch was clicked.
  const valuesRef = useRef(values);
  useEffect(() => {
    valuesRef.current = values;
  }, [values]);

  const autoSaveTimer = useRef(null);
  useEffect(() => () => clearTimeout(autoSaveTimer.current), []);

  const autoSaveField = useCallback(
    (id, val) => {
      setField(id, val);

      // Debounce + coalesce: several independent switches flipped within the
      // window collapse into ONE request carrying the current form state —
      // matching how the manual Save button already submits the whole option
      // blob — rather than firing one POST per click.
      clearTimeout(autoSaveTimer.current);
      autoSaveTimer.current = setTimeout(() => {
        saveValues(valuesRef.current).then((ok) => {
          if (ok) {
            toast({ title: __("Settings saved successfully.", "darkify") });
          }
          // On failure `saveValues` already surfaced the error toast, and the
          // field stays exactly as the user left it (still `dirty`), so no
          // change is lost and the normal Save button remains a fallback.
        });
      }, 400);
    },
    [setField, saveValues, toast],
  );

  /** Reset the given fields to their schema defaults, then persist. */
  const resetFields = useCallback(
    (fields) => {
      if (!fields?.length) return Promise.resolve(false);
      const next = { ...values, ...collectFieldDefaults(fields) };
      setValues(next);
      // Returned so callers can toast on success — saveValues already
      // toasts on failure itself, so callers only need the happy path.
      return saveValues(next);
    },
    [values, saveValues],
  );

  /** Replace the whole value map (used by the Backup/Restore import). */
  const replaceValues = useCallback(
    (next) => {
      setValues(next);
      return saveValues(next);
    },
    [saveValues],
  );

  const dirty = useMemo(
    () => JSON.stringify(values) !== JSON.stringify(initial),
    [values, initial],
  );

  const value = useMemo(
    () => ({
      schema,
      values,
      setField,
      save,
      saveValues,
      autoSaveField,
      resetFields,
      replaceValues,
      dirty,
      saving,
      saved,
      loading,
      error,
    }),
    [
      schema,
      values,
      setField,
      save,
      saveValues,
      autoSaveField,
      resetFields,
      replaceValues,
      dirty,
      saving,
      saved,
      loading,
      error,
    ],
  );

  return (
    <SettingsContext.Provider value={value}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) {
    throw new Error("useSettings must be used within a SettingsProvider");
  }
  return ctx;
}
