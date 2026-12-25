import { useCallback, useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import type { SymbolIcon } from "@/types/symbol";

gsap.registerPlugin(useGSAP, ScrollTrigger);

export function useHeroMotion({
  rootRef,
  specimenCardRef,
  specimenGlyphRef,
  gridRef,
  loading,
  visibleIcons,
}: {
  rootRef: React.RefObject<HTMLDivElement>;
  specimenCardRef: React.RefObject<HTMLDivElement>;
  specimenGlyphRef: React.RefObject<HTMLDivElement>;
  gridRef: React.RefObject<HTMLDivElement>;
  loading: boolean;
  visibleIcons: SymbolIcon[];
}) {
  const batchTriggersRef = useRef<ScrollTrigger[]>([]);

  const clearCardBatches = useCallback(() => {
    for (const st of batchTriggersRef.current) st.kill();
    batchTriggersRef.current = [];
  }, []);

  useEffect(() => {
    return () => clearCardBatches();
  }, [clearCardBatches]);

  // Refresh ScrollTrigger when rendered count changes
  useEffect(() => {
    const id = window.requestAnimationFrame(() => ScrollTrigger.refresh());
    return () => window.cancelAnimationFrame(id);
  }, [visibleIcons.length, loading]);

  // Smooth card reveal without flickering already-visible reused cards
  useEffect(() => {
    if (loading || visibleIcons.length === 0 || !gridRef.current) return;

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    const unqueued = Array.from(
      gridRef.current.querySelectorAll<HTMLElement>(
        ".symbol-card:not([data-reveal-queued])"
      )
    );
    if (unqueued.length === 0) return;
    unqueued.forEach((el) => el.setAttribute("data-reveal-queued", "true"));

    if (reduceMotion) {
      gsap.set(unqueued, { autoAlpha: 1, y: 0, scale: 1 });
      return;
    }

    gsap.set(unqueued, { autoAlpha: 0, y: 18, scale: 0.96 });
    const revealBatch = (batch: Element[]) => {
      gsap.to(batch, {
        autoAlpha: 1,
        y: 0,
        scale: 1,
        duration: 0.45,
        stagger: { each: 0.025, from: "start" },
        ease: "power3.out",
        force3D: true,
        overwrite: "auto",
        clearProps: "transform,opacity,visibility",
      });
    };

    const created = ScrollTrigger.batch(unqueued, {
      start: "top bottom+=80",
      interval: 0.05,
      batchMax: 12,
      once: true,
      onEnter: revealBatch,
      onEnterBack: revealBatch,
    });
    batchTriggersRef.current.push(...created);
    ScrollTrigger.refresh();
  }, [loading, visibleIcons, gridRef]);

  // Page-load GSAP choreography, hero cursor tilt, and scroll parallax
  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add(
        {
          reduceMotion: "(prefers-reduced-motion: reduce)",
          canHover: "(hover: hover) and (pointer: fine)",
        },
        (context) => {
          const reduceMotion = Boolean(context.conditions?.reduceMotion);
          const canHover = Boolean(context.conditions?.canHover);

          if (!reduceMotion) {
            const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
            tl.from(".hero-line", {
              yPercent: 105,
              duration: 0.78,
              stagger: 0.08,
            })
              .from(
                ".hero-fade",
                {
                  autoAlpha: 0,
                  y: 16,
                  duration: 0.6,
                  stagger: 0.06,
                  clearProps: "transform",
                },
                "-=0.45"
              )
              .from(
                ".specimen-stage",
                {
                  autoAlpha: 0,
                  scale: 0.94,
                  y: 20,
                  duration: 0.75,
                  clearProps: "transform",
                },
                "-=0.55"
              )
              .from(
                ".category-pill",
                {
                  autoAlpha: 0,
                  y: 10,
                  duration: 0.45,
                  stagger: { amount: 0.25, from: "start" },
                  ease: "power3.out",
                  clearProps: "transform,opacity,visibility",
                },
                "-=0.45"
              )
              .from(
                ".workbench-toolbar",
                {
                  autoAlpha: 0,
                  y: 8,
                  duration: 0.45,
                  ease: "power3.out",
                  clearProps: "transform,opacity,visibility",
                },
                "-=0.35"
              );
          }

          const card = specimenCardRef.current;
          if (card && canHover && !reduceMotion) {
            const rotX = gsap.quickTo(card, "rotationX", {
              duration: 0.45,
              ease: "power3.out",
            });
            const rotY = gsap.quickTo(card, "rotationY", {
              duration: 0.45,
              ease: "power3.out",
            });
            const glyphEl = specimenGlyphRef.current;
            const gX = glyphEl
              ? gsap.quickTo(glyphEl, "x", { duration: 0.45, ease: "power3.out" })
              : null;
            const gY = glyphEl
              ? gsap.quickTo(glyphEl, "y", { duration: 0.45, ease: "power3.out" })
              : null;

            const onMove = (e: PointerEvent) => {
              const rect = card.getBoundingClientRect();
              const nx = (e.clientX - rect.left) / rect.width - 0.5;
              const ny = (e.clientY - rect.top) / rect.height - 0.5;
              rotY(nx * 14);
              rotX(-ny * 12);
              gX?.(nx * 14);
              gY?.(ny * 10);
            };
            const onLeave = () => {
              rotX(0);
              rotY(0);
              gX?.(0);
              gY?.(0);
            };

            card.addEventListener("pointermove", onMove);
            card.addEventListener("pointerleave", onLeave);
            return () => {
              card.removeEventListener("pointermove", onMove);
              card.removeEventListener("pointerleave", onLeave);
            };
          }
        }
      );

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        if (specimenCardRef.current) {
          gsap.to(".specimen-parallax", {
            y: -34,
            ease: "none",
            scrollTrigger: {
              trigger: ".hero-section",
              start: "top top",
              end: "bottom top",
              scrub: 0.5,
            },
          });
        }
      });

      return () => mm.revert();
    },
    { scope: rootRef }
  );
}
