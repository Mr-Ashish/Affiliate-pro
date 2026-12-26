import Link from "next/link";
import type { ReactNode } from "react";
import { MaterialIcon } from "@/components/public/MaterialIcon";
import { Button, type ButtonVariant } from "@/components/ui/Button";

export type EmptyStateAction = {
  label: string;
  href: string;
  variant?: ButtonVariant;
  external?: boolean;
};

export type EmptyStateProps = {
  icon?: string;
  title: string;
  description?: ReactNode;
  actions?: EmptyStateAction[];
  size?: "page" | "section";
  children?: ReactNode;
};

/** Friendly "nothing here" block: what happened, and where to go next. */
export function EmptyState({
  icon = "search_off",
  title,
  description,
  actions = [],
  size = "section",
  children,
}: EmptyStateProps) {
  const Heading = size === "page" ? "h1" : "h2";
  return (
    <div
      className={
        size === "page"
          ? "mx-auto max-w-xl py-16 text-center"
          : "rounded-xl border border-dashed border-outline-variant bg-white px-6 py-10 text-center"
      }
    >
      <MaterialIcon name={icon} size={size === "page" ? 48 : 32} className="mb-3 text-primary" />
      <Heading
        className={
          size === "page" ? "mb-3 text-3xl font-bold text-on-surface" : "mb-2 text-lg font-bold text-on-surface"
        }
      >
        {title}
      </Heading>
      {description ? <p className="mb-6 text-on-surface-variant">{description}</p> : null}
      {actions.length > 0 ? (
        <div className="flex flex-wrap justify-center gap-3">
          {actions.slice(0, 2).map((action, index) =>
            action.external ? (
              <a key={action.href} href={action.href} rel="nofollow noopener" target="_blank">
                <Button variant={action.variant ?? (index === 0 ? "primary" : "outline")}>{action.label}</Button>
              </a>
            ) : (
              <Link key={action.href} href={action.href}>
                <Button variant={action.variant ?? (index === 0 ? "primary" : "outline")}>{action.label}</Button>
              </Link>
            ),
          )}
        </div>
      ) : null}
      {children ? <div className="mt-8 text-left">{children}</div> : null}
    </div>
  );
}
