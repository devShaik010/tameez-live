"use client";
import { localizedFormMessages } from "@/i18n/validation";

import { useI18n } from "@/i18n/LocaleProvider";

import { useState, type FormEvent } from "react";
import { type Address, errorMessage } from "@/lib/client-api";
export type AddressInput = Omit<Address, "id">;
export default function AddressForm({
  initial,
  onSave,
  onCancel,
  submitLabel = "Save address",
  defaultAddress = false,
}: {
  initial?: Partial<Address>;
  onSave: (address: AddressInput) => Promise<void>;
  onCancel?: () => void;
  submitLabel?: string;
  defaultAddress?: boolean;
}) {
  const { t, locale } = useI18n();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const f = new FormData(e.currentTarget);
    try {
      await onSave({
        name: String(f.get("name")).trim(),
        phone: String(f.get("phone")).trim(),
        line1: String(f.get("line1")).trim(),
        line2: String(f.get("line2") || "").trim(),
        city: String(f.get("city")).trim(),
        state: String(f.get("state")).trim(),
        postalCode: String(f.get("postalCode")).trim(),
        country: "IN",
        isDefault: f.get("isDefault") === "on",
      });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form
      {...localizedFormMessages(locale, t)}
      className="account-form address-form"
      onSubmit={submit}
    >
      <div className="form-columns">
        <label>
          {t("Recipient name ")}
          <input
            name="name"
            autoComplete="shipping name"
            defaultValue={initial?.name}
            required
            minLength={2}
            maxLength={100}
          />
        </label>
        <label>
          {t("Phone number ")}
          <input
            name="phone"
            type="tel"
            autoComplete="shipping tel"
            defaultValue={initial?.phone}
            required
            minLength={10}
            maxLength={20}
            placeholder={t("Mobile number")}
          />
        </label>
      </div>
      <label>
        {t("Address line 1 ")}
        <input
          name="line1"
          autoComplete="shipping address-line1"
          defaultValue={initial?.line1}
          required
          minLength={5}
          maxLength={200}
          placeholder={t("House, street and area")}
        />
      </label>
      <label>
        {t("Address line 2 ")}
        <span className="account-muted">{t("(optional)")}</span>
        <input
          name="line2"
          autoComplete="shipping address-line2"
          defaultValue={initial?.line2}
          maxLength={200}
        />
      </label>
      <div className="form-columns">
        <label>
          {t("City ")}
          <input
            name="city"
            autoComplete="shipping address-level2"
            defaultValue={initial?.city}
            required
            minLength={2}
            maxLength={100}
          />
        </label>
        <label>
          {t("State ")}
          <input
            name="state"
            autoComplete="shipping address-level1"
            defaultValue={initial?.state}
            required
            minLength={2}
            maxLength={100}
          />
        </label>
      </div>
      <div className="form-columns">
        <label>
          {t("PIN code ")}
          <input
            name="postalCode"
            autoComplete="shipping postal-code"
            inputMode="numeric"
            pattern="[1-9][0-9]{5}"
            title={t("Enter a valid 6-digit Indian PIN code")}
            defaultValue={initial?.postalCode}
            required
            maxLength={6}
          />
        </label>
        <label>
          {t("Country ")}
          <input value={t("India")} readOnly aria-readonly="true" />
        </label>
      </div>
      <label className="check-label">
        <input
          name="isDefault"
          type="checkbox"
          defaultChecked={initial?.isDefault ?? defaultAddress}
        />
        {t(" ")}
        {t("Use as my default address ")}
      </label>
      {error && (
        <p className="account-error" role="alert">
          {t(error)}
        </p>
      )}
      <div className="account-actions">
        <button className="account-button" type="submit" disabled={busy}>
          {t(busy ? "Saving…" : submitLabel)}
        </button>
        {onCancel && (
          <button
            className="account-button secondary"
            type="button"
            onClick={onCancel}
            disabled={busy}
          >
            {t("Cancel ")}
          </button>
        )}
      </div>
    </form>
  );
}
