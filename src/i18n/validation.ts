import type { FormHTMLAttributes } from "react";
import type { Locale, Translator } from "./shared";
export function localizedFormMessages(
  locale: Locale,
  t: Translator,
): Pick<FormHTMLAttributes<HTMLFormElement>, "onInvalid" | "onInput"> {
  return {
    onInvalid(event) {
      const field = event.target;
      if (!(
        field instanceof HTMLInputElement ||
        field instanceof HTMLSelectElement ||
        field instanceof HTMLTextAreaElement
      ))
        return;
      field.setCustomValidity("");
      if (locale === "en" || field.validity.valid) return;
      const validity = field.validity;
      const message = validity.valueMissing
        ? "Please fill out this field."
        : validity.typeMismatch
          ? "Enter a valid email or web address."
          : validity.tooShort
            ? "Please enter a longer value."
            : validity.tooLong
              ? "Please enter a shorter value."
              : validity.patternMismatch
                ? field.title || "Check the format of this field."
                : "Please enter a valid value.";
      field.setCustomValidity(t(message));
    },
    onInput(event) {
      const field = event.target;
      if (
        field instanceof HTMLInputElement ||
        field instanceof HTMLSelectElement ||
        field instanceof HTMLTextAreaElement
      )
        field.setCustomValidity("");
    },
  };
}
