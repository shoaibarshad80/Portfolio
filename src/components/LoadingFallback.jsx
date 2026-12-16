import { LoaderCircle } from "lucide-react";
export default function LoadingFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-bg-primary">
      <div className="flex items-center gap-3">
        <LoaderCircle size={24} strokeWidth={2.5} className="animate-spin text-accent-indigo" aria-hidden="true" />
        <span className="font-mono text-sm text-text-muted">Loading...</span>
      </div>
    </div>
  );
}
