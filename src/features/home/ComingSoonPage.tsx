"use client";

import Image from "next/image";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { useEffect, useRef, useState } from "react";
import styles from "./ComingSoonPage.module.css";

gsap.registerPlugin(ScrollTrigger);

const images = [
  { src: "/intro/intro-01.png", alt: "Green Tameez boxing gloves in a gym" },
  { src: "/intro/intro-02.png", alt: "Red and blue Tameez boxing gloves" },
  { src: "/intro/intro-03.png", alt: "A close-up of a blue Tameez wrist wrap" },
  { src: "/intro/intro-04.png", alt: "Superhero-inspired Tameez boxing gloves" },
  { src: "/intro/intro-05.png", alt: "A pair of Tameez boxing gloves from above" },
  { src: "/intro/intro-06.png", alt: "A young boxer wearing Tameez gloves" },
  { src: "/intro/intro-07.png", alt: "Blue Tameez boxing gloves, front and palm view" },
  { src: "/intro/intro-08.png", alt: "Tameez boxing gloves hanging in a ring" },
  { src: "/intro/intro-09.png", alt: "Green Tameez boxing gloves on white" },
];

function SubscribeModal({ onClose }: { onClose: () => void }) {
  const [submitted, setSubmitted] = useState(false);

  return (
    <div className={styles.modalBackdrop} role="presentation" onMouseDown={onClose}>
      <div
        className={styles.subscribeModal}
        role="dialog"
        aria-modal="true"
        aria-labelledby="subscribe-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <button className={styles.modalClose} type="button" onClick={onClose} aria-label="Close subscription dialog">
          ×
        </button>
        {submitted ? (
          <div className={styles.successState}>
            <span className={styles.modalEyebrow}>Tameez Live</span>
            <h2>We&apos;ll keep you close.</h2>
            <p>You&apos;re on the list for the first drop.</p>
          </div>
        ) : (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              setSubmitted(true);
            }}
          >
            <span className={styles.modalEyebrow}>First drop / 001</span>
            <h2 id="subscribe-title">Get the first look.</h2>
            <p>Leave your email for launch updates from Tameez Live.</p>
            <div className={styles.emailRow}>
              <label className={styles.visuallyHidden} htmlFor="updates-email">Email address</label>
              <input id="updates-email" type="email" placeholder="you@example.com" required />
              <button type="submit">Notify me</button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export function ComingSoonPage() {
  const pageRef = useRef<HTMLElement>(null);
  const cardsRef = useRef<HTMLDivElement[]>([]);
  const [isSubscribeOpen, setIsSubscribeOpen] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setIsSubscribeOpen(true), 6200);
    return () => window.clearTimeout(timer);
  }, []);

  useGSAP(
    () => {
      const cards = cardsRef.current.filter(Boolean);
      const intro = gsap.timeline({ defaults: { ease: "power3.out" } });

      intro
        .from(`.${styles.galleryCard}`, { opacity: 0, scale: 0.94, duration: 1, stagger: 0.06 })
        .from(`.${styles.titleLine}`, { yPercent: 110, opacity: 0, duration: 0.9, stagger: 0.09 }, "-=0.65");

      gsap.to(cards, {
        yPercent: (index) => index % 2 === 0 ? -18 : 14,
        xPercent: (index) => (index % 3) - 1,
        scale: (index) => index === 4 ? 1.08 : 0.94,
        rotate: (index) => index % 2 === 0 ? -2 : 2,
        filter: "saturate(0.78) contrast(0.96)",
        scrollTrigger: {
          trigger: pageRef.current,
          start: "top top",
          end: "bottom bottom",
          scrub: 1.3,
        },
      });

      gsap.to(`.${styles.title}`, {
        yPercent: -22,
        opacity: 0.72,
        scrollTrigger: {
          trigger: pageRef.current,
          start: "top top",
          end: "bottom bottom",
          scrub: 1,
        },
      });
    },
    { scope: pageRef },
  );

  return (
    <main ref={pageRef} className={styles.page}>
      <section className={styles.stage}>
        <div className={styles.gallery} aria-hidden="true">
          {images.map((image, index) => (
            <div
              key={image.src}
              ref={(node) => {
                if (node) cardsRef.current[index] = node;
              }}
              className={`${styles.galleryCard} ${styles[`card${index + 1}`]}`}
            >
              <Image src={image.src} alt="" fill priority={index < 3} sizes="(max-width: 800px) 28vw, 18vw" />
            </div>
          ))}
        </div>

        <div className={styles.veil} />

        <div className={styles.titleBlock}>
          <h1 className={styles.title}>
            <span className={styles.titleLine}>COMING</span>
            <span className={`${styles.titleLine} ${styles.titleAccent}`}>SOON</span>
          </h1>
        </div>

      </section>
      {isSubscribeOpen ? <SubscribeModal onClose={() => setIsSubscribeOpen(false)} /> : null}
    </main>
  );
}
