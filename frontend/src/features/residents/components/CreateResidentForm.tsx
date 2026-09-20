"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { Button } from "@/shared/components/Button";
import { FieldLabel } from "@/shared/components/FieldLabel";
import { TextField } from "@/shared/components/TextField";

import { createResident } from "../api/create-resident";
import { residentKeys } from "../queries";

interface CreateResidentFormProps {
  onSuccess?: () => void;
  onCancel?: () => void;
}

export function CreateResidentForm({
  onSuccess,
  onCancel,
}: CreateResidentFormProps) {
  const queryClient = useQueryClient();

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [iin, setIin] = useState("");
  const [idNumber, setIdNumber] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [admissionDate, setAdmissionDate] = useState("");
  const [notes, setNotes] = useState("");

  const [validationError, setValidationError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () => {
      return createResident({
        full_name: fullName.trim(),
        birth_date: birthDate,
        admission_date: admissionDate,
        ...(phone.trim() ? { phone: phone.trim() } : {}),
        ...(iin.trim() ? { iin: iin.trim() } : {}),
        ...(idNumber.trim() ? { id_number: idNumber.trim() } : {}),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: residentKeys.list() });
      resetForm();
      if (onSuccess) {
        onSuccess();
      }
    },
  });

  const resetForm = () => {
    setFullName("");
    setPhone("");
    setIin("");
    setIdNumber("");
    setBirthDate("");
    setAdmissionDate("");
    setNotes("");
    setValidationError(null);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      setValidationError("ФИО — обязательное поле.");
      return;
    }
    if (!birthDate) {
      setValidationError("Дата рождения — обязательное поле.");
      return;
    }
    if (!admissionDate) {
      setValidationError("Дата поступления — обязательное поле.");
      return;
    }
    setValidationError(null);
    mutation.mutate();
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-4 rounded border border-border bg-panel p-4"
    >
      <h3 className="text-base font-semibold">Новый резидент</h3>

      {validationError ? (
        <p className="text-sm text-risk" role="alert">
          {validationError}
        </p>
      ) : null}

      {mutation.error ? (
        <p className="text-sm text-risk" role="alert">
          {mutation.error.message}
        </p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <FieldLabel htmlFor="full_name">
            ФИО <span className="text-risk">*</span>
          </FieldLabel>
          <TextField
            id="full_name"
            placeholder="Иванов Иван Иванович"
            value={fullName}
            onChange={(e) => {
              setFullName(e.target.value);
              if (validationError && e.target.value.trim()) {
                setValidationError(null);
              }
            }}
            required
          />
        </div>

        <div>
          <FieldLabel htmlFor="phone">Телефон (необязательно)</FieldLabel>
          <TextField
            id="phone"
            type="tel"
            placeholder="+7 (999) 000-00-00"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </div>

        <div>
          <FieldLabel htmlFor="birth_date">
            Дата рождения <span className="text-risk">*</span>
          </FieldLabel>
          <TextField
            id="birth_date"
            type="date"
            value={birthDate}
            onChange={(e) => {
              setBirthDate(e.target.value);
              if (validationError && e.target.value) {
                setValidationError(null);
              }
            }}
            required
          />
        </div>

        <div>
          <FieldLabel htmlFor="admission_date">
            Дата поступления <span className="text-risk">*</span>
          </FieldLabel>
          <TextField
            id="admission_date"
            type="date"
            value={admissionDate}
            onChange={(e) => {
              setAdmissionDate(e.target.value);
              if (validationError && e.target.value) {
                setValidationError(null);
              }
            }}
            required
          />
        </div>

        <div>
          <FieldLabel htmlFor="iin">ИИН (необязательно)</FieldLabel>
          <TextField
            id="iin"
            placeholder="12-значный ИИН"
            value={iin}
            onChange={(e) => setIin(e.target.value)}
          />
        </div>

        <div>
          <FieldLabel htmlFor="id_number">
            Номер удостоверения (необязательно)
          </FieldLabel>
          <TextField
            id="id_number"
            placeholder="№ удостоверения"
            value={idNumber}
            onChange={(e) => setIdNumber(e.target.value)}
          />
        </div>
      </div>

      <div>
        <FieldLabel htmlFor="notes">Заметки (необязательно)</FieldLabel>
        <textarea
          id="notes"
          rows={3}
          className="w-full border border-border bg-panel px-3 py-2 text-sm text-foreground outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          placeholder="Дополнительная информация о резиденте…"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>

      <div className="flex justify-end gap-2 pt-2">
        {onCancel ? (
          <Button
            type="button"
            variant="ghost"
            className="px-3 py-1.5 text-xs"
            onClick={onCancel}
            disabled={mutation.isPending}
          >
            Отмена
          </Button>
        ) : null}
        <Button
          type="submit"
          variant="secondary"
          className="px-3 py-1.5 text-xs font-medium"
          disabled={mutation.isPending}
        >
          {mutation.isPending ? "Сохранение…" : "Создать резиденты"}
        </Button>
      </div>
    </form>
  );
}
