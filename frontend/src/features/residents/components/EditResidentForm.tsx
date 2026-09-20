"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { Button } from "@/shared/components/Button";
import { FieldLabel } from "@/shared/components/FieldLabel";
import { TextField } from "@/shared/components/TextField";

import { updateResident } from "../api/update-resident";
import { residentKeys } from "../queries";
import type { Resident } from "../schemas";

interface EditResidentFormProps {
  resident: Resident;
  onSuccess?: () => void;
  onCancel?: () => void;
}

export function EditResidentForm({
  resident,
  onSuccess,
  onCancel,
}: EditResidentFormProps) {
  const queryClient = useQueryClient();

  const personObj =
    typeof resident.person === "object" && resident.person !== null
      ? (resident.person as Record<string, unknown>)
      : {};

  const initialFullName = resident.full_name || (personObj.full_name as string) || "";
  const initialPhone = (personObj.phone as string) || "";
  const initialIin = (personObj.iin as string) || "";
  const initialIdNumber = (personObj.id_number as string) || "";
  const initialBirthDate = (personObj.birth_date as string) || "";
  const initialAdmissionDate = resident.admission_date || "";
  const initialNotes = resident.notes || "";

  const [fullName, setFullName] = useState(initialFullName);
  const [phone, setPhone] = useState(initialPhone);
  const [iin, setIin] = useState(initialIin);
  const [idNumber, setIdNumber] = useState(initialIdNumber);
  const [birthDate, setBirthDate] = useState(initialBirthDate);
  const [admissionDate, setAdmissionDate] = useState(initialAdmissionDate);
  const [notes, setNotes] = useState(initialNotes);

  const [validationError, setValidationError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () => {
      return updateResident(resident.id, {
        full_name: fullName.trim(),
        birth_date: birthDate,
        admission_date: admissionDate,
        phone: phone.trim(),
        iin: iin.trim(),
        id_number: idNumber.trim(),
        notes: notes.trim(),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: residentKeys.detail(resident.id) });
      queryClient.invalidateQueries({ queryKey: residentKeys.list() });
      if (onSuccess) {
        onSuccess();
      }
    },
  });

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
      <h3 className="text-base font-semibold">Редактирование резидента</h3>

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
          <FieldLabel htmlFor="edit_full_name">
            ФИО <span className="text-risk">*</span>
          </FieldLabel>
          <TextField
            id="edit_full_name"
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
          <FieldLabel htmlFor="edit_phone">Телефон</FieldLabel>
          <TextField
            id="edit_phone"
            type="tel"
            placeholder="+7 (999) 000-00-00"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </div>

        <div>
          <FieldLabel htmlFor="edit_birth_date">
            Дата рождения <span className="text-risk">*</span>
          </FieldLabel>
          <TextField
            id="edit_birth_date"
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
          <FieldLabel htmlFor="edit_admission_date">
            Дата поступления <span className="text-risk">*</span>
          </FieldLabel>
          <TextField
            id="edit_admission_date"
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
          <FieldLabel htmlFor="edit_iin">ИИН (необязательно)</FieldLabel>
          <TextField
            id="edit_iin"
            placeholder="12-значный ИИН"
            value={iin}
            onChange={(e) => setIin(e.target.value)}
          />
        </div>

        <div>
          <FieldLabel htmlFor="edit_id_number">
            Номер удостоверения (необязательно)
          </FieldLabel>
          <TextField
            id="edit_id_number"
            placeholder="№ удостоверения"
            value={idNumber}
            onChange={(e) => setIdNumber(e.target.value)}
          />
        </div>
      </div>

      <div>
        <FieldLabel htmlFor="edit_notes">Заметки</FieldLabel>
        <textarea
          id="edit_notes"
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
          {mutation.isPending ? "Сохранение…" : "Сохранить"}
        </Button>
      </div>
    </form>
  );
}
