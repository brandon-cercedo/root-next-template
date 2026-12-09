import clsx from "clsx";
import { LucideChevronRight } from "lucide-react";

import NullableLink from "@/components/ui/links/NullableLink";
import TruncatedText from "@/components/ui/TruncatedText";

export interface BreadcrumbItemType {
  id: string;
  label?: string;
  icon?: React.ReactNode;
  href?: string;
  children?: React.ReactNode;
}

type BreadcrumbItemProps = {
  item: BreadcrumbItemType;
  index: number;
  total: number;
};

function BreadcrumbItem({ item, index, total }: BreadcrumbItemProps) {
  const isActive = index === total - 1;
  const isSingle = total === 1;

  return (
    <li
      className="inline-flex cursor-default items-center"
      aria-current={isActive ? "page" : undefined}
    >
      {item.children ? (
        item.children
      ) : (
        <NullableLink
          href={isActive ? undefined : item.href}
          className={clsx(
            "flex items-center gap-2 rounded-lg px-2 py-1 text-[13px] leading-4 text-gray-800 focus:outline-hidden dark:text-neutral-200",
            {
              "font-medium": isActive,
              "hover:bg-gray-200 focus:bg-gray-200 dark:hover:bg-neutral-800 dark:focus:bg-neutral-800":
                !isActive,
            }
          )}
        >
          {item.icon}
          <TruncatedText
            text={item.label}
            chars={isSingle ? 48 : 24}
            placement="bottom-left"
          />
        </NullableLink>
      )}
      {!isActive && (
        <LucideChevronRight className="size-3.5 shrink-0 text-gray-400 dark:text-neutral-600" />
      )}
    </li>
  );
}

export default function BreadcrumbItems({
  items,
}: {
  items: BreadcrumbItemType[];
}) {
  if (items.length === 0) {
    return null;
  }

  return (
    <ol className="flex items-center whitespace-nowrap">
      {items.map((item, index) => (
        <BreadcrumbItem
          key={item.id}
          item={item}
          index={index}
          total={items.length}
        />
      ))}
    </ol>
  );
}
