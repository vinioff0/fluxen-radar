// Componentes de interface reutilizáveis do painel.
import type { ButtonHTMLAttributes, ComponentProps, ReactNode, SelectHTMLAttributes } from "react";
import { IconChevronDown, IconClose } from "./icons";

export function cx(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

/* ---------- Botões ---------- */

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost";
  size?: "sm" | "md";
};

export function Button({ variant = "secondary", size = "md", className, ...props }: ButtonProps) {
  return (
    <button
      type="button"
      className={cx(
        "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[10px] font-medium transition-[background-color,border-color,color,transform,box-shadow] duration-200 ease-out active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50",
        size === "md" ? "h-10 px-4 text-sm" : "h-8 px-3 text-[13px]",
        variant === "primary" &&
          "bg-blue font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_4px_12px_-6px_rgba(31,91,255,0.8)] hover:bg-blue-strong",
        variant === "secondary" &&
          "border border-line bg-surface text-ink shadow-[0_1px_2px_rgba(10,16,34,0.04)] hover:border-line-strong hover:bg-paper",
        variant === "ghost" && "text-ink-soft hover:bg-ink/[0.05] hover:text-ink",
        className,
      )}
      {...props}
    />
  );
}

export function IconButton({ label, className, children, ...props }: ComponentProps<"button"> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cx(
        "flex size-9 shrink-0 items-center justify-center rounded-[10px] text-muted transition-[background-color,color,transform] duration-200 hover:bg-ink/[0.05] hover:text-ink active:scale-90",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

/* ---------- Rótulos e seções ---------- */

export function SectionLabel({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-2.5 flex items-center justify-between gap-3">
      <span className="text-[12.5px] font-semibold text-ink-soft">{children}</span>
      {action}
    </div>
  );
}

export function FieldLabel({ htmlFor, children }: { htmlFor?: string; children: ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-[13px] font-medium text-ink-soft">
      {children}
    </label>
  );
}

/* ---------- Campos ---------- */

const fieldBase =
  "w-full rounded-xl border border-line bg-surface text-[14px] text-ink shadow-[0_1px_2px_rgba(10,16,34,0.04)] outline-none transition-[border-color,box-shadow,background-color] duration-200 placeholder:text-muted/75 hover:border-line-strong focus:border-blue focus:shadow-[0_0_0_4px_var(--color-blue-tint)] focus-visible:outline-none";

export function TextField({
  id,
  icon,
  value,
  onChange,
  placeholder,
  size = "md",
  label,
}: {
  id: string;
  icon: ReactNode;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  size?: "md" | "lg";
  /** rótulo acessível quando não há <label> visível */
  label?: string;
}) {
  return (
    <div className="group relative">
      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted transition-colors duration-200 group-focus-within:text-blue-ink">
        {icon}
      </span>
      <input
        id={id}
        type="text"
        value={value}
        aria-label={label}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete="off"
        className={cx(fieldBase, size === "lg" ? "h-12 pl-11 pr-10 text-[15px]" : "h-11 pl-10 pr-9")}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Limpar campo"
          className="absolute right-2 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-lg text-muted transition-colors hover:bg-paper hover:text-ink"
        >
          <IconClose size={14} />
        </button>
      )}
    </div>
  );
}

export function SelectField({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className={cx("group relative", className)}>
      <select className={cx(fieldBase, "h-11 cursor-pointer appearance-none pl-3.5 pr-9")} {...props}>
        {children}
      </select>
      <IconChevronDown
        size={16}
        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted transition-colors group-hover:text-ink"
      />
    </div>
  );
}

/* ---------- Chip de filtro ---------- */

export function Chip({
  selected,
  onClick,
  children,
  icon,
  count,
  disabled,
}: {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
  icon?: ReactNode;
  count?: number;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      disabled={disabled}
      className={cx(
        "group inline-flex h-9 items-center gap-2 rounded-[10px] border pl-2.5 pr-2.5 text-[13px] transition-[background-color,border-color,color,transform,box-shadow] duration-200 ease-out active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-40",
        selected
          ? "border-blue bg-blue text-white shadow-[0_6px_14px_-8px_rgba(31,91,255,0.9)]"
          : "border-line bg-surface text-ink-soft hover:border-line-strong hover:bg-paper hover:text-ink",
      )}
    >
      {icon && <span className={cx("transition-colors", selected ? "text-white" : "text-muted group-hover:text-ink")}>{icon}</span>}
      <span className="font-medium">{children}</span>
      {count !== undefined && (
        <span
          className={cx(
            "min-w-5 rounded-md px-1 text-center font-mono text-[11px] tabular-nums",
            selected ? "bg-white/20 text-white" : "bg-paper text-muted",
          )}
        >
          {count}
        </span>
      )}
    </button>
  );
}

/* ---------- Selo de demonstração ---------- */

export function DemoBadge({ className, label = "Dados fictícios" }: { className?: string; label?: string }) {
  return (
    <span
      className={cx(
        "inline-flex h-6 items-center gap-1.5 rounded-full border border-dashed border-line-strong bg-surface px-2.5 text-[11px] font-medium text-ink-soft",
        className,
      )}
      title="Versão de demonstração: os dados não são reais"
    >
      <span className="size-1.5 rounded-full bg-amber-500" aria-hidden="true" />
      {label}
    </span>
  );
}

/* ---------- Pílula de indicador ---------- */

export function Stat({ value, label, tone = "neutral" }: { value: number; label: string; tone?: "neutral" | "blue" }) {
  return (
    <span
      className={cx(
        "inline-flex h-7 items-center gap-1.5 rounded-lg px-2 text-[12px]",
        tone === "blue" ? "bg-blue-tint text-blue-ink" : "bg-paper text-ink-soft",
      )}
    >
      <span key={value} className="font-mono font-semibold tabular-nums pop">
        {value}
      </span>
      {label}
    </span>
  );
}

export function SegmentTag({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-md bg-paper px-1.5 py-0.5 text-[11px] font-medium text-ink-soft">
      {children}
    </span>
  );
}
