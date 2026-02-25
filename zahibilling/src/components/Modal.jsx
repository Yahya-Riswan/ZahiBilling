import { useEffect } from "react";
import { X } from "lucide-react";

export default function Modal({
  open,
  title = "Modal",
  onClose,
  children,
  wide = false,
  fullscreen = false,
}) {
  useEffect(() => {
    if (!open) {
      return undefined;
    }

    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        onClose?.();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  const sizeClass = fullscreen
    ? "h-[95vh] w-[96vw]"
    : wide
      ? "w-[96vw] max-w-6xl"
      : "w-[92vw] max-w-2xl";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3"
      onClick={() => onClose?.()}
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className={`flex ${fullscreen ? "h-[95vh]" : "max-h-[92vh]"} ${sizeClass} flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl`}
      >
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3">
          <h2 className="text-sm font-black uppercase tracking-wide text-slate-700">{title}</h2>
          <button
            type="button"
            onClick={() => onClose?.()}
            className="rounded-md p-1 text-slate-600 hover:bg-slate-200 hover:text-slate-900"
          >
            <X size={18} />
          </button>
        </div>
        <div className="overflow-auto p-4">{children}</div>
      </div>
    </div>
  );
}
