import type { ImgHTMLAttributes } from "react";

type Props = Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> & { src: unknown; preload?: boolean };

export default function Image({ src, preload, loading, alt, ...rest }: Props) {
  // eslint-disable-next-line @next/next/no-img-element -- this file stands in for next/image
  return <img src={src as string} alt={alt ?? ""} loading={preload ? "eager" : loading ?? "lazy"} {...rest} />;
}
