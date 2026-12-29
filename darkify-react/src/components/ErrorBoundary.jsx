import { Component } from "react";
import { AlertTriangle } from "lucide-react";

import { __ } from "@/lib/i18n";

/**
 * Field-content error boundary.
 *
 * A single field that throws during render used to unmount the whole admin,
 * leaving the content area completely blank. This boundary contains the failure
 * to the affected section: it shows a small inline notice (instead of a blank
 * page), logs the real error to the console for diagnosis, and automatically
 * recovers when `resetKey` changes (e.g. switching settings sections/tabs), so
 * the rest of the admin keeps working.
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    // Surface the real cause (component stack) for debugging.
    console.error("Chat Help admin: a field failed to render.", error, info);
  }

  componentDidUpdate(prevProps) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.error) {
      this.setState({ error: null });
    }
  }

  render() {
    if (this.state.error) {
      return (
        <div className="p-4 lg:p-5">
          <div className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm text-destructive">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            <div>
              <p className="m-0 font-medium">
                {__("This section couldn’t be displayed.", "darkify")}
              </p>
              <p className="m-0 text-destructive/80">
                {__(
                  "An unexpected error occurred while rendering these fields. Other sections are unaffected.",
                  "darkify",
                )}
              </p>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
