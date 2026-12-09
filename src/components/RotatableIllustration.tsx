import { useState } from 'react';
import { RotateCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { nextImageRotation } from '@/lib/imageRotation';

/** Square containment keeps the image and its control in place at every angle. */
export default function RotatableIllustration({ src, alt, onOpen, compact = false }: {
  src: string; alt: string; onOpen?: () => void; compact?: boolean;
}) {
  const [rotation, setRotation] = useState(0);
  return (
    <div className={`flex flex-col items-center gap-2 min-w-0 shrink-0 ${compact ? 'w-full' : 'w-[min(78vw,65svh)]'}`}>
      <div className="relative w-full aspect-square overflow-hidden rounded-md">
        <img src={src} alt={alt}
          className={`absolute inset-0 w-full h-full object-contain transition-transform duration-500 motion-reduce:transition-none ${onOpen ? 'cursor-pointer' : ''}`}
          style={{ transform: `rotate(${rotation}deg)` }}
          onClick={onOpen} onContextMenu={e => e.preventDefault()} />
      </div>
      <Button variant="outline" size="icon" title="Rotate 90°" aria-label={`Rotate ${alt} 90 degrees`}
        onClick={e => { e.stopPropagation(); setRotation(nextImageRotation); }}>
        <RotateCw />
      </Button>
    </div>
  );
}
