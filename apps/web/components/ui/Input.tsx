import * as React from "react";

type FieldProps = {
  label?: string;
  hint?: string;
  error?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  className?: string;
};

export const Field = ({ label, hint, error, children, className = "" }: FieldProps & { children: React.ReactNode }) => (
  <div className={`field ${className}`}>
    {label && <label className="label">{label}</label>}
    {children}
    {error ? <p className="error-text">{error}</p> : hint ? <p className="help">{hint}</p> : null}
  </div>
);

type InputProps = React.InputHTMLAttributes<HTMLInputElement> & FieldProps;
export const Input = React.forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, hint, error, leftIcon, rightIcon, className, ...rest }, ref,
) {
  const node = (
    <div className="relative">
      {leftIcon && <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-ink-400">{leftIcon}</span>}
      <input
        ref={ref}
        className={`input ${leftIcon ? "pl-10" : ""} ${rightIcon ? "pr-10" : ""} ${error ? "border-danger-500 focus:border-danger-500" : ""} ${className ?? ""}`}
        {...rest}
      />
      {rightIcon && <span className="absolute inset-y-0 right-3 flex items-center text-ink-400">{rightIcon}</span>}
    </div>
  );
  if (!label && !hint && !error) return node;
  return <Field label={label} hint={hint} error={error}>{node}</Field>;
});

type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement> & FieldProps;
export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { label, hint, error, className, ...rest }, ref,
) {
  const node = <textarea ref={ref} className={`textarea ${error ? "border-danger-500" : ""} ${className ?? ""}`} {...rest} />;
  if (!label && !hint && !error) return node;
  return <Field label={label} hint={hint} error={error}>{node}</Field>;
});

type SelectProps = React.SelectHTMLAttributes<HTMLSelectElement> & FieldProps & { options: { value: string | number; label: string }[] };
export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { label, hint, error, options, className, ...rest }, ref,
) {
  const node = (
    <div className="relative">
      <select ref={ref} className={`select ${error ? "border-danger-500" : ""} ${className ?? ""}`} {...rest}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      <svg viewBox="0 0 24 24" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" fill="none" stroke="currentColor" strokeWidth={2}><path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round"/></svg>
    </div>
  );
  if (!label && !hint && !error) return node;
  return <Field label={label} hint={hint} error={error}>{node}</Field>;
});
