"use client";

import { Mascot } from "page-mascot";

import {
  DEFAULT_PET_KIND,
  DEFAULT_PET_SIZE,
  DEFAULT_PET_STYLE,
  type PetKind,
  type PetStyle,
} from "./config";

type PetProps = {
  kind?: PetKind;
  size?: number;
  style?: PetStyle;
  className?: string;
};

/**
 * Cursor-tracking pet built on `page-mascot`.
 *
 * @see {@link https://koboyo.com/page-mascot | page-mascot} for characters, styles and customization.
 */
export default function Pet({
  kind = DEFAULT_PET_KIND,
  size = DEFAULT_PET_SIZE,
  style = DEFAULT_PET_STYLE,
  className,
}: PetProps) {
  return (
    <Mascot
      directions={`/mascots/${kind}-${style}-directions.webp`}
      reactions={`/mascots/${kind}-${style}-reactions.webp`}
      label={kind}
      size={size}
      className={className}
    />
  );
}
