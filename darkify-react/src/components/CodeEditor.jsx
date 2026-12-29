import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

/**
 * Code editor for the Custom CSS / JavaScript fields.
 *
 * Uses the CodeMirror editor that ships with WordPress (`wp.codeEditor`,
 * enqueued by Assets::enqueue() through wp_enqueue_code_editor()), so nothing
 * is loaded from a third-party CDN. The per-language settings come from
 * `window.darkifyAdmin.codeEditor`.
 *
 * When the admin has turned syntax highlighting off in their profile,
 * WordPress returns no settings and the field stays a plain textarea.
 * Either way the value/onChange contract matches a plain <textarea>.
 */
export default function CodeEditor({ language = "css", value = "", onChange, label, height = 260, className }) {
  const textarea = useRef(null);
  const editor = useRef(null);
  const changed = useRef(onChange);
  changed.current = onChange;
  // CodeMirror hides the textarea with an inline display:none, but the admin's
  // Tailwind utilities are !important, so the textarea's own class must change.
  const [enhanced, setEnhanced] = useState(false);

  useEffect(() => {
    const settings = window.darkifyAdmin?.codeEditor?.[language];
    const api = window.wp?.codeEditor;
    if (!settings || !api || !textarea.current) {
      return undefined;
    }

    const instance = api.initialize(textarea.current, {
      ...settings,
      codemirror: {
        ...settings.codemirror,
        lineWrapping: true,
        indentUnit: 2,
        tabSize: 2,
      },
    });
    const cm = instance.codemirror;
    cm.setSize(null, height);
    cm.on("change", (ed) => changed.current?.(ed.getValue()));
    editor.current = cm;
    setEnhanced(true);

    return () => {
      editor.current = null;
      cm.toTextArea();
      setEnhanced(false);
    };
  }, [language, height]);

  // Values set from outside (reset, import) reach the editor too.
  useEffect(() => {
    const cm = editor.current;
    if (cm && cm.getValue() !== value) {
      cm.setValue(value);
    }
  }, [value]);

  return (
    <div className={cn("darkify-code-editor overflow-hidden rounded-md border border-gray-700 bg-[#1e1e1e]", className)}>
      <div className="flex items-center gap-2 border-b border-gray-700 px-3 py-1.5 text-xs text-gray-400">
        <span className="font-mono uppercase tracking-wide">{label || language}</span>
      </div>
      <textarea
        ref={textarea}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={label || language}
        spellCheck={false}
        style={{ height }}
        className={cn(enhanced ? "hidden" : "block", "w-full resize-y border-0 bg-[#1e1e1e] p-3 font-mono text-[13px] text-gray-200 focus:outline-none")}
      />
    </div>
  );
}
