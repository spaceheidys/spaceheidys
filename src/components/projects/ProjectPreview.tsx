import { useLayoutEffect, useRef, useState } from "react";
import ProjectFrame from "./ProjectFrame";

/** The project window shows a 1440×900 page scaled to fit, the same way PROJECTS does. */
const ProjectPreview = (props: { id: string; file: string; title: string }) => {
  const box = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({ scale: 0, left: 0, top: 0 });

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      const scale = Math.min(el.clientWidth / 1440, el.clientHeight / 900);
      setFit({ scale, left: (el.clientWidth - 1440 * scale) / 2, top: (el.clientHeight - 900 * scale) / 2 });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={box} className="absolute inset-0 overflow-hidden">
      <div className="absolute origin-top-left" style={{ width: 1440, height: 900, left: fit.left, top: fit.top, transform: `scale(${fit.scale})` }}>
        <ProjectFrame {...props} className="w-full h-full" />
      </div>
    </div>
  );
};

export default ProjectPreview;
