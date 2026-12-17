"use client";

import { useDeferredValue, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { normalizeText } from "@/lib/localidades";
import { IconCheck, IconChevronDown, IconClose } from "./icons";
import { cx } from "./ui";

export type ComboOption = {
  value: string;
  label: string;
  /** texto curto à direita (ex.: sigla da UF) — também entra na busca */
  hint?: string;
};

type Status = "ready" | "loading" | "error" | "disabled";

const MAX_VISIBLE = 80;

/**
 * Campo de seleção com busca por nome (padrão ARIA "combobox" com lista).
 * A filtragem é local, sobre a lista já carregada: digitar não dispara requisições.
 */
export function Combobox({
  label,
  icon,
  options,
  value,
  onChange,
  placeholder,
  status = "ready",
  statusText,
  onRetry,
  clearable = false,
}: {
  label: string;
  icon?: ReactNode;
  options: ComboOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  status?: Status;
  /** mensagem para loading / error / disabled */
  statusText?: string;
  onRetry?: () => void;
  clearable?: boolean;
}) {
  const id = useId();
  const listId = `${id}-lista`;
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const deferredQuery = useDeferredValue(query);

  const selected = options.find((o) => o.value === value);
  const interactive = status === "ready";

  const index = useMemo(
    () => options.map((o) => ({ o, key: normalizeText(`${o.label} ${o.hint ?? ""}`), name: normalizeText(o.label) })),
    [options],
  );

  const filtered = useMemo(() => {
    const q = normalizeText(deferredQuery);
    if (!q) return options;
    // começa com o termo → primeiro; contém o termo → depois
    const starts: ComboOption[] = [];
    const contains: ComboOption[] = [];
    for (const { o, key, name } of index) {
      if (name.startsWith(q) || normalizeText(o.hint ?? "") === q) starts.push(o);
      else if (key.includes(q)) contains.push(o);
    }
    return [...starts, ...contains];
  }, [deferredQuery, index, options]);

  const visible = filtered.slice(0, MAX_VISIBLE);
  const activeIndex = Math.min(active, Math.max(visible.length - 1, 0));
  const activeOption = open ? visible[activeIndex] : undefined;

  function openList() {
    if (!interactive) return;
    setOpen(true);
    const i = query ? 0 : Math.max(0, options.findIndex((o) => o.value === value));
    setActive(i < MAX_VISIBLE ? i : 0);
    requestAnimationFrame(() => scrollToIndex(i));
  }

  function close() {
    setOpen(false);
    setQuery("");
  }

  function choose(option: ComboOption) {
    onChange(option.value);
    close();
  }

  function scrollToIndex(i: number) {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${i}"]`)?.scrollIntoView({ block: "nearest" });
  }

  function move(delta: number) {
    if (!open) return openList();
    if (visible.length === 0) return;
    const next = (activeIndex + delta + visible.length) % visible.length;
    setActive(next);
    scrollToIndex(next);
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        move(1);
        break;
      case "ArrowUp":
        e.preventDefault();
        move(-1);
        break;
      case "Enter":
        if (open && activeOption) {
          e.preventDefault();
          choose(activeOption);
        }
        break;
      case "Escape":
        if (open) {
          e.preventDefault();
          close();
        }
        break;
      case "Tab":
        close();
        break;
    }
  }

  const shownText = open ? query : (selected?.label ?? "");
  const placeholderText =
    status === "error"
      ? "Lista indisponível"
      : !interactive && statusText
        ? statusText
        : open && selected
          ? selected.label
          : placeholder;

  return (
    <div>
      <div className="group relative">
        <span
          className={cx(
            "pointer-events-none absolute left-3.5 top-1/2 z-10 -translate-y-1/2 transition-colors duration-200",
            status === "error" ? "text-danger" : "text-muted group-focus-within:text-blue-ink",
            status === "loading" && "animate-pulse",
          )}
        >
          {icon}
        </span>
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-label={label}
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={activeOption ? `${id}-op-${activeOption.value}` : undefined}
          aria-busy={status === "loading" || undefined}
          aria-invalid={status === "error" || undefined}
          disabled={status === "disabled" || status === "loading"}
          autoComplete="off"
          spellCheck={false}
          value={shownText}
          placeholder={placeholderText}
          onFocus={openList}
          onClick={() => !open && openList()}
          onBlur={close}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
            if (!open) setOpen(true);
            listRef.current?.scrollTo({ top: 0 });
          }}
          onKeyDown={onKeyDown}
          className={cx(
            "h-11 w-full truncate rounded-xl border bg-surface pl-10 text-[14px] text-ink shadow-[0_1px_2px_rgba(10,16,34,0.04)] outline-none transition-[border-color,box-shadow,background-color] duration-200 placeholder:text-muted/75 focus:border-blue focus:shadow-[0_0_0_4px_var(--color-blue-tint)] focus-visible:outline-none disabled:cursor-not-allowed disabled:bg-paper/70",
            status === "error" ? "border-red-300" : "border-line hover:border-line-strong",
            clearable && selected ? "pr-16" : "pr-9",
            open && selected && "placeholder:text-ink-soft",
          )}
        />

        <span className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center">
          {clearable && selected && interactive && !open && (
            <button
              type="button"
              onClick={() => {
                onChange("");
                inputRef.current?.focus();
              }}
              aria-label={`Limpar ${label.toLowerCase()}`}
              className="flex size-7 items-center justify-center rounded-lg text-muted transition-colors hover:bg-paper hover:text-ink"
            >
              <IconClose size={14} />
            </button>
          )}
          {status === "loading" ? (
            <span aria-hidden="true" className="mx-1.5 size-4 animate-spin rounded-full border-2 border-line-strong border-t-blue" />
          ) : (
            <IconChevronDown
              size={16}
              className={cx(
                "pointer-events-none mx-1 text-muted transition-transform duration-300 ease-[var(--ease-out-expo)]",
                open && "rotate-180 text-blue-ink",
              )}
            />
          )}
        </span>

        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label={label}
          hidden={!open}
          // evita que o clique na lista tire o foco do campo antes da escolha
          onMouseDown={(e) => e.preventDefault()}
          className="fade-in scroll-thin absolute inset-x-0 top-[calc(100%+6px)] z-40 max-h-72 overflow-y-auto overscroll-contain rounded-xl border border-line bg-surface p-1 shadow-[0_18px_40px_-16px_rgba(10,16,34,0.4)]"
        >
          {visible.map((o, i) => {
            const isSelected = o.value === value;
            const isActive = i === activeIndex;
            return (
              <li
                key={o.value}
                id={`${id}-op-${o.value}`}
                role="option"
                aria-selected={isSelected}
                data-index={i}
                onClick={() => choose(o)}
                onMouseMove={() => !isActive && setActive(i)}
                className={cx(
                  "flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-[14px] transition-colors duration-100",
                  isActive ? "bg-blue-tint text-ink" : "text-ink-soft",
                )}
              >
                <span className={cx("min-w-0 flex-1 truncate", isSelected && "font-semibold text-blue-ink")}>{o.label}</span>
                {o.hint && <span className="shrink-0 font-mono text-[11px] text-muted">{o.hint}</span>}
                {isSelected && <IconCheck size={15} className="shrink-0 text-blue-ink" />}
              </li>
            );
          })}
          {visible.length === 0 && (
            <li role="presentation" className="px-2.5 py-3 text-[13px] text-muted">
              Nada encontrado para “{query}”.
            </li>
          )}
          {filtered.length > MAX_VISIBLE && (
            <li role="presentation" className="border-t border-line px-2.5 pb-1.5 pt-2 text-[12px] text-muted">
              Mostrando {MAX_VISIBLE} de {filtered.length}. Digite para refinar.
            </li>
          )}
        </ul>
      </div>

      {status === "error" && (
        <p role="alert" className="mt-1.5 flex flex-wrap items-center gap-x-2 text-[12px] leading-relaxed text-danger">
          {statusText ?? "Não foi possível carregar a lista."}
          {onRetry && (
            <button type="button" onClick={onRetry} className="font-semibold text-blue-ink underline-offset-2 hover:underline">
              Tentar de novo
            </button>
          )}
        </p>
      )}
    </div>
  );
}
