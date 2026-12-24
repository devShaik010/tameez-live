"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import styles from "./LogoLoader.module.css";

const EXIT_START = 2500;
const COMPLETE = 3500;

export function LogoLoader() {
  const [isExiting, setIsExiting] = useState(false);
  const [isComplete, setIsComplete] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const reducedMotionTimer = window.setTimeout(() => setIsComplete(true), 0);
      return () => window.clearTimeout(reducedMotionTimer);
    }

    const exitTimer = window.setTimeout(() => setIsExiting(true), EXIT_START);
    const completeTimer = window.setTimeout(() => setIsComplete(true), COMPLETE);

    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(completeTimer);
    };
  }, []);

  if (isComplete) {
    return null;
  }

  return (
    <div className={`${styles.loader} ${isExiting ? styles.exiting : ""}`} aria-hidden="true">
      <div className={styles.logoFrame}>
        <div className={styles.logoLayers}>
          <Image
            src="/logo.svg"
            alt=""
            fill
            priority
            unoptimized
            sizes="min(68vw, 360px)"
            className={`${styles.logo} ${styles.logoBase}`}
          />
          <Image
            src="/logo.svg"
            alt=""
            fill
            priority
            unoptimized
            sizes="min(68vw, 360px)"
            className={`${styles.logo} ${styles.logoColor}`}
          />
          <span className={styles.logoShine} />
        </div>
      </div>
    </div>
  );
}
