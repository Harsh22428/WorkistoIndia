"use client";
import * as React from "react";
import Link from "next/link";
import { motion } from "framer-motion";

type Variant = "primary" | "accent" | "outline" | "ghost" | "soft" | "danger";
type Size = "sm" | "md" | "lg" | "icon";

const VARIANT: Record<Variant, string> = {
  primary: "btn-primary",
  accent: "btn-accent",
  outline: "btn-outline",
  ghost: "btn-ghost",
  soft: "btn-soft",
  danger: "btn-danger",
};
const SIZE: Record<Size, string> = { sm: "btn-sm", md: "", lg: "btn-lg", icon: "btn-icon" };

const springProps = {
  whileHover: { scale: 1.03 },
  whileTap: { scale: 0.96 },
  transition: { type: "spring" as const, stiffness: 440, damping: 22 },
};

type Common = {
  variant?: Variant;
  size?: Size;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  loading?: boolean;
  className?: string;
  children?: React.ReactNode;
};

type ButtonProps = Common & React.ButtonHTMLAttributes<HTMLButtonElement> & { href?: undefined };
type LinkProps = Common & Omit<React.ComponentProps<typeof Link>, "className"> & { href: string };

const MotionLink = motion.create(Link);

export function Button(props: ButtonProps | LinkProps) {
  const { variant = "primary", size = "md", className = "", leftIcon, rightIcon, loading, children, ...rest } = props as any;
  const cls = [VARIANT[variant as Variant], SIZE[size as Size], className].filter(Boolean).join(" ");
  const inner = (
    <>
      {loading ? (
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden />
      ) : leftIcon}
      {children}
      {rightIcon}
    </>
  );
  if ("href" in props && props.href) {
    return (
      <MotionLink {...springProps} {...(rest as any)} href={props.href} className={cls}>
        {inner}
      </MotionLink>
    );
  }
  return (
    <motion.button
      {...springProps}
      {...(rest as any)}
      disabled={(rest as any).disabled || loading}
      className={cls}
    >
      {inner}
    </motion.button>
  );
}
