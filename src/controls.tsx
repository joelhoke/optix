import {
  type ReactNode,
  type CSSProperties,
  useState,
  useRef,
  useEffect,
} from "react";
import { X, ChevronDown } from "lucide-react";
import type { Project, Layer } from "./model";
export type Editor = {
  p: Project;
  edit: (patch: Partial<Project>, group?: string) => void;
};
export type ObjectEditor = Editor & {
  change: (patch: Partial<Layer>, group?: string, index?: number) => void;
  select: (index: number) => void;
};
export function Button({
  label,
  children,
  onClick,
  disabled = false,
  active = false,
  cls = "",
}: {
  label: string;
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  active?: boolean;
  cls?: string;
}) {
  return (
    <button
      type="button"
      className={"icon " + cls + (active ? " active" : "")}
      title={label}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  );
}
export const percent = (n: number) => ({ "--value": n + "%" }) as CSSProperties;
export function Slider({
  label,
  value,
  min = 0,
  max = 100,
  step = 1,
  unit = "%",
  onChange,
  disabled = false,
  hint,
}: {
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  onChange: (v: number) => void;
  disabled?: boolean;
  hint?: string;
}) {
  return (
    <label className={"slider" + (disabled ? " dim" : "")} title={hint}>
      <span className="between">
        <span>{label}</span>
        <output>
          {Number(value.toFixed(2))}
          {unit}
        </output>
      </span>
      <input
        aria-label={label}
        type="range"
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        value={value}
        style={percent((100 * (value - min)) / (max - min))}
        onChange={(e) => onChange(Number(e.currentTarget.value))}
      />
    </label>
  );
}
export function Select({
  label,
  children,
  value,
  onChange,
  before,
  cls = "",
}: {
  label: string;
  children: ReactNode;
  value: string | number;
  onChange: (v: string) => void;
  before?: ReactNode;
  cls?: string;
}) {
  return (
    <div className={"select " + cls}>
      {before}
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {children}
      </select>
      <ChevronDown size={13} />
    </div>
  );
}
export function Dialog({
  title,
  children,
  close,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="dialog-inner">
        <div className="between">
          <h2>{title}</h2>
          <Button label="Close" onClick={close}>
            <X />
          </Button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function TextField({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (s: string) => void;
  label: string;
}) {
  const [text, set] = useState(value);
  useEffect(() => {
    set(value);
  }, [value]);
  return (
    <input
      type="text"
      className="hex"
      spellCheck={false}
      aria-label={label}
      value={text}
      maxLength={7}
      onChange={(e) => {
        const hex = e.target.value;
        set(hex);
        if (/^#?[\da-f]{6}$/i.test(hex)) onChange("#" + hex.replace("#", ""));
      }}
      onBlur={() => set(value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
      }}
    />
  );
}
