import {
  APP_AUTHOR,
  APP_CONTACT_EMAIL,
  buildContactMailto,
} from "@/lib/app-info";

interface AppCreditsProps {
  className?: string;
}

/**
 * Créditos do app exibidos como rodapé discreto.
 * Usa elemento <footer> semântico e um link mailto acessível.
 */
export function AppCredits({ className = "" }: AppCreditsProps) {
  return (
    <footer
      className={`text-center text-[11px] leading-relaxed text-slate-500 dark:text-slate-400 ${className}`}
    >
      <p>
        Desenvolvido por{" "}
        <span className="font-semibold text-slate-700 dark:text-slate-300">
          {APP_AUTHOR}
        </span>
        {" · "}
        <a
          href={buildContactMailto()}
          className="underline decoration-dotted underline-offset-2 hover:text-indigo-600 dark:hover:text-indigo-300"
          title="Enviar sugestões e críticas por e-mail"
        >
          Sugestões e críticas: {APP_CONTACT_EMAIL}
        </a>
      </p>
    </footer>
  );
}
