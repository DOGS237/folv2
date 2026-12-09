import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Globe } from "lucide-react";
import { cn } from "../../lib/utils";

/**
 * Sélecteur de langue (FR / EN).
 * Les traductions sont les mêmes fichiers que l'application précédente.
 */
export function LanguageSwitcher({
  variant = "dark",
}: {
  variant?: "dark" | "light";
}) {
  const { i18n } = useTranslation();
  const [open, setOpen] = useState(false);

  const changeLanguage = (language: string) => {
    void i18n.changeLanguage(language);
    setOpen(false);
  };

  const current = i18n.language?.startsWith("fr") ? "FR" : "EN";

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className={cn(
          "flex items-center gap-1.5 px-3 py-1.5 sm:px-4 sm:py-2 rounded-full text-xs sm:text-sm font-semibold transition-all active:scale-95 border",
          variant === "light"
            ? "bg-white/60 backdrop-blur-md border-white/70 hover:bg-white/80 text-slate-700"
            : "bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200",
        )}
        aria-label="Changer de langue"
      >
        <Globe className="w-4 h-4" />
        {current}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-36 bg-white rounded-xl shadow-lg border border-slate-100 overflow-hidden z-50">
          <button
            type="button"
            onClick={() => changeLanguage("fr")}
            className="w-full text-left px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
          >
            Français
          </button>
          <button
            type="button"
            onClick={() => changeLanguage("en")}
            className="w-full text-left px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
          >
            English
          </button>
        </div>
      )}
    </div>
  );
}
