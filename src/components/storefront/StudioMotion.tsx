"use client";
import { useI18n } from "@/i18n/LocaleProvider";

import { useEffect, useRef } from "react";

export function StudioMotion() {
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const animations = new Set<Animation>();
    const play = (element: Element, delay = 0) => {
      if (preference.matches) return;
      const animation = element.animate(
        [
          { opacity: 0, transform: "translateY(22px)" },
          { opacity: 1, transform: "translateY(0)" },
        ],
        {
          duration: 700,
          delay,
          easing: "cubic-bezier(.2,.7,.2,1)",
          fill: "backwards",
        },
      );
      animations.add(animation);
      animation.onfinish = () => animations.delete(animation);
    };
    document
      .querySelectorAll(".hero-content > *")
      .forEach((element, i) => play(element, i * 90));
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          play(entry.target);
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.12 },
    );
    document
      .querySelectorAll("[data-reveal]")
      .forEach((element) => observer.observe(element));
    const stop = () => {
      if (preference.matches)
        animations.forEach((animation) => animation.cancel());
    };
    preference.addEventListener("change", stop);
    return () => {
      observer.disconnect();
      animations.forEach((animation) => animation.cancel());
      preference.removeEventListener("change", stop);
    };
  }, []);
  return null;
}

export function GloveStage() {
  const { t } = useI18n();
  const ref = useRef<HTMLDivElement>(null);
  const reset = () => {
    ref.current?.style.setProperty("--turn-x", "0deg");
    ref.current?.style.setProperty("--turn-y", "0deg");
  };
  return (
    <div
      className="glove-stage"
      ref={ref}
      onPointerMove={(event) => {
        if (
          event.pointerType !== "mouse" ||
          window.matchMedia("(prefers-reduced-motion: reduce)").matches
        )
          return;
        const bounds = event.currentTarget.getBoundingClientRect();
        event.currentTarget.style.setProperty(
          "--turn-x",
          `${((event.clientY - bounds.top) / bounds.height - 0.5) * -7}deg`,
        );
        event.currentTarget.style.setProperty(
          "--turn-y",
          `${((event.clientX - bounds.left) / bounds.width - 0.5) * 9}deg`,
        );
      }}
      onPointerLeave={reset}
    >
      <span className="stage-type" aria-hidden="true">
        {t("STRIKE")}
      </span>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        className="stage-glove"
        src="/images/studio/strike-white.webp"
        alt={t(
          "Strike boxing glove with its original red and blue artwork and Tameez wrist closure",
        )}
        width={1983}
        height={793}
        loading="lazy"
      />
    </div>
  );
}
