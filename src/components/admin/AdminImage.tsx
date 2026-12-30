import { useState, type ImgHTMLAttributes } from "react";
import { hiddenImageUrl } from "@/lib/hiddenImages";

/** Portfolio image in the admin: hidden works have no public address, so it falls back to a private admin link. */
export default function AdminImage({ src = "", alt = "", ...props }: ImgHTMLAttributes<HTMLImageElement>) {
  const [hidden, setHidden] = useState<{ src: string; url: string } | null>(null);
  const isHidden = hidden?.src === src;
  return (
    <img
      {...props}
      alt={alt}
      src={isHidden ? hidden.url : src}
      onError={async () => {
        if (isHidden) return;
        const url = await hiddenImageUrl(src);
        if (url) setHidden({ src, url });
      }}
    />
  );
}
